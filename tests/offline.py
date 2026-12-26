"""Simulate installation, disconnection, editing and a cold offline launch."""
from pathlib import Path
import http.server,functools,threading
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]/'build'
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(base)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%s/'%server.server_port
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 ctx=br.new_context(viewport=dict(width=360,height=750),has_touch=True,is_mobile=True)
 p=ctx.new_page()
 p.on('pageerror',lambda e: print(str(e)))
 p.goto(url);p.tap('#resumeTab');p.tap('#tourSkip')
 p.wait_for_function('navigator.serviceWorker.controller && $("#offlineState").textContent.startsWith("Ready")',timeout=20000)
 print(p.evaluate('caches.keys()'))
 assert p.evaluate("caches.keys().then(async names=>(await (await caches.open(names.find(n=>n.includes('audio')))).keys()).length)")>=129
 p.tap('#logo');p.screenshot(path=base/'install20.png');p.tap('#closeMenu')
 p.tap('#editMode');p.tap('.cell >> nth=1');p.tap('[data-key="4"]')
 p.close();ctx.set_offline(True)
 p=ctx.new_page();p.goto(url);p.tap('#resumeTab')
 assert p.locator('.cell').nth(1).inner_text()=='4'
 p.tap('#play')
 p.wait_for_function('playing&&cursor>0&&[25,33,128].every(id=>presets.get(id)?.buffer)')
 p.tap('#play')
 assert p.evaluate('async()=>{await loadPreset(30);return !!presets.get(30).buffer}')
 assert p.evaluate('readMidi(exportMidi()).parts.length===3')
 print('Cold offline launch, saved edit, playback, new instrument and export passed')
 br.close()
server.shutdown()
