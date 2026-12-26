"""Section editing, import, repeat-aware seek and touch layout. Run tests/midi.js first."""
from pathlib import Path
import subprocess
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
folder=base/'build'
subprocess.run(['node','-e',r'''
const a=require('./web/vendor/alphaTab.min.js')
const sc=a.importer.ScoreLoader.loadAlphaTex(String.raw`\title "Sections study" \tempo 120 .
\track "Lead" \instrument 30 :4 3.2 7.2 4.2 5.2 | 4.2 3.2 4.2 2.2 | 3.2 2.2 1.2 2.2
\track "Kit" \instrument percussion :4 36 38 42 36 | 36 38 42 36 | 36 38 42 36`)
sc.masterBars[0].isRepeatStart=true;sc.masterBars[1].repeatCount=2
for(const [i,name] of ['Verse','Chorus','Verse'].entries()){
 const section=new a.model.Section()
 section.text=name
 sc.masterBars[i].section=section
}
require('fs').writeFileSync('build/sections.gp',new a.exporter.Gp7Exporter().export(sc))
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
 page.set_input_files('#file',folder/'sections.gp')
 page.wait_for_selector('#importTab')
 assert '3 sections' in page.inner_text('#midiInfo')
 page.tap('#importTab')
 page.reload()
 def here():return page.inner_text('#sectionName')
 assert page.locator('.sectionMark').all_text_contents()==['Verse','Chorus','Verse']
 page.tap('#sectionMenu')
 assert page.locator('[data-go="2"] time').inner_text()=='0:08'
 page.tap('[data-go="2"]')
 assert page.evaluate('cursor===16&&elapsedStep===32') and here()=='Verse'
 page.tap('#sectionMenu');page.tap('[data-go="1"]')
 assert here()=='Chorus' and page.inner_text('#sectionBar')=='2'
 page.locator('.pickTrack').last.tap()
 assert here()=='Chorus' and page.locator('.sectionMark').count()==3
 page.evaluate('jump(15)')
 page.tap('#play')
 page.wait_for_function('elapsedStep>=16&&elapsedStep<24')
 assert here()=='Verse' and page.inner_text('#sectionBar')=='1'
 page.tap('#sectionMenu')
 assert page.evaluate('playing')
 page.tap('[data-go="2"]')
 page.wait_for_function('playing&&scheduledStart===32')
 page.tap('#play')
 page.locator('.pickTrack').first.tap()
 page.tap('#reset')
 page.tap('#editMode')
 page.locator('.sectionMark').first.tap()
 page.fill('#sectionText','<Intro> & riff')
 page.tap('#sectionForm .primary')
 assert here()=='<Intro> & riff' and page.locator('.sectionMark intro').count()==0
 page.locator('.sectionMark').nth(1).tap();page.tap('#removeSection')
 assert page.evaluate('song.sections[1]===undefined')
 page.tap('#undo')
 assert page.evaluate('song.sections[1]==="Chorus"')
 page.evaluate("delete song.sections[1];delete song.sections[2];song.tracks[0].bars[0][1][0]=11;save()")
 page.reload()
 page.tap('#editMode');page.tap('#sectionMenu')
 with page.expect_file_chooser() as picker:page.tap('#loadSections')
 picker.value.set_files(folder/'sections.gp')
 page.wait_for_selector('#mergeSections')
 assert page.locator('.sectionImport').count()==2
 page.tap('#mergeSections')
 assert page.evaluate('song.sections[0]==="<Intro> & riff"&&song.sections[1]==="Chorus"&&song.tracks[0].bars[0][1][0]===11')
 page.tap('#undo')
 assert page.evaluate('!song.sections[1]&&song.tracks[0].bars[0][1][0]===11')
 page.tap('#sectionMenu')
 page.set_input_files('#sectionFile',folder/'markers.mid')
 page.tap('#mergeSections')
 page.reload()
 assert page.locator('.sectionMark').all_text_contents()==['<Intro> & riff','Chorus','Verse']
 page.tap('#logo');page.tap('#new');page.fill('#name','Fresh tab');page.tap('#form button')
 assert here()=='Sections' and not page.locator('.sectionMark').count()
 page.tap('#editMode')
 page.tap('#add');page.wait_for_timeout(400)
 page.locator('.sectionMark').first.tap()
 page.locator('#sectionPresets button',has_text='Chorus').last.tap()
 page.tap('#sectionForm .primary')
 assert here()=='Chorus'
 page.tap('#sectionMenu');page.tap('#markHere')
 page.fill('#sectionText','New Verse');page.fill('#startBar','1')
 page.tap('#sectionForm .primary')
 assert 'already' in page.inner_text('#err')
 page.fill('#startBar','2');page.tap('#sectionForm .primary')
 assert here()=='New Verse'
 page.tap('#viewMode')
 assert page.locator('.sectionMark').count()==2
 page.reload()
 assert here()=='New Verse' and page.evaluate('cursor===8')
 for width in [320,360,412,760]:
  page.set_viewport_size(dict(width=width,height=680))
  page.tap('#sectionMenu')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && modal.scrollWidth<=modal.clientWidth')
  page.tap('#close')
 assert not errors,errors
 print('GP and MIDI markers, name editing, safe merge, undo, playback and repeat jumps passed')
 br.close()
