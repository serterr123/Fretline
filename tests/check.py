from pathlib import Path
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
import http.server, functools,threading
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(base/'build')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%s/Fretline.html'%server.server_port
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 for w,h in [(1360,960),(390,844)]:
  p=br.new_page(viewport={'width':w,'height':h},has_touch=w<500,is_mobile=w<500)
  p.add_init_script(editor_session)
  p.set_default_timeout(3000)
  errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.goto(url);p.wait_for_timeout(300)
  p.screenshot(path=str(base/f'build/page{w}.png'),full_page=True)
  print(p.title(),p.locator('.grid').count(),p.locator('.line').count())
  p.click('#play');p.wait_for_timeout(800);print(p.evaluate('[context.state,cursor,playing]'))
  p.click('#play');p.click('#reset')
  p.click('#editMode')
  p.click('[data-bar="0"] [data-string="3"][data-col="4"]')
  p.screenshot(path=str(base/f'build/pad{w}.png'))
  p.click('[data-key="7"]')
  p.click('#logo');p.click('#new');p.fill('#name','Test');p.click('#form button')
  p.click('#editMode')
  p.click('.cell >> nth=1');p.click('[data-key="more"]');p.click('[data-key="21"]')
  p.click('#play')
  assert p.evaluate('scheduledStart===0')
  p.wait_for_timeout(500)
  assert p.evaluate('playing && cursor>=1')
  p.click('#play')
  p.reload();assert p.locator('.cell >> nth=1').inner_text()=='21'
  p.click('#editMode')
  p.click('#add');assert p.locator('.grid').count()==2
  p.click('#undo');assert p.locator('.grid').count()==1
  p.click('#logo');p.click('#library');p.locator('#list .item').nth(1).locator('button').first.click()
  assert p.locator('.grid').count()==8
  p.click('#logo');p.click('#new');p.fill('#name','Test paste')
  p.fill('#paste','e|----3----5--|\nB|----0-------|\nG|------------|\nD|------------|\nA|------------|\nE|----0-------|')
  p.click('#form button')
  assert p.locator('.grid').count()==1
  p.click('#edgeHandle');p.click('#faster')
  assert p.inner_text('#rate').startswith('97')
  p.click('#done')
  p.click('#play');p.wait_for_timeout(550)
  render=p.evaluate("""async()=>{
    const oc = new OfflineAudioContext(1,44100,44100)
    const p = oc.createBufferSource()
    p.buffer=sound(5,0);p.connect(oc.destination);p.start()
    const signal=(await oc.startRendering()).getChannelData(0)
    return Math.sqrt(signal.reduce((s,x)=>s+x*x,0)/signal.length)
  }""")
  assert render>.01 and render<1, render
  p.wait_for_timeout(2300)
  assert p.evaluate('!playing && cursor===0')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors,errors
  print('passed at',w,'audio RMS',render)
  p.close()
 br.close()

server.shutdown()
