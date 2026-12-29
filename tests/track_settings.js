const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined})
 try{
  const p=await browser.newPage({viewport:{width:360,height:750},hasTouch:true,isMobile:true})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.setDefaultTimeout(7500)
  const samples={}
  for(const n of [25,27,30,33,128])samples[n]=fs.readFileSync('build/sounds/'+n+'.ogg','base64')
  await p.addInitScript(bank=>{
   window.FretlineAudio={preset:id=>bank[id]}
   localStorage.setItem('fretline-tour-seen','1')
  },samples)
  await p.route('https://appassets.androidplatform.net/Fretline.html',r=>r.fulfill({path:process.argv[2]||'build/Fretline.html',contentType:'text/html'}))
  await p.goto('https://appassets.androidplatform.net/Fretline.html')
  const tap=id=>p.tap('#'+id)
  const page=id=>p.tap('[data-drawer='+id+'Tools]')
  const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:'build/'+n+'.png'})}
  const close=async()=>{await tap('done');await p.waitForFunction('!playback.open')}
  await tap('resumeTab')
  const cdp=await p.context().newCDPSession(p)
  const row='.trackRow:nth-child(2) .pickTrack'
  const touch=async(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:0}]})
  const press=async dx=>{
   const r=await p.locator(row).boundingBox(),x=r.x+40,y=r.y+15
   await touch('touchStart',x,y)
   if(dx)await touch('touchMove',x+dx,y)
   await p.waitForTimeout(620)
   await touch('touchEnd')
   await p.waitForTimeout(140)
  }
  assert.equal(await p.locator('.trackOptions,#soundTools,[data-drawer=soundTools]').count(),0)
  const before=await p.evaluate(()=>tracks()[1].volume)
  await press(54)
  assert.ok(await p.evaluate(v=>!modal.open&&tracks()[1].volume>v&&activeTrack()===tracks()[0],before))
  await press(0)
  await p.waitForSelector('#trackForm')
  await shot('track34')
  assert.equal(await p.inputValue('#trackLabel'),'Bass')
  await p.fill('#trackLabel','Low end')
  await p.tap('.trackPalette button:nth-child(5)')
  await p.selectOption('#trackShift','-3')
  await p.selectOption('#tone','34')
  await p.locator('.trackBands input').first().fill('4')
  await p.tap('#stringOptions summary')
  const string=p.locator('#stringsEditor select').first(),pitch=+await string.inputValue()-1
  await string.selectOption(String(pitch))
  await p.fill('#capo','1')
  await p.tap('#trackForm button.primary')
  await tap('edgeHandle');await tap('pitchUp');await close()
  const check=()=>p.evaluate(n=>{
   const [g,t,d]=tracks()
   return activeTrack()===g&&t.trackColor==='#c34885'&&t.name==='Low end'&&t.tone===34&&t.eq[0]===4&&
    t.capo===1&&t.tuning[0]===n&&playbackPitch(t,50)===48&&playbackPitch(g,50)===51&&playbackPitch(d,50)===50
  },pitch)
  assert.ok(await check())
  await p.reload();await tap('resumeTab');assert.ok(await check())
  await p.tap(row);assert.ok(await p.evaluate(()=>activeTrack()===tracks()[1]))
  await tap('inkHandle');await p.waitForTimeout(260);await tap('editMode');await p.waitForFunction('!playback.open')
  await p.evaluate(()=>openPad(0,0,0))
  await p.tap('[data-key="7"]');await p.tap('[data-key=len4]')
  assert.ok(await p.evaluate(()=>activeTrack().bars[0][0][0]===7&&activeTrack().fx[noteId(0,0,0)].len===4))
  assert.deepEqual(errors,[])
  console.log('Touch hold, swipe, pitch isolation, color, strings, EQ, reload and rhythm passed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
