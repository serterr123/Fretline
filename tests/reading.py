"""Interaction regressions for reading, gestures, repeated entry and part reuse."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from pad_tools import tap_tool
base=Path(__file__).resolve().parents[1]/'build'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 p=br.new_page(viewport=dict(width=360,height=750),has_touch=True,is_mobile=True)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.set_default_timeout(10000)
 url='https://appassets.androidplatform.net/Fretline.html'
 p.route('**/*',lambda r:r.fulfill(path=base/'Android.html',content_type='text/html') if r.request.url==url else r.abort())
 p.goto(url);p.tap('#resumeTab')
 tap=p.tap
 def key(k):tap_tool(p,k)
 def cell(b,c,s=5):return f'[data-bar="{b}"] [data-string="{s}"][data-col="{c}"]'
 def shot(name):p.screenshot(path=base/(name+'20.png'))
 tap('#tourSkip')
 p.evaluate('window.original=JSON.stringify(exportMidi())')
 tap('#logo');tap('#layoutTab');tap('#notationToggle');tap('#closeMenu')
 assert p.is_hidden('.rhythmLane') and p.is_hidden('.restMark') and p.evaluate('original===JSON.stringify(exportMidi())')
 p.reload();p.tap('#resumeTab')
 assert p.is_hidden('.rhythmLane')
 tap('#logo');tap('#layoutTab');tap('#notationToggle');tap('#closeMenu')
 assert p.is_visible('.rhythmLane')
 cdp=p.context.new_cdp_session(p)
 def drag(a,b):
  pts=[]
  for pos in [a,b]:
   r=p.locator(cell(pos,2,2)).bounding_box()
   pts.append([r['x']+r['width']/2,r['y']+r['height']/2])
  for i in range(10):
   x,y=[u+(v-u)*i/9 for u,v in zip(*pts)]
   cdp.send('Input.dispatchTouchEvent',dict(type='touchMove' if i else 'touchStart',touchPoints=[dict(x=x,y=y)]))
   if not i:p.wait_for_timeout(560)
  cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  p.wait_for_timeout(250)
  assert p.evaluate('ab?.start===0&&ab.end===16&&!picked'),(p.evaluate('[ab,!!picked,held,scrollY]'),errors)
  tap('#loopFlag')
 drag(0,1);drag(1,0)
 print('Two-way touch loop selection passed')
 tap('#edgeHandle');tap('[data-drawer=practiceTools]');tap('#fullScreen');p.wait_for_function('!playback.open')
 tap('#liveSection');tap('[data-go="4"]')
 assert p.inner_text('#liveSection strong')=='Chorus' and p.is_hidden('.player')
 shot('stage')
 tap('#liveReset');p.wait_for_timeout(420)
 assert p.inner_text('#liveSection strong')=='Intro'
 tap('#exitFull')
 tap('#logo');tap('#new');p.fill('#name','Test');tap('#form button');tap('#editMode')
 tap(cell(0,0));key('beat4');key('len16');key(5)
 tap(cell(0,2));assert p.evaluate('selection.proposed===4&&selection.fx.len===16')
 key('close');assert p.evaluate('!song.grids[2]')
 tap(cell(0,2));key(7)
 assert p.evaluate('song.grids[2]===4&&song.fx[17].len===16')
 tap('#undo');assert p.evaluate('!song.grids[2]&&song.bars[0][5][2]==null')
 tap('#redo');tap('.duplicateBar')
 assert p.evaluate('measures(song)===2&&song.grids[10]===4&&song.bars[1][5][2]===7')
 tap('#undo');assert p.evaluate('measures(song)===1')
 print('Rhythm memory, duplication, undo and redo passed')
 p.evaluate("""()=>{
  const ex=bandDemo()
  ex.tracks[0].bars[0]=blank()
  ex.tracks[0].bars[0][5][0]=12
  ex.tracks[0].fx={5:{len:1}}
  ex.tracks[0].bars[1][5][1]=15
  ex.tracks[0].fx[59]={bend:bendCurve('rise',200),vibrato:'wide',toNext:true}
  ex.tracks[0].palm={59:true}
  ex.sections={0:'Intro',1:'Pre-Chorus',4:'Chorus',6:'Pre-Chorus'}
  library.songs.unshift(ex);selectSong(0)
  message('')
 }""")
 p.set_viewport_size(dict(width=780,height=360));p.wait_for_timeout(350)
 assert p.evaluate('barNodes[0].clientWidth<barNodes[1].clientWidth'),errors
 assert p.inner_text('[data-jump="1"]')=='Pre-Chorus'
 assert p.evaluate("""()=>{
  const el=document.querySelector('.pitchMark').parentElement
  const mark=el.querySelector('.articulation').getBoundingClientRect()
  return mark.top>=el.querySelector('.pitchMark').getBoundingClientRect().bottom-1&&mark.bottom<=el.querySelector('span').getBoundingClientRect().top+2
 }""")
 shot('adaptive')
 assert p.evaluate("""()=>{
  const original=printedSlots
  switchPart(1);switchPart(2);switchPart(0)
  return printedSlots===original&&recentLayouts.size===3
 }""")
 tap('#editMode');tap(cell(0,0));key(7)
 p.evaluate('switchPart(1);switchPart(0)')
 assert p.locator(cell(0,0)+' span').first.inner_text()=='7'
 tap('[data-first="0"] .duplicateBar')
 assert p.evaluate('song.tracks[1].bars[1][3][0]===0&&song.tracks[2].events[8][0][0]===42&&measures(song)===9&&!song.sections[1]')
 assert not errors,errors
 print('Adaptive layout, layered techniques, section picker, caching and multitrack duplication passed')
 br.close()
