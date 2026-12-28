const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined})
 try{
  const page=await browser.newPage({viewport:{width:360,height:750},hasTouch:true,isMobile:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.route('http://localhost/player',r=>r.fulfill({path:path.resolve(__dirname,'../build',process.argv[2]||'Fretline.html'),contentType:'text/html'}))
  await page.addInitScript(()=>{
   localStorage.setItem('fretline-tour-seen','1')
   localStorage.setItem('fretline-launch','sheet')
  })
  await page.goto('http://localhost/player')
  await page.waitForFunction('!!song')
  await page.evaluate(async()=>{
   const base=bandDemo().tracks[0]
   const bars=Array.from({length:512},(_,i)=>base.bars[i%8].map(row=>Array.from({length:32},(_,j)=>j%4?null:row[j/4])))
   song=library.songs[0]={name:'Control stress',bpm:160,div:8,columns:32,blocks:512,groups:1,selected:0,mixOpen:true,
    tracks:Array.from({length:14},(_,i)=>({name:'Guitar '+i,program:25,bars,volume:15}))}
   draw()
   await save()
   if(!largeLibrary)throw Error('Expected IndexedDB')
  })
  if(process.env.VIEWER)await page.evaluate(()=>document.querySelector('#showInstrument').click())
  await page.click('#play')
  await page.waitForFunction('playing&&channels.length===14&&cursor>0')
  const result=await page.evaluate(async()=>{
   const original=origin,buses=channels.slice(),times=[]
   let writes=0,levels=0,next=scheduled,missed=0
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
    document.querySelectorAll('.pickTrack')[i].click()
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
   return {missed,burstWrites,tapWrites,beforeStop,levels,continuous,level,tapMs:times.reduce((a,b)=>a+b,0)}
  })
  console.log(result)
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
