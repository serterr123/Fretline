"""Touch layout, navigation during playback, keypad tabs and local collections."""
from pathlib import Path
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
folder=Path(__file__).resolve().parents[1]/'build'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 p=br.new_page(viewport=dict(width=360,height=750),is_mobile=True,has_touch=True)
 p.add_init_script(editor_session)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.set_default_timeout(7500)
 url='https://appassets.androidplatform.net/Fretline.html'
 p.route('**/*',lambda r:r.fulfill(path=folder/'Android.html',content_type='text/html') if r.request.url==url else r.abort())
 p.goto(url)
 tap=p.tap
 def shot(name):p.screenshot(path=folder/(name+'.png'))
 def fits():
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth && $("#mixer").scrollWidth<=innerWidth'),errors
  assert p.evaluate('!modal.open||modal.scrollWidth<=modal.clientWidth+1')
 def library():tap('#logo');tap('#library')
 p.evaluate("""()=>{
  const base=song.bars
  library.songs=[
   {name:'Daybreak',artist:'The Tides',bpm:92,columns:8,div:2,groups:1,blocks:base.length,selected:0,
    sections:{0:'Intro',1:'Verse',3:'Chorus',5:'Verse',7:'Outro'},mixOpen:true,
    tracks:['Lead','Rhythm','Bass','Keys','Strings'].map((name,i)=>({name,bars:structuredClone(base),volume:85,program:i===2?33:27}))},
   {name:'The Crossing',artist:'Alba',bars:base,bpm:130},
   {name:'City Lights',artist:'Orchid',bars:base,bpm:110}]
  selectSong(0)
 }""")
 fits()
 tap('#logo');tap('#layoutTab');tap('#miniMix');tap('#closeMenu')
 assert p.is_hidden('.trackRow input') and p.is_visible('.trackRow .solo')
 tap('.trackRow:nth-child(2) .pickTrack')
 assert p.locator('.trackRow.expanded').count()==1 and p.is_visible('.trackRow:nth-child(2) input')
 tap('.trackRow:nth-child(2) .solo')
 tap('.trackRow:nth-child(2) .pickTrack')
 assert p.evaluate('song.tracks[1].solo&&song.selected===1&&!$("#trackList input").offsetHeight')
 tap('[data-jump="3"]')
 assert p.evaluate('cursor===24&&$("#sectionName").textContent==="Chorus"')
 p.wait_for_function('!$("#notice").textContent')
 shot('map18')
 tap('#mixResize')
 tap('#play')
 p.wait_for_function('cursorMotion?.playState==="running"&&upcoming.length')
 tap('[data-jump="5"]')
 assert p.evaluate('playing&&cursor>=40&&cursor<56')
 tap('[data-jump="3"]')
 cdp=p.context.new_cdp_session(p)
 def swipe(dx):
  box=p.locator('#focusName').bounding_box()
  assert box['width']>=46,box
  x=box['x']+(box['width']-6 if dx<0 else 6)
  for n in range(7):
   point=dict(x=x+n*dx/6,y=box['y']+box['height']/2)
   cdp.send('Input.dispatchTouchEvent',dict(type='touchMove' if n else 'touchStart',touchPoints=[point]))
  cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  p.wait_for_timeout(250)
 swipe(-40)
 assert p.evaluate('song.selected===2&&playing&&$("#trackList").hidden&&song.tracks[1].solo'),errors
 swipe(40)
 assert p.evaluate('song.selected===1&&playing'),errors
 tap('#play')
 assert p.evaluate('!cursorMotion&&!document.querySelector(".upcoming")')
 tap('#focusName');tap('#partPicker button:nth-child(3)')
 assert p.evaluate('song.selected===2')
 tap('#focusName');tap('#partPicker button:nth-child(2)')
 p.wait_for_function('!$("#notice").textContent')
 tap('#editMode')
 tap('[data-bar="3"] [data-string="0"][data-col="0"]')
 for category in ['rhythm','hands','effects','frets']:
  tap('[data-page="'+category+'"]')
  assert p.locator('[data-panel]:visible').count()==1
  assert p.evaluate('pad.getBoundingClientRect().bottom<=innerHeight')
  if category=='hands':shot('hands18')
 tap('[data-key="close"]')
 for w,h in [(320,640),(780,338),(360,750)]:
  p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(150)
  if p.is_hidden('#trackList'):tap('#mixResize')
  fits()
 tap('#viewMode')
 p.reload()
 assert p.evaluate('compactMix&&song.selected===1')
 library()
 assert p.locator('.item').count()==3
 p.select_option('#sortTabs','artist')
 assert p.locator('.openTab b').all_text_contents()==['The Crossing','City Lights','Daybreak']
 p.select_option('#sortTabs','title')
 assert p.locator('.openTab b').all_text_contents()==['City Lights','Daybreak','The Crossing']
 p.locator('.starTab').first.tap()
 p.locator('.tabInfo').first.tap()
 p.fill('#tabArtist','Orchid Trio')
 p.select_option('#tabShelf','+')
 p.fill('#inlineFolder','Live set')
 tap('#tabDetails .primary')
 tap('[data-view="stars"]')
 assert p.locator('.item').count()==1
 tap('[data-view="all"]')
 p.fill('#findTab','orchid lights')
 assert p.locator('.item').count()==1
 p.fill('#findTab','')
 p.select_option('#shelf','/Live set')
 assert p.locator('.openTab b').all_text_contents()==['City Lights']
 tap('.openTab')
 p.reload()
 assert p.evaluate('song.artist==="Orchid Trio"&&song.shelf==="Live set"&&song.favorite')
 library()
 shot('library18')
 tap('[data-view="recent"]')
 assert p.locator('.item').count()==2
 tap('#manageShelves');tap('.shelfItem button[aria-label="Rename folder"]')
 p.fill('#folderName','Set A');tap('#folderForm .primary')
 assert p.evaluate('song.shelf==="Set A"')
 tap('.shelfItem button[aria-label="Remove folder"]');tap('#removeShelf')
 assert p.evaluate('!song.shelf&&library.songs.length===3')
 tap('#toLibrary')
 for w,h in [(320,640),(780,338)]:
  p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(150)
  fits()
 assert not errors,errors
 print('Categories, compact mixer, song overview, cursor, track swipes and library checks passed')
 br.close()
