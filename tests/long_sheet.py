"""Large phone score. Check bounded fret grids, re-entry and cursor tracking."""
from pathlib import Path
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
folder=Path(__file__).resolve().parents[1]/'build'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport=dict(width=360,height=750),is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(10000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Android.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 page.tap('#logo')
 assert page.locator('#menu #tempo,#menu #bpm').count()==0
 assert 'Practice' not in page.inner_text('#menu')
 page.tap('#closeMenu')
 page.tap('#edgeHandle')
 assert page.is_visible('#speed')
 assert page.is_visible('#clickOn')
 page.tap('[data-drawer=practiceTools]')
 assert page.is_visible('#showInstrument')
 page.tap('#done')
 page.wait_for_function('!playback.open')
 page.evaluate("""()=>{
  const bars=Array.from({length:512},(_,i)=>{
   const bar=blank()
   for(let c=0;c<8;c++)bar[4][c]=(i+c)%10
   return bar
  })
  song=library.songs[0]={name:'Long study',bpm:120,bars,fx:{},palm:{},sections:{0:'Intro',100:'Bridge',154:'Outro'}}
  for(let b=0;b<512;b++){
   if(b%3===0)song.fx[noteId(b,1,4)]={vibrato:true}
   if(b%5===0)song.fx[noteId(b,3,4)]={bend:bendCurve('rise',200)}
   if(b%7===0)song.palm[noteId(b,4,4)]=true
  }
  save();draw()
 }""")
 def cell(b,c=0):return f'[data-bar="{b}"] [data-string="4"][data-col="{c}"]'
 def visit(b):
  page.evaluate('b=>barNodes[b].scrollIntoView({block:"center"})',b)
  page.wait_for_selector(cell(b))
  assert page.locator('.cell').count()<160*48//3
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 def sweep():
  height=page.evaluate('score.offsetHeight')
  for b in [20,256,511,1,400,100]:
   visit(b)
   assert page.inner_text(cell(b))==str(b%10)
   assert abs(page.evaluate('score.offsetHeight')-height)<2
 sweep()
 page.tap('#sectionMenu');page.tap('[data-go="154"]')
 page.wait_for_selector(cell(154))
 assert page.evaluate('cursor===154*8&&currentBar.querySelectorAll(".here").length===6')
 page.tap('#editMode')
 visit(154)
 page.evaluate("window.neighbor=barNodes[153].querySelector('.cell')")
 page.tap(cell(154));page.tap('[data-key="9"]')
 assert page.evaluate("neighbor===barNodes[153].querySelector('.cell')")
 visit(5)
 page.tap(cell(5));page.tap('[data-key="close"]')
 page.wait_for_function('!barNodes[154].querySelector(".cell")')
 visit(154)
 assert page.inner_text(cell(154))=='9'
 page.tap('#undo')
 assert page.inner_text(cell(154))=='4'
 page.tap(cell(154));page.tap('[data-key="erase"]')
 assert '½ beat missing' in page.inner_text('[data-first="154"] .shortfall')
 page.tap('#undo')
 page.tap('#viewMode')
 page.evaluate('setSheetZoom(55)')
 sweep()
 page.set_viewport_size(dict(width=780,height=338))
 page.wait_for_function('lastLayout>=3')
 page.evaluate('setSheetZoom(100)')
 sweep()
 page.evaluate('jump(510*8);showCursor(cursor,true)')
 page.wait_for_selector(cell(510))
 page.tap('#play')
 page.wait_for_function('playing&&cursor>510*8')
 assert page.locator('.sounding .here').count()==6
 page.tap('#play')
 assert not errors,errors
 print('Long sheet scrolling, zoom, edit, undo, section jumps and playback passed')
 br.close()
