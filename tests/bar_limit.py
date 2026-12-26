"""Rehearse long Guitar Pro arrangements and check editing at the bar limit."""
from pathlib import Path
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]/'build'
url='https://appassets.androidplatform.net/Fretline.html'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 p=br.new_page(viewport=dict(width=360,height=750),has_touch=True,is_mobile=True)
 p.set_default_timeout(25000)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.route('**/*',lambda r:r.fulfill(path=base/'Android.html',content_type='text/html') if r.request.url==url else r.abort())
 p.add_init_script(editor_session)
 p.goto(url)
 p.evaluate("""()=>{
  const bars=Array.from({length:511},(_,i)=>{const a=blank();a[5][0]=i%12;return a})
  library.songs.unshift({name:'Limit check',bpm:110,bars,sections:{0:'Intro',510:'Outro'}})
  selectSong(0);setEditing(true)
  spliceMeasures(510,510,false,true)
 }""")
 assert p.evaluate('measures(song)===512&&song.bars[511][5][0]===6')
 assert p.evaluate("""()=>{
  const saved=JSON.stringify(song)
  addMeasure();spliceMeasures(0,0,false,true)
  return JSON.stringify(song)===saved&&$('#notice').textContent.includes('512')
 }""")
 p.evaluate("""()=>{restoreChange(historyStack,redoStack);addMeasure()}""")
 assert p.evaluate('measures(song)===512&&cursor===511*8')
 p.evaluate("""()=>{
  song.bars[511][5][7]=5;save()
  dialog('Export test','')
 }""")
 gp=bytes(p.evaluate('async()=>Array.from(await loadGuitarPro({exportGP:gpSnapshot()}))'))
 p.set_input_files('#file',dict(name='Long.gp',mimeType='application/octet-stream',buffer=gp))
 p.wait_for_selector('#importTab')
 assert '512 bars' in p.inner_text('#midiInfo'),p.inner_text('#midiInfo')
 p.tap('#importTab')
 assert p.evaluate('measures(song)===512&&activeTrack().bars.at(-1)[5][7]===5')
 p.reload()
 assert p.evaluate('measures(song)===512&&activeTrack().bars.at(-1)[5][7]===5')
 assert not errors,errors
 print('512-bar add, duplicate, 513 rejection, undo, Guitar Pro export, import and reload passed')
 br.close()
