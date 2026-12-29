// Rests are local intervals in quarter notes, independent of storage blocks.
function restAt(track,b,at){
 const bar=barOfBlock(b),pos=(blockStart(b)+at-sectionStep(bar))/(song.div||2)
 return track.rests?.[bar]?.find(([a,z])=>a<=pos+1e-6&&pos<z-1e-6)
}
function cutRest(track,bar,start,end){
 if(!track.rests?.[bar])return
 track.rests[bar]=track.rests[bar].flatMap(([a,z])=>{
  if(start>=z||end<=a)return [[a,z]]
  const spans=[]
  if(start>a+1e-6)spans.push([a,start])
  if(end<z-1e-6)spans.push([end,z])
  return spans
 })
}
function restGlyph(beats){
 const plain=[4,2,1,.5,.25,.125]
 const dotted=plain.find(n=>Math.abs(n*1.5-beats)<.00001)
 const duration=dotted||beats
 let shape
 if(duration>=2)shape='<path d="M1 12h12v1H1Z"/><rect x="3" y="'+(duration>=4?12:9)+'" width="8" height="4"/>'
 else if(duration>=1)shape='<path d="M5 1l6 7-4 6 4 5Q2 15 6 25Q-1 16 7 16L3 11 7 6Z"/>'
 else{
  const flags=Math.min(4,Math.ceil(-Math.log2(duration)))
  shape='<path d="M12 5L6 23" stroke="currentColor" stroke-width="1.6"/>'
  for(let i=0;i<flags;i++)shape+='<path transform="translate('+(-1.5*i)+' '+(4.5*i)+')" d="M12 5Q8 8 7 5a2 2 0 1 0-2 3Q9 9 12 5"/>'
 }
 return '<svg viewBox="0 0 17 26">'+shape+(dotted?'<circle cx="15" cy="12" r="1.6"/>':'')+'</svg>'
}
function restSymbols(track,b,slots){
 if(track.events)return ''
 const bar=barOfBlock(b),div=song.div||2
 let html=''
 for(const [a,end] of track.rests?.[bar]||[]){
  const pos=a*div+sectionStep(bar)-blockStart(b)
  if(pos<0||pos>=gridWidth(b))continue
  const slot=slots.findLast(x=>x.at<=pos+1e-6)
  if(!slot)continue
  const x=slot.left+slot.width/2
  const label=beatText(end-a)+' beat'+(end-a>1?'s':'')+' rest'
  html+='<span class="restMark" style="left:'+100*x/gridWidth(b)+'%" aria-label="'+label+'">'+restGlyph(end-a)+'<small>'+beatText(end-a)+'</small></span>'
 }
 return html
}
function editRest(fill=false,index){
 const track=activeTrack(),bar=index??barOfBlock(selection.b)
 const div=song.div||2,base=sectionStep(bar),size=(sectionStep(bar+1)-base)/div
 const m=measureLayout(track,bar)
 const occupied=writtenSpans(track,m).map(([a,b])=>[a-base/div,b-base/div])
 const status=measureCache[bar]
 if(status?.heldIn>base/div)occupied.push([0,status.heldIn-base/div])
 const free=gaps([...occupied,...(track.rests?.[bar]||[])],size)
 let add=free,remove
 // Overlapping written lengths can leave more grid space than the meter allows.
 if(fill&&status?.remaining!=null){
  let budget=status.remaining
  if(budget<=0){message(budget<0?'Shorten or remove a note first.':'This bar is already full.');return}
  add=[]
  for(const [a,z] of free){
   const duration=Math.min(budget,z-a)
   if(duration>1e-6)add.push([a,a+duration])
   budget-=duration
   if(budget<1e-6)break
  }
 }
 if(!fill){
  const {b,at,fx,span}=selection
  const start=(blockStart(b)+at-base)/div,end=start+noteSteps(fx,null,span)/div
  remove=restAt(track,b,at)
  if(!remove&&!free.some(([a,z])=>start>=a-1e-6&&end<=z+1e-6)){
   message('Choose a shorter rest or an empty position.');return
  }
  add=[[start,end]]
 }
 if(!remove&&!add.length){message('This bar is already full.');return}
 stop();remember()
 track.rests??={}
 track.rests[bar]=remove?track.rests[bar].filter(r=>r!==remove):[...(track.rests[bar]||[]),...add].sort((a,b)=>a[0]-b[0])
 closePad();save();draw(false)
}
function previousFret(track,b,c,s){
 for(let k=b;k>=0;k--){
  const slots=beatSlots(track,k)
  let i=k===b?slots.findIndex(x=>x.c===c):slots.length
  while(i>0){
   const f=track.bars[k]?.[s]?.[slots[--i].c]
   if(f!=null)return f
  }
 }
}
function editTie(){
 const {b,c,s,fx}=selection,track=activeTrack(),cur=track.bars[b]?.[s]?.[c]
 if(fx.tied){delete fx.tied;place(cur);return}
 const source=previousFret(track,b,c,s)
 if(source==null||cur!=null&&source!==cur){message('Tie to the previous fret on this string. Choose an empty spot or the same fret.');return}
 fx.tied=true;place(source)
}
// Merge a run of tied notes into a single attack, even across a barline.
let tieMaps=new WeakMap()
function tiesFor(track){
 if(tieMaps.has(track))return tieMaps.get(track)
 const map=new Map(),last=[]
 tieMaps.set(track,map)
 if(!track.bars||!track.fx||!Object.values(track.fx).some(f=>f.tied))return map
 map.arcs=[]
 for(const [b,staff] of track.bars.entries())for(const slot of beatSlots(track,b)){
  for(let s=0;s<staff.length;s++){
   const f=staff[s][slot.c]
   if(f==null)continue
   const id=noteId(b,slot.c,s,staff.length),fx=track.fx[id],dyn=track.dynamics?.[id]
   const at=blockStart(b)+slot.at+(dyn?.[2]||0)
   const prev=last[s]
   if(fx?.tied&&prev?.f===f){
    map.arcs.push([prev.link,{b,c:slot.c,s}])
    prev.link={b,c:slot.c,s}
    prev.end=at+noteSteps(fx,dyn,slot.span)
    map.set(prev.id,prev);map.set(id,prev)
   }else last[s]={id,f,at,link:{b,c:slot.c,s}}
  }
 }
 return map
}
