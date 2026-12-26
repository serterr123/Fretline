"""Reproduce the Web Storage limit with a small, long, multitrack MIDI file."""
from pathlib import Path
from struct import pack
from zipfile import ZipFile
from os import environ
from playwright.sync_api import sync_playwright
from editor_fixture import editor_session

base=Path(__file__).resolve().parents[1]
url='https://appassets.androidplatform.net/Fretline.html'

def delta(value):
 data=[value&127]
 while value>127:
  value>>=7
  data.insert(0,128|(value&127))
 return bytes(data)

def midi():
 tracks=[]
 for ch in range(15):
  if ch==9:continue
  track=bytes([0,192+ch,27,60,144+ch,40,90,60,128+ch,40,0])
  track+=delta(512*1920-180)+bytes([144+ch,41,90,60,128+ch,41,0,0,255,47,0])
  tracks.append(b'MTrk'+pack('>I',len(track))+track)
 return b'MThd'+pack('>IHHH',6,1,len(tracks),480)+b''.join(tracks)

def page_html(path):
 if path.suffix=='.apk':
  with ZipFile(path) as apk:return apk.read('assets/Fretline.html')
 return path.read_bytes()

def submit(p):
 p.set_input_files('#file',dict(name='Long.mid',mimeType='audio/midi',buffer=midi()))
 p.wait_for_selector('#importTab')
 info=p.inner_text('#midiInfo')
 assert '512 bars' in info and '14 tracks' in info,info
 p.tap('#importTab')

with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 p=br.new_page(viewport=dict(width=360,height=750),has_touch=True,is_mobile=True)
 p.set_default_timeout(25000)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 if 'OFFLINE_PLAYER' in environ:
  url='http://localhost/Fretline.html'
  html=page_html(Path(environ['OFFLINE_PLAYER']))
 else:
  html=page_html(Path(environ.get('STANDALONE_APK',base/'build/Android.html')))
 p.route('**/*',lambda r:r.fulfill(body=html,content_type='text/html') if r.request.url==url else r.abort())
 p.add_init_script(editor_session)
 if 'OLD_APK' in environ:
  current=html
  html=page_html(Path(environ['OLD_APK']))
  p.goto(url)
  submit(p)
  assert 'Not enough local storage' in p.inner_text('#err'),p.inner_text('#err')
  assert p.evaluate('library.songs.length===1')
  print('Reproduced original failure with a',len(midi()),'byte MIDI file')
  html=current
 p.goto(url)
 p.evaluate("""()=>{
  Object.assign(song,{name:'My old tab',favorite:true,shelf:'Studio'})
  song.bars[1][2][0]=17
  library.folders=['Studio']
  save()
  jump(8)
 }""")
 before=p.evaluate("localStorage.getItem('fretline-v1')")
 # Abort the first migration after writes are queued. The original library
 # must remain authoritative, and the same preview should be retryable.
 p.evaluate("""()=>{
  const put=IDBObjectStore.prototype.put
  IDBObjectStore.prototype.put=function(...args){
   const request=put.apply(this,args)
   if(this.name==='tabs'){
    IDBObjectStore.prototype.put=put
    request.onsuccess=()=>this.transaction.abort()
   }
   return request
  }
 }""")
 submit(p)
 p.wait_for_function("document.querySelector('#err')?.textContent.includes('save')")
 assert p.evaluate("localStorage.getItem('fretline-v1')")==before
 assert p.evaluate("library.songs.length===1&&song.name==='My old tab'&&modal.open")
 assert p.is_enabled('#importTab')
 print('Aborted migration kept the old library and import preview')
 p.tap('#importTab')
 p.wait_for_function("song?.name==='Long'||document.querySelector('#err')?.textContent")
 assert p.evaluate("song?.name==='Long'"),p.inner_text('#err')
 size=p.evaluate('JSON.stringify(song).length')
 assert size>5*1024*1024,size
 print('Imported',size,'characters, including all 14 parts')
 p.evaluate("""async()=>{
  song.tracks[0].bars.at(-1)[5][7]=19
  song.tracks[1].solo=true
  await save()
  jump(64)
 }""")
 p.reload()
 p.wait_for_function('!!song')
 assert p.evaluate('measures(song)===512&&song.tracks.length===14&&song.tracks[0].bars.at(-1)[5][7]===19&&song.tracks[1].solo&&cursor===64')
 assert p.evaluate("library.songs.length===2&&library.folders[0]==='Studio'&&library.songs[1].favorite")
 p.evaluate('selectSong(1)')
 assert p.evaluate("song.name==='My old tab'&&cursor===8&&song.bars[1][2][0]===17")
 p.reload()
 p.wait_for_function('!!song')
 assert p.evaluate("song.name==='My old tab'&&song.favorite&&library.songs[1].shelf==='Studio'")
 assert not errors,errors
 print('Migration, reload, last-bar edit, mixer, folders, favorites and both playheads passed')
 # Edits to another song and rapid saves must not overwrite each other.
 p.evaluate("""async()=>{
  const other=library.songs[0]
  favoriteButton(other).click()
  song.name='First change'
  save()
  song.name='Second change'
  await save()
 }""")
 p.reload()
 p.wait_for_function('!!song')
 assert p.evaluate("song.name==='Second change'&&library.songs[0].favorite")
 p.evaluate("""()=>{
  editTabDetails(library.songs[0])
  $('#deleteTab').click()
  $('#remove').click()
 }""")
 p.reload()
 p.wait_for_function('!!song')
 assert p.evaluate("song.name==='Second change'&&library.songs.length===1")
 assert p.evaluate("""()=>new Promise(resolve=>{
  const check=libraryDB.transaction('tabs').objectStore('tabs').count()
  check.onsuccess=()=>resolve(check.result)
 })""")==2
 print('Overlapping edits and deleting a large tab passed')
 # Import a new large Guitar Pro file into an already migrated library.
 p.evaluate("""async()=>{
  dialog('Export test','')
  const long=gpSnapshot()
  long.title='Studio version'
  long.bars=Array.from({length:512},(_,i)=>({...long.bars[0],start:i*192,end:(i+1)*192,tempos:i?[]:[[0,110]]}))
  long.tracks=Array.from({length:14},(_,i)=>({...long.tracks[0],name:'Guitar '+i,notes:[
   {start:6,end:12,s:5,f:1,velocity:95},
   {start:512*192-6,end:512*192,s:5,f:15,velocity:85}
  ]}))
  const bytes=await loadGuitarPro({exportGP:long})
  await readScoreFile(new File([bytes],'Studio.gp'))
 }""")
 p.wait_for_selector('#importTab')
 assert '512 bars' in p.inner_text('#midiInfo'),p.inner_text('#midiInfo')
 p.tap('#importTab')
 p.wait_for_function('!modal.open')
 p.reload()
 p.wait_for_function('!!song')
 assert p.evaluate("song.name==='Studio version'&&measures(song)===512&&song.tracks.length===14&&library.songs.length===2")
 assert p.evaluate("song.tracks[13].bars.at(-1)[5].includes(15)")
 print('512-bar, 14-track Guitar Pro import and reload passed')
 # If a database cannot be read, never overwrite the marker with a demo.
 p.add_init_script("indexedDB.open=()=>{throw Error('Unavailable')}")
 p.reload()
 p.wait_for_selector('dialog[open] button:has-text("Try again")')
 assert p.evaluate("!song&&localStorage.getItem(key)===dbMarker")
 assert not errors,errors
 print('Unavailable database protected on startup')
 br.close()
