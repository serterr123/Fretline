"""Multi-note gestures, history, notated ornaments and export."""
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
 tap(cell(0,0));key('12')
 tap(cell(0,0));key('harmonic');key('applyOrnament')
 tap(cell(0,1));key('5')
 tap(cell(0,1));key('grace');p.select_option('#graceFret','3');key('applyOrnament')
 tap(cell(0,2));key('len4');key('7')
 tap(cell(0,4));key('tie')
 tap(cell(0,5));key('7')
 tap(cell(0,5));key('harmonic');p.select_option('#harmonicType','3');key('applyOrnament')
 assert p.locator('.tieArc').count()==1
 assert p.locator('.stem').count()==5
 assert p.locator('.beam').count()>=2
 assert p.locator('.grace').inner_text()=='3'
 shot('engraving17')
 midi=p.evaluate('readMidi(exportMidi()).parts[0].notes.map(n=>[n.pitch,n.tick,n.end])')

 assert [n[:2] for n in midi]==[[52,0],[43,480],[45,600],[47,960],[59,2400]]
 assert midi[3][2]==2400
 hold(cell(0,0));op('toggle');tap(cell(0,1))
 assert p.locator('.markedNote').count()==2
 tap('[data-quick="palm"]');tap('[data-quick="accent"]')
 assert p.evaluate('song.palm[5]&&song.palm[11]&&song.fx[5].accent&&song.fx[11].accent')
 shot('group17')
 def drag(start,end):
  first,last=[p.locator(x).bounding_box() for x in [start,end]]
  for n in range(6):
   point={k:(first[k]+first[dim]/2)*(1-n/5)+(last[k]+last[dim]/2)*n/5 for k,dim in [('x','width'),('y','height')]}
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart' if not n else 'touchMove','touchPoints':[point]})
  cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
  p.wait_for_timeout(500)
 drag(cell(0,1),cell(0,4,3))
 assert p.evaluate('song.bars[0][3][3]===12&&song.bars[0][3][4]===5&&song.bars[0][5][0]==null&&song.fx[27].grace.fret===3&&song.palm[21]'),errors
 tap('#undo');assert p.evaluate('song.bars[0][5][0]===12&&song.bars[0][3][3]==null')
 tap('#redo');assert p.evaluate('song.bars[0][3][3]===12&&song.bars[0][5][0]==null')
 tap('#undo');tap('#undo');tap('#undo')
 assert p.evaluate('!song.fx[5].accent&&!song.palm?.[5]')
 tap(cell(0,6));key('3')
 assert p.is_disabled('#redo')
 tap('#undo')
 tap('#logo');tap('#exportMidi');tap('#saveGP')
 p.wait_for_function('window.gpSaved||document.querySelector("#err")?.textContent')
 gp=p.evaluate("""async()=>{
  const data=Uint8Array.from(atob(gpSaved.data),c=>c.charCodeAt(0))
  const score=await loadGuitarPro(data)
  return score.parts[0].notes
 }""")

 assert gp[0]['fx']['harmonic']['type']==1 and gp[3]['fx']['harmonic']['type']==3
 assert gp[1]['fx']['grace']['fret']==3 and gp[1]['tick']==480
 assert gp[2]['end']==2400 and gp[2]['fx']['links']==[1]
 # Changes affecting every track also support Redo.
 p.tap('#add')
 hold(cell(0,0));op('duplicate');tap('#confirmEdit')
 assert p.evaluate('measures(song)===3')
 tap('#undo');assert p.evaluate('measures(song)===2')
 tap('#redo');assert p.evaluate('measures(song)===3')
 tap('#undo')
 hold(cell(0,0));op('toggle');tap(cell(0,1));op('copy');tap(cell(1,0))
 assert p.evaluate('song.bars[1][5][0]===12&&song.bars[1][5][1]===5&&song.fx[59].grace.fret===3')
 tap('#undo')
 p.wait_for_function('context.state==="suspended"',timeout=8000)
 tap('#play')
 p.wait_for_function('playing&&context.state==="running"&&cursor>0')
 tap('#play')
 assert not errors,errors
 print('Harmonics, grace notes, ties, group shortcuts, touch drag, Undo and Redo passed')
 br.close()
