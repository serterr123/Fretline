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
  const bank={}
  for(const id of [25,33,128])bank[id]=require('node:fs').readFileSync('build/sounds/'+id+'.ogg','base64')
  await p.addInitScript(samples=>{window.FretlineAudio={preset:id=>samples[id]}},bank)
  await p.goto('https://appassets.androidplatform.net/Fretline.html')
  const tap=id=>p.tap('#'+id)
  const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:'build/'+n+'.png'})}
  await tap('resumeTab')

  await p.tap('#inkHandle');await p.waitForTimeout(260);await p.tap('#editMode');await p.waitForFunction('!playback.open')
  await p.evaluate(async()=>{
   await loadPreset(programOf(activeTrack()))
   activeTrack().mute=true
   tracks()[1].solo=true
   refreshMix()
   window.hits=[]
   const original=sampleNote
   sampleNote=(track,ch,pitch,t,duration,velocity,string,pm,fx)=>{
    const sampled=original(track,ch,pitch,t,duration,velocity,string,pm,fx)
    hits.push({pitch,velocity,pm,fx,sampled,gain:ch.bus.gain.value,t})
    return sampled
   }
  })
  const note=()=>p.tap('[data-bar="0"] [data-string="5"][data-col="0"]')
  const key=k=>p.tap('[data-key="'+k+'"]')
  const page=id=>p.tap('[data-page="'+id+'"]')
  const last=()=>p.evaluate(()=>hits.at(-1))
  await note()
  await key('more');await key('15')
  const original=await last()
  await note()
  await p.evaluate(()=>{
   window.monitor=context.createAnalyser()
   monitor.fftSize=4096
   output.connect(monitor)
  })
  await key('17')
  await p.waitForFunction(()=>{
   const samples=new Float32Array(monitor.fftSize)
   monitor.getFloatTimeDomainData(samples)
   return samples.some(v=>Math.abs(v)>.001)
  })
  const changed=await last()
  assert.equal(changed.pitch,original.pitch+2)
  assert(changed.sampled&&changed.gain>0)
  assert(await p.evaluate(()=>editChannel.sources.size>0&&channels.length===0))
  await note();await page('hands');await key('palm')
  assert.equal((await last()).pm,true)
  await note();await page('dynamics');await key('ghost')
  const ghost=await last()
  assert(ghost.pm&&ghost.velocity<changed.velocity)
  await note();await page('hands')
  const saved=await p.evaluate(()=>JSON.stringify([song,historyStack.length,cursor]))
  await key('trill')
  await p.selectOption('#trillTarget','20')
  await p.evaluate(()=>hits.length=0)
  await key('rate16')
  const trill=await p.evaluate(()=>hits)
  assert.deepEqual(trill.map(h=>h.pitch),[0,3,0,3].map(d=>changed.pitch+d))
  assert(trill.every(h=>h.pm&&h.sampled&&h.velocity===ghost.velocity))
  assert.equal(await p.evaluate(()=>JSON.stringify([song,historyStack.length,cursor])),saved)
  await key('applyRepeat')
  assert.equal((await last()).fx.repeat,'trill')
  await note();await page('hands');await key('bend')
  await key('300')
  assert((await last()).fx.bend.some(v=>v[1]===300))
  await key('back')
  assert(await p.evaluate(()=>!activeTrack().fx[noteId(0,0,5)].bend))
  await page('hands');await key('harmonic')
  await p.selectOption('#harmonicType','3')
  assert.equal((await last()).fx.harmonic.type,3)
  await key('back')
  await page('frets');await key('erase')
  assert(await p.evaluate(()=>!editChannel&&activeTrack().mute&&tracks()[1].solo&&!playing))
  await note()
  await p.evaluate(()=>{
   // A decode resolving after a newer action must never replay a stale note.
   const program=programOf(activeTrack()),preset=presets.get(program)
   presets.set(program,{ready:new Promise(resolve=>window.releasePreset=()=>{
    presets.set(program,preset);resolve()
   })})
  })
  await key('3')
  await p.evaluate(async()=>{
   stopPreview()
   const count=hits.length
   releasePreset()
   await Promise.resolve()
   if(hits.length!==count||editChannel)throw Error('Stale preview')
  })
  await note();await key('5')
  await tap('play')
  await p.waitForFunction('playing&&channels.length>0')
  assert(await p.evaluate(()=>!editChannel&&channels[0].mixLevel===0&&channels[1].mixLevel>0))
  await tap('play')
  assert.deepEqual(errors,[])
  console.log('Fret, sampled instrument, mute/solo isolation, palm, ghost, trill, bend, harmonic, erase and playback passed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
