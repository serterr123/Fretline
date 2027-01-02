// Standard MIDI File type 1, with one timing track and one track per part.
// Reuse the playback scheduler for frets, ties, grid offsets and ornaments.
function exportMidi(){
 const ppq=960,perSecond=ppq*song.bpm/60
 const total=Math.round(playLength()*step()*perSecond)
 const encoder=new TextEncoder()
 function vlq(n){
  if(n<0||n>0xfffffff)throw Error('This song is too long to export.')
  const out=[n&127]
  while(n>>=7)out.unshift((n&127)|128)
  return out
 }
 function text(type,value){
  const bytes=encoder.encode(value)
  return [255,type,...vlq(bytes.length),...bytes]
 }
 const chunks=[]
 function finish(events){
  events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const data=[]
  let last=0
  for(const [tick,,bytes] of events){
   data.push(...vlq(tick-last),...bytes)
   last=tick
  }
  data.push(...vlq(Math.max(0,total-last)),255,47,0)
  const n=data.length
  chunks.push(new Uint8Array([77,84,114,107,n>>>24,n>>>16&255,n>>>8&255,n&255]),new Uint8Array(data))
 }
 const conductor=[[0,0,text(3,song.name)]]
 const tick=at=>Math.round(at*ppq/(song.div||2))
 for(const at of timeline().ticks){
  const us=Math.min(0xffffff,Math.round(60000000/bpmAt(at)))
  conductor.push([tick(at),0,[255,81,3,us>>>16,us>>>8&255,us&255]])
 }
 let signature
 for(const {bar,at} of timeline().runs){
  if(signature!==meterAt(bar)){
   signature=meterAt(bar)
   const [num,den]=signature.split('/').map(Number)
   conductor.push([tick(at),0,[255,88,4,num,Math.log2(den),Math.round(24*pulse(bar).span/(song.div||2)),8]])
  }
  const name=song.sections?.[bar]
  if(name)conductor.push([tick(at),0,text(6,name)])
 }
 finish(conductor)
 let pitched=0,kits=0,count=0,wheels=0
 for(const track of tracks()){
  const port=track.percussion?kits++:Math.floor(pitched/15)
  let channel=track.percussion?9:pitched++%15
  if(!track.percussion&&channel>=9)channel++
  const events=[[0,0,text(3,trackName(track))],[0,0,[255,33,1,port]],
   [0,0,[176+channel,7,Math.round((track.volume??100)*127/100)]]]
  if(!track.percussion)events.push([0,0,[192+channel,programOf(track)]])
  const notes=[]
  const ch={emit(pitch,t,d,v,pm,fx,string){
   if(++count>120000)throw Error('Too many notes for one MIDI export.')
   if(!Number.isInteger(pitch)||pitch<0||pitch>127)throw Error('A note on '+trackName(track)+' is outside the MIDI pitch range. Check the tuning and frets.')
   if(fx?.dead)d=Math.min(d,.05)
   if(pm)d=Math.min(d,.14)
   const start=Math.max(0,Math.round(t*perSecond))
   const end=Math.max(start+1,Math.min(total,Math.round((t+d)*perSecond)))
   notes.push({pitch,start,end,v:Math.min(127,Math.max(1,Math.round(v))),fx,string,pm})
  }}
  for(let i=0;i<playLength();i++)playStep(track,ch,writtenAt(i),i*step())
  notes.sort((a,b)=>a.start-b.start)
  // Cut off reattacks, but preserve unisons struck on different strings.
  const strings=new Map(),keys=new Map()
  for(const n of notes){
   let group=keys.get(n.pitch)
   if(!group||group[0].start!==n.start){
    if(group)for(const prev of group)prev.end=Math.min(prev.end,n.start)
    keys.set(n.pitch,group=[])
   }
   group.push(n)
   if(n.string!=null){
    const prev=strings.get(n.string)
    if(prev)prev.end=Math.min(prev.end,n.start)
    strings.set(n.string,n)
   }
  }
  let busyUntil=0,bendRange=2,fadeEvents=0
  for(let i=0;i<notes.length;i++){
   const {start,end,pitch,v,fx,pm}=notes[i]
   if(start>=end)continue
   events.push([start,4,[144+channel,pitch,v]],[end,1,[128+channel,pitch,0]])
   // Pitch wheels affect the entire channel. Leave chords in tune.
   if(!track.percussion&&fx&&busyUntil<=start&&!(notes[i+1]?.start<end)){
    // CC11 is channel-wide, so use it only on isolated notes.
    if(fx.fadeIn||fx.fadeOut){
     const n=Math.min(48,end-start,Math.max(2,Math.ceil((end-start)/perSecond*40)))
     if((fadeEvents+=n+1)>300000)throw Error('Too many volume changes for one MIDI export.')
     for(let j=0;j<n;j++){
      const level=Math.round(127*fadeLevel(fx,j/n))
      events.push([start+Math.floor(j*(end-start)/n),3,[176+channel,11,level]])
     }
     events.push([end,2,[176+channel,11,127]])
    }
    const detune={setValueCurveAtTime(points){
     const peak=points.reduce((p,x)=>Math.max(p,Math.abs(x)),0)
     if(!peak)return
     if(peak>bendRange*100){
      bendRange=Math.min(96,Math.ceil(peak/100))
      for(const [cc,val] of [[101,0],[100,0],[6,bendRange],[38,0],[101,127],[100,127]])
       events.push([start,2,[176+channel,cc,val]])
     }
     const steps=Math.min(256,points.length-1,Math.max(1,Math.floor((end-start)/perSecond*90)),end-start)
     if((wheels+=steps)>300000)throw Error('Too many pitch changes for one MIDI export.')
     for(let j=0;j<steps;j++){
      const value=points[Math.round(j*(points.length-1)/steps)]
      const wheel=Math.min(16383,Math.max(0,Math.round(8192+8192*value/(bendRange*100))))
      events.push([start+Math.floor(j*(end-start)/steps),3,[224+channel,wheel&127,wheel>>7]])
     }
     events.push([end,1,[224+channel,0,64]])
    }}
    applyExpression({detune},0,(end-start)/perSecond,fx,pm)
   }
   busyUntil=Math.max(busyUntil,end)
  }
  finish(events)
 }
 if(!count)throw Error('Add notes before exporting.')
 const n=tracks().length+1
 const header=new Uint8Array([77,84,104,100,0,0,0,6,0,1,n>>8,n&255,ppq>>8,ppq&255])
 const size=chunks.reduce((n,b)=>n+b.length,header.length)
 if(size>MIDI_LIMIT)throw Error('This MIDI export exceeds 8 MB.')
 const result=new Uint8Array(size)
 result.set(header)
 let offset=header.length
 for(const bytes of chunks){result.set(bytes,offset);offset+=bytes.length}
 return result
}
function saveBytes(bytes,extension){
  const name=song.name.replace(/[^\p{L}\p{N} _.-]/gu,'_').slice(0,90)+'.'+extension
  if(window.FretlineFiles){
   let binary=''
   for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
   window.FretlineFiles[extension==='gp'?'saveGP':'saveMidi'](name,btoa(binary))
  }else{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([bytes],{type:extension==='gp'?'application/octet-stream':'audio/midi'}))
   a.download=name;a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  modal.close()
}
function saveMidi(){
 try{saveBytes(exportMidi(),'mid')}catch(e){$('#err').textContent=e.message}
}
$('#exportMidi').onclick=()=>{
 dialog('Export','<p id="exportName"></p><p>Editable .gp for Guitar Pro 7 and later. Includes all tracks and written repeats. Fine timing, voices and some effects may be simplified. Gaps become rests.</p><button class="primary wide" id="saveGP">Save Guitar Pro file</button><p>MIDI includes all tracks with repeats played in full.</p><p id="err" role="alert"></p><button id="saveMidi" class="primary wide">Save MIDI file</button>')
 $('#exportName').textContent=song.name+' · '+tracks().length+(tracks().length===1?' track':' tracks')
 $('#saveMidi').onclick=saveMidi
 $('#saveGP').onclick=saveGP
}

// Export written bars once. Practice loops and trainer tempo are transient.
function gpSnapshot(){
 const div=song.div||2,tick=n=>Math.round(n*48/div)
 const bars=Array.from({length:measures(song)},(_,i)=>{
  const [num,den]=meterAt(i).split('/').map(Number)
  const start=sectionStep(i),end=sectionStep(i+1)
  const tempos=i?[]:[[0,song.bpm]]
  for(const [at,value] of song.tempos||[])if(at>=start&&at<end)tempos.push([(at-start)/(end-start),Math.round(value*tempoScale())])
  return {start:tick(start),end:tick(end),name:song.sections?.[i],num,den,tempos,
   open:!!song.repeats?.some(r=>r[0]===i),count:song.repeats?.find(r=>r[1]===i)?.[2]||0,endings:song.endings?.[i]||0}
 })
 const parts=tracks().map(original=>{
  const track=structuredClone(original)
  ensureTab(song,track)
  const strings=track.tuning||tuning,notes=[]
  if(track.extra&&Object.keys(track.extra).length)throw Error('Some pitches have no playable string. Export MIDI for this arrangement.')
  if(track.percussion){
   for(const [key,events] of Object.entries(track.events))for(const [pitch,duration,velocity,,,delay] of events){
    const start=tick(+key+(delay||0))
    notes.push({start,end:start+Math.max(1,tick(duration)),s:pitch,velocity})
   }
  }else{
   track.bars.forEach((staff,b)=>{
    for(const slot of beatSlots(track,b))for(const [s,row] of staff.entries()){
     const f=row[slot.c]
     if(f==null)continue
     const id=noteId(b,slot.c,s,staff.length),dyn=track.dynamics?.[id],fx=track.fx?.[id]
     const start=Math.max(0,tick(blockStart(b)+slot.at+(dyn?.[2]||0)))
     notes.push({start,end:start+Math.max(1,tick(noteSteps(fx,dyn,slot.span))),s,f,fx,pm:track.palm?.[id],velocity:fx?.velocity??dyn?.[1]??97})
    }
   })
  }
  notes.sort((a,b)=>a.start-b.start)
  const last=new Map()
  for(const n of notes){
   const prev=last.get(n.s)
   if(prev?.start===n.start)throw Error('Two notes share a string at the export resolution. Try MIDI.')
   if(prev)prev.end=n.fx?.tied&&prev.f===n.f?n.start:Math.min(prev.end,n.start)
   last.set(n.s,n)
  }
  return {name:trackName(original),strings,program:programOf(track),kit:!!track.percussion,volume:track.volume??100,capo:track.capo||0,notes}
 })
 if(!parts.some(p=>p.notes.length))throw Error('Add notes before exporting.')
 return {title:song.name,artist:song.artist||'',bars,tracks:parts}
}
async function saveGP(){
 const button=$('#saveGP')
 button.disabled=true;button.textContent='Writing Guitar Pro…'
 try{
  const bytes=await loadGuitarPro({exportGP:gpSnapshot()})
  if(!bytes||!button.isConnected||!modal.open)return
  if(bytes.length>MIDI_LIMIT)throw Error('The score exceeds the 8 MB file limit.')
  saveBytes(bytes,'gp')
 }catch(e){if(button.isConnected)$('#err').textContent=e.message}
 finally{button.disabled=false;button.textContent='Save Guitar Pro file'}
}
