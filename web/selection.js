let picked=null,clip=null,lastTap=null,holdTimer,holdStart,held=false
const metaKeys=['fx','dynamics','palm']
function pointFor(target){
 const el=target.closest('.bar,.measure')
 if(!el)return
 const b=+(el.dataset.bar??el.dataset.first),bar=barOfBlock(b)
 const cell=target.closest('.cell,.eventStep')
 if(!cell)return {b,bar,at:sectionStep(bar),end:sectionStep(bar+1)}
 const c=+cell.dataset.col,s=cell.dataset.string==null?null:+cell.dataset.string
 const slot=printedSlots[b].find(x=>x.c===c),at=blockStart(b)+slot.at
 return {b,c,s,bar,at,end:at+slot.span}
}
function selectPoint(point,note=false){
 stop();closePad();cancelRange();lastTap=null
 picked={point,first:point.bar,last:point.bar,note}
 showSelection()
}
function clearSelection(){
 if(clip?.waiting)clip=null
 picked=null
 $('#selectionBar').hidden=true
 for(const el of score.querySelectorAll('.markedBar,.markedNote'))el.classList.remove('markedBar','markedNote')
}
function paintSelection(){
 if(!picked)return
 const {point:p,first,last,note}=picked
 if(note){
  barNodes[p.b]?.querySelector('[data-col="'+p.c+'"][data-string="'+p.s+'"]')?.classList.add('markedNote')
 }else for(let i=first;i<=last;i++)barNodes[firstBlock(i)]?.closest('.measure').classList.add('markedBar')
}
function showSelection(){
 const {first,last,point:p,note}=picked
 const box=$('#selectionBar')
 const button=(key,name)=>'<button data-op="'+key+'">'+name+'</button>'
 const label=note?'Note · '+(p.bar+1):first===last?'Bar '+(first+1):'Bars '+(first+1)+'–'+(last+1)
 const canEdit=editing&&!activeTrack().events
 let tools=button('loop','Loop')
 if(canEdit){
  if(p.s!=null&&first===last)tools+=button('toggle',note?'Bar':'Note')
  if(!note||activeTrack().bars[p.b]?.[p.s]?.[p.c]!=null)
   tools+=button('copy','Copy')+button('move','Move')+button('duplicate','Duplicate')+button('delete','Delete')
  if(clip)tools+=button('paste','Paste')
 }
 box.innerHTML='<div class="row"><strong>'+label+'</strong><small>'+(note?'Choose an action':'Tap another bar to extend')+'</small>'+button('cancel','×')+'</div><div class="opList">'+tools+'</div>'
 box.hidden=false
 markLoop()
}
function initSelection(){
 score.oncontextmenu=e=>e.preventDefault()
 score.addEventListener('pointerdown',e=>{
  clearTimeout(holdTimer);held=false
  if(!e.isPrimary||e.button!==0||chooseAB||rangeStart||clip?.waiting||e.target.closest('.sectionMark'))return
  const p=pointFor(e.target)
  if(!p)return
  holdStart=[e.clientX,e.clientY]
  holdTimer=setTimeout(()=>{held=true;selectPoint(p)},450)
 })
 score.addEventListener('pointermove',e=>{
  if(holdStart&&Math.hypot(e.clientX-holdStart[0],e.clientY-holdStart[1])>9)clearTimeout(holdTimer)
 })
 for(const event of ['pointerup','pointercancel'])document.addEventListener(event,()=>clearTimeout(holdTimer),true)
 $('#selectionBar').onclick=e=>{
  const op=e.target.closest('button')?.dataset.op
  if(!op)return
  if(op==='cancel'){clearSelection();return}
  const {point,first,last,note}=picked
  if(op==='loop'){setLoop(note?point.at:sectionStep(first),note?point.end:sectionStep(last+1));return}
  if(!editing||activeTrack().events)return
  if(op==='toggle'){picked.note=!note;showSelection();return}
  if(op==='paste'){pasteAt(point);return}
  if(op==='delete'||op==='duplicate'){
   if(note)editOne(op,point)
   else confirmChange(op==='delete'?'Remove bars':'Duplicate bars','This changes bars '+(first+1)+'–'+(last+1)+' on every track. You can undo it.',()=>spliceMeasures(first,last,op==='delete'))
   return
  }
  const track=activeTrack()
  clip={note,point,first,last,move:op==='move',track,waiting:true,
   data:note?readOne(track,point):Array.from({length:last-first+1},(_,i)=>packBar(track,first+i))}
  $('#selectionBar').innerHTML='<div class="row"><strong>Tap destination '+(note?'note or space':'bar')+'</strong><button data-op="cancel">Cancel</button></div>'
 }
}
function handlePoint(target){
 if(held){held=false;return true}
 const p=pointFor(target)
 if(!p||rangeStart)return false
 if(chooseAB){loopPoint(p);return true}
 if(clip?.waiting){pasteAt(p);return true}
 if(picked){
  picked.first=Math.min(p.bar,picked.point.bar);picked.last=Math.max(p.bar,picked.point.bar)
  picked.note=false;showSelection();return true
 }
 if(!editing&&!target.closest('.sectionMark')){
  const time=performance.now()
  if(lastTap?.bar===p.bar&&time-lastTap.time<300&&Math.abs(lastTap.at-p.at)<.001){
   lastTap=null;stop();jump(p.at);start(false);return true
  }
  lastTap={bar:p.bar,at:p.at,time}
 }
 return false
}
function confirmChange(title,description,apply){
 dialog(title,'<p id="changeText"></p><button id="confirmEdit" class="primary wide">Confirm</button>')
 $('#changeText').textContent=description
 $('#confirmEdit').onclick=()=>{modal.close();apply()}
}
function readOne(track,p){
 const id=noteId(p.b,p.c,p.s)
 return structuredClone({fret:track.bars[p.b]?.[p.s][p.c],meta:metaKeys.map(key=>track[key]?.[id])})
}
function putOne(track,p,data){
 while(track.bars.length<=p.b)track.bars.push(blank(gridWidth(track.bars.length),rows()))
 const id=noteId(p.b,p.c,p.s)
 track.bars[p.b][p.s][p.c]=data?.fret??null
 metaKeys.forEach((key,i)=>{
  if(data?.meta[i]!=null)(track[key]??={})[id]=structuredClone(data.meta[i])
  else if(track[key])delete track[key][id]
 })
 if(data){
  const div=song.div||2,start=(p.at-sectionStep(p.bar))/div
  cutRest(track,p.bar,start,start+noteSteps(data.meta[0],data.meta[1],p.end-p.at)/div)
 }
}
function editOne(op,p){
 const track=activeTrack()
 let to=p,data=null
 if(op==='duplicate'){
  let b=p.b,slot=printedSlots[b].find(x=>x.at+blockStart(b)>p.at+.00001)
  if(!slot)slot=printedSlots[++b]?.[0]
  if(!slot){message('Add a bar first.');return}
  const at=blockStart(b)+slot.at
  to={b,c:slot.c,s:p.s,bar:barOfBlock(b),at,end:at+slot.span}
  data=readOne(track,p)
  if(track.bars[b]?.[p.s][slot.c]!=null){message('The next note is occupied. Use Copy to choose a destination.');return}
 }
 remember();putOne(track,to,data);finishEdit(to.at)
}
function finishEdit(at){
 if(clip)clip.waiting=false
 clearSelection();edited=false;cursor=at;elapsedStep=firstPass(cursor)
 if(clip?.move)clip=null
 save();draw();showCursor(cursor,true)
}
function pasteAt(p){
 const track=activeTrack(),src=clip
 if(!editing||track!==src.track){clip=null;clearSelection();return}
 if(src.note){
  if(p.s==null){message('Tap a string.');return}
  const apply=()=>{
   remember()
   if(src.move)putOne(track,src.point,null)
   putOne(track,p,src.data);finishEdit(p.at)
  }
  if(track.bars[p.b]?.[p.s][p.c]!=null)confirmChange('Replace note','Replace the note at the destination?',apply)
  else apply()
  return
 }
 const end=p.bar+src.data.length
 if(end>measures(song)||src.data.some((d,i)=>d.width!==sectionStep(p.bar+i+1)-sectionStep(p.bar+i))){
  message('Choose bars with matching lengths. Duplicate inserts new bars.');return
 }
 const apply=()=>{
  rememberScore()
  const bars=Array.from({length:measures(song)},(_,i)=>packBar(track,i))
  if(src.move)for(let i=src.first;i<=src.last;i++)bars[i]=null
  bars.splice(p.bar,src.data.length,...structuredClone(src.data))
  unpackBars(song,track,bars)
  finishEdit(sectionStep(p.bar))
 }
 confirmChange('Paste on this track','Replace bars '+(p.bar+1)+'–'+end+' on '+trackName(track)+'?',apply)
}
// Store positions relative to a written bar, so metadata moves with the frets.
function packBar(track,i){
 const start=sectionStep(i),width=sectionStep(i+1)-start,n=track.tuning?.length||6
 const data={width,blocks:[],rests:track.rests?.[i],timed:{}}
 for(const key of ['events','extra','grids'])if(track[key]){
  const values=[]
  for(let j=0;j<width;j++)if(track[key][start+j])values.push([j,track[key][start+j]])
  data.timed[key]=values
 }
 if(track.bars)for(let b=firstBlock(i);b<firstBlock(i+1);b++){
  const bar=track.bars[b]||blank(gridWidth(b),n),meta=[]
  bar.forEach((row,s)=>row.forEach((f,c)=>{
   if(f!=null)meta.push([c,s,...metaKeys.map(k=>track[k]?.[noteId(b,c,s,n)])])
  }))
  data.blocks.push({bar,meta})
 }
 return structuredClone(data)
}
function unpackBars(next,track,bars){
 const n=track.tuning?.length||6,layout=next.layout
 for(const key of [...metaKeys,'rests','events','extra','grids'])if(track[key])track[key]={}
 if(track.bars)track.bars=[]
 bars.forEach((data,i)=>{
  const start=layout?layout.starts[i]:sectionStep(i)
  if(data?.rests)(track.rests??={})[i]=data.rests
  for(const [key,items] of Object.entries(data?.timed||{}))
   for(const [j,value] of items)(track[key]??={})[start+j]=value
  if(!track.bars)return
  const from=layout?layout.first[i]:firstBlock(i),to=layout?layout.first[i+1]:firstBlock(i+1)
  for(let b=from;b<to;b++){
   const block=data?.blocks[b-from],w=layout?blockSize(next,b):gridWidth(b)
   track.bars[b]=block?.bar||blank(w,n)
   for(const [c,s,...values] of block?.meta||[]){
    const id=slotId(layout?layout.blocks[b]:blockStart(b),w,b,c,s,n)
    values.forEach((v,k)=>{if(v!=null)(track[metaKeys[k]]??={})[id]=v})
   }
  }
 })
}
function spliceMeasures(first,last,remove){
 const order=Array.from({length:measures(song)},(_,i)=>i),count=last-first+1
 if(remove)order.splice(first,count)
 else order.splice(last+1,0,...order.slice(first,last+1))
 const widths=order.map(i=>sectionStep(i+1)-sectionStep(i))
 if(!order.length||order.length>256||widths.reduce((a,b)=>a+b,0)>8192){
  message('Keep at least one bar and at most 256 bars or 8,192 steps.');return
 }
 const next=structuredClone(song)
 next.layout=layoutFor(widths,order.map(meterAt),gridWidth())
 next.signature=next.layout.signatures[0]
 if(next.tracks)next.blocks=next.layout.blocks.length-1
 const parts=next.tracks||[next]
 tracks().forEach((track,k)=>unpackBars(next,parts[k],order.map(i=>packBar(track,i))))
 next.sections={};next.tempos=[];next.endings={}
 order.forEach((i,j)=>{
  if(song.sections?.[i])next.sections[j]=song.sections[i]
  if(!remove&&j===last+1){
   const initial=song.baseBpm||song.bpm
   const before=song.tempos?.findLast(([at])=>at<sectionStep(first))?.[1]??initial
   const after=song.tempos?.findLast(([at])=>at<sectionStep(last+1))?.[1]??initial
   if(before!==after&&!song.tempos?.some(([at])=>at===sectionStep(first)))
    next.tempos.push([next.layout.starts[j],before])
  }
  for(const [at,value] of song.tempos||[])if(at>=sectionStep(i)&&at<sectionStep(i+1))
   next.tempos.push([next.layout.starts[j]+at-sectionStep(i),value])
 })
 // Keep the first surviving bar at its original tempo when cutting the intro.
 if(remove&&first===0){
  const tempo=song.tempos?.findLast(([at])=>at<=sectionStep(last+1))?.[1]
  if(tempo){
   next.baseBpm=tempo;next.bpm=Math.round(tempo*tempoScale())
   next.tempos=next.tempos.filter(([at])=>at>0)
  }
 }
 // Map the original repeat boundaries independently of any inserted copies.
 // Only copy an entire repeat, including its alternate endings.
 next.repeats=[]
 const shift=i=>i<first?i:i>last?i+(remove?-count:count):remove?-1:i
 for(const [a,b,n] of song.repeats||[]){
  const left=shift(a),right=shift(b)
  if(left<0||right<0)continue
  const end=song.endings?.[b+1]===2?b+1:b
  const copy=!remove&&a>=first&&end<=last
  next.repeats.push([left,right,n])
  if(copy)next.repeats.push([a+count,b+count,n])
  for(let i=a;i<=end;i++){
   const mask=song.endings?.[i],at=shift(i)
   if(!mask||at<0||i>b&&at!==right+1)continue
   next.endings[at]=mask
   if(copy)next.endings[i+count]=mask
  }
 }
 next.repeats.sort(([a],[b])=>a-b)
 if(next.repeats.some(([a],i,list)=>i&&list[i-1][1]>=a)){
  message('Include the whole repeat when duplicating this range.');return
 }
 if(next.repeats.reduce((total,[a,b,n])=>total+(b-a+1)*(n-1),order.length)>4096){message('Too many repeats.');return}
 rememberScore();clearLoop();clip=null
 library.songs[library.active]=song=next;plan=null
 finishEdit(sectionStep(Math.min(order.length-1,remove?first:last+1)))
}
