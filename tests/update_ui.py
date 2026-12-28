from pathlib import Path
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
url='https://appassets.androidplatform.net/Fretline.html'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 page.set_default_timeout(4000)
 page.set_default_navigation_timeout(30000)
 errors=[];clicked=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 def serve(r):
  if r.request.url==url:
   return r.fulfill(path=base/'build/Fretline.html',content_type='text/html')
  clicked.append(r.request.url)
  r.fulfill(status=204)
 page.route('**/*',serve)
 page.goto(url)
 page.click('#logo');page.click('#library')
 assert page.locator('#modal .appUpdates').count()==0
 page.tap('#close');page.tap('#logo')
 page.tap('#appTab')
 page.wait_for_selector('.appUpdates')
 page.screenshot(path=str(base/'build/updates.png'))
 page.tap('.appUpdates')
 page.wait_for_timeout(300)
 assert clicked==['https://appassets.androidplatform.net/updates'],clicked
 assert not errors,errors
 print('Android-origin settings link passed')
 br.close()
