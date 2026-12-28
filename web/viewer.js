// Use the same note events as MIDI export, restricted to the displayed part.
// A display frame never schedules sound or scans the rest of the score.
let instrumentTrack=null,instrumentFrame=0,instrumentColumn=-1,instrumentTime=-1
let instrumentNext=[],instrumentAhead=[],aheadOffset=0
let instrumentEvents=[],instrumentNotes=[],instrumentSignature='',instrumentWindow=0
function resetInstrument(){
 clearViewerMotion()
 instrumentTrack=null
 instrumentNext=[];instrumentAhead=[]
 instrumentColumn=instrumentTime=-1
 instrumentEvents=[]
 instrumentNotes=[]
 instrumentSignature=''
 instrumentWindow=0
}
function initInstrumentGrip(){
 const grip=$('#instrumentGrip'),canvas=$('#instrumentCanvas')
 const key=()=>innerWidth>innerHeight?'viewerWide':'viewerTall'
 const limit=()=>Math.max(92,Math.min(280,Math.floor(innerHeight*.38),
  activeTrack().percussion?Math.ceil(canvas.clientWidth*.49):Infinity))
 let drag=null,frame=0
 function apply(value){
  const max=limit(),height=Math.max(64,Math.min(max,value))
  if(value)canvas.style.setProperty('--viewer-height',height+'px')
  else canvas.style.removeProperty('--viewer-height')
  grip.setAttribute('aria-valuemin',64)
  grip.setAttribute('aria-valuemax',max)
  grip.setAttribute('aria-valuenow',value?height:canvas.clientHeight)
  fitMixer()
 }
 function save(value){
  apply(value)
  practice[key()]=value?canvas.clientHeight:0
  storePractice()
 }
 grip.addEventListener('touchend',e=>e.preventDefault(),{passive:false})
 grip.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return
  drag={id:e.pointerId,y:e.clientY,h:canvas.clientHeight}
  grip.setPointerCapture(e.pointerId)
 }
 grip.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  const delta=drag.y-e.clientY
  if(!drag.value&&Math.abs(delta)<4)return
  drag.value=Math.max(1,drag.h+delta)
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(drag)apply(drag.value)})
 }
 grip.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return
  save(drag.value||0)
  drag=null
 }
 grip.onlostpointercapture=()=>{if(drag){drag=null;apply(practice[key()])}}
 grip.onkeydown=e=>{
  const n=canvas.clientHeight
  const values={ArrowUp:n+12,ArrowDown:n-12,Home:64,End:limit(),Enter:0,' ':0}
  if(Object.hasOwn(values,e.key)){e.preventDefault();save(values[e.key])}
 }
 const resize=()=>{if(practice.viewer&&!drag&&!document.body.classList.contains('instrumentOnly'))apply(practice[key()])}
 window.addEventListener('resize',resize)
 return resize
}
function initInstrument(){
 const resize=initInstrumentGrip()
 const panel=$('#instrumentView'),input=$('#showInstrument')
 panel.addEventListener('viewerchange',resize)
 reduceMotion.addEventListener('change',clearViewerMotion)
 function enable(on,save){
  practice.viewer=input.checked=on
  if(!on&&document.body.classList.contains('instrumentOnly'))instrumentOnly(false)
  $('#viewerOptions').hidden=!on
  panel.hidden=!on
  if(!on)boardCache=null
  document.body.classList.toggle('withInstrument',on)
  resetInstrument()
  fitMixer()
  if(on){resize();instrumentAt(cursor)}
  if(save){
   storePractice()
   if(practice.follow)showCursor(cursor,true)
  }
 }
 $('#bigViewer').onclick=()=>{instrumentOnly(!document.body.classList.contains('instrumentOnly'));closePlayback()}
 $('#mirrorViewer').checked=!!practice.lefty
 document.body.classList.toggle('lefty',!!practice.lefty)
 $('#mirrorViewer').onchange=e=>{
  practice.lefty=e.target.checked
  document.body.classList.toggle('lefty',practice.lefty)
  boardCache=null;clearViewerMotion();instrumentSignature='';instrumentAt(cursor);storePractice()
 }
 $('#previewDistance').value=practice.preview??1
 $('#previewDistance').onchange=e=>{practice.preview=+e.target.value;instrumentSignature='';instrumentAt(cursor);storePractice()}
 input.onchange=()=>enable(input.checked,true)
 $('#closeInstrument').onclick=()=>document.body.classList.contains('instrumentOnly')?instrumentOnly(false):enable(false,true)
 enable(!!practice.viewer,false)
 new ResizeObserver(()=>{
  if(!practice.viewer)return
  resize()
  instrumentSignature=''
  queueInstrument()
 }).observe($('#instrumentCanvas'))
}
function instrumentAt(position){
 if(!playing)clearViewerMotion()
 const track=activeTrack()
 if(track!==instrumentTrack)resetInstrument()
 instrumentColumn=-1
 instrumentEvents=[]
 instrumentPulse(position,position,true)
}
function viewerEvents(track,column){
 const unit=step(),events=[]
 playStep(track,{emit(pitch,delay,duration,velocity,pm,fx,string,fret){
  const start=column+delay/unit
  const span=track.percussion?Math.min(.8,.14/unit):duration/unit
  events.push({start,end:start+Math.max(.001,span),pitch,string,fret,dead:!!fx?.dead,
   strength:Math.min(1,Math.max(0,(velocity??100)/127))})
 }},column,0)
 return events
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
  instrumentEvents.push(...viewerEvents(track,column))
  // Scan only the selected preview interval, following repeats and A-B loops.
  instrumentAhead=[]
  const looping=ab&&column>=ab.start&&column<ab.end
  const start=looping?column:paused?firstPass(column):Math.floor(elapsed)
  for(let d=1;d<=Math.ceil((practice.preview??1)*(song.div||2));d++){
   const at=start+d
   if(!looping&&at>=playLength())break
   const next=looping?(at>=ab.end?ab.start:at):Math.floor(writtenAt(at))
   aheadOffset=d-next
   instrumentAhead=viewerEvents(track,next)
   if(instrumentAhead.length||looping&&at>=ab.end)break
  }
 }
 const active=[],pending=[]
 for(const event of instrumentEvents){
  if(event.start>time&&!(paused&&event.start-position<.5)){pending.push(event);continue}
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
 const future=practice.preview===0?[]:pending.length?pending:instrumentAhead
 const onset=future.reduce((min,n)=>Math.min(min,n.start),Infinity)
 const distance=onset+(pending.length?0:column+aheadOffset)-time
 const spread=.04/step()
 const next=distance<=(practice.preview??1)*(song.div||2)?future.filter(n=>n.start-onset<spread):[]
 if(instrumentSignature&&next.length===instrumentNext.length&&next.every((n,i)=>n===instrumentNext[i])&&active.length===instrumentNotes.length&&active.every((n,i)=>n===instrumentNotes[i]))return
 instrumentNext=next
 instrumentNotes=active
 queueInstrument()
}
function queueInstrument(){
 if(instrumentFrame)return
 instrumentFrame=requestAnimationFrame(()=>{
  instrumentFrame=0
  if(practice.viewer&&instrumentTrack)paintInstrument(instrumentTrack,instrumentNotes,instrumentNext)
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
 ['Crash',[49,52,57],80,31,37,26],['Closed hat',[42,44,46],44,81,31,22],
 ['Snare',[37,38,39,40],112,84,32,24],['High tom',[48,50],140,32,23,18],
 ['Kick R',[36],180,69,10,14],['Mid tom',[45,47],198,32,26,20],
 ['Floor tom',[41,43],235,80,33,25],['Ride',[51,53,59],275,34,45,30],
 ['Percussion',[],301,87,18,13],['Splash',[55],28,36,21,15],['Kick L',[35],158,69,10,14]
]
const drumIndex=new Map(drumPads.flatMap((pad,i)=>pad[1].map(pitch=>[pitch,i])))
const drumPad=p=>drumIndex.get(p)??8
function hitLabel(p){
 if(p===46)return 'Open hat'
 if(p===44)return 'Pedal hat'
 if(practice.lefty&&(p===35||p===36))return p===35?'Kick R':'Kick L'
 return drumPads[drumPad(p)][0]
}
let boardCache
function paintInstrument(track,notes,next=[]){
 const canvas=$('#instrumentCanvas'),w=canvas.clientWidth,h=canvas.clientHeight
 if(w<64||h<32)return
 const kind=viewerType(track),scale=Math.min(devicePixelRatio||1,2)
 const title=shortSound(track)||trackName(track)
 const noteName=n=>n.dead?'×':viewerPitch(playbackPitch(track,n.pitch))
 const labelFor=n=>kind==='drums'?hitLabel(n.pitch):noteName(n)
 const names=[...new Set(notes.map(labelFor))]
 const signature=[kind,title,track.capo,track.tuning,song.transpose,w,h,...notes.concat([{}],next).map(n=>[n.pitch,n.string,n.fret,n.dead,n.strength].join('/'))].join('|')
 // Retrigger identical consecutive strikes without repainting sustained notes.
 if(instrumentSignature===signature&&(!playing||reduceMotion.matches||notes.every(n=>viewerMotion?.seen.has(n))))return
 instrumentSignature=signature
 const panel=$('#instrumentView')
 if(panel.dataset.kind!==kind){
  panel.dataset.kind=kind
  panel.dispatchEvent(new Event('viewerchange'))
 }
 if($('#instrumentName').textContent!==title)$('#instrumentName').textContent=title
 $('#instrumentNotes').textContent=names.join(' · ')||'—'
 if(document.body.classList.contains('instrumentOnly')){
  $('#nowHits').textContent=names.join(' / ')||'Rest'
  $('#nextHits').textContent=[...new Set(next.map(labelFor))].join(' / ')||'-'
  $('#nextHits').parentNode.hidden=practice.preview===0
 }
 canvas.setAttribute('aria-label',trackName(track)+' · '+(names.join(', ')||'Rest'))
 if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
 }
 const ctx=canvas.getContext('2d')
 ctx.setTransform(scale,0,0,scale,0,0)
 ctx.clearRect(0,0,w,h)
 function cue(x,y,r){
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)
  ctx.strokeStyle='#082532';ctx.lineWidth=3.5;ctx.stroke()
  ctx.strokeStyle='#77e5ff';ctx.lineWidth=1.8;ctx.stroke()
 }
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
  if(practice.lefty&&kind!=='keys'){
   ctx.save();ctx.translate(x,y);ctx.scale(-1,1);ctx.fillText(value,0,0);ctx.restore()
  }else ctx.fillText(value,x,y)
 }
 if(kind==='drums'){
  const hits=new Map()
  for(const n of notes){
   const pad=drumPad(n.pitch)
   hits.set(pad,Math.max(hits.get(pad)||0,n.strength??.8))
  }
  // Raise the viewing angle toward overhead as the panel grows.
  const width=Math.min(w,h*340/120),height=Math.min(h,width*.49)
  const size=parseFloat(width.toFixed(2))+'px '+parseFloat(height.toFixed(2))+'px'
  if(canvas.style.backgroundSize!==size)canvas.style.backgroundSize=size
  drawKit(ctx,w,h,width,height,hits,new Set(next.map(n=>drumPad(n.pitch))),notes.some(n=>n.pitch===46))
  animateViewer(canvas,kind,notes,w,h,scale,{width,height})
  return
 }
 if(kind==='keys'){
  const pitches=notes.filter(n=>!n.dead).map(n=>playbackPitch(track,n.pitch))
  const upcoming=next.filter(n=>!n.dead).map(n=>playbackPitch(track,n.pitch))
  const visible=pitches.length?pitches:upcoming
  const low=Math.min(...visible),high=Math.max(...visible)
  const octaves=Math.max(w>520?4:2,Math.floor(high/12)-Math.floor(low/12)+1)
  if(!instrumentWindow||low<instrumentWindow||high>=instrumentWindow+12*octaves)
   instrumentWindow=visible.length?Math.floor(low/12)*12:48
  // Fit the preview without shrinking the keys or hiding a held note.
  const from=Math.min(low,...upcoming),to=Math.max(high,...upcoming)
  if((from<instrumentWindow||to>=instrumentWindow+12*octaves)&&Math.floor(to/12)-Math.floor(from/12)<octaves)
   instrumentWindow=Math.floor(from/12)*12
  const keyWidth=w/(7*octaves),keys=new Map()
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
     if(on)keys.set(n,black?{x:x-keyWidth*.31,y:h*.61,width:keyWidth*.62}:{x:x+.5,y:h-1,width:keyWidth-1})
     if(upcoming.includes(n))cue(black?x:x+keyWidth/2,black?h*.44:h*.75,Math.min(4,keyWidth*.2))
    }
    if(!sharp)white++
   }
  }
  animateViewer(canvas,kind,notes,w,h,scale,{keys})
  return
 }
 const strings=track.tuning||tuning,neck=kind==='strings'
 const mirror=!!practice.lefty
 if(mirror){ctx.translate(w,0);ctx.scale(-1,1)}
 const fretted=notes.filter(n=>n.fret>0).map(n=>n.fret)
 const low=Math.min(...fretted),high=Math.max(...fretted)
 const count=Math.max(Math.min(17,Math.floor((w-32)/30)),high-low+1)
 // Shift ahead only if both positions fit, keeping every sounding fret visible.
 const upcoming=next.filter(n=>n.fret>0).map(n=>n.fret)
 const from=Math.min(low,...upcoming),to=Math.max(high,...upcoming)
 const together=to-from<count
 const left=together?from:low,right=together?to:high
 if(left<=instrumentWindow||right>instrumentWindow+count)
  instrumentWindow=Math.max(0,Math.min(left-1,right-count+2))
 const first=instrumentWindow,dx=(w-32)/count,dy=(h-14)/strings.length
 const radius=Math.min(24,dy*.49,dx*.48)
 // Keep the previous board only during a short pan.
 const distance=(first-(boardCache?.first??first))*dx
 const pan=playing&&!reduceMotion.matches&&boardCache?.track===track&&distance&&
  boardCache.w===w&&boardCache.h===h&&boardCache.count===count?
  {old:boardCache.image,distance:Math.sign(distance)*Math.min(w-30,Math.abs(distance))}:null
 const key=[kind,mirror,w,h,scale,first,count,strings,track.capo].join('|')
 if(boardCache?.key===key){
  boardCache.track=track
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(boardCache.image,0,0);ctx.restore()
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
   text(viewerPitch(pitch+(track.capo||0)),14,y,Math.min(19,dy*.78),'#cdd3e9')
  })
  const image=(!pan&&boardCache?.image)||document.createElement('canvas')
  image.width=canvas.width;image.height=canvas.height
  image.getContext('2d').drawImage(canvas,0,0)
  boardCache={key,image,track,w,h,first,count}
 }
 for(const n of next){
  if(n.string==null)continue
  const y=(n.string+.5)*dy
  if(n.fret&&(n.fret<=first||n.fret>first+count)){
   text(n.fret,n.fret<=first?36:w-8,y,10,'#77e5ff')
  }else cue(n.fret?30+(n.fret-first-.5)*dx:14,y,radius+.4)
 }
 for(const n of notes){
  if(n.string==null)continue
  const x=n.fret?30+(n.fret-first-.5)*dx:14,y=(n.string+.5)*dy
  dot(x,y,radius+.9,'#171310')
  dot(x,y,radius,gold)
  const label=noteName(n)
  if(radius>=5.6)text(label,x,y+.4,Math.min(21,radius*(label.length>1?1.12:1.55)),ink)
 }
 animateViewer(canvas,kind,notes,w,h,scale,{dx,dy,first,pan})
}

// The static kit is a CSS background. Only the transparent hit layer changes.
function drawKit(ctx,w,h,width,height,hits,next,openHat){
 ctx.save()
 ctx.translate((w-width)/2,(h-height)/2)
 ctx.scale(width/340,height/120)
 if(openHat){
  ctx.strokeStyle='#ffe18a';ctx.lineWidth=2
  ctx.beginPath();ctx.ellipse(44,87,31,22,0,0,Math.PI);ctx.stroke()
 }
 for(const i of next){
  const [,,x,y,a,b]=drumPads[i]
  ctx.beginPath();ctx.ellipse(x,y,a-3,b-3,0,0,Math.PI*2)
  ctx.strokeStyle='#102732';ctx.lineWidth=3.2;ctx.stroke()
  ctx.strokeStyle='#77e5ff';ctx.lineWidth=1.8;ctx.stroke()
 }
 for(const [i,strength] of hits){
  ctx.globalAlpha=.4+.6*strength
  const [,,x,y,a,b]=drumPads[i]
  ctx.beginPath()
  ctx.ellipse(x,y,a,b,0,0,2*Math.PI)
  ctx.strokeStyle='#130e08bd';ctx.lineWidth=4;ctx.stroke()
  ctx.strokeStyle='#ffcd62';ctx.lineWidth=2.4;ctx.stroke()
  const light=ctx.createRadialGradient(x,y,1,x,y,a*(.48+.65*strength))
  light.addColorStop(0,'#fffae5')
  light.addColorStop(.24,'#ffbd39ed')
  light.addColorStop(1,'#ff970033')
  ctx.fillStyle=light;ctx.fill()
  ctx.beginPath();ctx.arc(x,y,2+strength*3,0,Math.PI*2)
  ctx.fillStyle='#fffeed';ctx.fill()
 }
 ctx.restore()
}

// The audio clock supplies attacks. This separate layer sleeps after the
// last transient and never calls playStep, reads layout or schedules sound.
let viewerMotionFrame=0,viewerMotion=null
function clearViewerMotion(){
 if(!viewerMotion)return
 cancelAnimationFrame(viewerMotionFrame)
 viewerMotionFrame=0
 const {ctx,w,h}=viewerMotion
 ctx.clearRect(0,0,w,h)
 viewerMotion=null
}
function animateViewer(base,kind,notes,w,h,scale,geometry){
 if(!playing||reduceMotion.matches||document.hidden){clearViewerMotion();return}
 const layer=$('#instrumentMotion')
 if(viewerMotion&&(viewerMotion.track!==instrumentTrack||viewerMotion.kind!==kind||
    layer.width!==base.width||layer.height!==base.height))clearViewerMotion()
 if(!viewerMotion){
  layer.width=base.width;layer.height=base.height
  const ctx=layer.getContext('2d')
  ctx.setTransform(scale,0,0,scale,0,0)
  viewerMotion={track:instrumentTrack,ctx,base,w,h,kind,live:new Map(),seen:new WeakSet()}
 }
 const state=viewerMotion,now=performance.now()
 if(geometry.pan)state.pan={...geometry.pan,start:now}
 state.geometry=geometry
 for(const n of notes){
  if(state.seen.has(n)||n.dead)continue
  state.seen.add(n)
  const id=kind==='drums'?drumPad(n.pitch):kind==='keys'?playbackPitch(state.track,n.pitch):n.string
  if(id==null)continue
  const cymbal=kind==='drums'&&[0,1,7,9].includes(id)
  const duration=cymbal?(id===1?150:330):kind==='keys'?85:155
  state.live.set(id,{start:now,duration,cymbal,n})
 }
 if(!viewerMotionFrame&&(state.live.size||state.pan))viewerMotionFrame=requestAnimationFrame(viewerMotionTick)
}
function viewerMotionTick(now){
 viewerMotionFrame=0
 if(!playing||reduceMotion.matches||!practice.viewer||document.hidden){clearViewerMotion();return}
 const {w,h,ctx,live,kind,geometry:g,pan,base}=viewerMotion
 ctx.clearRect(0,0,w,h)
 if(pan){
  const t=Math.max(0,(now-pan.start)/110)
  if(t>=1)viewerMotion.pan=null
  else{
   // Slide overlapping fret ranges at the same scale, keeping the nut fixed.
   const remaining=pan.distance*(1-t)**3
   ctx.save()
   if(practice.lefty){ctx.translate(w,0);ctx.scale(-1,1)}
   function slide(image,x){
    ctx.save();ctx.translate(x,0)
    if(practice.lefty){ctx.translate(w,0);ctx.scale(-1,1)}
    ctx.drawImage(image,0,0,w,h);ctx.restore()
   }
   ctx.beginPath();ctx.rect(30,0,w-30,h);ctx.clip()
   ctx.fillStyle='#0e1115';ctx.fillRect(30,0,w-30,h)
   slide(pan.old,remaining-pan.distance)
   ctx.beginPath();ctx.rect(30+remaining,0,w-30,h);ctx.clip()
   slide(base,remaining)
   ctx.restore()
  }
 }
 for(const [id,hit] of live){
  const t=Math.max(0,(now-hit.start)/hit.duration)
  if(t>=1){live.delete(id);continue}
  const power=(.35+.65*hit.n.strength)*(1-t)**2
  ctx.save()
  if(kind==='drums'){
   const [,,x,y,a,b]=drumPads[id]
   ctx.translate((w-g.width)/2,(h-g.height)/2)
   ctx.scale(g.width/340,g.height/120)
   ctx.translate(x,y)
   if(hit.cymbal){
    // Damped tilt about the centre mount. A shortened near rim exposes
    // the darker underside while the opposite edge catches the light.
    const tilt=Math.sin(t*Math.PI*5)*power
    ctx.rotate(.075*tilt)
    ctx.scale(1,1+tilt*.13)
    ctx.lineWidth=1.6
    ctx.strokeStyle='rgba(255,235,172,'+(.82*power)+')'
    ctx.beginPath();ctx.ellipse(0,0,a,b,0,.12,Math.PI-.12);ctx.stroke()
    ctx.strokeStyle='rgba(53,26,6,'+power+')'
    ctx.beginPath();ctx.ellipse(0,0,a,b-2,0,Math.PI,2*Math.PI);ctx.stroke()
    ctx.rotate(.28*tilt)
    ctx.fillStyle='rgba(255,249,221,'+(.46*power)+')'
    for(let i=0;i<2;i++){
     ctx.rotate(Math.PI)
     ctx.beginPath();ctx.moveTo(0,0);ctx.ellipse(0,0,a-1,b-1,0,-.8,-.4);ctx.fill()
    }
   }else{
    const ripple=.12+.84*(1-(1-t)**2)
    ctx.strokeStyle='rgba(255,249,231,'+power+')'
    ctx.lineWidth=1.6
    ctx.beginPath();ctx.ellipse(0,0,a*ripple,b*ripple,0,0,2*Math.PI);ctx.stroke()
    if(id===4||id===10){
     ctx.translate(0,24);ctx.rotate(.12*power)
     ctx.fillStyle='#e7e1d3';ctx.beginPath();ctx.arc(0,-24+6*power,3.8,0,Math.PI*2);ctx.fill()
    }
   }
  }else if(kind==='keys'){
   const key=g.keys.get(id)
   if(key){
    ctx.fillStyle='rgba(44,23,4,'+(.56*power)+')'
    ctx.fillRect(key.x,key.y-4*power,key.width,4*power)
   }
  }else if(!viewerMotion.pan){
   if(practice.lefty){ctx.translate(w,0);ctx.scale(-1,1)}
   const f=hit.n.fret,y=(id+.5)*g.dy
   const x=f?30+(f-g.first)*g.dx:30
   if(x>=30&&x<w){
    const amp=Math.min(3,g.dy*.22)*power*Math.sin(t*7*Math.PI)
    ctx.strokeStyle='rgba(255,243,203,'+(.85*(1-t))+')'
    ctx.lineWidth=1+id*.16
    ctx.beginPath();ctx.moveTo(x,y)
    ctx.quadraticCurveTo((x+w)/2,y+2*amp,w,y);ctx.stroke()
   }
  }
  ctx.restore()
 }
 if(live.size||viewerMotion.pan)viewerMotionFrame=requestAnimationFrame(viewerMotionTick)
}
