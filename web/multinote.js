// The clipboard stores written times instead of column numbers. A paste
// must preserve every interval, including triplets, or leave the score alone.
const sameCell=(x,y)=>x.b===y.b&&x.c===y.c&&x.s===y.s
const hasFret=p=>p.s!=null&&activeTrack().bars[p.b]?.[p.s]?.[p.c]!=null
const selectedNotes=()=>picked.points.filter(hasFret)
function togglePoint(p){
 if(!hasFret(p)){message('Tap another fret, or drag a selected note to move it.');return}
 const i=picked.points.findIndex(q=>sameCell(p,q))
 if(i<0)picked.points.push(p)
 else picked.points.splice(i,1)
 if(!picked.points.length){clearSelection();return}
 picked.point=picked.points[0]
 showSelection()
}
function grabNotes(move,anchor=picked.point){
 const track=activeTrack()
 return {note:true,move,track,point:anchor,waiting:true,
  data:selectedNotes().map(p=>({p,value:readOne(track,p)}))}
}
function destination(at,s){
 if(at<-.00001||at>=length()-.00001||s<0||s>=rows())return
 const b=blockAt(Math.max(0,at+.000001))
 const slot=printedSlots[b]?.find(x=>Math.abs(blockStart(b)+x.at-at)<.00001)
 if(slot)return {b,c:slot.c,s,at:blockStart(b)+slot.at,bar:barOfBlock(b),end:blockStart(b)+slot.at+slot.span}
}
function pasteNotes(src,to,duplicate=false){
 if(to.s==null){message('Choose a string.');return}
 const shift=to.at-src.point.at,strings=to.s-src.point.s
 if(src.move&&!strings&&Math.abs(shift)<.00001){clearSelection();return}
 const targets=src.data.map(({p})=>destination(p.at+shift,p.s+strings))
 if(targets.some(p=>!p)){
  message('Choose a matching beat grid and keep all notes inside the tab.');return
 }
 const origins=new Set(src.data.map(({p})=>noteId(p.b,p.c,p.s)))
 const occupied=targets.some(t=>hasFret(t)&&!(src.move&&origins.has(noteId(t.b,t.c,t.s))))
 if(occupied&&duplicate){message('The next space is occupied. Use Copy to choose another spot.');return}
 const apply=()=>{
  remember()
  if(src.move)for(const {p} of src.data)putOne(src.track,p,null)
  targets.forEach((p,i)=>putOne(src.track,p,src.data[i].value))
  finishEdit(to.at)
 }
 if(occupied)confirmChange('Replace notes','Replace existing notes at the destination?',apply)
 else apply()
}
function editSelected(op){
 const points=selectedNotes()
 if(!points.length)return
 if(op==='duplicate'){
  const first=points.reduce((a,b)=>a.at<=b.at?a:b)
  const target=destination(Math.max(...points.map(p=>p.end)),first.s)
  if(!target){message('Add a bar or choose a destination with Copy.');return}
  pasteNotes(grabNotes(false,first),target,true);return
 }
 remember()
 for(const p of points)putOne(activeTrack(),p,null)
 finishEdit(points[0].at)
}
const quickTechniques={palm:'PM',accent:'Accent',short:'Staccato',vibrato:'Vibrato',ring:'Let ring',ghost:'Ghost'}
function quickOn(track,p,k){
 const id=noteId(p.b,p.c,p.s)
 return k==='palm'?!!track.palm?.[id]:!!track.fx?.[id]?.[k]
}
function quickButtons(){
 const track=activeTrack(),points=selectedNotes()
 if(!points.length)return ''
 return '<div class="quickRow" aria-label="Quick techniques">'+Object.entries(quickTechniques).map(([k,label])=>
  '<button data-quick="'+k+'" aria-pressed="'+points.every(p=>quickOn(track,p,k))+'">'+label+'</button>').join('')+'</div>'
}
function quickApply(k){
 const track=activeTrack(),points=selectedNotes()
 if(!points.length||!editing||!quickTechniques[k])return
 const on=!points.every(p=>quickOn(track,p,k))
 remember()
 for(const p of points){
  const id=noteId(p.b,p.c,p.s)
  if(k==='palm')setPalm(track,id,on)
  else if(on)((track.fx??={})[id]??={})[k]=true
  else if(track.fx?.[id])delete track.fx[id][k]
 }
 save();draw(false);showSelection()
}
// Only selected frets capture a drag. Everywhere else the sheet can scroll.
let dragging=null
function beginNoteDrag(e,p){
 if(!editing||!picked?.note||!hasFret(p)||!picked.points.some(q=>sameCell(p,q)))return false
 dragging={id:e.pointerId,x:e.clientX,y:e.clientY,p}
 score.setPointerCapture(e.pointerId)
 return true
}
function moveNoteDrag(e){
 const d=dragging
 if(!d||d.id!==e.pointerId)return
 if(!d.active&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return
 d.active=true
 d.cell?.classList.remove('dropTarget')
 d.cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('#score .cell')
 d.cell?.classList.add('dropTarget')
}
function endNoteDrag(e){
 const d=dragging
 if(!d||e&&e.pointerId!==d.id)return
 dragging=null
 d.cell?.classList.remove('dropTarget')
 if(!e||!picked?.note||e.type==='pointercancel')return
 held=true
 if(!d.active){togglePoint(d.p);return}
 if(d.cell?.isConnected)pasteNotes(grabNotes(true,d.p),pointFor(d.cell))
}
