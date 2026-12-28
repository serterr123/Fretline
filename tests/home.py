"""Upgrade from the 0.3.20 player, then check the rehearsal library and Android callbacks."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import zipfile,base64,os
root=Path(__file__).resolve().parents[1]
url='https://appassets.androidplatform.net/Fretline.html'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 p=br.new_page(viewport=dict(width=360,height=750),has_touch=True,is_mobile=True)
 p.set_default_timeout(7000)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.set_default_navigation_timeout(45000)
 if os.getenv('STANDALONE_APK'):
  with zipfile.ZipFile(os.environ['STANDALONE_APK']) as apk:
   assert apk.testzip() is None
   html=apk.read('assets/Fretline.html')
   assert b'Check for updates' in html and b'Bring over your tabs' in html
   assert sum(n.endswith('.ogg') for n in apk.namelist())==129
   assert not any(n.endswith(('.p12','.jks','password','.keystore')) for n in apk.namelist())
   clips={i:base64.b64encode(apk.read(f'assets/sounds/{i}.ogg')).decode() for i in [25,30,33,128]}
 else:
  html=(root/'build/Android.html').read_bytes()
  clips={i:base64.b64encode((root/f'build/sounds/{i}.ogg').read_bytes()).decode() for i in [25,30,33,128]}
 p.add_init_script('window.FretlineAudio={preset:i=>('+str(clips)+')[i]}')
 p.route('**/*',lambda r:r.fulfill(body=html,content_type='text/html') if r.request.url==url else r.abort())
 tap=p.tap
 p.goto(url)
 assert p.is_visible('#tour') and p.is_hidden('#home')
 tap('#tourSkip');p.reload()
 assert p.is_visible('#home'),errors
 for w,h in [(320,640),(780,338),(360,750)]:
  p.set_viewport_size(dict(width=w,height=h))
  p.wait_for_timeout(120)
  assert p.evaluate('home.scrollWidth<=home.clientWidth&&$("#homeFolder").getBoundingClientRect().bottom<=innerHeight')
  p.screenshot(path=root/f'build/home-{w}.png')
 if os.getenv('STANDALONE_APK'):
  tap('#homeSongs button')
  assert p.is_visible('#transferFile')
  tap('#close')
  assert p.is_visible('#home')
 tap('#resumePlay')
 p.wait_for_function('playing&&cursor>0&&tracks().length===3')
 tap('#play');tap('#logo');tap('#goHome');tap('#riffs button:nth-child(2)')
 assert p.is_visible('.pmLane')
 tap('[data-jump="4"]');tap('#logo');tap('#goHome')
 assert 'Bar 5' in p.inner_text('#resumeTab')
 tap('#homeSongs .starTab >> nth=0');tap('[data-scope=stars]');tap('#homeTheme')
 p.reload()
 assert p.evaluate('song.favorite&&cursor===32&&home.open&&document.documentElement.classList.contains("dark")')
 p.fill('#homeFind','vol low')
 assert p.locator('.homeOpen').count()==1
 p.evaluate("""()=>{window.testData=exportMidi()}""")
 gp=bytes(p.evaluate("async()=>{dialog('Export','');const data=await loadGuitarPro({exportGP:gpSnapshot()});modal.close();return Array.from(data)}"))
 def send(name,request):
  p.evaluate("""([raw,name,req])=>{
    folderReply(req,{incoming:true})
    for(let i=0;i<raw.length;i+=512)folderReply(req,{chunk:raw.slice(i,i+512)})
    folderReply(req,{file:name})
  }""",[base64.b64encode(gp).decode(),name,request])
 send('first.gp',-1)
 p.fill('#midiTitle','Local edits');tap('#importTab')
 assert p.evaluate('!home.open&&tracks().length===3&&song.source.digest.length===64')
 p.evaluate('song.tracks[0].bars[0][5][0]=22;save()')
 count=p.evaluate('library.songs.length')
 send('renamed.gp',-2)
 p.wait_for_selector('#openSaved')
 assert 'Already imported' in p.inner_text('#existingTab')
 tap('#openSaved')
 assert p.evaluate('song.tracks[0].bars[0][5][0]===22&&library.songs.length')==count
 tap('#logo');tap('#appTab');tap('#launchHome');tap('#closeMenu')
 p.reload()
 assert p.evaluate('!home.open&&song.name==="Local edits"')
 print('Home, playback, favorites, real GP bytes over simulated share, duplicate protection and launch preference passed')
 if os.getenv('PREVIOUS_APK'):
  p.evaluate('localStorage.clear()')
  with zipfile.ZipFile(os.environ['PREVIOUS_APK']) as apk:html=apk.read('assets/Fretline.html')
  p.reload();tap('#tourSkip')
  p.evaluate("""()=>{
   song.name='My existing tab';song.bars[1][2][0]=17
   const t=bandDemo()
   Object.assign(t,{name:'Encore',favorite:true,artist:'Band',shelf:'Live set'})
   library.folders=['Live set']
   library.songs.unshift(t);selectSong(0)
  }""")
  tap('.trackRow:nth-child(2) .solo');tap('[data-jump="4"]')
  tap('#logo');tap('#theme');tap('#closeMenu')
  snapshot=p.evaluate('JSON.stringify(library)')
  html=(root/'build/Android.html').read_bytes()
  p.reload()
  assert p.is_visible('#home') and 'Encore' in p.inner_text('#resumeTab')
  assert p.evaluate('JSON.stringify(library)')==snapshot
  assert p.evaluate('cursor===32&&song.favorite&&song.tracks[1].solo&&document.documentElement.classList.contains("dark")')
  p.fill('#homeFind','existing');tap('.homeOpen')
  assert p.evaluate('song.bars[1][2][0]===17&&library.songs.length===2')
  print('0.3.20 app data migration passed')
 assert not errors,errors
 br.close()
