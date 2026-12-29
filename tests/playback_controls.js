const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined})
 try{
  const page=await browser.newPage({viewport:{width:360,height:750},hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.route('http://localhost/player',r=>r.fulfill({path:path.resolve(__dirname,'../build',process.argv[2]||'Fretline.html'),contentType:'text/html'}))
  await page.route('**/sounds/*.ogg',r=>r.fulfill({path:path.resolve(__dirname,'../build/sounds',r.request().url().split('/').pop()),contentType:'audio/ogg'}))
  const bank={}
  for(const id of [25,128])bank[id]=fs.readFileSync(path.resolve(__dirname,'../build/sounds/'+id+'.ogg'),'base64')
  await page.addInitScript(samples=>{
   window.FretlineAudio={preset:id=>samples[id]}
   localStorage.setItem('fretline-tour-seen','1')
   localStorage.setItem('fretline-launch','sheet')
  },bank)
  if(process.env.CPU_RATE){
   const cdp=await page.context().newCDPSession(page)
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.CPU_RATE)})
   page.setDefaultTimeout(60000)
  }
  await page.goto('http://localhost/player')
  await page.waitForFunction('!!song')
  await page.evaluate(async drums=>{
   const base=bandDemo().tracks[0]
   const bars=Array.from({length:512},(_,i)=>base.bars[i%8].map(row=>Array.from({length:32},(_,j)=>j%4?null:row[j/4])))
   song=library.songs[0]={name:'Control stress',bpm:160,div:8,columns:32,blocks:512,groups:1,selected:0,mixOpen:true,
    tracks:Array.from({length:14},(_,i)=>({name:'Guitar '+i,program:25,bars,volume:15}))}
   if(drums){
    const hits=[36,38,42,45,47,50,51,55,49,41]
    song.tracks[0]={name:'Drums',percussion:true,metal:true,eq:[1,-1,2],volume:15,
     events:Array.from({length:16384},(_,i)=>[[hits[i%hits.length],1,100],[i%2?42:36,1,95]])}
   }
   if(drums)song.tracks[0].events[16383]=[[36,1,.8],[42,1,.8],[38,1,.8],[49,1,.8]]
   draw()
   if(drums){
    const last=barNodes[511],height=last.offsetHeight
    if(document.querySelectorAll('.eventStep').length>=16384)throw Error('All drum rows mounted')
    showCursor(16383,true)
    if(last.offsetHeight!==height||last.querySelectorAll('.here span').length!==4)throw Error('Last drum chord shifted or incomplete')
    showCursor(0,true)
   }
   await save()
   if(!largeLibrary)throw Error('Expected IndexedDB')
  },process.env.VIEWER==='drums')
  if(process.env.VIEWER)await page.evaluate(()=>document.querySelector('#showInstrument').click())
  await page.click('#play')
  await page.waitForFunction('playing&&channels.length===14&&cursor>0')
  // A partial drag must follow each movement, even between row boundaries.
  const grip=page.locator('#mixResize'),box=await grip.boundingBox()
  const before=await page.evaluate(()=>[origin,document.querySelector('#instrumentView').getBoundingClientRect().top])
  const x=box.x+box.width/2,y=box.y+box.height/2
  await page.mouse.move(x,y)
  await page.mouse.down()
  for(const delta of [6,12,17,25,33,45,57,65,41,20,0]){
   await page.mouse.move(x,y-delta)
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   const pos=await grip.boundingBox()
   assert(Math.abs(pos.y-box.y+delta)<2,'Grip moved '+(box.y-pos.y)+' instead of '+delta)
   const top=await page.evaluate(()=>document.querySelector('#instrumentView').getBoundingClientRect().top)
   assert(Math.abs(top-before[1])<2)
  }
  await page.mouse.up()
  assert(await page.evaluate(start=>playing&&origin===start,before[0]))
  await page.waitForFunction('!pendingControl&&!dirtySongs.has(song)')
  if(process.env.PROFILE)await page.evaluate(()=>window.profileSwitches=true)
  const result=await page.evaluate(async()=>{
   const original=origin,buses=channels.slice(),times=[]
   let writes=0,levels=0,next=scheduled,missed=0
   const cost={}
   for(const name of ['renderSheet','measureLayout','sectionHeaders','fillLine','arrangeMeasures','showCursor','prepareTies','barWarnings','refreshMix']){
    if(!window[name]||!window.profileSwitches)continue
    const orig=window[name]
    window[name]=function(...args){
     const t=performance.now(),res=orig(...args)
     cost[name]=(cost[name]||0)+performance.now()-t
     return res
    }
   }
   const switches=[],paints=[],paint=paintInstrument,motionTimes=[],tickMotion=viewerMotionTick
   viewerMotionTick=function(now){
    const t=performance.now()
    tickMotion(now)
    motionTimes.push(performance.now()-t)
   }
   paintInstrument=function(track,notes){
    const t=performance.now()
    paint(track,notes)
    if(track.percussion)paints.push(performance.now()-t)
   }
   const stepPlayer=playStep
   playStep=function(track,ch,i,...args){
    if(ch===buses[0]){
     if(i!==next)missed++
     next=i+1
    }
    return stepPlayer(track,ch,i,...args)
   }
   const stringify=JSON.stringify,gain=AudioParam.prototype.setTargetAtTime
   JSON.stringify=function(value,...args){
    if(value===song||value===library)writes++
    return stringify(value,...args)
   }
   AudioParam.prototype.setTargetAtTime=function(...args){
    if(buses.some(c=>c.bus.gain===this))levels++
    return gain.apply(this,args)
   }
   const buttons=['.mute','.solo','.solo','.mute']
   for(let i=0;i<24;i++){
    const t=performance.now()
    document.querySelector(buttons[i%4]).click()
    times.push(performance.now()-t)
    await new Promise(resolve=>setTimeout(resolve,25))
   }
   const tapWrites=writes
   for(const i of [1,2,0,1]){
    const start=performance.now()
    document.querySelectorAll('.pickTrack')[i].click()
    switches.push(Math.round(performance.now()-start))
    await new Promise(resolve=>setTimeout(resolve,40))
   }
   document.querySelectorAll('.solo')[1].click()
   const vol=document.querySelectorAll('#trackList input')[1]
   vol.value=42
   for(const type of ['input','change'])vol.dispatchEvent(new Event(type))
   await new Promise(resolve=>setTimeout(resolve,100))
   const burstWrites=writes
   await new Promise(resolve=>setTimeout(resolve,950))
   const continuous=playing&&original===origin&&buses.every((c,i)=>channels[i]===c)&&cursor>1
   const level=channels[1].bus.gain.value
   const beforeStop=writes
   document.querySelectorAll('.mute')[2].click()
   stop()
   playStep=stepPlayer
   JSON.stringify=stringify
   AudioParam.prototype.setTargetAtTime=gain
   viewerMotionTick=tickMotion
   motionTimes.sort((a,b)=>a-b)
   paintInstrument=paint
   paints.sort((a,b)=>a-b)
   return {cost,switches,sampled:!!presets.get(25)?.buffer&&(!tracks()[0].percussion||!!presets.get(128)?.metal?.size),motionFrames:motionTimes.length,motionP95ms:motionTimes[Math.floor(motionTimes.length*.95)],drumFrames:paints.length,paintP95ms:paints[Math.floor(paints.length*.95)],missed,burstWrites,tapWrites,beforeStop,levels,continuous,level,tapMs:times.reduce((a,b)=>a+b,0)}
  })
  console.log(result)
  assert(result.sampled)
  if(process.env.VIEWER)assert(result.motionFrames>0)
  if(process.env.VIEWER==='drums')assert(result.drumFrames>=8)
  // Reload after IndexedDB commits the final mute from stop().
  await page.waitForFunction('!dirtySongs.has(song)')
  await page.reload()
  await page.waitForFunction('!!song')
  assert(await page.evaluate(()=>song.selected===1&&song.tracks[1].solo&&song.tracks[2].mute&&song.tracks[1].volume===42&&song.tracks.length===14))
  assert.deepEqual(errors,[])
  assert(result.continuous&&Math.abs(result.level-.42)<.01)
  assert.equal(result.missed,0)
  assert.equal(result.tapWrites,0)
  assert.equal(result.burstWrites,0)
  assert.equal(result.beforeStop,1)
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
