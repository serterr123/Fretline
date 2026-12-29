// Reflow the score independently of the transport, mixer and editing controls.
const zoomKey='fretline-sheet-zoom'
let sheetZoom=100,pinch=null,zoomFrame
function barsPerLine(){
 const available=score.clientWidth-46
 return Math.max(1,Math.min(8,Math.floor(available/241)))
}
function visibleBar(){
 const edge=$('.player').getBoundingClientRect().bottom
 for(const line of score.children){
  if(line.getBoundingClientRect().bottom>edge)return line.querySelector('.bar')
 }
 return score.querySelector('.active')
}
function setSheetZoom(request,anchor,saveZoom=true){
 const percent=Math.max(40,Math.min(150,Math.round(request/5)*5))
 if(percent===sheetZoom&&score.style.zoom)return
 const oldBar=anchor?.closest('.bar')||visibleBar()
 const id=oldBar?.dataset.bar
 const top=oldBar?.getBoundingClientRect().top
 sheetZoom=percent
 $('#zoomValue').textContent=percent+'%'
 $('#zoomOut').disabled=percent===40
 $('#zoomIn').disabled=percent===150
 score.style.zoom=String(percent/100)
 if(saveZoom)try{localStorage.setItem(zoomKey,String(percent))}catch{}
 if(oldBar){
  closePad()
  if(layoutWidth!==staffWidth())draw(false,true)
  const bar=score.querySelector('[data-bar="'+id+'"]')
  if(bar&&scrollY>0)window.scrollBy(0,bar.getBoundingClientRect().top-top)
 }
}
function initZoom(){
 let saved=100
 try{saved=Number(localStorage.getItem(zoomKey))||100}catch{}
 setSheetZoom(saved,null,false)
 const center=()=>document.elementFromPoint(innerWidth/2,(innerHeight-$('#mixer').offsetHeight+$('.player').offsetHeight)/2)
 $('#zoomIn').onclick=()=>setSheetZoom(sheetZoom+10)
 $('#zoomOut').onclick=()=>setSheetZoom(sheetZoom-10)
 $('#zoomValue').onclick=()=>setSheetZoom(100)
 const distance=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
 score.addEventListener('touchstart',e=>{
  if(e.touches.length!==2||inkGesture?.pen)return
  e.preventDefault()
  const [a,b]=e.touches
  const anchor=document.elementFromPoint((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2)?.closest('.bar')||center()?.closest('.bar')
  const box=score.getBoundingClientRect()
  const x=((a.clientX+b.clientX)/2-box.left)*100/sheetZoom
  const y=((a.clientY+b.clientY)/2-box.top)*100/sheetZoom
  score.style.transformOrigin=x+'px '+y+'px'
  pinch={line:anchor?.closest(".line"),cx:(a.clientX+b.clientX)/2,cy:(a.clientY+b.clientY)/2,percent:sheetZoom,distance:Math.max(1,distance(e.touches)),zoom:sheetZoom,bar:anchor?.dataset.bar}
  closePad()
 },{passive:false})
 score.addEventListener('touchmove',e=>{
  if(!pinch||e.touches.length!==2)return
  e.preventDefault()
  if(inkMode){
   const [a,b]=e.touches,x=(a.clientX+b.clientX)/2,y=(a.clientY+b.clientY)/2
   if(pinch.line)pinch.line.scrollLeft+=(pinch.cx-x)*100/sheetZoom
   window.scrollBy(0,pinch.cy-y)
   pinch.cx=x;pinch.cy=y
  }
  // The compositor previews the gesture. Reflow and persist just once
  // on release, even if the fingers cross many zoom increments.
  pinch.percent=Math.max(40,Math.min(150,Math.round(pinch.zoom*distance(e.touches)/pinch.distance/5)*5))
  if(zoomFrame)return
  zoomFrame=requestAnimationFrame(()=>{
   zoomFrame=0
   score.style.transform='scale('+pinch.percent/pinch.zoom+')'
   message('Sheet zoom \u00b7 '+pinch.percent+'%')
  })
 },{passive:false})
 const done=e=>{
  if(!pinch)return
  cancelAnimationFrame(zoomFrame);zoomFrame=0
  score.style.transform=score.style.transformOrigin=''
  const {percent,bar}=pinch
  pinch=null
  if(e.type==='touchend')setSheetZoom(percent,barNodes[bar])
 }
 score.addEventListener('touchend',done)
 score.addEventListener('touchcancel',done)
 score.addEventListener('wheel',e=>{
  if(!e.ctrlKey)return
  e.preventDefault()
  setSheetZoom(sheetZoom+(e.deltaY>0?-5:5),e.target)
 },{passive:false})
}
