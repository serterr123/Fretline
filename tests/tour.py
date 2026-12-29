"""Fresh launch, upgrades, replay, responsive pointers and anonymous sharing."""
from pathlib import Path
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]/'build'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 for hosted in [False,True]:
  p=br.new_page(viewport=dict(width=360,height=750),has_touch=True,is_mobile=True)
  errors=[];requests=[]
  p.set_default_timeout(5000)
  p.on('pageerror',lambda e: errors.append(str(e)))
  origin='https://fretline.example' if hosted else 'https://appassets.androidplatform.net'
  url=origin+'/Fretline.html'
  def serve(r):
   u=r.request.url
   requests.append(u)
   if u==url:return r.fulfill(path=base/('index.html' if hosted else 'Android.html'),content_type='text/html')
   if u.startswith(origin+'/sounds/'):return r.fulfill(path=base/'sounds'/u.split('/')[-1],content_type='audio/ogg')
   if u==origin+'/share':return r.fulfill(status=204)
   r.abort()
  p.route('**/*',serve)
  p.goto(url)
  if hosted:p.tap('#resumeTab')
  else:assert p.is_hidden('#home')
  tap=p.tap
  assert p.is_visible('#tour') and p.is_hidden('#tourBack'),errors
  if not hosted:
   tap('#tourSkip');p.reload();p.tap('#resumeTab')
   assert p.is_hidden('#tour')
   tap('#logo');tap('#layoutTab');tap('#theme');tap('#appTab');tap('#replayTour')
  start=p.evaluate('JSON.stringify(song)')
  for n in range(12):
   assert p.inner_text('#tourCount').endswith(str(n+1)+' of 12')
   for w,h in [(780,338),(320,610),(360,750)]:
    p.set_viewport_size(dict(width=w,height=h));p.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))')
    assert p.evaluate("""()=>{
     const r=$('#tourTarget').getBoundingClientRect(),c=$('#tourCard').getBoundingClientRect()
     const t=$(tourStops()[tourIndex][0]).getBoundingClientRect()
     return t.width&&r.left<=t.left+2&&r.right>=t.right-2&&r.top<=t.top+2&&r.bottom>=t.bottom-2&&
     c.left>=0&&c.right<=innerWidth&&c.top>=0&&c.bottom<=innerHeight&&
     (c.top>=r.bottom||c.bottom<=r.top||c.left>=r.right||c.right<=r.left)&&$('#tourCard').scrollWidth<=$('#tourCard').clientWidth
    }"""),(n,w,errors,p.locator('#tourCard').bounding_box(),p.locator('#tourTarget').bounding_box())
    if (w==360 and n in (0,3,5)) or (w==780 and n==2):
     p.screenshot(path=base/('tour-%s-%s-%s.png'%(hosted,n,w)))
   if n==1:
    tap('#tourBack');assert p.is_hidden('#tourBack');tap('#tourNext')
   tap('#tourNext')
  assert p.is_hidden('#tour') and start==p.evaluate('JSON.stringify(song)')
  p.reload();p.tap('#resumeTab')
  assert p.is_hidden('#tour')
  tap('#logo');tap('#appTab');tap('#replayTour');p.keyboard.press('Escape')
  assert p.is_hidden('#tour')
  if hosted:
   assert p.locator('.trackRow').count()==3
   tap('#play')
   p.wait_for_function('playing&&cursor>0&&[25,33,128].every(id=>presets.get(id)?.buffer)')
   tap('#play');tap('#reset')
   assert p.evaluate('readMidi(exportMidi()).parts.length===3')
   tap('.trackRow:nth-child(2) .pickTrack');tap('.trackRow:nth-child(2) .solo')
   assert p.evaluate('activeTrack().solo&&rows()===4')
   tap('.trackRow:nth-child(1) .pickTrack')
   tap('#inkHandle');p.wait_for_timeout(260);tap('#editMode');p.wait_for_function('!playback.open');tap('.cell >> nth=1');tap('[data-key="4"]')
   p.reload();p.tap('#resumeTab');assert p.locator('.cell').nth(1).inner_text()=='4'
   p.evaluate('navigator.share=async data=>window.shared=data')
  tap('#logo');tap('#appTab');tap('#shareApp')
  if hosted:
   assert p.evaluate("shared.title==='Fretline'&&shared.url===$('link[rel=canonical]').href&&Object.keys(shared).length===2")
   p.evaluate("navigator.share=undefined;Object.defineProperty(navigator,'clipboard',{value:undefined})")
   tap('#logo');tap('#appTab');tap('#shareApp')
   assert p.input_value('#appLink')==p.evaluate("shared.url")
  else:
   p.wait_for_timeout(300)
   assert requests[-1]==origin+'/share',requests
  assert not errors,errors
  print('Hosted player' if hosted else 'Android','tour, layout, replay and sharing passed')
  p.close()
 br.close()
