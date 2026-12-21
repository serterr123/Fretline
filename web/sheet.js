// Keep the bar grid and headings at their real sizes for scrolling, zoom
// anchoring and section jumps. Only build fret buttons near the viewport.
let sheetLines=[],barNodes=[],currentBar=null,litMeasure=-1
const cursorMark=document.createElement('div')
cursorMark.className='cursor'
const nearLines=new Set()
function fillLine(line,refresh=false){
 if(line.ready&&!refresh)return
 for(const block of line.blocks){
  const grid=barNodes[block.b].firstElementChild
  const cells=drawCells(activeTrack(),block)
  if(grid.cellsHTML!==cells){
   grid.innerHTML=cells
   grid.cellsHTML=cells
  }
 }
 line.ready=true
 if(currentBar&&line.contains(currentBar))paintCursor(currentBar.firstElementChild,cursorMark.slotRef)
 if(picked?.note)paintSelection()
 if(rangeStart&&line.contains(barNodes[rangeStart.b]))markRangeStart()
}
function releaseLine(line){
 if(!line?.ready||!line.lazy||nearLines.has(line)||line.contains(currentBar)||
    line.contains(document.activeElement)||line.contains(barNodes[selection?.b]))return
 for(const grid of line.querySelectorAll('.grid')){
  grid.replaceChildren()
  grid.cellsHTML=null
 }
 line.ready=false
}
const lineObserver=new IntersectionObserver(entries=>{
 for(const {target:line,isIntersecting} of entries){
  if(!line.isConnected)continue
  if(isIntersecting){
   nearLines.add(line)
   fillLine(line)
  }else{
   nearLines.delete(line)
   releaseLine(line)
  }
 }
},{rootMargin:'700px 0px'})
function clearCursor(){
 if(!currentBar)return
 currentBar.classList.remove('active')
 for(const cell of currentBar.querySelectorAll('.here'))cell.classList.remove('here')
 currentBar=null
 cursorMark.remove()
}
function renderSheet(lines){
 highlightMeasure(-1)
 clearCursor()
 const lazy=!activeTrack().events&&lines.reduce((n,line)=>n+line.cells,0)>1600
 const next=[]
 // A single edit usually changes one line. Reuse all matching frames and
 // compare only the mounted cells, including slides into a changed fret.
 for(const [i,{html,blocks}] of lines.entries()){
  let line=sheetLines[i]
  if(line?.frame!==html){
   const old=line
   if(old){
    lineObserver.unobserve(old)
    nearLines.delete(old)
    old.insertAdjacentHTML('beforebegin',html)
    line=old.previousElementSibling
    if(old.savedLeft&&old.dataset.start===line.dataset.start)line.savedLeft=old.savedLeft
    old.remove()
   }else{
    score.insertAdjacentHTML('beforeend',html)
    line=score.lastElementChild
   }
   line.frame=html
   line.onscroll=()=>{line.savedLeft=line.scrollLeft}
  }
  line.blocks=blocks
  if(lazy&&!line.lazy)lineObserver.observe(line)
  if(!lazy&&line.lazy){lineObserver.unobserve(line);nearLines.delete(line)}
  line.lazy=lazy
  next.push(line)
 }
 for(const old of sheetLines.slice(next.length)){
  lineObserver.unobserve(old)
  nearLines.delete(old)
  old.remove()
 }
 sheetLines=next
 barNodes=Array.from(score.querySelectorAll('.bar'))
 // On a fresh render make the visible rows tappable synchronously, before
 // the observer's first callback. Batch reads ahead of DOM writes.
 const visible=new Set(lazy?next.filter(line=>{
  const box=line.getBoundingClientRect()
  return box.bottom>=-100&&box.top<=innerHeight+100
 }):next)
 for(const line of next){
  if(!visible.has(line))releaseLine(line)
  if(visible.has(line)||nearLines.has(line)||line.ready)fillLine(line,true)
 }
 for(const line of next)if(line.savedLeft)line.scrollLeft=line.savedLeft
}
function paintCursor(grid,slot){
 if(cursorMark.parentElement!==grid)grid.append(cursorMark)
 for(const cell of grid.querySelectorAll('.here'))cell.classList.remove('here')
 for(const cell of grid.querySelectorAll('[data-col="'+slot.c+'"]'))cell.classList.add('here')
}
let widthRevision=0
window.addEventListener('resize',()=>widthRevision++)
function highlightMeasure(number){
 const first=number<0?-1:firstBlock(number)
 if(first===litMeasure)return
 function toggle(index,on){
  if(index<0)return
  for(const bar of barNodes[index]?.closest('.measure').querySelectorAll('.bar')||[])
   bar.classList.toggle('sounding',on)
 }
 toggle(litMeasure,false)
 litMeasure=first
 toggle(litMeasure,true)
}
function showCursor(n,follow=false){
 const index=Math.min(length()-.00001,n),b=blockAt(index)
 const bar=barNodes[b]
 if(!bar)return
 const line=bar.closest('.line')
 if(follow)fillLine(line)
 const grid=bar.firstElementChild,pos=index-blockStart(b)
 const slot=printedSlots[b].findLast(x=>x.at<=pos+.00001)
 const oldLine=currentBar?.closest('.line')
 if(currentBar!==bar){
  clearCursor()
  currentBar=bar
  bar.classList.add('active')
  if(oldLine!==line)releaseLine(oldLine)
 }
 highlightMeasure(playing?measureAt(n):-1)
 if(cursorMark.slotRef!==slot){
  cursorMark.slotRef=slot
  cursorMark.style.left=slot.left*100/gridWidth(b)+'%'
  cursorMark.style.width=slot.width*100/gridWidth(b)+'%'
  if(line.ready)paintCursor(grid,slot)
 }
 if(!line.ready)return
 if(line.revision!==widthRevision||line.zoom!==sheetZoom){
  line.revision=widthRevision
  line.zoom=sheetZoom
  line.overflow=line.scrollWidth>line.clientWidth
 }
 if(line.overflow){
  const area=line.getBoundingClientRect(),mark=cursorMark.getBoundingClientRect()
  if(mark.left<area.left+25||mark.right>area.right)line.scrollLeft+=(mark.left-area.left-38)/(sheetZoom/100)
 }
 if(follow){
  const area=bar.closest('.measure').getBoundingClientRect()
  if(area.bottom>innerHeight-$('#mixer').offsetHeight-8||area.top<$('.player').offsetHeight)
   window.scrollBy({top:area.top-$('.player').offsetHeight-(innerHeight<500?5:18),behavior:'smooth'})
 }
}
