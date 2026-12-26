"""Offline Guitar Pro import, layout and persistence checks. Optional GP_FIXTURES adds GP3 through GP6."""
from pathlib import Path
import os,subprocess
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
folder=base/'build'
folder.mkdir(exist_ok=True)
subprocess.run(['node','-e',r'''
const a=require('./web/vendor/alphaTab.min.js')
const score=a.importer.ScoreLoader.loadAlphaTex(String.raw`\title "Drop D test" \tempo 123 .
\track "Lead" \tuning E4 B3 G3 D3 A2 D2 :4 5.2 0.6 (7.4 9.3) 2.1 |
\track "Second" \capo 2 :4 4.1 3.2 2.3 1.4`)
require('fs').writeFileSync('build/drop.gp',new a.exporter.Gp7Exporter().export(score))
'''],cwd=base,check=True)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':720},is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 page.set_default_timeout(5000)
 page.set_default_navigation_timeout(30000)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.on('console',lambda m: print(m.type,m.text[:200]) if m.type=='error' else None)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Fretline.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 page.evaluate("document.fonts.ready")
 for w in [320,360,384,420,480,481,520,680,720,1360]:
  page.set_viewport_size({'width':w,'height':720})
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
  if w<=680:
   page.tap('#logo')
   assert page.evaluate('''[...document.querySelectorAll('.actions button')].every(b=>b.offsetHeight>=48 && b.getBoundingClientRect().top>=13 && b.scrollWidth<=b.clientWidth)'''),w
   page.tap('#closeMenu')
 page.set_viewport_size({'width':360,'height':720})
 page.screenshot(path=str(folder/'s23.png'))
 def load(path):
  page.tap('#logo')
  with page.expect_file_chooser() as picker:page.tap('#import')
  picker.value.set_files(path)
  page.wait_for_selector('#importTab,#retry')
  print(path.name,page.locator('#body').inner_text()[:230],flush=True)
  assert page.locator('#importTab').count() and page.is_enabled('#importTab')
 load(folder/'drop.gp')
 assert page.locator('#part option').count()==3
 page.select_option('#part','1')
 assert 'Capo 2' in page.inner_text('#midiInfo')
 page.select_option('#part','0')
 assert page.locator('#octave').is_hidden() and page.locator('#pitchLabel').is_hidden()
 page.screenshot(path=str(folder/'gp-preview.png'))
 page.tap('#importTab')
 page.reload()
 assert page.inner_text('#title')=='Drop D test'
 assert page.evaluate('song.bpm')==123
 assert page.evaluate('song.tuning[5]===38 && song.bars[0][1][0]===5 && song.bars[0][5][2]===0')
 assert page.locator('.cell span').count()==5
 page.tap('#play');page.wait_for_timeout(600)
 assert page.evaluate('playing && cursor>=2 && context.state==="running"')
 page.tap('#play');page.tap('#reset')
 page.tap('#editMode')
 page.tap('[data-string="1"][data-col="0"]');page.tap('[data-key="4"]')
 page.reload()
 assert page.evaluate('song.bars[0][1][0]===4')
 if 'GP_FIXTURES' in os.environ:
  fixtures=Path(os.environ['GP_FIXTURES'])
  load(fixtures/'accents.gp')
  page.tap('#importTab')
  assert page.locator('.cell span').count()>0
  for ext in ['gp3','gp4','gp5','gpx']:
   load(fixtures/('chords.gpx' if ext=='gpx' else 'old.'+ext))
   page.tap('#importTab')
   if ext!='gpx': assert page.evaluate('song.bars[0][1][0]===5 && song.bars[0][1][6]===10')
   else: assert page.locator('.cell span').count()>4
 page.set_input_files('#file',dict(name='broken.gp',mimeType='application/octet-stream',buffer=b'PK\x03\x04bad'))
 page.wait_for_selector('#retry')
 assert not errors,errors
 print('Guitar Pro and header checks passed')
 br.close()
