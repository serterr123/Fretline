const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined})
 try{
  const p=await browser.newPage({viewport:{width:360,height:750},hasTouch:true,isMobile:true})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.setDefaultTimeout(4500)
  await p.route('https://appassets.androidplatform.net/Fretline.html',r=>r.fulfill({path:process.argv[2]||'build/Fretline.html',contentType:'text/html'}))
  await p.route('**/sounds/*.ogg',r=>r.fulfill({path:'build/sounds/'+r.request().url().split('/').pop(),contentType:'audio/ogg'}))
  await p.addInitScript(()=>localStorage.setItem('fretline-tour-seen','1'))
  await p.goto('https://appassets.androidplatform.net/Fretline.html')
  const tap=id=>p.tap('#'+id)
  const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:'build/'+n+'.png'})}
  await tap('resumeTab')
  await p.evaluate(()=>{window.ticks=0;window.FretlineFiles={drawerTick(){ticks++}}})
  await tap('logo');await tap('appTab');await tap('touchFeedback');await tap('closeMenu')
  await tap('mixResize')
  assert.equal(await p.evaluate(()=>ticks),0)
  await tap('logo');await tap('appTab');await tap('touchFeedback');await tap('closeMenu')
  await tap('edgeHandle');await tap('pitchDown')
  assert.equal(await p.evaluate(()=>ticks),2)
  await shot('song7')
  await tap('sidePlay')
  await p.waitForFunction('playing&&cursor>0')
  const start=await p.evaluate(()=>origin)
  await tap('pitchDown')
  assert.equal(await p.evaluate(()=>origin),start)
  await tap('sidePlay')
  assert.deepEqual(await p.evaluate(()=>{
   const out=[],old=sampleNote
   sampleNote=(t,ch,pitch)=>{out.push(pitch);return true}
   try{
    pluck(5,0,0,null,100,tracks()[0],{})
    playPitch(tracks()[1],{},52,0,.2,100)
    playPitch(tracks()[2],{},42,0,.2,100)
   }finally{sampleNote=old}
   return out
  }),[38,50,42])
  await p.tap('[data-drawer=practiceTools]');await shot('practice7')
  await p.tap('[data-drawer=loopTools]');await shot('loop7')
  assert(await p.isHidden('#trainerOn')&&await p.isVisible('#loopSection')&&await p.isHidden('#speed'))
  await tap('done');await p.waitForFunction('!playback.open')
  await tap('reset');await p.tap('#inkHandle');await p.waitForTimeout(260);await p.tap('#editMode');await p.waitForFunction('!playback.open')
  await p.evaluate(()=>{activeTrack().dynamics={[noteId(0,0,5)]:[1.2,81,.05]};draw()})
  for(const i of [0,1,2,3,4,5,6,7]){
   await p.tap('[data-bar="0"] [data-string="5"][data-col="0"]')
   assert(await p.isVisible(i?'#panel-dynamics':'#panel-frets'))
   await p.tap('[data-page=dynamics]')
   if(i===1)await shot('pad7')
   await p.tap('[data-key=vel'+i+']')
   assert.equal(await p.evaluate(()=>gpSnapshot().tracks[0].notes.find(n=>n.s===5&&n.start<4).velocity),25+i*12)
  }
  assert.deepEqual(await p.evaluate(()=>{
   const {pitch,velocity}=readMidi(exportMidi()).parts.find(t=>t.guitar).notes[0]
   return [pitch,velocity]
  }),[40,109])
  await tap('undo')
  assert.equal(await p.evaluate(()=>activeTrack().fx[noteId(0,0,5)].velocity),97)
  await tap('redo')
  assert.deepEqual(await p.evaluate(()=>activeTrack().dynamics[noteId(0,0,5)]),[1.2,81,.05])
  await p.reload()
  await p.waitForFunction('!!song')
  assert(await p.evaluate(()=>song.transpose===-2&&activeTrack().fx[noteId(0,0,5)].velocity===109))
  assert.deepEqual(errors,[])
  console.log('Sidebar, vibration toggle, pitch, drums, all dynamics, timing, undo and persistence passed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
