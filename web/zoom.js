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
 const percent=Math.max(50,Math.min(150,Math.round(request/5)*5))
 if(percent===sheetZoom&&score.style.zoom)return
 const oldBar=anchor?.closest('.bar')||visibleBar()
 const id=oldBar?.dataset.bar
 const top=oldBar?.getBoundingClientRect().top
 sheetZoom=percent
 $('#zoomValue').textContent=percent+'%'
 $('#zoomOut').disabled=percent===50
 $('#zoomIn').disabled=percent===150
 score.style.zoom=String(percent/100)
 if(saveZoom)try{localStorage.setItem(zoomKey,String(percent))}catch{}
 if(oldBar){
  closePad()
  if(barsPerLine()!==lastLayout)draw(false,true)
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
  if(e.touches.length!==2)return
  e.preventDefault()
  const [a,b]=e.touches
  const anchor=document.elementFromPoint((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2)?.closest('.bar')||center()?.closest('.bar')
  pinch={distance:Math.max(1,distance(e.touches)),zoom:sheetZoom,bar:anchor?.dataset.bar}
  closePad()
 },{passive:false})
 score.addEventListener('touchmove',e=>{
  if(!pinch||e.touches.length!==2)return
  e.preventDefault()
  const percent=pinch.zoom*distance(e.touches)/pinch.distance
  const bar=pinch.bar
  cancelAnimationFrame(zoomFrame)
  zoomFrame=requestAnimationFrame(()=>{
   setSheetZoom(percent,score.querySelector('[data-bar="'+bar+'"]'))
   message('Sheet zoom · '+sheetZoom+'%')
  })
 },{passive:false})
 const done=()=>{pinch=null}
 score.addEventListener('touchend',done)
 score.addEventListener('touchcancel',done)
 score.addEventListener('wheel',e=>{
  if(!e.ctrlKey)return
  e.preventDefault()
  setSheetZoom(sheetZoom+(e.deltaY>0?-5:5),e.target)
 },{passive:false})
}
