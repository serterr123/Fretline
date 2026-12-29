"""Check pitch techniques on imported and user-entered notes in a phone viewport."""
from pathlib import Path
from pad_tools import tap_tool
import subprocess
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright

base=Path(__file__).resolve().parents[1]
folder=base/'build'
subprocess.run(['node','-e',r'''
const a=require('./web/vendor/alphaTab.min.js')
const sc=a.importer.ScoreLoader.loadAlphaTex(String.raw`\title "Motion study" \tempo 120 .
\track "Lead" \instrument 30 :4 3.2 7.2 4.2 5.2 | 4.2 3.2 4.2{b (0 4 0)} 2.2`)
const notes=sc.tracks[0].staves[0].bars.flatMap(b=>b.voices[0].beats.flatMap(b=>b.notes))
notes[0].slideOutType=2
notes[2].slideInType=1
notes[3].slideOutType=4
notes[4].vibrato=2
notes[5].vibrato=1
for(const [x,y] of [[0,0],[30,-4],[60,0]])notes[7].beat.addWhammyBarPoint(new a.model.BendPoint(x,y))
require('fs').writeFileSync('build/expression.gp',new a.exporter.Gp7Exporter().export(sc))
'''],cwd=base,check=True)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':750},is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(7000)
 page.set_default_navigation_timeout(30000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Fretline.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 page.set_input_files('#file',folder/'expression.gp')
 page.tap('#importTab')
 page.reload()
 def cell(c,b=0):return page.locator(f'[data-bar="{b}"] [data-string="1"][data-col="{c}"]')
 def key(k):tap_tool(page,k)
 def fit():
  assert page.evaluate('pad.scrollWidth<=pad.clientWidth&&pad.getBoundingClientRect().bottom<=innerHeight')
  assert page.evaluate('Array.from(pad.querySelectorAll("button")).every(b=>b.scrollWidth<=b.clientWidth)')
 def pitch(c,b=0):
  return page.evaluate("""([c,b])=>{
   const tr=activeTrack(),s=1
   const fx=resolveSlide(tr,b,c,s,tr.bars[b][s][c],tr.fx[noteId(b,c,s)])
   let pts
   applyExpression({detune:{setValueCurveAtTime:p=>pts=p}},0,.19,fx)
   return [pts[0],Math.round(pts[pts.length>>1]),pts.at(-1),Math.round(Math.max(...pts))]
  }""",[c,b])
 assert page.locator('.slideLink').count()==1
 assert page.locator('.legato.outgoing').count()==1
 assert page.locator('.glide.from').count()==page.locator('.glide.to').count()==1
 assert page.locator('.wave').count()==2
 assert cell(0,1).locator('.wideWave').count()==1
 assert cell(2,1).locator('.wave:not(.wideWave)').count()==1
 assert cell(4,1).locator('.pitchMark strong').inner_text()=='full'
 assert cell(4,1).locator('.pitchTip.up').count()==cell(4,1).locator('.pitchTip.down').count()==1
 assert cell(6,1).locator('.pitchTip').first.get_attribute('class')=='pitchTip down'
 assert pitch(6,1)==[0,-200,0,0]
 assert 'Legato slide' in cell(0).get_attribute('aria-label')
 assert pitch(0)[-1]==400 and pitch(4)[0]==-300 and pitch(6)[2]==-300
 assert pitch(0,1)[-1]>70 and 20<pitch(2,1)[-1]<=30
 page.tap('#editMode')
 cell(4,1).tap();key('bend')
 assert page.locator('[data-key="custom"]').get_attribute('aria-pressed')=='true'
 key('applyPitch')
 assert pitch(4,1)==[0,200,0,200]
 page.tap('#logo');page.tap('#new');page.fill('#name','Slide & bend study');page.tap('#form button')
 page.tap('#editMode')
 page.tap('#add');page.wait_for_timeout(500)
 cell(0,1).tap();key(8)
 cell(7).tap();key('slide');fit()
 assert 'fret 8' in page.inner_text('.outgoing')
 key('shift');key('applyPitch');key(3)
 assert pitch(7)[-1]==500 and pitch(7)[1]>120
 cell(0,1).tap();key(1)
 assert pitch(7)[2]==-200 and '↘1' in cell(7).inner_text()
 page.tap('#undo')
 assert pitch(7)[2]==500
 cell(7).tap();key('slide');key('legato')
 page.screenshot(path=str(folder/'slide-panel.png'))
 key('applyPitch')
 cell(0).tap();key('bend');key('return');key('200');fit()
 page.screenshot(path=str(folder/'bend-panel.png'))
 key('applyPitch');key(5)
 page.reload()
 assert pitch(0)==[0,200,0,200]
 page.tap('#editMode')
 for shape,expected in [('rise',[0,100]),('pre',[100,100]),('release',[100,0])]:
  cell(0).tap();key('bend');key(shape);key('100');key('applyPitch')
  assert pitch(0)[:3:2]==expected
 cell(0).tap();key('bend');key('removePitch')
 assert not cell(0).locator('.pitchMark').count()
 cell(0).tap();key('vibrato')
 assert pitch(0)[-1]<=30
 cell(0).tap();key('wide')
 assert pitch(0)[-1]>70
 cell(0).tap();key('wide')
 cell(0).tap();key('tremolo');key('arm');key('dip');key('100');key('applyPitch')
 assert pitch(0)==[0,-100,0,0]
 cell(0).tap();key('tremolo');key('arm');key('dive');key('applyPitch')
 assert pitch(0)[2]==-100
 cell(0).tap();key('tremolo');key('arm');key('removePitch')
 cell(0).tap();key('tremolo');key('rate16');key('applyRepeat')
 assert page.evaluate("""()=>{
  const orig=pluck,hits=[]
  pluck=(s,f,t)=>hits.push(f)
  try{playStep(song,{},0,0)}finally{pluck=orig}
  return hits.join()==='5,5,5,5'
 }""")
 cell(7).tap();key('slide');key('removePitch')
 assert not page.locator('.glide').count()
 for w,h in [(320,620),(740,360)]:
  page.set_viewport_size(dict(width=w,height=h))
  for action in ['bend','slide']:
   cell(0).tap();key(action);fit();key('back');key('close')
 assert not errors,errors
 print('Slide targets across bars, bend presets, vibrato depths, imports and tremolo passed')
 br.close()
