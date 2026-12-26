"""Generate build/rapid.gp5 using tools/gp5_study.py with PyGuitarPro, then run this check."""
from pathlib import Path
from pad_tools import tap_tool
import base64,wave
from editor_fixture import editor_session
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]
folder=base/'build'
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True)
 page=br.new_page(viewport={'width':360,'height':740},is_mobile=True,has_touch=True)
 page.add_init_script(editor_session)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(7000)
 page.set_default_navigation_timeout(30000)
 url='https://appassets.androidplatform.net/Fretline.html'
 page.route('**/*',lambda r:r.fulfill(path=folder/'Fretline.html',content_type='text/html') if r.request.url==url else r.abort())
 page.goto(url)
 page.set_input_files('#file',folder/'rapid.gp5')
 page.wait_for_selector('#importTab')
 assert '32nd notes' in page.inner_text('#midiInfo')
 page.tap('#importTab')
 page.wait_for_function('presets.get(30)?.buffer')
 assert page.evaluate('song.div===8 && measures(song)===1 && activeTrack().bars[2][1].join()==="5,7,8,7,5,7,8,10"')
 assert page.locator('.articulation').first.inner_text()=='tr8'
 assert page.locator('.articulation .strokes').count()==1
 assert page.locator('.articulation .wave').count()==1
 page.screenshot(path=str(folder/'rapid.png'))
 def notes():
  return page.evaluate('''()=>{
   const saved=pluck,events=[]
   pluck=(s,f,t,d,v,tr,ch,pm,fx)=>events.push([f,t/step(),d,v,fx])
   try{for(let i=0;i<length();i++)playStep(activeTrack(),{},i,i*step())}
   finally{pluck=saved}
   return events
  }''')
 def cell(c,b=0):return page.locator(f'[data-bar="{b}"] [data-string="1"][data-col="{c}"]')
 def key(k):tap_tool(page,k)
 hits=notes()
 print('GP5 attacks',[[x[0],round(x[1],3)] for x in hits],flush=True)
 assert [x[0] for x in hits]==[5,8]*4+[7]*4+[5,7,8,7,5,7,8,10,8,7,5]
 assert [round(x[1],5) for x in hits]==list(range(8))+[8,10,12,14]+list(range(16,25))+[28,30]
 assert hits[-2][3]<hits[-1][3] and hits[-1][2]>=2.8
 pcm=page.evaluate('''async()=>{
  const sr=32000
  context=new OfflineAudioContext(1,3*sr,sr)
  output=context.createGain();output.connect(context.destination)
  reverb=context.createGain();connectTracks()
  for(let i=0;i<length();i++)playStep(activeTrack(),channels[0],i,i*step())
  let result=''
  for(const v of (await context.startRendering()).getChannelData(0)){
   const x=Math.round(Math.max(-1,Math.min(1,v))*32767)
   result+=String.fromCharCode(x&255,(x>>8)&255)
  }
  return btoa(result)
 }''')
 with wave.open(str(folder/'rapid.wav'),'wb') as out:
  out.setparams((1,2,32000,0,'NONE','NONE'))
  out.writeframes(base64.b64decode(pcm))
 page.reload()
 page.tap('#editMode')
 cell(0).tap();key('trill')
 page.screenshot(path=str(folder/'trill.png'))
 assert page.input_value('#trillTarget')=='8'
 for rate,label in [(32,'32nd'),(64,'64th'),(16,'16th')]:
  page.select_option('#trillTarget','9')
  key('rate'+str(rate))
  assert page.inner_text('.rates [aria-pressed=true]').startswith(label)
  page.evaluate("""()=>{
   window.savedTrill=JSON.stringify(song)
   window.beforePreview=pluck
   window.previewNotes=[]
   pluck=(s,f,t)=>previewNotes.push([f,t])
  }""")
  key('previewTrill')
  preview=page.evaluate("()=>{pluck=window.beforePreview;return previewNotes}")
  assert page.evaluate('JSON.stringify(song)===savedTrill && !playing')
  assert [n[0] for n in preview]==[5,9]*(rate//8)
  assert abs(preview[1][1]-preview[0][1]-240/page.evaluate('bpmAt(elapsedStep)')/rate)<.00001
  key('applyRepeat')
  assert [x[0] for x in notes()[:rate//4+1]]==[5,9]*(rate//8)+[7]
  page.reload()
  page.tap('#editMode');cell(0).tap()
  assert label in page.inner_text('[data-key="trill"]')
  if rate!=16:
   key('trill')
   assert page.get_attribute(f'[data-key="rate{rate}"]','aria-pressed')=='true'
  else:key('close')
 cell(0).tap();key('tremolo');key('rate32');key('applyRepeat')
 assert [x[0] for x in notes()[:8]]==[5]*8
 cell(0).tap();key('tremolo');key('clearRepeat')
 assert [x[0] for x in notes()[:2]]==[5,7]
 page.tap('#undo')
 assert [x[0] for x in notes()[:8]]==[5]*8
 page.tap('#logo');page.tap('#new');page.fill('#name','32nd study');page.tap('#form button')
 page.tap('#editMode')
 cell(0).tap();key('beat8');key('len32');key('vibrato');key(5)
 cols=page.evaluate('beatSlots(song,0).slice(0,8).map(x=>x.c)')
 for i,c in enumerate(cols[1:],1):
  cell(c).tap();key('palm');key(i)
 page.reload()
 assert len(notes())==8 and notes()[0][4]['vibrato']
 assert all(abs(n[1]-j/4)<.00001 for j,n in enumerate(notes()))
 assert abs(notes()[0][2]-60/(96*8))<.00001
 assert page.locator('.palmNote').count()==7
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.screenshot(path=str(folder/'manual32.png'))
 page.tap('#editMode')
 cell(0).tap();key('len4')
 cell(0).tap();key('trill');key('rate64');page.select_option('#trillTarget','7');key('applyRepeat')
 assert [x[0] for x in notes()[:4]]==[5,7,1,2]
 cell(cols[7]).tap();key('dotted')
 assert abs(notes()[-1][2]-60/96/8*1.5)<.00001
 page.tap('#reset');page.tap('#play');page.wait_for_timeout(450)
 assert page.evaluate('playing && cursor>=1')
 page.tap('#play')
 page.set_input_files('#file',folder/'dead.gp5')
 page.tap('#importTab')
 assert cell(0,2).inner_text()=='×'
 page.tap('#editMode')
 cell(0,2).tap();key('dead')
 assert cell(0,2).inner_text()!='×'
 cell(0,2).tap();key('dead')
 assert cell(0,2).inner_text()=='×'
 page.set_input_files('#file',folder/'live.mid')
 page.tap('#importTab')
 page.reload()
 def check_live():
  starts=page.evaluate("""()=>{
   const saved=[pluck,playPitch],hits=tracks().map(()=>[])
   pluck=(s,f,t,d,v,tr)=>hits[tracks().indexOf(tr)].push(Math.round(t/step()*60))
   playPitch=(tr,ch,p,t)=>hits[tracks().indexOf(tr)].push(Math.round(t/step()*60))
   try{for(let i=0;i<length();i++)for(const tr of tracks())playStep(tr,{},i,i*step())}
   finally{[pluck,playPitch]=saved}
   return hits
  }""")
  assert starts==[[0,58,125,179,240,303,354,422]]*3,starts
 check_live()
 page.locator('.pickTrack').nth(1).tap()
 check_live()
 print('MIDI guitar, bass and drums preserved all 24 off-grid/straight starts')
 assert not errors,errors
 print('GP5 import, tremolo, trill, vibrato, ghost, ring, dotted and manual 32nds passed')
 br.close()
