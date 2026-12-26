"""Use touch input on a long sheet, then edit the same saved notes."""
from pathlib import Path
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright

folder=Path(__file__).resolve().parents[1]/'build'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':750},is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(6000)
 page.set_default_navigation_timeout(30000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Fretline.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 page.evaluate("""()=>{
  song.name='Bend study'
  song.bars=Array.from({length:12},()=>blank())
  song.fx={}
  function put(b,c,s,f,fx){
   song.bars[b][s][c]=f
   if(fx)song.fx[noteId(b,c,s)]=fx
  }
  put(0,0,2,7)
  put(0,1,1,8,{bend:bendCurve('rise',200)})
  put(0,4,1,10,{bend:bendCurve('return',100)})
  put(0,7,2,7)
  put(1,0,0,12,{bend:bendCurve('pre',100)})
  put(1,3,0,12,{bend:bendCurve('release',200)})
  put(1,5,1,10,{vibrato:true})
  put(1,7,1,8,{vibrato:'wide'})
  for(let c=0;c<8;c++)put(2,c,1,c+5,{bend:bendCurve(c%2?'return':'rise',100)})
  save()
 }""")
 page.reload()
 def viewing():
  assert page.locator('#viewMode').get_attribute('aria-pressed')=='true'
  assert page.locator('.trackOptions').first.is_hidden()
  assert page.is_hidden('#add') and page.is_hidden('#undo') and page.is_hidden('#pad')
 def tap_fret():
  box=page.locator('[data-bar="0"] [data-string="1"][data-col="1"]').bounding_box()
  page.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2)
 viewing()
 assert page.locator('.pitchMark').count()==12
 assert page.locator('.pitchMark.compact').count()==8
 assert page.locator('.pitchMark path').first.get_attribute('d').count('C')==1
 assert page.locator('.pitchMark path').nth(1).get_attribute('d').count('C')==2
 assert page.locator('.pitchMark').nth(2).locator('[stroke-dasharray]').count()==1
 page.screenshot(path=str(folder/'view.png'))
 tap_fret()
 assert page.evaluate('cursor===1 && selection===null && pad.hidden')
 # Swipe from inside a fret without opening the number pad.
 cdp=page.context.new_cdp_session(page)
 for i in range(13):
  cdp.send('Input.dispatchTouchEvent',{'type':'touchMove' if i else 'touchStart','touchPoints':[{'x':92,'y':490-i*22}]})
  page.wait_for_timeout(24)
 cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
 page.wait_for_timeout(750)
 assert page.evaluate('scrollY>120&&cursor===1&&pad.hidden')
 page.evaluate('window.scrollTo(0,0)')
 page.tap('#editMode')
 page.locator('.pitchMark').first.tap()
 assert page.locator('#pad').is_visible()
 page.tap('[data-key="9"]')
 assert page.evaluate('song.bars[0][1][1]===9')
 tap_fret();page.tap('[data-key="range"]')
 assert page.is_visible('#rangeHint')
 page.tap('#viewMode')
 viewing()
 assert page.is_hidden('#rangeHint')
 page.keyboard.press('Control+z')
 assert page.evaluate('song.bars[0][1][1]===9')
 page.tap('#editMode')
 page.tap('#undo')
 assert page.evaluate('song.bars[0][1][1]===8')
 page.reload()
 viewing()
 page.tap('#play')
 page.wait_for_function('playing&&cursor>0')
 tap_fret()
 assert page.evaluate('playing&&pad.hidden')
 page.tap('#play')
 for w,h in [(320,640),(360,750),(760,360)]:
  page.set_viewport_size(dict(width=w,height=h))
  for zoom in [40,100,150]:
   page.evaluate('z=>setSheetZoom(z)',zoom)
   assert page.evaluate("""()=>{
    const rect=n=>n.getBoundingClientRect()
    return document.documentElement.scrollWidth<=innerWidth &&
     rect(document.querySelector('#editMode')).right<=innerWidth &&
     [...score.querySelectorAll('.bar')].every(bar=>
      [...bar.querySelectorAll('.string')].every((line,s)=>{
       const cell=rect(bar.querySelector('[data-string="'+s+'"]'))
       return Math.abs(rect(line).top-cell.top-cell.height/2)<1.5
      }))
   }"""),(w,h,zoom)
 assert not errors,errors
 print('Read-only swipes, bend arrows, edit switching, range cancellation, undo and zoom passed')
 br.close()
