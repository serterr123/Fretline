"""Touch workflows for notation, clipboard, A–B practice and .gp round trips."""
from pathlib import Path
from pad_tools import tap_tool
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
folder=Path(__file__).resolve().parents[1]/'build'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 p=br.new_page(viewport=dict(width=360,height=750),is_mobile=True,has_touch=True)
 p.add_init_script(editor_session)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.set_default_timeout(6500)
 url='https://appassets.androidplatform.net/Fretline.html'
 p.route('**/*',lambda r:r.fulfill(path=folder/'Android.html',content_type='text/html') if r.request.url==url else r.abort())
 p.add_init_script('window.FretlineFiles={connected:()=>false,saveGP:(name,data)=>window.gpSaved={name,data}}')
 p.goto(url)
 tap=p.tap
 def key(k):tap_tool(p,k)
 def op(k):tap(f'[data-op="{k}"]')
 def cell(b,c,s=5):return f'[data-bar="{b}"] [data-string="{s}"][data-col="{c}"]'
 def shot(name):p.screenshot(path=folder/(name+'.png'))
 cdp=p.context.new_cdp_session(p)
 def hold(selector):
  box=p.locator(selector).bounding_box()
  x,y=box['x']+box['width']/2,box['y']+box['height']/2
  cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
  p.wait_for_timeout(550)
  cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  assert p.is_visible('#selectionBar'),errors
 tap('#logo');tap('#new');p.fill('#name','Rhythm lab');tap('#form button')
 tap('#editMode')
 tap(cell(0,0));key('len4');key('3')
 tap(cell(0,2));key('tie')
 assert p.evaluate('song.fx[17].tied&&song.bars[0][5][2]===3'),errors
 assert p.evaluate("readMidi(exportMidi()).parts[0].notes.length===1 && readMidi(exportMidi()).parts[0].notes[0].end===1440")
 tap(cell(0,3));key('rest')
 tap(cell(0,4));key('fill')
 assert not p.locator('.incomplete').count()
 assert p.locator('.restMark').count()==2
 shot('rhythm16')
 tap('#undo');assert p.locator('.incomplete').count()==1
 tap('.shortfall')
 assert not p.locator('.incomplete').count()
 tap('#add');p.wait_for_timeout(420)
 hold(cell(0,0));shot('selection16');op('copy');tap(cell(1,0));tap('#confirmEdit')
 assert p.evaluate('song.bars[1][5][0]===3&&song.fx[65].tied&&song.rests[1].length===2'),errors
 hold(cell(1,0));op('toggle');op('move');tap(cell(1,4,3))
 assert p.evaluate('song.bars[1][5][0]===null&&song.bars[1][3][4]===3')
 tap('#undo');p.evaluate('scrollTo(0,0)');p.wait_for_timeout(150)
 hold(cell(0,0));op('duplicate');tap('#confirmEdit')
 assert p.evaluate('measures(song)===3&&song.bars[2][5][0]===3')
 tap('#undo');assert p.evaluate('measures(song)===2')
 tap('#viewMode')
 tap('#logo');tap('#exportMidi');tap('#saveGP')
 p.wait_for_function('window.gpSaved||document.querySelector("#err")?.textContent')
 assert p.evaluate('window.gpSaved?.name')=='Rhythm lab.gp',errors
 assert p.evaluate("""async()=>{
  const bytes=Uint8Array.from(atob(gpSaved.data),c=>c.charCodeAt(0))
  const gp=await loadGuitarPro(bytes)
  return gp.barMap.length===2&&gp.parts[0].notes.length===2&&gp.parts[0].notes[0].end===1440
 }""")
 tap('#edgeHandle');tap('[data-drawer=loopTools]');tap('#trainerOn');shot('practice16');tap('#pickAB')
 tap(cell(0,0));tap(cell(0,2))
 assert p.evaluate('ab.start===0&&ab.end===3&&percent===60')
 tap('#play')
 p.wait_for_function('pass>=2')
 assert p.evaluate('playing&&cursor<3&&percent>=65&&song.bpm===96')
 tap('#play');tap('#loopFlag')
 tap('#edgeHandle');tap('[data-drawer=practiceTools]');tap('#fullScreen')
 p.wait_for_function('!playback.open')
 assert not p.is_visible('#mixer') and not p.is_visible('.player')
 shot('full16')
 tap('#floatPlay');p.wait_for_function('playing');tap('#floatPlay')
 tap('#exitFull')
 tap(cell(1,2));p.reload()
 assert p.evaluate('cursor===10'),errors
 p.evaluate('scrollTo(0,0)')
 tap(cell(0,0));tap(cell(0,0))
 p.wait_for_function('playing');tap('#play')
 assert not errors,errors
 print('Ties, rests, clipboard, mixed edits, GP round trip, practice, fullscreen, resume and double-tap passed')
 br.close()
