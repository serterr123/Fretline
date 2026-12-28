"""Test sheet zoom and palm-muting with the Android build and its local sample bank."""
from pathlib import Path
from pad_tools import tap_tool
import base64,subprocess,wave
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
folder=base/'build'
subprocess.run(['node','-e',r'''
const a=require('./web/vendor/alphaTab.min.js')
const sc=a.importer.ScoreLoader.loadAlphaTex(String.raw`\title "Low String Study" \tempo 110 .
\track "Rhythm" \instrument 30 :8 0.6{pm} 0.6{pm} 0.6{pm} (5.5 7.4) 0.6{pm} 0.6{pm} (3.5 5.4) 2.5 |
:8 0.6 0.6 0.6 (5.5 7.4) 0.6 0.6 (3.5 5.4) 2.5 |
:8 0.6{pm} 0.6{pm} 0.6{pm} 3.6{pm} 0.6{pm} 0.6{pm} 5.6 3.6 |
:8 0.6 0.6 0.6 3.6 0.6 0.6 5.6 3.6
\track "Bass" \instrument 33 \tuning G2 D2 A1 E1 :4 0.4 3.4 5.4 7.4`)
require('fs').writeFileSync('build/palm.gp',new a.exporter.Gp7Exporter().export(sc))
'''],cwd=base,check=True)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':720},is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 bank={i:base64.b64encode((folder/f'sounds/{i}.ogg').read_bytes()).decode() for i in [25,30,33]}
 import json
 page.add_init_script('window.FretlineAudio={preset:i=>('+json.dumps(bank)+')[i]}')
 page.set_default_timeout(6000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Android.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 page.set_input_files('#file',folder/'palm.gp')
 page.tap('#importTab')
 page.wait_for_function('presets.get(30)?.buffer && presets.get(33)?.buffer')
 assert page.locator('.palmNote').count()==11
 assert page.locator('.pmRun').count()==3
 assert page.locator('.pmRun').first.inner_text()=='PM'
 page.screenshot(path=str(folder/'pm.png'))
 def tapnote(b,c,s=5):
  page.tap(f'[data-bar="{b}"] [data-string="{s}"][data-col="{c}"]')
 def key(k):tap_tool(page,k)
 page.tap('#editMode')
 tapnote(0,0)
 page.screenshot(path=str(folder/'pm-pad.png'))
 key('palm')
 assert page.locator('.palmNote').count()==10
 tapnote(0,0);key('palm')
 assert page.locator('.palmNote').count()==11
 tapnote(0,0);key('range')
 assert page.is_visible('#rangeHint')
 tapnote(0,2)
 assert page.locator('.palmNote').count()==8
 page.tap('#undo')
 assert page.locator('.palmNote').count()==11
 page.evaluate('scrollTo(0,0)')
 tapnote(0,0,0);key('palm');key('more');key('17')
 assert page.evaluate('activeTrack().palm[0] && activeTrack().bars[0][0][0]===17')
 tapnote(0,0,0);key('erase')
 assert page.evaluate('!activeTrack().palm[0]')
 tapnote(0,6,4);key('range');tapnote(1,1)
 assert page.locator('.palmNote').count()==16
 page.reload()
 assert page.locator('.palmNote').count()==16
 page.locator('.pickTrack').nth(1).tap()
 assert page.locator('.palmNote').count()==0
 page.locator('.pickTrack').first.tap()
 page.evaluate('scrollTo(0,0)')
 page.tap('#logo')
 page.tap('#layoutTab')
 page.screenshot(path=str(folder/'zoom-menu.png'))
 for _ in range(4): page.tap('#zoomOut')
 page.tap('#closeMenu')
 print('Zoom state',page.evaluate('[sheetZoom,lastLayout,score.clientWidth,innerWidth]'),flush=True)
 assert page.evaluate('sheetZoom===60 && lastLayout===2 && document.documentElement.scrollWidth<=innerWidth')
 page.screenshot(path=str(folder/'pm-zoom.png'))
 page.tap('#logo');page.tap('#layoutTab');page.tap('#zoomOut')
 page.tap('#zoomOut')
 assert page.evaluate('sheetZoom===40 && document.querySelector("#zoomOut").disabled && lastLayout===3')
 page.tap('#closeMenu');page.reload()
 assert page.evaluate('sheetZoom===40 && lastLayout===3 && document.documentElement.scrollWidth<=innerWidth')
 page.screenshot(path=str(folder/'zoom40.png'))
 page.tap('#logo');page.tap('#layoutTab');page.tap('#zoomIn');page.tap('#zoomIn');page.tap('#closeMenu')
 page.reload()
 assert page.evaluate('sheetZoom===60 && lastLayout===2')
 page.tap('#logo');page.tap('#layoutTab');page.tap('#zoomValue')
 for _ in range(5):page.tap('#zoomIn')
 page.tap('#closeMenu')
 assert page.evaluate('sheetZoom===150 && lastLayout===1 && document.documentElement.scrollWidth<=innerWidth')
 assert page.locator('.cell').first.bounding_box()['height']>42
 page.screenshot(path=str(folder/'pm-large.png'))
 cdp=page.context.new_cdp_session(page)
 for kind,d in [('touchStart',110),('touchMove',90),('touchMove',60),('touchEnd',0)]:
  pts=[{'x':180+x,'y':205,'id':i} for i,x in enumerate([-d,d])] if d else []
  cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':pts})
  page.wait_for_timeout(60)
 assert page.evaluate('sheetZoom<120 && !selection && window.visualViewport.scale===1')
 page.tap('#editMode')
 tapnote(0,0);key('range')
 page.evaluate('setSheetZoom(50)')
 assert page.locator('.rangeFrom').count()==1
 page.tap('#cancelRange')
 assert page.locator('.rangeFrom').count()==0
 assert not errors,errors
 print('Palm mute import, editing, persistence and gesture zoom passed',flush=True)
 audio=page.evaluate('''async()=>{
   const sr=32000
   context=new OfflineAudioContext(1,4*sr,sr)
   output=context.createGain();output.connect(context.destination)
   reverb=context.createGain()
   await prepareSounds()
   connectTracks()
   const track=activeTrack()
   for(let i=0;i<16;i++){
    pluck(5,[0,0,0,5,0,0,3,2][i%8],i*.25,.22,95,track,channels[0],i>=8)
   }
   const data=(await context.startRendering()).getChannelData(0)
   let pcm=''
   for(const v of data){
    const sample=Math.round(Math.max(-1,Math.min(1,v))*32767)
    pcm+=String.fromCharCode(sample&255,(sample>>8)&255)
   }
   return btoa(pcm)
 }''')
 import array
 raw=base64.b64decode(audio)
 with wave.open(str(folder/'palm.wav'),'wb') as wav:
  wav.setparams((1,2,32000,0,'NONE','NONE'))
  wav.writeframes(raw)
 samples=array.array('h',raw)
 def energy(at):
  return sum(v*v for v in samples[round(32000*at):round(32000*(at+.035))])
 for i in range(8):
  t=i*.25
  assert energy(2+t+.03)>0 and energy(t+.17)>0
  assert energy(2+t+.17)<energy(t+.17)*.02
 print('Damped sustain verified')
 br.close()
