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
// Label, MIDI pitches, centre and radius on a 330 by 100 kit.
const drumPads=[
 ['Crash',[49,52,55,57],43,20,37],['Hi-hat',[42,44,46],37,60,28],
 ['Snare',[37,38,39,40],99,64,30],['High',[48,50],133,19,25],
 ['Kick',[35,36],165,67,30],['Mid',[45,47],197,19,27],
 ['Floor',[41,43],231,59,30],['Ride',[51,53,59],286,21,39],
 ['Perc',[],297,69,21]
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
 const gold='#ffcb6b',ink='#1d1921'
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
  drawKit(ctx,w,h,scale,new Set(notes.map(n=>drumPad(n.pitch))))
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

// Cache the hardware and each pad's two states. A hit only composites sprites.
let kitArt
function drawKit(ctx,w,h,scale,hits){
 const size=Math.min(w/330,h/100)
 const density=Math.max(2,Math.ceil(size*scale*2)/2)
 if(kitArt?.density!==density)kitArt=makeKit(density)
 ctx.save()
 ctx.imageSmoothingQuality='high'
 ctx.translate((w-330*size)/2,(h-100*size)/2)
 ctx.scale(size,size)
 ctx.drawImage(kitArt.stands,0,0,330,100)
 drumPads.forEach(([, ,x,y,r],i)=>{
  const sprite=kitArt.parts[i][Number(hits.has(i))]
  ctx.drawImage(sprite,x-r-5,y-r-5,2*r+10,2*r+10)
 })
 ctx.restore()
}
function makeKit(density){
 function layer(w,h){
  const c=document.createElement('canvas')
  c.width=Math.ceil(w*density);c.height=Math.ceil(h*density)
  const g=c.getContext('2d')
  g.scale(c.width/w,c.height/h)
  return g
 }
 const frame=layer(330,100)
 function rod(x,y,u,v){
  frame.beginPath();frame.moveTo(x,y);frame.lineTo(u,v)
  frame.strokeStyle='#525a72';frame.lineWidth=2.7;frame.stroke()
  frame.strokeStyle='#dae0ea';frame.lineWidth=.9;frame.stroke()
 }
 for(const [i,offset] of [[0,19],[1,-8],[2,0],[7,-15],[8,3]]){
  const [,,x,y]=drumPads[i],foot=x+offset
  rod(x,y,foot,80)
  for(const d of [-15,0,15])rod(foot,76,foot+d,96-Math.abs(d)*.15)
 }
 rod(133,26,165,47);rod(197,26,165,47)
 for(const x of [209,253])rod(x,65,x+(x-231)*.2,96)
 rod(147,72,129,97);rod(183,72,201,97)
 function part([label,,,,r],i,on){
  const side=r*2+10,g=layer(side,side)
  g.translate(side/2,side/2)
  function oval(y,a,b,fill,line,width=1){
   g.beginPath();g.ellipse(0,y,a,b,0,0,Math.PI*2)
   if(fill){g.fillStyle=fill;g.fill()}
   if(line){g.strokeStyle=line;g.lineWidth=width;g.stroke()}
  }
  function gradient(grad,colors){
   colors.forEach((c,j)=>grad.addColorStop(j/(colors.length-1),c))
   return grad
  }
  const metal=gradient(g.createLinearGradient(-r,0,r,0),['#596476','#fff','#75849a','#eaf4ff','#505b72','#fafcff','#8794ae'])
  const lit='#ffda60',dark='#171624'
  const cymbal=i===0||i===1||i===7,kick=i===4
  let baseline=0
  if(cymbal){
   g.rotate(i===0?.12:i===7?-.13:0)
   const b=r*.36
   const brass=gradient(g.createConicGradient(.1,0,0),['#845024','#ffda86','#9e5825','#f8ca77','#a16126','#ffe6a0','#b57531','#ffcf69','#845024'])
   if(i===1)oval(5,r,b,'#996026','#efbb69')
   oval(2,r,b,'#70421b')
   oval(0,r,b,on?lit:brass,on?'white':'#ffdc8c',on?2:1)
   for(let j=1;j<=5;j++)oval(0,r-j*3,b-j*1.08,null,'#5a340d55',.55)
   oval(-3,8,4,brass)
   g.fillStyle=metal;g.fillRect(-1,-b-4,2,b+1)
   oval(-6,3,1.8,dark)
   baseline=3
  }else{
   const b=kick?r:r*.56,depth=i===6?19:i===2?9:13
   if(!kick){
    const shell=gradient(g.createLinearGradient(-r,0,r,0),['#4b1627','#b53739','#f57b54','#ad2836','#5b1525'])
    oval(depth,r,b,metal)
    oval(depth-2,r,b,shell)
    g.fillStyle=shell;g.fillRect(-r,0,2*r,depth-2)
    for(const f of [-.9,-.5,0,.5,.9]){
     g.fillStyle=metal;g.fillRect(r*f-1.3,b*Math.sqrt(1-f*f),2.6,depth-1)
    }
   }
   oval(0,r,b,metal,on?'white':'#0b101e',on?2:1)
   const skin=gradient(g.createLinearGradient(0,-b,0,b),kick?['#484e66','#10111b']:['#8895aa','#e3e7ed','#adb9ce'])
   oval(0,r-3,b-3,on?lit:skin,on?'#ff952e':dark,1.5)
   for(let j=0;j<10;j++){
    const a=j*Math.PI/5
    g.fillStyle=dark;g.fillRect((r-1.6)*Math.cos(a)-.8,(b-1.6)*Math.sin(a)-.8,1.6,1.6)
   }
   if(kick)oval(14,5,5,'#080c15','#798197')
  }
  if(on){
   oval(0,r+2,cymbal?r*.36+2:kick?r+2:r*.56+2,null,'#ffb424',2)
  }
  g.font='800 '+(kick?13:11)+'px DM, sans-serif'
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle=kick&&!on?'white':dark
  if(cymbal&&!on){
   g.strokeStyle='#ffde97';g.lineWidth=1.6
   g.strokeText(label,0,baseline+.5)
  }
  g.fillText(label,0,baseline+.5)
  return g.canvas
 }
 return {density,stands:frame.canvas,parts:drumPads.map((pad,i)=>[part(pad,i,false),part(pad,i,true)])}
}
