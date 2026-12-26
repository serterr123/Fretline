"""Run after python3 build.py and node tests/midi.js."""
from pathlib import Path
import subprocess
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
folder=base/'build'
subprocess.run(['node','-e',r'''
const a=require('./web/vendor/alphaTab.min.js')
const parts=[
 ['Lead guitar','27',':4 0.6 3.6 0.4 3.4'],
 ['Bass','33 \\tuning G2 D2 A1 E1',':4 0.4 3.4 0.3 3.3'],
 ['Drums','percussion',':8 36 42 38 42 36 42 38 46'],
 ['Keys','0 \\tuning piano',':4 C4 D4 E4 F4']
]
const text=parts.map(([name,inst,bar],j)=>'\\track "'+name+'" \\instrument '+inst+' '+
 Array.from({length:8},(_,i)=>i===j+1?':1 r':bar).join(' | ')).join('\n')
const score=a.importer.ScoreLoader.loadAlphaTex('\\title "Late Checkout" \\tempo 110 .\n'+text)
require('fs').writeFileSync('build/band.gp',new a.exporter.Gp7Exporter().export(score))
'''],cwd=base,check=True)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':720},is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 page.set_default_timeout(4500)
 page.set_default_navigation_timeout(30000)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Fretline.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 def load(path):
  page.set_input_files('#file',folder/path)
  page.wait_for_selector('#importTab,#retry')
  print(page.inner_text('#body'),flush=True)
  page.tap('#importTab')
 load('band.gp')
 assert page.locator('.trackRow').count()==4
 assert page.evaluate('song.tracks[1].tuning.length===4 && song.tracks[2].percussion && song.tracks[2].events[0][0][0]===36')
 assert page.locator('.overview').first.locator('.hit').count()==7
 for w,h in [(320,640),(1280,870),(740,360),(360,720)]:
  page.set_viewport_size({'width':w,'height':h})
  page.wait_for_timeout(180)
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && trackList.scrollWidth<=trackList.clientWidth')
  page.screenshot(path=str(folder/f'mix-{w}.png'))
 assert page.evaluate('document.querySelector("#mixer").offsetHeight<=165 && document.querySelector(".player").offsetHeight<=60')
 page.tap('#logo')
 page.screenshot(path=str(folder/'menu-360.png'))
 assert not page.locator('#tone').count()
 page.tap('#closeMenu')
 assert page.locator('.trackOptions').first.is_hidden()
 page.tap('#editMode')
 page.locator('.trackOptions').first.tap()
 page.select_option('#tone','30')
 page.tap('#trackForm .primary')
 page.tap('#viewMode')
 page.tap('#play')
 page.wait_for_function('playing && channels.length===4')
 assert page.evaluate('programOf(activeTrack())===30 && tracks().every(t=>!!presets.get(programOf(t)).buffer)')
 page.wait_for_timeout(170)
 assert page.evaluate('playing && channels.length===4 && channels.every(c=>c.sources.size>0)')
 page.evaluate('''window.meters=channels.map(ch=>{const meter=context.createAnalyser();ch.bus.connect(meter);return meter})''')
 def levels():
  page.wait_for_timeout(170)
  return page.evaluate('meters.map(m=>{const a=new Float32Array(m.fftSize);m.getFloatTimeDomainData(a);return Math.max(...a.map(Math.abs))})')
 assert max(levels())>.001
 page.locator('.solo').nth(1).tap()
 v=levels()
 print('solo levels',v,flush=True)
 assert v[1]>.0001 and max(v[0],v[2],v[3])<.00001
 page.locator('.solo').nth(0).tap()
 page.wait_for_timeout(120)
 assert page.evaluate('channels[0].bus.gain.value>.8 && channels[1].bus.gain.value>.8 && channels[2].bus.gain.value<.0001')
 start=page.evaluate('origin')
 page.locator('.pickTrack').nth(1).tap()
 assert page.evaluate('origin===%s && playing && cursor>0'%start)
 assert page.locator('.strings').first.locator('span').count()==4
 page.locator('.mute').nth(1).tap()
 page.wait_for_timeout(120)
 assert page.evaluate('!song.tracks[1].solo && channels[1].bus.gain.value<.0001')
 page.screenshot(path=str(folder/'mix-solo.png'))
 page.tap('#clearMix')
 page.locator('.pickTrack').nth(2).tap()
 assert page.locator('.eventStep span').first.inner_text()=='Kick'
 page.tap('#play')
 page.locator('.mute').nth(2).tap()
 page.locator('.trackRow input').first.fill('42')
 page.locator('.trackRow input').first.dispatch_event('change')
 page.reload()
 assert page.evaluate('song.selected===2 && song.tracks[2].mute && song.tracks[0].volume===42')
 page.locator('.pickTrack').nth(1).tap()
 page.tap('#editMode')
 page.locator('.cell').first.tap()
 page.tap('[data-key="4"]')
 page.reload()
 assert page.evaluate('song.tracks[1].bars[0][0][0]===4')
 page.locator('.overview').first.tap()
 assert page.evaluate('cursor>0')
 page.tap('#toggleMix')
 assert page.locator('#trackList').is_hidden()
 page.tap('#toggleMix')
 load('Fretline-demo.mid')
 assert page.locator('.trackRow').count()==3
 assert page.evaluate('activeTrack().bars[0][5][0]===0 && song.tracks[0].events[0][0][0]===35')
 page.tap('#play')
 page.wait_for_timeout(100)
 assert page.evaluate('playing && channels.length===3')
 page.tap('#play')
 page.locator('.pickTrack').nth(0).tap()
 assert page.evaluate('activeTrack().tuning.length===4 && activeTrack().bars[0][2][0]===2')
 assert page.locator('.eventStep').count()==0
 page.locator('.pickTrack').nth(2).tap()
 assert page.locator('.eventStep span').first.inner_text()=='Kick'
 assert not errors,errors
 print('Multitrack mixer, transport, editing and persistence passed')
 br.close()
