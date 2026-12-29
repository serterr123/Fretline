"""Exercise both grips with Android-style touch events, including rotation."""
from pathlib import Path
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
folder=Path(__file__).resolve().parents[1]/'build'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':750},is_mobile=True,has_touch=True,device_scale_factor=1)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(12000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Android.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 page.evaluate("window.ticks=0;window.FretlineFiles={drawerTick(){window.ticks++}}")
 cdp=page.context.new_cdp_session(page)
 def drag(x,y,dx,dy):
  for i in range(9):
   # Pace the swipe so Chrome doesn't treat it as a fling and swallow the next tap.
   page.wait_for_timeout(17)
   cdp.send('Input.dispatchTouchEvent',dict(type='touchMove' if i else 'touchStart',touchPoints=[dict(x=x+i*dx/8,y=y+i*dy/8)]))
  page.wait_for_timeout(17)
  cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  page.wait_for_timeout(650)
 drag(6,270,2,-105)
 assert page.evaluate('!playback.open&&scrollY>0')
 drag(6,270,24,0)
 assert page.evaluate('!playback.open&&ticks===0')
 drag(6,270,194,3)
 assert page.evaluate('ticks===1')
 assert page.evaluate('playback.open&&document.querySelector(".edgeCard").getBoundingClientRect().left>0')
 page.tap('#sidePlay')
 page.wait_for_function('playing&&channels.length')
 page.evaluate('window.startedAt=origin')
 drag(230,page.locator('.edgeCard').bounding_box()['y']+30,-155,0)
 assert page.evaluate('!playback.open&&playing&&ticks===2')
 drag(6,270,194,3)
 assert page.evaluate('playback.open&&ticks===3&&playing&&channels.length&&origin===startedAt')
 page.tap('#faster')
 assert page.evaluate('playing&&song.bpm===97')
 page.tap('#originalSpeed')
 page.tap('#sidePlay')
 assert page.evaluate('!playing&&song.bpm===96')
 page.tap('[data-drawer=practiceTools]')
 page.tap('#followPlay')
 page.tap('[data-drawer=songTools]')
 page.tap('#clickOn')
 page.tap('[data-bars="2"]')
 card=page.locator('.edgeCard').bounding_box()
 drag(230,card['y']+30,-155,0)
 assert page.evaluate('!playback.open')
 page.tap('#edgeHandle')
 page.keyboard.press('Escape')
 page.wait_for_function('!playback.open')
 page.tap('#edgeHandle')
 page.touchscreen.tap(345,370)
 page.wait_for_function('!playback.open')
 assert page.evaluate('ticks===6')
 page.evaluate("""()=>{
  const bars=song.bars
  song=library.songs[0]={name:'Ensemble',bpm:100,tracks:Array.from({length:7},(_,i)=>({name:'Track '+i,bars,volume:85})),blocks:bars.length,columns:8,div:2,groups:1,selected:0,mixOpen:true}
  save();draw()
 }""")
 def resize(dy,expected):
  box=page.locator('#mixResize').bounding_box()
  drag(box['x']+box['width']/2,box['y']+box['height']/2,0,dy)
  actual=page.locator('#mixResize').get_attribute('aria-valuenow')
  assert int(actual)==expected,(actual,expected,errors)
 grip=page.locator('#mixResize')
 box=grip.bounding_box()
 assert box['width']>=128 and box['height']>=44
 page.screenshot(path=folder/'mixer041.png')
 # Near-edge grabs, short pulls and taps should all work.
 drag(box['x']+8,box['y']+12,0,-12)
 assert grip.get_attribute('aria-valuenow')=='4'
 box=grip.bounding_box()
 drag(box['x']+box['width']-8,box['y']+32,0,12)
 assert grip.get_attribute('aria-valuenow')=='3'
 grip.tap()
 assert page.is_hidden('#trackList')
 grip.tap()
 assert page.evaluate('ticks===10')
 assert page.is_visible('#trackList')
 resize(-68,5)
 page.reload()
 assert page.evaluate('practice.click&&!practice.follow&&practice.bars===2&&$("#trackList").offsetHeight===170')
 resize(102,2)
 resize(68,0)
 resize(-102,3)
 page.set_viewport_size(dict(width=780,height=338))
 page.wait_for_function('lastLayout===3')
 resize(-72,2)
 drag(6,121,175,3)
 page.wait_for_function('playback.open&&document.querySelector(".edgeCard").getBoundingClientRect().left>=6.9')
 page.tap('#done')
 page.wait_for_function('!playback.open')
 page.set_viewport_size(dict(width=360,height=750))
 page.wait_for_function('$("#trackList").offsetHeight===102')
 page.set_viewport_size(dict(width=780,height=338))
 page.wait_for_function('$("#trackList").offsetHeight===72')
 assert not errors,errors
 print('Edge gestures, playback, mixer resizing, collapse and rotation passed')
 br.close()
