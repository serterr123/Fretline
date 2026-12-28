"""Generate a two-track changing-meter study and test phone playback."""
from pathlib import Path
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
import subprocess
base=Path(__file__).resolve().parents[1]
subprocess.run(['node','-e',r'''const a=require('./web/vendor/alphaTab.min.js')
const sc=a.importer.ScoreLoader.loadAlphaTex(String.raw`\title "Meter study" \tempo 120 .
\track "Lead" \instrument 30 \ts 4 4 :4 0.6 1.6 2.6 3.6 | \ts 3 4 :4 4.6 5.6 6.6 | \ts 7 8 :8 7.6 8.6 9.6 10.6 11.6 12.6 13.6 | \ts 6 8 :8 14.6 15.6 16.6 17.6 18.6 19.6
\track "Kit" \instrument percussion :4 36 38 42 36 | :4 36 38 42 | :8 36 38 42 36 38 42 36 | :8 36 38 42 36 38 42`)
const bars=sc.masterBars
bars[0].isRepeatStart=true;bars[1].repeatCount=2;bars[1].alternateEndings=1;bars[2].alternateEndings=2
for(const [i,bpm] of [[1,90],[2,150]])bars[i].tempoAutomations.push(a.model.Automation.buildTempoAutomation(false,0,bpm,2))
for(const [i,name] of ['Intro','Ending A','Ending B','Coda'].entries()){
 const section=new a.model.Section()
 section.text=name
 bars[i].section=section
}
const bytes=new a.exporter.Gp7Exporter().export(sc)
require('fs').writeFileSync('build/meters.gp',bytes)
'''],cwd=base,check=True)
folder=base/'build'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':750},is_mobile=True,has_touch=True,device_scale_factor=1)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(5000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Android.html',content_type='text/html') if r.request.url==url else r.abort())
 page.add_init_script('window.FretlineFiles={connected:()=>false,orientation:()=>"auto",setOrientation:o=>window.orientationChoice=o}')
 page.goto(url)
 if (folder/'mixed.gp5').exists():
  page.set_input_files('#file',folder/'mixed.gp5')
  page.tap('#importTab')
  assert page.evaluate('playbackOrder().join()==="0,1,0,2,3" && song.endings[1]===1 && secondsAt(playLength())===8.6')
 page.set_input_files('#file',folder/'meters.gp')
 page.wait_for_selector('#importTab,#retry')
 assert 'Alternate endings' in page.inner_text('#body')
 page.tap('#importTab')
 page.reload()
 def check():
  assert page.evaluate('playbackOrder()')==[0,1,0,2,3]
  assert page.evaluate('timeline().ticks')==[0,8,14,22]
  assert page.evaluate('timeline().seconds')==[0,2,4,6]
  assert page.evaluate('secondsAt(playLength())')==8.6
  assert page.evaluate('pulse(3)')=={'beats':2,'span':3}
  assert page.locator('.volta').all_text_contents()==['1.','2.']
  assert page.evaluate('firstPass(sectionStep(2))===22 && writtenAt(14)===0')
 check()
 assert page.evaluate("""()=>{
  const m=readMidi(exportMidi())
  const again=arrangement(m).song
  return m.parts.every(p=>p.notes.length===24)&&
   m.tempos.map(x=>Math.round(x.bpm)).join()==='120,90,120,150'&&
   m.meters.map(x=>x.tick).join()==='0,3840,6720,10560,13920'&&
   Object.values(again.sections).join()==='Intro,Ending A,Intro,Ending B,Coda'&&
   again.layout.signatures.join()==='4/4,3/4,4/4,7/8,6/8'
 }""")
 page.tap('#editMode')
 page.evaluate('spliceMeasures(0,3,false)')
 assert page.evaluate('playbackOrder()')==[0,1,0,2,3,4,5,4,6,7]
 assert page.evaluate('readMidi(exportMidi()).parts.map(p=>p.notes.length)')==[48,48]
 assert page.evaluate('Math.abs(secondsAt(playLength())-17.2)<.00001')
 page.evaluate('spliceMeasures(0,3,true)')
 check()
 page.tap('#undo');page.tap('#undo')
 check()
 page.tap('#viewMode')
 page.screenshot(path=folder/'meter.png')
 page.tap('#logo')
 page.tap('#layoutTab');page.select_option('#orientation','landscape')
 assert page.evaluate('orientationChoice==="landscape"')
 page.tap('#edgeHandle')
 page.tap('[data-drawer=practiceTools]');page.check('#clickOn');page.tap('[data-bars="1"]')
 page.screenshot(path=folder/'practice.png')
 page.tap('#done')
 page.reload()
 assert page.evaluate('practice.click&&practice.bars===1')
 page.tap('#play')
 page.wait_for_selector('#play strong')
 assert page.evaluate('countBeats===4 && clicks.size>=3')
 page.tap('#play')
 assert page.evaluate('!playing && !clicks.size')
 page.tap('#sectionMenu')
 assert page.inner_text('[data-go="2"] time')=='0:06'
 page.tap('[data-go="2"]')
 page.tap('#play')
 page.wait_for_selector('#play strong')
 assert page.evaluate('countBeats===7 && countPeriod===.2')
 page.tap('#sectionMenu');page.tap('[data-go="0"]')
 page.wait_for_function('playing&&scheduledStart===0&&countBeats===0')
 page.set_viewport_size(dict(width=780,height=330))
 page.wait_for_function('lastLayout===3')
 assert page.evaluate('playing && cursor<8')
 page.tap('#play')
 page.tap('#reset')
 page.screenshot(path=folder/'landscape.png')
 assert page.evaluate("document.querySelector('.grid').getBoundingClientRect().bottom<document.querySelector('#mixer').getBoundingClientRect().top")
 page.tap('#logo')
 page.screenshot(path=folder/'landscape-menu.png')
 page.tap('#closeMenu')
 page.tap('#editMode')
 page.locator('[data-bar="0"] [data-string="5"][data-col="0"]').tap()
 page.screenshot(path=folder/'landscape-pad.png')
 assert page.evaluate("pad.scrollWidth<=pad.clientWidth")
 page.tap('[data-key="close"]')
 page.set_viewport_size(dict(width=360,height=750))
 page.wait_for_function('lastLayout===1')
 page.locator('.number').nth(1).tap()
 page.screenshot(path=folder/'bar.png')
 page.fill('#beats','2')
 page.tap('#barForm .primary')
 assert 'cut notes' in page.inner_text('#err')
 check()
 page.fill('#beats','5')
 page.fill('#barTempo','100')
 page.tap('#barForm .primary')
 assert page.evaluate('song.layout.starts.join()==="0,8,18,25,31" && song.tempos[1][0]===18')
 assert page.evaluate('song.tracks[0].bars[3][5][0]===7 && song.tracks[1].events[18][0][0]===36')
 assert page.evaluate('secondsAt(firstPass(sectionStep(2)))===7')
 page.tap('#undo')
 check()
 page.locator('.number').nth(1).tap()
 page.uncheck('#repeatHere')
 page.tap('#barForm .primary')
 assert page.evaluate('playbackOrder().join()==="0,1,2,3"')
 page.locator('.number').nth(1).tap()
 page.check('#repeatHere')
 page.select_option('#endingFrom','2')
 page.tap('#barForm .primary')
 check()
 page.tap('#add')
 assert page.evaluate('measures(song)===5&&meterAt(4)==="6/8"&&length()===33')
 page.tap('#undo')
 check()
 # Tempo changes inside a bar affect sustained notes and playback as well as export.
 assert page.evaluate("""()=>{
  song.tempos=[[1,60],[8,90]]
  plan=null
  const m=readMidi(exportMidi())
  const changes=m.tempos.map(x=>Math.round(x.bpm))
  return secondsAt(2)===.75 && stepsAt(.75)===2 &&
   changes.join()==="120,60,90,120,60" && Math.round(bpmAt(22))===60
 }""")
 # Render the click without any instruments, including the accented downbeat.
 assert page.evaluate("""async()=>{
  const sr=24000
  context=new OfflineAudioContext(1,sr,sr)
  output=context.createGain();output.connect(context.destination)
  playClick(.1,true);playClick(.5,false)
  const data=(await context.startRendering()).getChannelData(0)
  const energy=at=>data.subarray(at*sr,at*sr+1000).reduce((s,v)=>s+v*v,0)
  return energy(.1)>energy(.5)&&energy(.5)>.01&&!energy(.3)
 }""")
 assert not errors,errors
 br.close()
 print('Tempo, meter, endings, repeat jumps, MIDI round trip, click audio and rotation passed')
