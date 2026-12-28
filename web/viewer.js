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
// Keep strike ellipses aligned with the overhead render in tools/render_kit.py.
const drumPads=[
 ['Crash',[49,52,57],80,31,37,26],['Hi-hat',[42,44,46],44,81,31,22],
 ['Snare',[37,38,39,40],112,84,32,24],['High tom',[48,50],140,32,23,18],
 ['Kick',[35,36],170,68,28,17],['Mid tom',[45,47],198,32,26,20],
 ['Floor tom',[41,43],235,80,33,25],['Ride',[51,53,59],275,34,45,30],
 ['Percussion',[],301,87,18,13],['Splash',[55],28,36,21,15]
]
const drumIndex=new Map(drumPads.flatMap((pad,i)=>pad[1].map(pitch=>[pitch,i])))
const drumPad=p=>drumIndex.get(p)??8
let boardCache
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
 const panel=$('#instrumentView')
 if(panel.dataset.kind!==kind)panel.dataset.kind=kind
 if($('#instrumentName').textContent!==title)$('#instrumentName').textContent=title
 $('#instrumentNotes').textContent=names.join(' · ')||'—'
 canvas.setAttribute('aria-label',trackName(track)+' · '+(names.join(', ')||'Rest'))
 if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
 }
 const ctx=canvas.getContext('2d')
 ctx.setTransform(scale,0,0,scale,0,0)
 ctx.clearRect(0,0,w,h)
 const gold='#ffd47c',ink='#1d1921'
 function finish(y,b,...colors){
  const gradient=ctx.createLinearGradient(0,y,0,b)
  colors.forEach((c,i)=>gradient.addColorStop(i/(colors.length-1),c))
  return gradient
 }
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
  drawKit(ctx,w,h,new Set(notes.map(n=>drumPad(n.pitch))))
  return
 }
 if(kind==='keys'){
  const pitches=notes.filter(n=>!n.dead).map(n=>playbackPitch(track,n.pitch))
  const low=Math.min(...pitches),high=Math.max(...pitches)
  const octaves=Math.max(w>520?4:2,Math.floor(high/12)-Math.floor(low/12)+1)
  if(!instrumentWindow||low<instrumentWindow||high>=instrumentWindow+12*octaves)
   instrumentWindow=pitches.length?Math.floor(low/12)*12:48
  const keyWidth=w/(7*octaves)
  const ivory=finish(0,h,'#8f949a','#d7d9d9','#f6f5f0','#fffef9')
  const ebony=finish(0,h*.6,'#090a0d','#24262c','#090a0c','#303237')
  const pressed=finish(0,h,'#9b6824','#f3ad45','#ffe0a0')
  for(const black of [false,true]){
   let white=0
   for(let i=0;i<12*octaves;i++){
    const sharp=[1,3,6,8,10].includes(i%12)
    if(black===sharp){
     const n=instrumentWindow+i,on=pitches.includes(n),x=white*keyWidth
     if(black){
      const left=x-keyWidth*.31,width=keyWidth*.62
      box(left-1,0,width+3,h*.64,'#11141855')
      box(left,0,width,h*.61,on?'#ae6911':'#030406')
      box(left+1,0,width-2,h*.56,on?pressed:ebony)
      box(left+1,h*.56,width-2,1,on?'#ffedc9':'#71747b')
     }
     else{
      box(x+.5,1,keyWidth-1,h-1,on?'#a56b26':'#9a9790')
      box(x+.5,1,keyWidth-1,h-4,on?pressed:ivory)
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
 // Reuse the board between notes. Retain at most one canvas, even on long scores.
 const key=[kind,w,h,scale,first,count,strings,track.capo].join('|')
 if(boardCache?.key===key){
  ctx.drawImage(boardCache.image,0,0,w,h)
 }else{
  const height=h-14
  box(30,0,w-31,height,finish(0,height,'#211816','#50382d','#3c2922','#281d19'))
  // Fine lengthwise rosewood grain, fixed to the board as notes move.
  for(let i=0;i<height;i+=1.3){
   box(30,i,w-31,.6,Math.sin(i*21)>0?'#d5906026':'#09050644')
  }
  const wire=finish(0,height,'#655f56','#e2d9c8','#a19581','#e6dfd0','#877665')
  for(let j=1;j<=count;j++){
   const fret=first+j,x=30+(j-.5)*dx
   if(!neck){
    box(30+j*dx-2,0,3,height,'#120d0ab0')
    box(30+j*dx-1.6,0,1.7,height,wire)
   }
   if(!neck&&[0,3,5,7,9].includes(fret%12)){
    if(fret%12===0){dot(x,(h-14)*.32,3,'#ccc0a7');dot(x,(h-14)*.68,3,'#ccc0a7')}
    else dot(x,(h-14)/2,3,'#ccc0a7')
   }
   if(dx>=18||fret%2===0)text(fret,x,h-6,10,'#c1c6df')
  }
  box(28,0,first?1:3,h-14,first?'#717996':'#e5d7bd')
  text('0',14,h-6,10,'#c1c6df')
  strings.forEach((pitch,s)=>{
   const y=(s+.5)*dy
   const width=(kind==='bass'?1.5:.85)+s*.24
   box(30,y,w-31,width+1,'#070403aa')
   box(30,y-width/2,w-31,width,'#ada79c')
   box(30,y-width/2,w-31,.65,'#faf6e9')
   text(viewerPitch(pitch+(track.capo||0)),14,y,Math.min(11,dy*.78),'#cdd3e9')
  })
  const image=boardCache?.image||document.createElement('canvas')
  image.width=canvas.width;image.height=canvas.height
  image.getContext('2d').drawImage(canvas,0,0)
  boardCache={key,image}
 }
 for(const n of notes){
  if(n.string==null)continue
  const x=n.fret?30+(n.fret-first-.5)*dx:14,y=(n.string+.5)*dy
  dot(x,y,radius+.9,'#171310')
  dot(x,y,radius,gold)
  const label=noteName(n)
  if(radius>=5.6)text(label,x,y+.4,Math.min(12,radius*(label.length>1?1.12:1.55)),ink)
 }
}

// The static kit is a CSS background. Only the transparent hit layer changes.
function drawKit(ctx,w,h,hits){
 const size=Math.min(w/340,h/120)
 ctx.save()
 ctx.translate((w-340*size)/2,(h-120*size)/2)
 ctx.scale(size,size)
 for(const i of hits){
  const [,,x,y,a,b]=drumPads[i]
  ctx.beginPath()
  ctx.ellipse(x,y,a,b,0,0,2*Math.PI)
  ctx.strokeStyle='#130e08bd';ctx.lineWidth=4;ctx.stroke()
  ctx.strokeStyle='#ffcd62';ctx.lineWidth=2.4;ctx.stroke()
  const light=ctx.createRadialGradient(x,y,1,x,y,a)
  light.addColorStop(0,'#fffae5')
  light.addColorStop(.24,'#ffbd39ed')
  light.addColorStop(1,'#ff970033')
  ctx.fillStyle=light;ctx.fill()
  ctx.beginPath();ctx.arc(x,y,3.8,0,Math.PI*2)
  ctx.fillStyle='#fffeed';ctx.fill()
 }
 ctx.restore()
}
