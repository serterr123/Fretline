// Use the same note events as MIDI export, restricted to the displayed part.
// A display frame never schedules sound or scans the rest of the score.
let instrumentTrack=null,instrumentFrame=0,instrumentColumn=-1,instrumentTime=-1
let instrumentEvents=[],instrumentNotes=[],instrumentSignature='',instrumentWindow=0
function resetInstrument(){
 instrumentTrack=null
 instrumentColumn=instrumentTime=-1
 instrumentEvents=[]
 instrumentNotes=[]
 instrumentSignature=''
 instrumentWindow=0
}
function initInstrument(){
 const panel=$('#instrumentView'),input=$('#showInstrument')
 function enable(on,save){
  practice.viewer=input.checked=on
  panel.hidden=!on
  document.body.classList.toggle('withInstrument',on)
  resetInstrument()
  fitMixer()
  if(on)instrumentAt(cursor)
  if(save){
   storePractice()
   if(practice.follow)showCursor(cursor,true)
  }
 }
 input.onchange=()=>enable(input.checked,true)
 $('#closeInstrument').onclick=()=>enable(false,true)
 enable(!!practice.viewer,false)
 new ResizeObserver(()=>{
  if(!practice.viewer)return
  instrumentSignature=''
  queueInstrument()
 }).observe($('#instrumentCanvas'))
}
function instrumentAt(position){
 const track=activeTrack()
 if(track!==instrumentTrack)resetInstrument()
 instrumentColumn=-1
 instrumentEvents=[]
 instrumentPulse(position,position,true)
}
function instrumentPulse(position,elapsed,paused=false){
 const track=activeTrack(),column=Math.floor(position)
 if(track!==instrumentTrack||elapsed<instrumentTime)resetInstrument()
 instrumentTrack=track
 instrumentTime=elapsed
 const time=position+.00001
 if(column!==instrumentColumn){
  // Clear sustained notes on a repeat, seek or large discontinuity.
  if(column!==instrumentColumn+1)instrumentEvents=[]
  instrumentColumn=column
  const unit=step()
  const collector={emit(pitch,delay,duration,velocity,pm,fx,string,fret){
   const start=column+delay/unit
   const span=track.percussion?Math.min(.8,.14/unit):duration/unit
   instrumentEvents.push({start,end:start+Math.max(.001,span),pitch,string,fret,dead:!!fx?.dead})
  }}
  playStep(track,collector,column,0)
 }
 const active=[]
 for(const event of instrumentEvents){
  if(event.start>time&&!(paused&&event.start-position<.5))continue
  if(event.string!=null){
   const older=active.findIndex(n=>n.string===event.string)
   if(older>=0)active.splice(older,1)
  }
  if(event.end>time)active.push(event)
 }
 if(active.length!==instrumentEvents.length){
  const held=new Set(active)
  instrumentEvents=instrumentEvents.filter(n=>n.start>time||held.has(n))
 }
 if(instrumentSignature&&active.length===instrumentNotes.length&&active.every((n,i)=>n===instrumentNotes[i]))return
 instrumentNotes=active
 queueInstrument()
}
function queueInstrument(){
 if(instrumentFrame)return
 instrumentFrame=requestAnimationFrame(()=>{
  instrumentFrame=0
  if(practice.viewer&&instrumentTrack)paintInstrument(instrumentTrack,instrumentNotes)
 })
}
function viewerType(track){
 const program=programOf(track)
 if(track.percussion)return 'drums'
 if(program>=32&&program<=39)return 'bass'
 if(program>=24&&program<=31||[104,105,106,107].includes(program))return 'guitar'
 if(program>=40&&program<=43)return 'strings'
 return 'keys'
}
function viewerPitch(pitch){
 const n=Math.round(pitch)
 return ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][(n%12+12)%12]
}
const drumPads=[
 ['Crash',[49,52,55,57],.13,.25,19],['Hi-hat',[42,44,46],.10,.72,18],
 ['Snare',[37,38,39,40],.31,.68,24],['High',[48,50],.37,.23,18],
 ['Kick',[35,36],.50,.72,25],['Mid',[45,47],.62,.23,18],
 ['Floor',[41,43],.70,.68,24],['Ride',[51,53,59],.87,.25,21],
 ['Perc',[],.90,.73,16]
]
const drumIndex=new Map(drumPads.flatMap((pad,i)=>pad[1].map(pitch=>[pitch,i])))
const drumPad=p=>drumIndex.get(p)??8
function paintInstrument(track,notes){
 const canvas=$('#instrumentCanvas'),w=canvas.clientWidth,h=canvas.clientHeight
 if(w<64||h<32)return
 const kind=viewerType(track),scale=Math.min(devicePixelRatio||1,2)
 const title=shortSound(track)||trackName(track)
 const noteName=n=>n.dead?'×':viewerPitch(playbackPitch(track,n.pitch))
 const names=[...new Set(notes.map(n=>kind==='drums'?drumPads[drumPad(n.pitch)][0]:noteName(n)))]
 const signature=[kind,title,track.capo,track.tuning,song.transpose,w,h,...notes.map(n=>[n.pitch,n.string,n.fret,n.dead].join('/'))].join('|')
 if(instrumentSignature===signature)return
 instrumentSignature=signature
 $('#instrumentView').dataset.kind=kind
 $('#instrumentName').textContent=title
 $('#instrumentNotes').textContent=names.join(' · ')||'—'
 canvas.setAttribute('aria-label',trackName(track)+' · '+(names.join(', ')||'Rest'))
 if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
 }
 const ctx=canvas.getContext('2d')
 ctx.setTransform(scale,0,0,scale,0,0)
 ctx.clearRect(0,0,w,h)
 const gold='#ffcb6b',ink='#1d1921',light='#e8eaf7'
 function box(x,y,width,height,color){
  ctx.fillStyle=color;ctx.fillRect(x,y,width,height)
 }
 function dot(x,y,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()
 }
 function text(value,x,y,size,color){
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='700 '+size+'px DM, sans-serif'
  ctx.fillText(value,x,y)
 }
 if(kind==='drums'){
  const hits=new Set(notes.map(n=>drumPad(n.pitch)))
  const width=Math.min(w,h*3.65)
  drumPads.forEach(([label,,u,v,size],i)=>{
   const x=(w-width)/2+u*width,y=v*h,r=size*Math.min(h/100,width/325)
   const hit=hits.has(i),cymbal=i===0||i===1||i===7
   dot(x,y,r,hit?'#fff4c4':cymbal?'#bea062':'#9ba6c8')
   dot(x,y,r-1.6,hit?gold:cymbal?'#685338':'#37405c')
   dot(x,y,r-4,hit?'#ffd885':cymbal?'#534631':'#454e6c')
   if(cymbal)dot(x,y-r*.55,2,hit?ink:'#e3c487')
   text(label,x,y+1,Math.min(11,r*.55),hit?ink:light)
  })
  return
 }
 if(kind==='keys'){
  const pitches=notes.filter(n=>!n.dead).map(n=>playbackPitch(track,n.pitch))
  const low=Math.min(...pitches),high=Math.max(...pitches)
  const octaves=Math.max(w>520?4:2,Math.floor(high/12)-Math.floor(low/12)+1)
  if(!instrumentWindow||low<instrumentWindow||high>=instrumentWindow+12*octaves)
   instrumentWindow=pitches.length?Math.floor(low/12)*12:48
  const keyWidth=w/(7*octaves)
  for(const black of [false,true]){
   let white=0
   for(let i=0;i<12*octaves;i++){
    const sharp=[1,3,6,8,10].includes(i%12)
    if(black===sharp){
     const n=instrumentWindow+i,on=pitches.includes(n),x=white*keyWidth
     if(black)box(x-keyWidth*.31,0,keyWidth*.62,h*.61,on?gold:'#121525')
     else{
      box(x+1,0,keyWidth-1,h-2,on?gold:'#ecedf5')
      if(n%12===0&&keyWidth>=14)text('C'+(n/12-1),x+keyWidth/2,h-12,10,ink)
     }
    }
    if(!sharp)white++
   }
  }
  return
 }
 const strings=track.tuning||tuning,neck=kind==='strings'
 const fretted=notes.filter(n=>n.fret>0).map(n=>n.fret)
 const low=Math.min(...fretted),high=Math.max(...fretted)
 const count=Math.max(Math.min(17,Math.floor((w-32)/30)),high-low+1)
 if(low<=instrumentWindow||high>instrumentWindow+count)
  instrumentWindow=high<=count?0:Math.max(0,Math.min(low-1,high-count+2))
 const first=instrumentWindow,dx=(w-32)/count,dy=(h-14)/strings.length
 const radius=Math.min(11,dy*.49,dx*.48)
 box(30,0,w-31,h-14,'#2c3045')
 for(let j=1;j<=count;j++){
  const fret=first+j,x=30+(j-.5)*dx
  if(!neck)box(30+j*dx-1,0,1.3,h-14,'#717996')
  if(!neck&&[0,3,5,7,9].includes(fret%12)){
   if(fret%12===0){dot(x,(h-14)*.32,2.5,'#666d89');dot(x,(h-14)*.68,2.5,'#666d89')}
   else dot(x,(h-14)/2,2.5,'#666d89')
  }
  if(dx>=18||fret%2===0)text(fret,x,h-6,10,'#c1c6df')
 }
 box(28,0,first?1:3,h-14,first?'#717996':'#e5d7bd')
 text('0',14,h-6,10,'#c1c6df')
 strings.forEach((pitch,s)=>{
  const y=(s+.5)*dy
  box(30,y-.5,w-31,.65+s*.16,'#a8adc3')
  text(viewerPitch(pitch+(track.capo||0)),14,y,Math.min(11,dy*.78),'#cdd3e9')
 })
 for(const n of notes){
  if(n.string==null)continue
  const x=n.fret?30+(n.fret-first-.5)*dx:14,y=(n.string+.5)*dy
  dot(x,y,radius,gold)
  const label=noteName(n)
  if(radius>=5.6)text(label,x,y+.4,Math.min(12,radius*(label.length>1?1.12:1.55)),ink)
 }
}
