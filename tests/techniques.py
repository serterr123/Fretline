"""Run after python3 build.py. Generate an original GP file for mixed rhythm testing."""
from pathlib import Path
from pad_tools import tap_tool
import subprocess
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
folder=base/'build'
subprocess.run(['node','-e',r'''
const a=require('./web/vendor/alphaTab.min.js')
const sc=a.importer.ScoreLoader.loadAlphaTex(String.raw`\title "Picking and Legato" \tempo 110 .
\track "Lead" \instrument 30 :8 5.2{h} 7.2{h} 5.2{st} 12.2{tt} 5.2{ac} 7.2 0.6{pm} 0.6{pm} |
5.2{tu 3} 7.2{tu 3} 8.2{tu 3} 7.2 5.2 0.6{pm} 0.6{pm} 0.6{pm} 0.6{pm}
\track "Bass" \instrument 33 \tuning G2 D2 A1 E1 :4 0.4 3.4 5.4 7.4 | 0.4 3.4 5.4 7.4`)
require('fs').writeFileSync('build/techniques.gp',new a.exporter.Gp7Exporter().export(sc))
'''],cwd=base,check=True)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':720},is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(5000)
 page.set_default_navigation_timeout(30000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Fretline.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 page.set_input_files('#file',folder/'techniques.gp')
 page.tap('#importTab')
 page.wait_for_function('presets.get(30)?.buffer')
 print('Imported',page.evaluate('[song.div,activeTrack().grids,activeTrack().fx]'),flush=True)
 assert page.locator('.legato.incoming b').all_text_contents()==['H','P']
 assert page.locator('.articulation').all_text_contents()==['\u2022','T','>']
 assert page.evaluate('''()=>Array.from(document.querySelectorAll('.legato')).every(mark=>{
  const r=mark.getBoundingClientRect(),to=mark.closest('.cell').getBoundingClientRect()
  return Math.abs(r.right-to.left-to.width/2)<1 && r.bottom<=to.top+to.height/2-8
 })''')
 assert page.locator('.triplet').count()==1
 assert page.evaluate('''Array.from(document.querySelectorAll('.articulation')).every(i=>i.getBoundingClientRect().bottom<=i.previousElementSibling.getBoundingClientRect().top)''')
 page.screenshot(path=str(folder/'techniques.png'))
 def cell(b,c,s=1):return page.locator(f'[data-bar="{b}"] [data-string="{s}"][data-col="{c}"]')
 def key(k):tap_tool(page,k)
 # Check actual output of the scheduler, not just the labels.
 def times():
  return page.evaluate('''()=>{
   const saved=pluck,events=[]
   pluck=(s,f,t,d,v,tr,ch,pm,fx)=>events.push([s,f,t/step(),d,v,pm,fx])
   try{for(let i=0;i<length();i++)playStep(activeTrack(),{},i,i*step())}
   finally{pluck=saved}
   return events
  }''')
 notes=times()
 assert len(notes)==17
 assert notes[2][3]<=.095 and notes[4][4]>notes[3][4]
 for j,x in enumerate(notes[8:11]):assert abs(x[2]-(16+j*4/3))<1e-6
 page.tap('#editMode')
 cell(0,2).tap();key('len4')
 assert abs(times()[1][3]-60/110)<.001
 cell(0,2).tap();key('accent')
 page.reload()
 assert page.evaluate('activeTrack().fx[13].accent&&activeTrack().fx[13].kind==="H"&&activeTrack().fx[13].len===4')
 page.tap('#editMode')
 cell(0,2).tap();key('H')
 assert not page.evaluate('activeTrack().fx[13].kind')
 page.tap('#undo')
 assert page.evaluate('activeTrack().fx[13].kind==="H"')
 page.tap('#logo');page.tap('#new');page.fill('#name','Study');page.tap('#form button')
 page.tap('#editMode')
 cell(0,0).tap();key('beat3');key(5)
 cell(0,1).tap();key('H');key('len8');key(7)
 cell(0,8).tap();key('P');key('short');key(5)
 cell(0,2).tap();key('beat4');key('T');key('more');key(17)
 cell(0,3).tap();key('accent');key(12)
 cell(0,12).tap();key('palm');key(0)
 cell(0,13).tap();key('palm');key(0)
 page.reload()
 assert [x[1] for x in times()]==[5,7,5,17,12,0,0]
 for x,at in zip(times(),[0,2/3,4/3,2,2.5,3,3.5]):assert abs(x[2]-at)<1e-6
 assert times()[2][3]<=.095 and times()[5][5] and times()[6][5]
 page.tap('#editMode')
 cell(0,0).tap();key('beat2')
 assert page.locator('#notice').inner_text().startswith('Clear')
 key('close')
 cell(0,8).tap();key('range');cell(0,12).tap()
 assert page.locator('.palmNote').count()==5
 page.tap('#undo')
 assert page.locator('.palmNote').count()==2
 cell(0,8).tap();key('erase')
 cell(0,0).tap();key('beat2');key('close')
 assert page.locator('.triplet').count()==0
 page.tap('#undo');page.tap('#undo')
 page.evaluate("message('')")
 assert times()[2][6]['kind']=='P'
 for w,h in [(360,720),(320,620),(740,360)]:
  page.set_viewport_size({'width':w,'height':h})
  cell(0,1).tap()
  assert page.evaluate('pad.scrollWidth<=pad.clientWidth&&pad.getBoundingClientRect().bottom<=innerHeight')
  assert page.evaluate('Array.from(pad.querySelectorAll("button")).every(b=>b.scrollWidth<=b.clientWidth)')
  page.screenshot(path=str(folder/f'note-{w}.png'))
  key('close')
 page.tap('#reset');page.tap('#play');page.wait_for_timeout(480)
 assert page.evaluate('playing && context.state==="running"')
 page.tap('#play')
 assert not errors,errors
 print('Technique import, editing, duration, subdivision timing, undo and playback passed')
 br.close()
