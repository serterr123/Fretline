// A plucked string with a short pick transient, a decaying harmonic series and a small room.
let context, output, reverb, compressor, voices=[], soundBank=new Map()
function unlock(){
 if(!context){
  context=new (window.AudioContext||window.webkitAudioContext)()
  compressor=context.createDynamicsCompressor()
  compressor.threshold.value=-16;compressor.knee.value=9;compressor.ratio.value=5
  compressor.attack.value=.004;compressor.release.value=.15;compressor.connect(context.destination)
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
}
function sound(s,fret){
 const pitch=(song.tuning||tuning)[s]+(song.capo||0)+fret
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
 try{v.p.stop(t+.06)}catch{}
}
function silence(){if(context)voices.forEach(v=>damp(v,context.currentTime));voices=[]}
function pluck(s,f,t,duration=null,velocity=100){
 const p=context.createBufferSource(),g=context.createGain()
 p.buffer=sound(s,f);p.connect(g);g.connect(output);g.connect(reverb)
 damp(voices[s],t);voices[s]={p,g}
 g.gain.setValueAtTime(Math.sqrt(velocity/100),t)
 p.start(t)
 if(duration!==null)damp(voices[s],t+Math.max(.035,duration))
}
