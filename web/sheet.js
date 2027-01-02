// Keep the bar grid and headings at their real sizes for scrolling, zoom
// anchoring and section jumps. Only build fret buttons near the viewport.
let sheetLines=[],barNodes=[],currentBar=null,litMeasure=-1
const cursorMark=document.createElement('div')
cursorMark.className='cursor'
const nearLines=new Set(),markupCache=new Map()
function fillLine(line,refresh=false){
 if(line.ready&&!refresh)return
 for(const block of line.blocks){
  const grid=barNodes[block.b].firstElementChild
  // Distant bars need a height but no CSS grid tracks until mounted.
  if(grid.layoutBlock!==block){
   grid.style.gridTemplateColumns=block.group.map(({width})=>'minmax(0,'+width+'fr)').join(' ')
   grid.layoutBlock=block
  }
  const cells=markupCache.get(block)??drawCells(activeTrack(),block)
  // Reuse markup on return to nearby measures. Cap memory for long tabs.
  if(!editing){
   markupCache.delete(block)
   markupCache.set(block,cells)
   if(markupCache.size>48){
    const oldest=markupCache.keys().next().value
    markupCache.delete(oldest)
   }
  }
  if(grid.cellsHTML!==cells){
   grid.innerHTML=cells
   grid.cellsHTML=cells
  }
 }
 paintInkLine(line)
 line.ready=true
 line.toggleAttribute('data-mounted',true)
 if(currentBar&&line.contains(currentBar))paintCursor(currentBar.firstElementChild,cursorMark.slotRef)
 if(picked?.note)paintSelection()
 if(rangeStart&&line.contains(barNodes[rangeStart.b]))markRangeStart()
}
function releaseLine(line){
 if(!line?.ready||!line.lazy||nearLines.has(line)||line.contains(currentBar)||
    line.contains(document.activeElement)||line.contains(barNodes[selection?.b]))return
 for(const grid of line.querySelectorAll('.grid')){
  grid.replaceChildren()
  grid.cellsHTML=null;grid.layoutBlock=null;grid.style.gridTemplateColumns=''
 }
 line.querySelectorAll('.inkLayer').forEach(el=>el.remove())
 line.ready=false
 line.removeAttribute('data-mounted')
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
},{rootMargin:'380px 0px'})
function clearCursor(){
 clearMotion()
 if(!currentBar)return
 currentBar.classList.remove('active')
 for(const cell of currentBar.querySelectorAll('.here'))cell.classList.remove('here')
 currentBar=null
 cursorMark.remove()
}
function renderSheet(lines){
 highlightMeasure(-1)
 clearCursor()
 const lazy=lines.reduce((n,line)=>n+line.cells,0)>1600
 const next=[]
 // Parse changed rows in one pass on startup, imports and major reflows.
 // Unchanged rows retain scroll position, focus and mounted fret buttons.
 let batch,replacements
 if(lines.length>18){
  const changed=lines.filter((item,i)=>sheetLines[i]?.frame!==item.html)
  if(changed.length>12){
   batch=document.createElement('template')
   batch.innerHTML=changed.map(item=>item.html).join('')
   if(changed.length===lines.length){
    // All frames changed (e.g. drums to guitar). Mount the fragment once.
    lineObserver.disconnect();nearLines.clear()
    replacements=Array.from(batch.content.children)
    score.replaceChildren(batch.content)
   }
  }
 }
 // A single edit usually changes one line. Reuse all matching frames and
 // compare only the mounted cells, including slides into a changed fret.
 for(const [i,{html,blocks}] of lines.entries()){
  let line=sheetLines[i]
  if(line?.frame!==html){
   const old=line
   if(replacements){
    line=replacements[i]
    if(old?.savedLeft&&old.dataset.start===line.dataset.start)line.savedLeft=old.savedLeft
   }else if(old){
    lineObserver.unobserve(old)
    nearLines.delete(old)
    if(batch)old.before(batch.content.firstElementChild)
    else old.insertAdjacentHTML('beforebegin',html)
    line=old.previousElementSibling
    if(old.savedLeft&&old.dataset.start===line.dataset.start)line.savedLeft=old.savedLeft
    old.remove()
   }else{
    if(batch)score.append(batch.content.firstElementChild)
    else score.insertAdjacentHTML('beforeend',html)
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
 // Rows are in document order. Only read rectangles around the viewport.
 let first=0,last=next.length
 if(lazy){
  while(first<last){
   const mid=(first+last)>>1
   if(next[mid].getBoundingClientRect().bottom< -100)first=mid+1
   else last=mid
  }
  while(last<next.length&&next[last].getBoundingClientRect().top<=innerHeight+100)last++
 }
 const visible=new Set(next.slice(first,last))
 for(const line of next){
  if(!visible.has(line)&&line.ready)releaseLine(line)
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
// A deliberate scroll suspends tracking for this play session only.
// Listen for user input, never for scroll events from our own animation.
const returnToPlayhead=document.getElementById('returnToPlayhead')
function resumeFollow(){
 returnToPlayhead.hidden=true
}
function browseSheet(){
 if(!playing||!practice.follow||!returnToPlayhead.hidden)return
 returnToPlayhead.hidden=false
 window.scrollTo({top:window.scrollY,behavior:'instant'})
}
function initReading(){
 let touch
 score.addEventListener('touchstart',e=>{
  touch=e.touches.length===1?e.touches[0]:null
 },{passive:true})
 score.addEventListener('touchmove',e=>{
  if(inkMode||!touch||e.touches.length!==1)return
  const p=e.touches[0]
  if(Math.abs(p.clientY-touch.clientY)>12)browseSheet()
 },{passive:true})
 score.addEventListener('wheel',e=>{
  if(!e.ctrlKey&&e.deltaY)browseSheet()
 },{passive:true})
 returnToPlayhead.onclick=()=>{
  resumeFollow()
  showCursor(playingStep>=0?playingStep:cursor,true)
 }
}
function followLine(line){
 const top=$('.player').offsetHeight+4
 const bottom=innerHeight-$('#mixer').offsetHeight-(fullSheet?65:18)
 const box=line.getBoundingClientRect()
 const next=playing&&line.nextElementSibling
 const below=next&&(!ab||blockStart(+next.dataset.start)<ab.end)&&next.getBoundingClientRect()
 // Only advance early when both lines fit. Never scroll the current notes away.
 const preview=below&&below.bottom>bottom&&below.bottom-box.top<=bottom-top
 if(box.top<top-4||box.bottom>bottom||preview){
  const delta=box.top-top
  if(Math.abs(delta)>3)window.scrollBy({top:delta,behavior:reduceMotion.matches?'instant':'smooth'})
 }
}
function showCursor(n,follow=false){
 const index=Math.min(length()-.00001,n),b=blockAt(index)
 const bar=barNodes[b]
 if(!bar)return
 if(practice.viewer&&(!playing||instrumentTrack!==activeTrack()))instrumentAt(index)
 const line=bar.closest('.line')
 if(playing&&!returnToPlayhead.hidden)follow=false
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
 if(cursorMark.slotRef!==slot||cursorMark.parentElement!==grid){
  cursorMark.slotRef=slot
  cursorMark.style.left=slot.left*100/gridWidth(b)+'%'
  cursorMark.style.width=slot.width*100/gridWidth(b)+'%'
  if(line.ready)paintCursor(grid,slot)
 }
 if(!line.ready)return
 if(playing)glideCursor(grid,slot,b)
 if(line.revision!==widthRevision||line.zoom!==sheetZoom){
  line.revision=widthRevision
  line.zoom=sheetZoom
  line.overflow=line.scrollWidth>line.clientWidth
 }
 if(line.overflow&&returnToPlayhead.hidden){
  const area=line.getBoundingClientRect(),mark=cursorMark.getBoundingClientRect()
  if(mark.left<area.left+25||mark.right>area.right)line.scrollLeft+=(mark.left-area.left-38)/(sheetZoom/100)
 }
 if(follow)followLine(line)
}

// A normal fret edit cannot change the number of grid columns in Edit.
// Rebuild its row only. A changed tie or sustain may affect other rows.
function refreshFret(track,b,s){
 const i=barOfBlock(b),old=measureCache[i]
 if(!editing||!old||tiesFor(track).arcs||old.blocks.some(k=>k.group.some(x=>x.arcs||x.continuations)))return false
 const line=barNodes[b]?.closest('.line')
 if(!line?.ready)return false
 const first=barOfBlock(line.blocks[0].b),last=barOfBlock(line.blocks.at(-1).b)
 const updated=measureLayout(track,i)
 barWarnings(track,[updated],i,old.heldIn)
 const end=sectionStep(i+1)/(song.div||2)
 if(Math.max(end,old.heldOut||0)!==Math.max(end,updated.heldOut||0))return false
 measureCache[i]=updated
 const frame=lineFrame(track,measureCache.slice(first,last+1),first)
 clearCursor()
 if(line.frame!==frame.html){
  const template=document.createElement('template')
  template.innerHTML=frame.html
  const next=template.content.firstElementChild
  line.style.cssText=next.style.cssText
  line.className=next.className
  line.toggleAttribute('data-decorated',next.hasAttribute('data-decorated'))
  line.replaceChildren(...next.childNodes)
  line.frame=frame.html
  for(const node of line.querySelectorAll('.bar'))barNodes[+node.dataset.bar]=node
  line.revision=-1
  sectionHeaders(line)
 }
 line.blocks=frame.blocks
 fillLine(line,true)
 // A previous slide may now have a different target, even across a rest.
 if(track.fx){
  for(let k=firstBlock(first)-1;k>=0;k--){
   const row=track.bars[k]?.[s]
   const slot=row&&printedSlots[k].findLast(x=>row[x.c]!=null)
   if(!slot)continue
   if(track.fx[noteId(k,slot.c,s)]?.toNext){
    const previous=barNodes[k].closest('.line')
    if(previous.ready)fillLine(previous,true)
   }
   break
  }
 }
 modeControls();showCursor(cursor)
 if(ab)markLoop()
 return true
}
