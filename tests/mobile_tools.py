"""Run after tests/sections.py. Mobile controls and a simulated Android file bridge."""
import base64
from pathlib import Path
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright

folder=Path(__file__).resolve().parents[1]/'build'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':750},is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(7000)
 page.set_default_navigation_timeout(30000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Android.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 page.tap('#logo')
 assert not page.locator('#tone').count()
 page.tap('#layoutTab');page.tap('#theme')
 page.tap('#closeMenu')
 page.reload()
 assert page.evaluate('document.documentElement.classList.contains("dark")')
 # Two strings, same pitch, same tick. Both attacks must have nonzero length.
 page.evaluate("""()=>{
  song.bars=[blank()]
  song.bars[0][0][0]=0
  song.bars[0][1][0]=5
  song.bars[0][0][1]=0
  draw()
 }""")
 assert page.evaluate("""()=>{
   const notes=readMidi(exportMidi()).parts[0].notes
   return notes.length===3&&notes.every(n=>n.pitch===64&&n.end>n.tick)
 }""")
 with page.expect_download() as download:
  page.tap('#logo');page.tap('#exportMidi');page.tap('#saveMidi')
 assert download.value.path().read_bytes()[:4]==b'MThd'
 # Exercise the native request / reply protocol without requesting device storage.
 page.add_init_script("""window.FretlineFiles={
  connected(){return localStorage.getItem('connected')==='1'},
  chooseFolder(id){localStorage.setItem('connected','1');this.browse(id,-1)},
  browse(id,index){
   if(index<0)folderReply(id,{name:'Tabs',rows:[{index:0,dir:true,name:'Studies'}]})
   else if(index===0)folderReply(id,{name:'Studies',up:true,rows:[{index:1,name:'Study.gp'}]})
   else{
    const data='""" + base64.b64encode((folder/'sections.gp').read_bytes()).decode() + """'
    for(let i=0;i<data.length;i+=512)folderReply(id,{chunk:data.slice(i,i+512)})
    folderReply(id,{file:'Study.gp'})
   }
  },
  disconnect(id){localStorage.removeItem('connected');folderReply(id,{detached:true})},
  saveMidi(name,data){window.saved=[name,atob(data).slice(0,4)]}
 }""")
 page.reload()
 page.tap('#logo');page.tap('#folder');page.tap('#connect')
 page.reload()
 page.tap('#logo')
 assert page.inner_text('#folder span')=='Tab folder'
 page.tap('#folder')
 page.tap('.folderList button')
 page.tap('.folderHeader button')
 page.tap('.folderList button')
 page.fill('#folderBody input','missing')
 assert page.inner_text('.folderList')=='No matches.'
 page.fill('#folderBody input','STUDY')
 page.tap('.folderList button')
 page.tap('#importTab')
 assert page.locator('.trackOptions').first.is_hidden()
 page.tap('#play')
 page.wait_for_selector('.bar.sounding')
 page.tap('[data-bar="1"] [data-col="2"][data-string="0"]')
 page.wait_for_function('playing&&scheduledStart===10')
 assert page.locator('.bar.sounding').count()==1
 page.tap('#play')
 assert page.locator('.sounding').count()==0
 before=page.evaluate('song.tracks[0].bars')
 page.tap('#editMode')
 page.locator('.trackOptions').first.tap()
 page.select_option('#tone','27')
 page.select_option('#tunePreset','Drop D')
 assert page.locator('#stringsEditor select').last.input_value()=='38'
 page.tap('#trackForm .primary')
 page.reload()
 assert page.evaluate('song.tracks[0].tuning[5]===38&&song.tracks[0].tone===27')
 assert page.evaluate('song.tracks[0].bars')==before
 assert page.locator('.pickTrack').first.get_attribute('title')=='Lead - Clean guitar'
 assert page.locator('.trackOptions').first.is_hidden()
 page.locator('.mute').first.tap()
 assert page.evaluate("""()=>{
  const m=readMidi(exportMidi())
  return m.ppq===960&&m.bpm===120&&m.parts.length===2&&m.markers.length===5&&
   m.parts.some(p=>p.percussion&&p.notes.length===20)&&
   m.parts.some(p=>p.program===27&&p.notes.length===20)
 }""")
 page.tap('#logo');page.tap('#exportMidi');page.tap('#saveMidi')
 assert page.evaluate('saved[0].endsWith(".mid")&&saved[1]==="MThd"')
 page.tap('#logo');page.tap('#folder');page.tap('#detach')
 assert page.inner_text('#folder span')=='Connect folder'
 assert not errors,errors
 br.close()
 print('Theme, seek, track settings, MIDI export, file selection and disconnect passed')
