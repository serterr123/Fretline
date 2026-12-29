"""Generate an original GP file. Test repeats without duplicating editable bars."""
from pathlib import Path
import subprocess
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
folder=base/'build'
subprocess.run(['node','-e',r'''
const a=require('./web/vendor/alphaTab.min.js')
const sc=a.importer.ScoreLoader.loadAlphaTex(String.raw`\title "Motion" \tempo 120 .
\track "Lead" \instrument 30 :4 3.2{sl} 7.2 4.2{b (0 4 0)} 5.2 | 4.2 3.2 4.2 2.2 | 3.2 2.2 1.2 2.2
\track "Kit" \instrument percussion :8 36{tu 3} 38{tu 3} 42{tu 3} :4 36 38 42 | 36 38 42 36 | 36 38 42 36`)
sc.masterBars[0].isRepeatStart=true;sc.masterBars[1].repeatCount=2
require('fs').writeFileSync('build/motion.gp',new a.exporter.Gp7Exporter().export(sc))
'''],cwd=base,check=True)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':720},is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(7000)
 page.set_default_navigation_timeout(30000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Fretline.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 page.set_input_files('#file',folder/'motion.gp')
 page.wait_for_selector('#importTab')
 assert '1–2 ×2' in page.inner_text('#midiInfo')
 page.tap('#importTab')
 page.reload()
 assert page.evaluate('measures(song)===3 && playLength()*step()===10 && length()*step()===6')
 assert page.locator('.barHead .repeatLine').count()==0
 assert page.locator('.staff .repeatLine.openRepeat').count()==1
 assert page.locator('.staff .repeatLine.closeRepeat').all_text_contents()==['\u00d72']
 assert page.locator('.staff .repeatDot').count()==4
 assert page.evaluate('''()=>[...document.querySelectorAll('.repeatLine')].every(mark=>{
  const strings=mark.closest('.grid').querySelectorAll('.string'),r=mark.getBoundingClientRect()
  return Math.abs(strings[0].getBoundingClientRect().top-r.top)<1 &&
   Math.abs(strings[strings.length-1].getBoundingClientRect().bottom-r.bottom)<1
 })''')
 assert page.locator('.articulation').all_text_contents()==['↗7']
 assert page.locator('.pitchMark strong').inner_text()=='full'
 assert page.evaluate('''()=>{
  const values=[]
  const source={detune:{setValueCurveAtTime:pts=>values.push([...pts])}}
  for(const fx of Object.values(activeTrack().fx))applyExpression(source,0,.5,fx)
  return values[0].at(-1)===400 && Math.max(...values[1])===200 && values[1].at(-1)===0
 }''')
 assert page.evaluate('''()=>{
  const width=groups()*gridWidth()
  return [0,1,2,3,4].map(n=>writtenAt(n*width)/width).join()==="0,1,0,1,2" && firstPass(2*width)===4*width
 }''')
 page.locator('.pickTrack').last.tap()
 assert page.locator('.eventStep span').count()==14
 page.evaluate('seek.value=playLength()*0.4;seek.oninput()')
 assert page.evaluate('cursor===0 && elapsedStep===groups()*gridWidth()*2')
 page.tap('#play');page.wait_for_timeout(360);page.tap('#play')
 assert page.evaluate('scheduledStart===groups()*gridWidth()*2 && cursor<gridWidth()')
 page.tap('#reset')
 assert page.evaluate('cursor===0 && elapsedStep===0 && +seek.value===0')
 # Ties outlasting the recorded sample sustain until their written release.
 assert page.evaluate("""async()=>{
  const sr=32000
  context=new OfflineAudioContext(1,13*sr,sr)
  output=context.createGain();output.connect(context.destination)
  reverb=context.createGain()
  await loadPreset(30);connectTracks()
  const track=tracks()[0],ch=channels[0]
  if(!sampleNote(track,ch,52,0,12,95,0))return false
  const source=ch.voices[0].p
  if(!source.loop||source.loopStart<=0||source.loopEnd>source.buffer.duration)return false
  const data=(await context.startRendering()).getChannelData(0)
  const energy=at=>data.subarray(at*sr,at*sr+sr/4).reduce((s,v)=>s+v*v,0)
  return [1,4,8,11].every(t=>energy(t)>.01)&&energy(12.5)===0
 }""")
 assert not errors,errors
 print('Repeat map, triplets, pitch envelopes and second-pass transport passed')
 br.close()
