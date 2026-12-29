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
  await tap('logo');await tap('layoutTab')
  await p.selectOption('#drawerPin','tempo')
  await p.selectOption('#drawerStart','practiceTools')
  await tap('hideControls');await shot('layout14');await tap('closeMenu')
  await p.tap('.trackRow:nth-child(3) .pickTrack')
  await p.click('.trackRow:nth-child(3) .pickTrack',{button:'right'})
  await p.selectOption('#editKit','metal')
  await p.tap('#trackForm button.primary')
  await tap('edgeHandle')
  await p.waitForSelector('#practiceTools')
  assert.equal(await p.locator('#metalKit,#previewDistance').count(),0)
  assert(await p.isVisible('#pinnedTool #speed'))
  await close();await p.click('.trackRow:nth-child(3) .pickTrack',{button:'right'});await p.locator('.trackBands input').first().fill('4');await tap('close')
  await tap('logo');await tap('appTab');await p.tap('#calibrate summary')
  await p.fill('#delayMs','95');await tap('syncTest')
  await p.waitForSelector('#syncFlash.lit');await shot('sound14')
  await tap('syncTest');await tap('closeMenu');await tap('play')
  await p.waitForFunction('playing&&channels.length&&cursor>0')
  assert(await p.evaluate(()=>activeTrack().metal&&channels[2].bands[0].gain.value>3.9&&presets.get(128).metal.has(36)))
  await p.click('.trackRow:nth-child(3) .pickTrack',{button:'right'});await p.locator('.trackBands input').nth(1).fill('-3');await tap('close')
  assert(await p.evaluate(()=>Math.abs(context.currentTime-displayNow()-.095)<.01&&playing))
  await tap('play');await tap('logo');await tap('appTab');await tap('syncReset');await tap('closeMenu');await tap('edgeHandle')
  await page('practice');await tap('showInstrument');await tap('mirrorViewer')
  await tap('bigViewer');await p.waitForFunction('!playback.open&&fullSheet')
  assert(await p.isVisible('#viewerReadout'))
  await shot('big14')
  await p.setViewportSize({width:780,height:338})
  await p.waitForFunction("document.querySelector('#instrumentCanvas').clientWidth>650")
  await shot('wide14')
  assert(await p.evaluate(()=>{
   const c=document.querySelector('#instrumentCanvas')
   const render=pitch=>{paintInstrument(activeTrack(),[{pitch,strength:1}]);return c.toDataURL()}
   return render(35)!==render(36)&&render(42)!==render(46)
  }))
  await tap('exitFull')
  await p.setViewportSize({width:360,height:750})
  await tap('edgeHandle');await page('loop');await tap('loopSection');await p.waitForFunction('!playback.open&&ab');await tap('edgeHandle');await page('loop');await tap('trainerOn')
  await p.selectOption('#startPercent','80');await p.selectOption('#trainEvery','2')
  await p.selectOption('#loopCount','1')
  await shot('loops14');await close()
  await p.evaluate(()=>{song.bpm=200;practice.delay=110;setLoop(0,2)})
  await tap('play')
  await p.waitForFunction('pass===2&&countBeats===1')
  assert.equal(await p.evaluate(()=>percent),80)
  await p.waitForFunction('pass===3&&countBeats===1')
  assert.equal(await p.evaluate(()=>percent),85)
  await p.evaluate(()=>{stop();clearLoop();switchPart(0);practice.delay=0})
  assert(await p.evaluate(()=>!delayedPasses.length))
  await tap('play');await p.waitForSelector('#wakePlayer')
  await tap('wakePlayer')
  assert(await p.evaluate(()=>playing&&!document.body.classList.contains('quietPlayer')))
  await tap('play')
  assert(await p.evaluate(()=>!playing&&practice.lefty))
  await p.evaluate(()=>{saveControls()})
  await p.reload();await tap('resumeTab')
  assert(await p.evaluate(()=>training.every===2&&training.count===1&&practice.drawerPin==='tempo'&&tracks()[2].eq[0]===4&&tracks()[2].metal))
  const result=await p.evaluate(async()=>{
   await Promise.all([27,30,128].map(loadPreset))
   const offline=new OfflineAudioContext(2,64000,32000)
   context=offline
   channels=[]
   song.tracks[0].tone=30;song.tracks[1].tone=27
   const mixOut=context.createGain()
   output=mixOut;reverb=context.createGain()
   const limiter=createMaster(context)
   mixOut.connect(limiter);reverb.gain.value=0
   connectTracks()
   for(let i=0;i<32;i++){
    const t=i*.05
    for(const n of [35,36,38,42,49])playPitch(tracks()[2],channels[2],n,t,.1,127)
    for(const j of [0,1])pluck(0,i%9,t,.15,125,tracks()[j],channels[j])
   }
   const audio=await offline.startRendering()
   const data=audio.getChannelData(0)
   let peak=0
   for(const v of data)peak=Math.max(peak,Math.abs(v))
   return {peak}
  })
  console.log(result)
  assert(result.peak>.1&&result.peak<.97)
  assert.deepEqual(errors,[])
  console.log('Practice, viewer, audio graph, sync, persistence and layout checks passed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
