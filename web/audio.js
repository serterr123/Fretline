// A plucked string with a short pick transient, a decaying harmonic series and a small room.
let context, output, reverb, compressor, soundBank=new Map()
// Let the Android audio device sleep after the last preview or room tail.
let idleAudio
function restAudio(){
 clearTimeout(idleAudio)
 if(!context||context.state==='closed'||typeof context.startRendering==='function')return
 idleAudio=setTimeout(()=>{
  if(playing)return
  if(channels.some(ch=>ch.sources.size)){restAudio();return}
  silence()
  if(context.state==='running')context.suspend().catch(()=>{})
 },3000)
}
function createMaster(context){
  const compressor=context.createDynamicsCompressor()
  compressor.threshold.value=-16;compressor.knee.value=9;compressor.ratio.value=5
  compressor.attack.value=.004;compressor.release.value=.15
  // Fixed output ceiling after the room return and master compressor.
  const ceiling=context.createWaveShaper()
  ceiling.curve=Float32Array.from({length:2049},(_,i)=>{
   const x=i/1024-1,a=Math.abs(x)
   return Math.sign(x)*(a<.83?a:.83+.13*Math.tanh((a-.83)/.13))
  })
  compressor.connect(ceiling);ceiling.connect(context.destination)
  return compressor
}
function unlock(){
 if(!context){
  context=new (window.AudioContext||window.webkitAudioContext)()
  compressor=createMaster(context)
  output=context.createGain();output.gain.value=.86;output.connect(compressor)
  const impulse=context.createBuffer(2,Math.round(context.sampleRate*.52),context.sampleRate)
  for(let ch=0;ch<2;ch++){
   const x=impulse.getChannelData(ch)
   for(let j=0;j<x.length;j++)x[j]=(Math.random()*2-1)*Math.exp(-7*j/x.length)*(j<.016*context.sampleRate?0:1)
  }
  reverb=context.createConvolver();reverb.buffer=impulse
  const wet=context.createGain();wet.gain.value=.18;reverb.connect(wet);wet.connect(compressor)
 }
 if(context.state==='suspended')context.resume()
 restAudio()
}
// Shift the live sound only. Score pitches and export events stay in written key.
function playbackPitch(track,pitch){
 return pitch+(track.percussion?0:(song?.transpose||0)+(track.trackShift||0))
}
function sound(s,fret,track=activeTrack()){
 const pitch=playbackPitch(track,(track.tuning||tuning)[s]+(track.capo||0)+fret)
 const key=s+'-'+pitch
 if(soundBank.has(key))return soundBank.get(key)
 const fundamental=440*Math.pow(2,(pitch-69)/12)
 const sr=context.sampleRate,duration=2.9
 const buffer=context.createBuffer(1,Math.floor(sr*duration),sr),a=buffer.getChannelData(0)
 // Advance each partial with a damped oscillator. Higher overtones die away first.
 const harmonics=Math.min(35,Math.floor(9500/fundamental))
 for(let h=1;h<=harmonics;h++){
  const hz=fundamental*h*Math.sqrt(1+.000018*(h*h-1))
  const timbre=Math.sin(Math.PI*h*(.164+s*.008))*Math.cos(.095*h)
  const amp=.64*timbre/Math.pow(h,1.21)*(1+.18*Math.cos(hz*.009))
  const decay=(1.68+.0012*fundamental+.15*h+.044*h*h)
  const r=Math.exp(-decay/sr),angle=2*Math.PI*hz/sr,coeff=2*r*Math.cos(angle)
  let prev=0,now=amp*Math.sin(angle)
  const n=Math.min(a.length,Math.floor(sr*7/decay))
  for(let i=0;i<n;i++){
   a[i]+=now
   const next=coeff*now-r*r*prev
   prev=now;now=next
  }
 }
 let noise=0
 for(let i=0;i<a.length;i++){
  const t=i/sr
  if(t<.07){
   noise=.6*noise+.4*(Math.random()*2-1)
   a[i]+=.103*noise*Math.exp(-t*92)+.035*Math.sin(t*2*Math.PI*195)*Math.exp(-t*65)
  }
  a[i]*=Math.min(1,t*400,(duration-t)*24)
 }
 if(soundBank.size>=80)soundBank.delete(soundBank.keys().next().value)
 soundBank.set(key,buffer)
 return buffer
}
function damp(v,t){
 if(!v)return
 v.g.gain.cancelScheduledValues(t);v.g.gain.setTargetAtTime(0,t,.009)
 if(!v.sample)try{v.p.stop(t+.06)}catch{}
}
let channels=[]
const tracks=()=>song.tracks||[song]
const activeTrack=()=>tracks()[song.selected||0]
function audible(track,solo){
 return !track.mute&&(!solo||track.solo)
}
function mix(){
 const all=tracks(),solo=all.some(t=>t.solo)
 channels.forEach((ch,i)=>{
  const t=all[i],level=audible(t,solo)?(t.volume??100)/100:0
  if(ch.mixLevel===level)return
  ch.mixLevel=level
  ch.bus.gain.setTargetAtTime(level,context.currentTime,.005)
 })
}
function disconnectTrack(ch){
 ch.lfo?.stop()
 ch.bus.disconnect()
 for(const node of ch.sources)try{node.stop()}catch{}
}
function silence(){
 stopPreview()
 for(const ch of channels)disconnectTrack(ch)
 channels=[]
}
// One amp and cabinet per guitar track. The samples retain their pick
// attack, while soft clipping and EQ act on the strings playing together.
const curves=new Map()
function guitarAmp(bus,program){
 let out=bus
 const drive=program===29||program===30
 function chain(node){out.connect(node);out=node}
 function eq(type,hz,gain,q=.72){
  const node=context.createBiquadFilter()
  node.type=type;node.frequency.value=hz;node.gain.value=gain;node.Q.value=q
  chain(node)
 }
 eq('highpass',drive?68:55,0)
 if(drive){
  eq('peaking',290,-3.3,.9)
  eq('peaking',1150,1.8,.72)
  const amount=program===30?3.65:2.05
  if(!curves.has(amount))curves.set(amount,Float32Array.from({length:2049},(_,i)=>
   (Math.tanh(amount*(i/1024-1)+.09)-Math.tanh(.09))*(1.65/amount)))
  const amp=context.createWaveShaper()
  amp.curve=curves.get(amount);amp.oversample='2x'
  chain(amp)
  eq('peaking',145,2.4,.85)
  eq('peaking',1650,1.8,.85)
  eq('peaking',3650,-2.1,1.7)
  eq('lowpass',program===30?4550:5550,0)
 }else{
  eq('peaking',230,1.65)
  eq('peaking',720,-1.4)
  eq('highshelf',3200,program===26?-1.5:1.4)
  if(program===27)eq('peaking',2050,1.65,.85)
  if(program===27||program===31){
   // A quiet, slightly modulated second voice adds width to clean notes.
   const dry=out,blend=context.createGain(),delay=context.createDelay(.05)
   const wet=context.createGain(),depth=context.createGain(),lfo=context.createOscillator()
   delay.delayTime.value=.015;wet.gain.value=.14
   lfo.frequency.value=.68;depth.gain.value=.0011
   lfo.connect(depth);depth.connect(delay.delayTime);lfo.start()
   dry.connect(blend);dry.connect(delay);delay.connect(wet);wet.connect(blend)
   return {out:blend,lfo}
  }
 }
 return {out}
}
// Flat tracks bypass the three filters until a band is actually used.
function applyTrackEq(track,ch){
 if(!ch)return
 if(!ch.bands){
  if(!track.eq?.some(Boolean))return
  let prev=ch.out
  prev.disconnect()
  ch.bands=[['lowshelf',125],['peaking',950],['highshelf',4800]].map(([type,hz])=>{
   const node=context.createBiquadFilter()
   node.type=type;node.frequency.value=hz;node.Q.value=.8
   prev.connect(node);prev=node
   return node
  })
  prev.connect(output);prev.connect(reverb)
 }
 ch.bands.forEach((node,i)=>node.gain.setTargetAtTime(track.eq?.[i]||0,context.currentTime,.01))
}
function connectTrack(track){
 const bus=context.createGain()
 bus.gain.value=0
 let out=bus,lfo
 const program=programOf(track)
 if(program>=24&&program<=31&&!track.dry){
  const amp=guitarAmp(bus,program)
  out=amp.out;lfo=amp.lfo
 }
 if(track.percussion&&track.kitTone){
  out=context.createBiquadFilter();out.type='highshelf';out.frequency.value=2400
  out.gain.value=track.kitTone==='Bright'?6:-8
  bus.connect(out)
 }
 const ch={bus,out,lfo,voices:[],sources:new Set()}
 out.connect(output);out.connect(reverb)
 applyTrackEq(track,ch)
 return ch
}
function connectTracks(){
 channels=tracks().map(connectTrack)
 mix()
}
// The envelope belongs to one voice. Repeated strokes share its progress.
function fadeLevel(fx,progress){
 const u=Math.max(0,Math.min(1,(fx.fadeStart??0)+progress*(fx.fadeSpan??1)))
 return fx.fadeIn&&fx.fadeOut?1-Math.abs(2*u-1):fx.fadeIn?u:1-u
}
function route(ch,p,g,pm=false,t=0,fx,duration){
 p.connect(g)
 let last=g
 function chain(node){last.connect(node);last=node}
 if(fx?.fadeIn||fx?.fadeOut){
  const level=context.createGain()
  const seconds=Math.max(.001,Math.min(duration??.5,pm ? .2:Infinity))
  level.gain.setValueAtTime(fadeLevel(fx,0),t)
  const peak=(.5-(fx.fadeStart??0))/(fx.fadeSpan??1)
  if(fx.fadeIn&&fx.fadeOut&&peak>0&&peak<1)level.gain.linearRampToValueAtTime(1,t+seconds*peak)
  level.gain.linearRampToValueAtTime(fadeLevel(fx,1),t+seconds)
  chain(level)
 }
 if(fx?.kind){
  // Ease in the fretting-hand attack. A tap has a brighter percussive onset.
  const strike=context.createGain(),tap=fx.kind==='T',hammer=fx.kind==='H'
  strike.gain.setValueAtTime(tap?1.55:.04,t)
  strike.gain.linearRampToValueAtTime(tap?1:hammer ? .92:.82,t+(tap ? .045:hammer ? .014:.008))
  chain(strike)
  const tone=context.createBiquadFilter()
  tone.type=tap?'peaking':'lowpass'
  tone.frequency.setValueAtTime(tap?2400:hammer?1550:2750,t)
  if(tap)tone.gain.value=4
  else tone.frequency.exponentialRampToValueAtTime(7400,t+.09)
  chain(tone)
 }
 if(pm){
  // Retain the pick and low-mid thump before damping the string.
  const body=context.createBiquadFilter()
  body.type='peaking';body.frequency.value=174;body.Q.value=.92;body.gain.value=4.8
  const filter=context.createBiquadFilter(),decay=context.createGain()
  filter.type='lowpass';filter.Q.value=.7
  filter.frequency.setValueAtTime(6200,t)
  filter.frequency.exponentialRampToValueAtTime(950,t+.081)
  decay.gain.setValueAtTime(1.65,t)
  decay.gain.setValueAtTime(1.48,t+.05)
  decay.gain.exponentialRampToValueAtTime(.32,t+.125)
  decay.gain.exponentialRampToValueAtTime(.0001,t+.20)
  chain(body);chain(filter);chain(decay)
 }
 last.connect(ch.bus)
 ch.sources.add(p)
 p.onended=()=>{ch.sources.delete(p);p.disconnect();g.disconnect()}
}
// FluidR3 GM. Each program is a mono Vorbis file containing regularly spaced notes.
const gmInfo=JSON.parse(document.getElementById("gmInfo").textContent)
const presets=new Map()
let decoder,loadId=0
function programOf(track){
 return track.percussion?128:track.tone??track.program??25
}
function loadPreset(program){
 if(!presets.has(program)){
  const entry={}
  presets.set(program,entry)
  entry.ready=Promise.resolve().then(async()=>{
   decoder??=new OfflineAudioContext(1,1,32000)
   const source=window.FretlineAudio?.preset(program)||document.getElementById('gm'+program)?.textContent
   if(!source&&document.body.hasAttribute('data-hosted')&&Number.isInteger(program)&&gmInfo[program]){
    const response=await fetch('sounds/'+program+'.ogg')
    if(!response.ok)throw Error('Missing preset '+program)
    entry.buffer=await decoder.decodeAudioData(await response.arrayBuffer())
    return
   }
   if(!source)throw Error('Missing preset '+program)
   const bytes=atob(source),data=new Uint8Array(bytes.length)
   for(let i=0;i<bytes.length;i++)data[i]=bytes.charCodeAt(i)
   entry.buffer=await decoder.decodeAudioData(data.buffer)
  }).then(()=>{
   if(program===128)prepareMetalKit(entry)
  }).catch(()=>{entry.failed=true})
 }
 return presets.get(program).ready
}
// Bound decode work on mobile. Warm audible presets first and defer
// muted parts, without making Play wait for the background queue.
let soundJob=0
function soundOrder(){
 const parts=tracks(),solo=parts.some(t=>t.solo)
 const live=[...new Set([activeTrack(),...parts].filter(t=>audible(t,solo)).map(programOf))]
 const ids=new Set(parts.map(programOf))
 for(const id of presets.keys())if(!ids.has(id))presets.delete(id)
 return {live,rest:[...ids].filter(id=>!live.includes(id))}
}
async function decodeQueue(ids,job){
 async function work(){
  while(job===soundJob&&ids.length){
   const id=ids.shift()
   if(presets.get(id)?.failed)presets.delete(id)
   await loadPreset(id)
  }
 }
 await Promise.all([work(),work()])
}
async function prepareSounds(job=++soundJob,{live,rest}=soundOrder()){
 await decodeQueue(live,job)
 if(job===soundJob&&rest.length)decodeQueue(rest,job)
}
function warmSounds(){
 // Capture the active bank now so an idle callback cannot evict newer loads.
 const job=++soundJob,order=soundOrder()
 const start=()=>{if(job===soundJob)prepareSounds(job,order)}
 if(window.requestIdleCallback)requestIdleCallback(start,{timeout:160})
 else setTimeout(start,16)
}
// Combine pitch effects in one envelope. Positive detuning consumes the
// sample faster, so shorten its safe window before the next note in the bank.
function vibratoDepth(fx){
 return fx?.vibrato==='wide'?85:fx?.vibrato?30:0
}
function maxDetune(fx){
 const peak=(fx?.bend?bendPeak(fx.bend):0)+(fx?.arm?bendPeak(fx.arm):0)
 return peak+Math.max(0,fx?.slide||0,fx?.slideIn||0)*100+vibratoDepth(fx)
}
function applyExpression(source,when,duration,fx,pm=false){
 if(!fx?.vibrato&&!fx?.bend&&!fx?.arm&&!fx?.slide&&!fx?.slideIn)return
 const seconds=Math.min(pm ? .14:60,duration??2.8)
 if(!(seconds>0))return
 const count=1+60*Math.max(1,Math.ceil(seconds*160/60))
 const depth=vibratoDepth(fx)
 const glide=Math.min(.32,seconds*(fx.slideIn&&fx.slide ? .45:.73))
 const ease=x=>x*x*(3-2*x)
 function envelope(curve){
  let k=0
  return fraction=>{
   if(!curve)return 0
   while(k+1<curve.length&&curve[k+1][0]<=fraction)k++
   const [start,value]=curve[k],next=curve[k+1]
   return next?value+(next[1]-value)*Math.max(0,(fraction-start)/(next[0]-start)):value
  }
 }
 const bend=envelope(fx.bend),arm=envelope(fx.arm)
 const points=Float32Array.from({length:count},(_,i)=>{
  const fraction=i/(count-1),t=fraction*seconds
  let cents=depth*Math.sin(2*Math.PI*(depth>50?6.3:5.6)*t)*Math.min(1,t/Math.min(.075,seconds*.3))
  const position=fx.repeatDuration?(fx.repeatOffset+t)/fx.repeatDuration:fraction
  cents+=bend(position)+arm(position)
  // Arrive just before the next pick, even on a short eighth note.
  if(fx.slideIn)cents+=100*fx.slideIn*ease(Math.max(0,1-t/glide))
  if(fx.slide)cents+=100*fx.slide*ease(Math.min(1,Math.max(0,1.08-(seconds-t)/glide)))
  return cents
 })
 source.detune.setValueCurveAtTime(points,when,seconds)
}
// A long tie needs one attack and a continuous sustain. Crossfade the tail
// into the middle of this pitch only, never into its neighbour in the bank.
function loopSample(source,program,index,span,pitch){
 const preset=presets.get(program)
 const loops=preset.loops??=new Map()
 if(!loops.has(index)){
  const sr=preset.buffer.sampleRate,frequency=440*2**((pitch-69)/12)
  const from=Math.round(index*span*sr),start=Math.round(Math.min(.55,span*.3)*sr)
  const seconds=Math.min(.94,span*.5)
  const end=start+Math.round(sr*Math.round(seconds*frequency)/frequency)
  const fade=Math.min(start,Math.round(.14*sr))
  const buffer=context.createBuffer(1,end,sr),data=buffer.getChannelData(0)
  data.set(preset.buffer.getChannelData(0).subarray(from,from+end))
  for(let i=0;i<fade;i++){
   const weight=.5-.5*Math.cos(Math.PI*i/(fade-1))
   data[end-fade+i]=data[end-fade+i]*(1-weight)+data[start-fade+i]*weight
  }
  loops.set(index,{buffer,start:start/sr})
 }
 const loop=loops.get(index)
 source.buffer=loop.buffer
 source.loop=true;source.loopStart=loop.start;source.loopEnd=loop.buffer.duration
}
// Render short transients into copies of the original kit samples once on
// decode, never in the note scheduler. Keep the unprocessed kit available.
function prepareMetalKit(entry){
 const [keys,span]=gmInfo[128],sr=entry.buffer.sampleRate,raw=entry.buffer.getChannelData(0)
 const kit=entry.metal=new Map()
 for(const pitch of [35,36,38,40,41,43,45,47,48,50,42,44,46,49,51,52,55,57,59]){
  const index=keys.indexOf(pitch)
  if(index<0)continue
  const buffer=decoder.createBuffer(1,Math.floor(span*sr),sr)
  const data=buffer.getChannelData(0),start=Math.round(index*span*sr)
  const kick=pitch<=36,snare=pitch===38||pitch===40,tom=[41,43,45,47,48,50].includes(pitch)
  const freq=kick?58:snare?199:93+(pitch-41)*10
  let body=0,air=0,phase=0,seed=pitch
  for(let j=0;j<data.length;j++){
   const t=j/sr,x=raw[start+j]||0
   body+=.048*(x-body);air+=.54*(x-air)
   let y=x
   if(kick||snare||tom){
    if(t<.32){
     phase+=2*Math.PI*freq*(1+.92*Math.exp(-t*66))/sr
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     const click=(seed/2147483648-1)*Math.exp(-t*320)
     y+=(kick ? .24 : .115)*Math.sin(phase)*Math.exp(-t*(kick?24:31))+(kick ? .21 : .105)*click
    }
    y+=.26*(x-air)-.08*body
   }else y=.94*x-.32*body+.11*(x-air)
   data[j]=Math.max(-.99,Math.min(.99,y))
  }
  kit.set(pitch,buffer)
 }
}
// Playback only. Keep the written velocity, timing and MIDI exports intact.
const kitLevels=new Map([
 [35,1.26],[36,1.26],[38,1.2],[40,1.2],
 ...[49,51,52,53,55,57,59].map(key=>[key,.68])
])
// Independent cycles avoid repeating the same attack every bar.
const hatLevels=[1,.87,.96,.91,1.03,.86,.98,.89,.94,.88,1.01,.92,.97]
const hatCents=[0,-23,14,-10,21,-16,8]
function drumStrike(ch,pitch){
 if(pitch!==42&&pitch!==44&&pitch!==46)return {gain:kitLevels.get(pitch)??1,rate:1}
 const i=ch.hatIndex||0
 ch.hatIndex=i+1
 return {gain:.78*hatLevels[i%hatLevels.length],rate:2**(hatCents[i%hatCents.length]/1200),hat:true}
}
function sampleNote(track,ch,pitch,t,duration,velocity,string,pm=false,fx){
 const program=programOf(track),buffer=presets.get(program)?.buffer
 if(!buffer)return false
 const [keys,span]=gmInfo[program]
 const index=keys.reduce((best,k,i)=>Math.abs(pitch-k)<Math.abs(pitch-keys[best])?i:best,0)
 const source=context.createBufferSource(),g=context.createGain()
 const strike=track.percussion?drumStrike(ch,pitch):null
 const rate=(strike?.rate??1)*2**((track.percussion?(track.kitPitch||0):pitch-keys[index])/12)
 source.playbackRate.value=rate
 route(ch,source,g,pm,t,fx,duration)
 // Choke notes on the same string, and open hats when a closed hat follows.
 const slot=strike?.hat?'hat':string
 if(slot!=null){
  damp(ch.voices[slot],t)
  ch.voices[slot]={p:source,g,sample:true}
 }
 const offset=fx?.kind==='H' ? .037:fx?.kind==='P' ? .021:0
 const available=(span-.012-offset)/(rate*2**(maxDetune(fx)/1200))
 const release=fx?.short ? .018:.065
 const sustain=!track.percussion&&!pm&&duration!=null&&duration>available&&span>=1
 if(sustain)loopSample(source,program,index,span,keys[index])
 else source.buffer=(track.percussion&&track.metal&&presets.get(program).metal?.get(pitch))||buffer
 const end=t+(track.percussion?available:sustain?duration+release:Math.min(available,(duration??2.8)+release))
 const gain=(strike ? .99*strike.gain : .83)*(velocity/100)**1.35
 g.gain.setValueAtTime(gain,t)
 if(sustain)g.gain.linearRampToValueAtTime(gain*Math.max(program>=26&&program<=31 ? .61 : .28,Math.exp(-duration*.085)),end-release)
 else g.gain.setValueAtTime(gain,Math.max(t,end-release))
 g.gain.linearRampToValueAtTime(0,end)
 applyExpression(source,t,Math.min(end-t,duration??2.8),fx,pm)
 source.start(t,(source.buffer!==buffer?0:index*span)+offset)
 source.stop(pm?Math.min(end,t+.2):end)
 return true
}
// A dead string makes a short contact noise without a sustained pitch.
function deadString(ch,s,t,velocity,fx){
 const p=context.createBufferSource(),g=context.createGain()
 const sr=context.sampleRate,buffer=context.createBuffer(1,Math.floor(sr*.075),sr)
 const data=buffer.getChannelData(0)
 let low=0
 for(let i=0;i<data.length;i++){
  const time=i/sr,noise=Math.random()*2-1
  low=.74*low+.26*noise
  data[i]=(.35*low+.07*noise+.12*Math.sin(2*Math.PI*320*time))*Math.exp(-time*78)
 }
 p.buffer=buffer
 if(s!=null){damp(ch.voices[s],t);ch.voices[s]={p,g}}
 route(ch,p,g,false,t,fx,.075);g.gain.setValueAtTime(velocity/100,t);p.start(t)
}
function pluck(s,f,t,duration=null,velocity=100,track=activeTrack(),ch=null,pm=false,fx){
 if(!ch){connectTracks();ch=channels[song.selected||0]}
 if(fx?.dead)return deadString(ch,s,t,velocity,fx)
 if(sampleNote(track,ch,playbackPitch(track,(track.tuning||tuning)[s]+(track.capo||0)+f),t,duration,velocity,s,pm,fx))return
 const p=context.createBufferSource(),g=context.createGain()
 p.buffer=sound(s,f,track);applyExpression(p,t,duration,fx,pm);route(ch,p,g,pm,t,fx,duration)
 damp(ch.voices[s],t);ch.voices[s]={p,g}
 g.gain.setValueAtTime(Math.sqrt(velocity/100),t)
 p.start(t)
 if(pm)p.stop(t+.2)
 if(duration!==null)damp(ch.voices[s],t+Math.max(.035,duration))
}
function drumBuffer(pitch){
 const key='kit'+pitch
 if(soundBank.has(key))return soundBank.get(key)
 const kick=pitch===35||pitch===36,snare=[37,38,39,40].includes(pitch)
 const tom=[41,43,45,47,48,50].includes(pitch),hat=[42,44,46].includes(pitch)
 const span=kick ? .42 : snare ? .26 : tom ? .36 : hat&&pitch!==46 ? .10 : .70
 const sr=context.sampleRate,buffer=context.createBuffer(1,Math.floor(sr*span),sr),a=buffer.getChannelData(0)
 let prev=0
 for(let i=0;i<a.length;i++){
  const t=i/sr,n=Math.random()*2-1
  const tone=Math.sin(2*Math.PI*((kick?53:snare?185:85+(pitch-41)*12)*t+.8*(1-Math.exp(-90*t))))
  a[i]=(kick ? .86*tone : tom ? .56*tone : snare ? .23*tone+.46*n : .19*(n-prev))*Math.exp(-6*t/span)
  prev=n
 }
 if(soundBank.size>=80)soundBank.delete(soundBank.keys().next().value)
 soundBank.set(key,buffer)
 return buffer
}
function playPitch(track,ch,pitch,t,duration,velocity,pm=false,fx){
 pitch=playbackPitch(track,pitch)
 if(fx?.short)duration=Math.max(.025,Math.min(.095,duration*.32))
 if(fx?.ghost)velocity*=.56
 if(fx?.dead)return deadString(ch,null,t,velocity,fx)
 if(fx?.ring&&!fx.repeat)duration=Math.max(duration,2.8)
 if(fx?.accent)velocity=Math.min(150,velocity*1.28)
 if(sampleNote(track,ch,pitch,t,duration,velocity,null,pm,fx))return
 const g=context.createGain(),v=velocity/127
 if(track.percussion){
  const hit=context.createBufferSource()
  const strike=drumStrike(ch,pitch)
  hit.buffer=drumBuffer(pitch)
  hit.playbackRate.value=strike.rate*2**((track.kitPitch||0)/12)
  if(strike.hat){
   damp(ch.voices.hat,t)
   ch.voices.hat={p:hit,g,sample:true}
  }
  route(ch,hit,g);g.gain.value=v*strike.gain;hit.start(t);return
 }
 const osc=context.createOscillator(),prog=track.program??0
 const bass=prog>=32&&prog<40,keys=prog<16,soft=prog>=40&&prog<56
 osc.type=bass||keys?'triangle':soft?'sine':prog>=28&&prog<=31?'sawtooth':'triangle'
 osc.frequency.value=440*2**((pitch-69)/12)
 const peak=Math.max(.001,v*(bass ? .48 : soft ? .27 : .22)),attack=Math.min(duration/2,soft ? .05 : .009)
 g.gain.setValueAtTime(0,t)
 g.gain.linearRampToValueAtTime(peak,t+attack)
 g.gain.exponentialRampToValueAtTime(peak*(keys ? .18 : .72),t+duration)
 g.gain.exponentialRampToValueAtTime(.0001,t+duration+.08)
 applyExpression(osc,t,duration,fx,pm);route(ch,osc,g,pm,t,fx,duration);osc.start(t);osc.stop(t+duration+.1)
}
// Repeated notes end when another note takes over the same string.
function followingNote(track,b,c,s,limit=Infinity){
 if(!track.bars[b])return null
 const n=track.bars[b].length
 let start
 for(let k=b;k<track.bars.length;k++){
  if(start!=null&&blockStart(k)>=start+limit+1)break
  for(const slot of beatSlots(track,k)){
   const current=k===b&&slot.c===c
   if(!current&&track.bars[k][s][slot.c]==null)continue
   const at=blockStart(k)+slot.at+(track.dynamics?.[noteId(k,slot.c,s,n)]?.[2]||0)
   if(current)start=at
   else if(start!=null)return {steps:Math.max(0,at-start),fret:track.bars[k][s][slot.c]}
  }
 }
 return null
}
// Resolve the fret at playback and when drawing so changing the next note
// (including across a bar line) also changes the slide's pitch and direction.
function resolveSlide(track,b,c,s,fret,fx){
 if(!fx?.toNext)return fx
 const next=followingNote(track,b,c,s)
 return {...fx,slide:next?next.fret-fret:null,slideSteps:next?.steps}
}
// Preview only the edited string. Keep its signal separate from transport
// channels so a muted track or a solo elsewhere cannot hide the edit.
let editChannel=null,previewId=0
function stopPreview(){
 previewId++
 if(!editChannel)return
 disconnectTrack(editChannel)
 editChannel=null
}
function previewEdit(note,fx=note.fx,quarter=false){
 if(!editing||playing)return
 const {b,c,s,span}=note,track=activeTrack(),fret=track.bars?.[b]?.[s]?.[c]
 stopPreview()
 if(fret==null)return
 unlock()
 const request=previewId,program=programOf(track)
 function play(){
  if(request!==previewId||playing||!editing||track!==activeTrack()||document.hidden)return
  const ch=editChannel=connectTrack(track)
  ch.bus.gain.value=(track.volume||80)/100
  const when=context.currentTime+.012
  const ratio=song.bpm/bpmAt(elapsedStep)
  const real=t=>when+(t-when)*ratio
  real.until=when+3
  perform(track,ch,b,c,s,fret,when,span,real,{fx,quarter})
 }
 if(presets.get(program)?.buffer)play()
 else loadPreset(program).then(play)
}
function strokes(fx,duration,play,bpm=song.bpm){
 if(!fx?.repeat){play(0,0,duration);return}
 const period=240/bpm/fx.rate
 const count=Math.min(128,Math.ceil(duration/period-.00001))
 for(let i=0;i<count;i++){
  const t=i*period
  play(i,t,Math.min(period*.94,duration-t))
 }
}
function perform(track,ch,b,c,s,fret,when,span,real,preview){
 const id=noteId(b,c,s,track.bars[b].length)
 const dyn=track.dynamics?.[id]
 let fx=resolveSlide(track,b,c,s,fret,preview?preview.fx:track.fx?.[id])
 // A legato destination skips the pick transient only during continuous play.
 if(Math.abs((ch?.voices?.[s]?.legatoEnd??-1)-when)<.025&&!fx?.kind)fx={...fx,kind:'H'}
 const tie=tiesFor(track).get(id)
 if(!preview&&ch&&tie&&tie.id!==id)return
 let duration=fx?.len?240/song.bpm/fx.len:dyn?dyn[0]*step():null
 if(fx?.repeat)duration??=60/song.bpm
 if(fx?.dotted)duration=(duration??span*step())*1.5
 if(fx?.ring&&!fx.repeat)duration=Math.max(duration||0,2.8)
 if(fx?.slideSteps!=null)duration=Math.min(duration??Infinity,fx.slideSteps*step())
 if(fx?.slide||fx?.slideIn||fx?.bend||fx?.arm||fx?.fadeIn||fx?.fadeOut)duration??=span*step()
 if(fx?.short)duration=Math.max(.025,Math.min(.095,(duration??span*step())*.32))
 if(tie&&tie.id===id)duration=(tie.end-tie.at)*step()
 if(track.rests&&!tie&&!fx?.ring&&!dyn){
  const bar=barOfBlock(b),rests=track.rests[bar]
  if(rests?.length){
   const at=blockStart(b)+beatSlots(track,b).find(x=>x.c===c).at+(dyn?.[2]||0)
   const next=rests.find(([a])=>sectionStep(bar)+a*(song.div||2)>at+1e-5)
   if(next)duration=Math.min(duration??Infinity,(sectionStep(bar)+next[0]*(song.div||2)-at)*step())
  }
 }
 const velocity=Math.min(150,(fx?.velocity??dyn?.[1]??100)*(fx?.accent?1.28:1)*(fx?.ghost ? .56:1))
 if(preview?.quarter)duration=60/song.bpm
 if(fx?.repeat&&!preview?.quarter){
  if(ch)duration=Math.min(duration,(followingNote(track,b,c,s,duration/step())?.steps??Infinity)*step())
  else {connectTracks();ch=channels[song.selected||0]}
 }
 if(fx?.grace&&!fx.dead){
  duration??=span*step()
  const lead=Math.min(step()*(song.div||2)/8,duration*.4)
  const grace=fx.grace.fret
  if(ch?.emit)ch.emit((track.tuning||tuning)[s]+(track.capo||0)+grace,when,lead,velocity*.78,false,null,s,grace)
  else{
   if(!ch){connectTracks();ch=channels[song.selected||0]}
   const t=real?real(when):when
   const end=real?Math.min(real.until??Infinity,real(when+lead)):when+lead
   if(end>t)pluck(s,grace,Math.max(context.currentTime,t),end-t,velocity*.78,track,ch)
  }
  when+=lead;duration-=lead
 }
 strokes(fx,duration,(i,delay,hold)=>{
  const trill=i>0&&fx.repeat==='trill',target=trill&&i%2?fx.target:fret
  const kind=(target>fret||target===fret&&fx?.target<fret)?'H':'P'
  let effect=trill?{...fx,kind}:fx
  if(fx?.repeat&&(fx.bend||fx.arm))effect={...effect,repeatOffset:delay,repeatDuration:duration}
  const pitchFret=soundingFret(target,fx?.harmonic)
  if(fx?.repeat&&(fx.fadeIn||fx.fadeOut))effect={...effect,fadeStart:delay/duration,fadeSpan:hold/duration}
  if(ch?.emit)ch.emit((track.tuning||tuning)[s]+(track.capo||0)+pitchFret,when+delay,hold??span*step(),velocity,track.palm?.[id],effect,s,target)
  else{
   const onset=real?real(when+delay):when+delay
   if(onset>=real?.until)return
   if(real&&hold!=null)hold=Math.max(.001,real(when+delay+hold)-onset)
   if(real?.until&&(!preview||hold!=null))hold=Math.min(hold??Infinity,real.until-onset)
   pluck(s,pitchFret,real?Math.max(onset,context.currentTime):onset,hold,velocity,track,ch,track.palm?.[id],effect)
  }
 })
 if(fx?.legato&&ch?.voices?.[s])ch.voices[s].legatoEnd=when+duration
}
function playEvent(track,ch,event,when,real){
 const [pitch,lengthSteps,velocity,pm,fx,offset]=event
 const time=when+(offset||0)*step()
 const open=track.tuning?.find(v=>v+(track.capo||0)<=pitch)
 const other=fx?.alternate??(open==null?pitch:open+(track.capo||0)+fx?.target)
 strokes(fx,Math.max(.001,lengthSteps*step()),(i,delay,hold)=>{
  const trill=i>0&&fx.repeat==='trill'
  if(ch?.emit)ch.emit(trill&&i%2?other:pitch,time+delay,hold,velocity,pm,fx)
  else{
   const onset=real?real(time+delay):time+delay
   if(onset>=real?.until)return
   if(real)hold=Math.max(.001,Math.min(real.until??Infinity,real(time+delay+hold))-onset)
   playPitch(track,ch,trill&&i%2?other:pitch,real?Math.max(onset,context.currentTime):onset,hold,velocity,pm,fx)
  }
 })
}
// Group each subdivided block once. Rebuild only after the grid changes.
let playGrids=new WeakMap()
function playColumns(track,b,col){
 let cache=playGrids.get(track)
 if(!cache){cache=[];playGrids.set(track,cache)}
 if(!cache[b]){
  const columns=Array.from({length:gridWidth(b)},()=>[])
  for(const slot of beatSlots(track,b))columns[Math.floor(slot.at)].push(slot)
  cache[b]=columns
 }
 return cache[b][col]
}
function playStep(track,ch,i,when,skip=0,real){
 if(track.events){
  for(const event of track.events[i]||[])if(!skip||(event[5]||0)>=skip-.00001)playEvent(track,ch,event,when,real)
  return
 }
 for(const event of track.extra?.[i]||[])if(!skip||(event[5]||0)>=skip-.00001)playEvent(track,ch,event,when,real)
 const b=blockAt(i),bar=track.bars[b]
 if(!bar)return
 const col=i-blockStart(b)
 const slots=track.grids?playColumns(track,b,col):[{c:col,at:col,span:1}]
 for(const {c,at,span} of slots){
  if(at-col<skip-.00001)continue
  let spread=0
  for(let s=bar.length-1;s>=0;s--){
   const fret=bar[s][c]
   if(fret==null)continue
   const dyn=track.dynamics?.[noteId(b,c,s,bar.length)]
   perform(track,ch,b,c,s,fret,when+(at-col+(dyn?.[2]||0))*step()+(dyn?0:spread),span,real)
   if(!dyn&&!ch?.emit)spread+=Math.min(.009,span*step()/(2*bar.length))
  }
 }
}
