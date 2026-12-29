// Ink is local to a track and written measure. Coordinates are thousandths
// of that measure, independent of screen width, scroll position and zoom.
let inkMode=false,inkTool='pen',inkColor='blue',inkGesture=null
const inkHistory=new WeakMap()
function inkBar(el){return barOfBlock(Number(el.dataset.first))}
function inkLayer(el){
 let svg=el.querySelector('.inkLayer')
 if(!svg){
  svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('class','inkLayer')
  svg.setAttribute('viewBox','0 0 1000 1000')
  svg.setAttribute('preserveAspectRatio','none')
  svg.setAttribute('aria-hidden','true')
  el.append(svg)
 }
 return svg
}
function inkPath(el,stroke){
 const path=document.createElementNS('http://www.w3.org/2000/svg','path')
 path.setAttribute('class',(['blue','red','gold'].includes(stroke.color)?stroke.color:'blue')+(stroke.marker?' highlight':''))
 path.setAttribute('vector-effect','non-scaling-stroke')
 inkLayer(el).append(path)
 return path
}
function inkShape(path,points){
 path.setAttribute('d','M'+points.join(' ')+(points.length===2?'l.01 0':''))
}
function paintInkBar(el){
 const strokes=activeTrack().annotations?.[inkBar(el)]
 el.querySelector('.inkLayer')?.remove()
 if(!strokes?.length)return
 for(const stroke of strokes)inkShape(inkPath(el,stroke),stroke.points)
}
function paintInkLine(line){
 if(!activeTrack().annotations&&!line.hasInk)return
 line.hasInk=!!activeTrack().annotations
 for(const el of line.querySelectorAll('.measure'))paintInkBar(el)
}
function refreshInkTools(){
 $('#inkSwitch').setAttribute('aria-checked',inkMode)
 $('#inkVisible').setAttribute('aria-checked',!document.body.classList.contains('hideInk'))
 for(const el of document.querySelectorAll('[data-ink]'))el.setAttribute('aria-pressed',el.dataset.ink===inkTool)
 for(const el of document.querySelectorAll('[data-color]'))el.setAttribute('aria-pressed',el.dataset.color===inkColor)
 $('#inkUndo').disabled=!inkHistory.get(activeTrack())?.length
}
function setInk(on){
 finishInk(false)
 if(on){
  if(playing)stop()
  if(fullSheet)setFull(false)
  if(editing)setEditing(false)
  clearSelection();closePad();cancelRange()
  if(chooseAB)clearLoop()
  document.body.classList.remove('hideInk')
 }
 inkMode=on
 document.body.classList.toggle('inking',on)
 $('#inkTools').hidden=!on
 $('#mixer').setAttribute('aria-label',on?'Drawing tools':'Instrument mixer')
 refreshInkTools();mixHeight()
}
function restoreInk(track,patch){
 for(const [bar,original] of patch){
  if(original?.length)(track.annotations??={})[bar]=original
  else if(track.annotations)delete track.annotations[bar]
 }
 for(const el of score.querySelectorAll('.measure'))if(patch.has(inkBar(el)))paintInkBar(el)
}
function finishInk(commit){
 const g=inkGesture
 if(!g)return
 inkGesture=null
 if(!g.before.size)return
 if(!commit||g.track!==activeTrack()){
  restoreInk(g.track,g.before)
  return
 }
 const undo=inkHistory.get(g.track)||[]
 undo.push(g.before)
 if(undo.length>60)undo.shift()
 inkHistory.set(g.track,undo)
 refreshInkTools();save()
}
// Test the whole segment so even a fast straight line is easy to erase.
function inkHit(stroke,x,y,rect){
 const pts=stroke.points,w=rect.width/1000,h=rect.height/1000
 for(let i=0;i<pts.length;i+=2){
  const ax=pts[i]*w,ay=pts[i+1]*h
  const dx=(pts[i+2]??pts[i])*w-ax,dy=(pts[i+3]??pts[i+1])*h-ay
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)))
  if(Math.hypot(ax+t*dx-x,ay+t*dy-y)<(stroke.marker?14:10))return true
 }
 return false
}
function inkPoint(e){
 const g=inkGesture
 if(!g||g.id!==e.pointerId)return
 const x=e.clientX,y=e.clientY
 if(Math.hypot(x-g.x,y-g.y)<1)return
 g.x=x;g.y=y
 let r=g.rect
 if(!r||x<r.left||x>r.right||y<r.top||y>g.bottom){
  const el=document.elementFromPoint(x,y)?.closest('#score .measure')
  g.stroke=null
  if(!el){g.rect=null;return}
  g.el=el;g.bar=inkBar(el)
  r=g.rect=el.getBoundingClientRect()
  g.bottom=r.bottom+(parseFloat(getComputedStyle(el,'::after').height)||0)*sheetZoom/100
  el.closest('.line').hasInk=true
 }
 const {track,bar,el}=g,old=track.annotations?.[bar]
 const px=x-r.left,py=y-r.top
 if(g.erase){
  if(!old?.length)return
  const kept=old.filter(s=>!inkHit(s,px,py,r))
  if(kept.length===old.length)return
  if(!g.before.has(bar))g.before.set(bar,old)
  track.annotations[bar]=kept
  paintInkBar(el)
  return
 }
 if(!g.stroke||g.stroke.points.length>=1024){
  const last=g.stroke?.points.slice(-2)||[]
  if(!g.before.has(bar))g.before.set(bar,old)
  g.stroke={color:inkColor,marker:inkTool==='marker',points:last}
  ;(track.annotations??={})[bar]=[...(old||[]),g.stroke]
  g.path=inkPath(el,g.stroke)
 }
 g.stroke.points.push(Math.round(px*1000/r.width),Math.round(py*1000/r.height))
 inkShape(g.path,g.stroke.points)
}
function initInk(){
 $('#inkClose').onclick=closePlayback
 $('#inkSwitch').onclick=e=>{
  touchTick(e);setInk(!inkMode);closePlayback()
 }
 $('#inkVisible').onclick=()=>{
  if(inkMode)setInk(false)
  document.body.classList.toggle('hideInk')
  refreshInkTools()
 }
 $('#inkDone').onclick=()=>setInk(false)
 $('#inkUndo').onclick=()=>{
  const track=activeTrack(),patch=inkHistory.get(track)?.pop()
  if(patch){restoreInk(track,patch);refreshInkTools();save()}
 }
 for(const el of document.querySelectorAll('[data-ink]'))el.onclick=()=>{
  inkTool=el.dataset.ink
  if(inkTool==='marker')inkColor='gold'
  if(inkTool==='pen'&&inkColor==='gold')inkColor='blue'
  refreshInkTools()
 }
 for(const el of document.querySelectorAll('[data-color]'))el.onclick=()=>{
  inkColor=el.dataset.color
  if(inkTool==='eraser')inkTool='pen'
  refreshInkTools()
 }
 score.addEventListener('click',e=>{
  if(inkMode){e.preventDefault();e.stopImmediatePropagation()}
 },true)
 score.addEventListener('pointerdown',e=>{
  if(!inkMode)return
  e.stopImmediatePropagation()
  if(inkGesture&&e.pointerType==='touch'&&inkGesture.pen)return
  if(!e.isPrimary){finishInk(false);return}
  if(!e.target.closest('.measure')||e.button!==0&&e.button!==5)return
  finishInk(false)
  if(playing)stop()
  e.preventDefault()
  score.setPointerCapture(e.pointerId)
  inkGesture={id:e.pointerId,track:activeTrack(),pen:e.pointerType==='pen',erase:inkTool==='eraser'||e.button===5,before:new Map()}
  inkPoint(e)
 },true)
 score.addEventListener('pointermove',e=>{
  if(!inkMode)return
  e.stopImmediatePropagation()
  if(inkGesture?.id!==e.pointerId)return
  for(const sample of e.getCoalescedEvents?.()||[])inkPoint(sample)
  inkPoint(e)
 },true)
 for(const event of ['pointerup','pointercancel','lostpointercapture'])score.addEventListener(event,e=>{
  if(inkGesture?.id!==e.pointerId)return
  if(event==='pointerup')inkPoint(e)
  finishInk(event==='pointerup')
 },true)
 window.addEventListener('resize',()=>finishInk(false))
 refreshInkTools()
}
