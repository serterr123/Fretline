"""Run node tests/midi.js and python3 build.py before this test."""
import functools,http.server,threading,os
from pathlib import Path
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
folder=base/'build'
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(folder)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%s/Fretline.html'%server.server_port
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 for w,h in [(1350,930),(390,844),(320,620)]:
  ctx=br.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500)
  p=ctx.new_page()
  p.add_init_script(editor_session)
  p.set_default_timeout(4000)
  p.set_default_navigation_timeout(30000)
  errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  if os.environ.get('PREVIOUS'):
   p.route(url,lambda r:r.fulfill(path=os.environ['PREVIOUS'],content_type='text/html'))
   p.goto(url)
   if p.locator('#logo').count():p.click('#logo')
   p.click('#new');p.fill('#name','Previously saved');p.click('#form button')
   if p.locator('#editMode').count():p.click('#editMode')
   p.click('.cell >> nth=1');p.click('[data-key="4"]')
   p.unroute(url)
  p.goto(url)
  if os.environ.get('PREVIOUS'):
   assert p.inner_text('#title')=='Previously saved'
   assert p.locator('.cell').nth(1).inner_text()=='4'
  p.click('#logo');p.wait_for_selector('#import')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  with p.expect_file_chooser() as picker:p.click('#import')
  picker.value.set_files(folder/'Fretline-demo.mid')
  p.wait_for_selector('#importTab')
  p.screenshot(path=str(folder/f'MIDI-{w}.png'))
  assert '3 tracks' in p.inner_text('#midiInfo')
  p.select_option('#part','0')
  assert '22 notes' in p.inner_text('#midiInfo')
  p.select_option('#part','1')
  assert p.is_disabled('#importTab')
  p.select_option('#octave','12')
  assert p.is_enabled('#importTab')
  p.select_option('#part','0');p.select_option('#octave','0')
  p.fill('#midiTitle','Guitar lead');p.click('#importTab')
  assert p.inner_text('#title')=='Guitar lead'
  assert p.evaluate('song.bpm')==100
  assert p.inner_text('#counts')=='3 bars'
  assert p.locator('.cell span').count()==22
  p.click('#play');p.wait_for_timeout(740)
  assert p.evaluate('playing && cursor>=2 && context.state==="running"')
  p.click('#play');p.click('#reset')
  p.click('#editMode')
  before=p.evaluate('song.dynamics[5]')
  assert before and before[0]>0
  p.click('.cell >> nth=40');p.click('[data-key="2"]')
  p.reload()
  assert p.inner_text('#title')=='Guitar lead'
  assert p.locator('.cell').nth(40).inner_text()=='2'
  # A pitch correction must not create a gap in a complete measure.
  assert p.evaluate('song.dynamics[5]')==before
  p.click('#editMode')
  p.click('.cell >> nth=40');p.click('[data-key="erase"]')
  assert p.evaluate('song.dynamics[5]===undefined')
  p.click('#undo')
  assert p.evaluate('song.dynamics[5]')==before
  p.set_input_files('#file',folder/'short.midi')
  p.click('#importTab')
  assert p.locator('.grid').count()==2
  assert p.inner_text('#counts')=='1 bar'
  p.click('#editMode')
  p.click('#add')
  assert p.inner_text('#counts')=='2 bars'
  p.click('#undo');assert p.inner_text('#counts')=='1 bar'
  p.set_input_files('#file',dict(name='broken.mid',mimeType='audio/midi',buffer=b'bad data'))
  p.wait_for_selector('#retry')
  assert 'Standard MIDI' in p.inner_text('#err')
  p.click('#close');p.click('#logo');p.click('#library')
  if os.environ.get('PREVIOUS'):
   p.get_by_text('Previously saved').click()
   assert p.locator('.cell').nth(1).inner_text()=='4'
  assert not errors,errors
  print('MIDI import and playback passed',w,flush=True)
  ctx.close()
 br.close()
server.shutdown()
