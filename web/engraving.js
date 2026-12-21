// Engrave only mounted rows. Coordinates are fractions of the same
// variable-width columns as the fret buttons, independent of sheet zoom.
function prepareTies(track){
 if(track.events||!track.fx)return
 const div=song.div||2
 function connect(from,to){
  const first=from.slot,last=to.slot,s=from.s
  const x=first.left+first.width/2,y=last.left+last.width/2
  function arc(slot,start,width,side){
   if(width<=0)return
   const path=side==='out'?'M0 0 Q38 10 100 7':side==='in'?'M0 7 Q62 10 100 0':'M0 0 Q50 15 100 0'
   const css='left:'+100*start/slot.width+'%;width:'+100*width/slot.width+'%'
   const svg='<svg class="tieArc" aria-hidden="true" style="'+css+'" viewBox="0 0 100 10" preserveAspectRatio="none"><path d="'+path+'" vector-effect="non-scaling-stroke"/></svg>'
   const arcs=slot.arcs??={}
   arcs[s]=(arcs[s]||'')+svg
  }
  if(from.b===to.b)arc(first,first.width/2,y-x)
  else{
   arc(first,first.width/2,gridWidth(from.b)-x,'out')
   arc(last,-last.left,y,'in')
  }
 }
 for(const [a,z] of tiesFor(track).arcs||[]){
  connect({...a,slot:printedSlots[a.b].find(q=>q.c===a.c)},{...z,slot:printedSlots[z.b].find(q=>q.c===z.c)})
 }
 // GP sustained notes retain a single attack. Their written subdivisions
 // appear as small continuation frets and never trigger a second pluck.
 for(const {slot,b,s,fret,fx,dyn} of writtenLinks){
  let from={slot,b,s},previous=0
  const duration=noteSteps(fx,dyn,slot.span)
  for(const time of fx.links){
   const offset=time*div
   if(offset<=previous||offset>=duration-.000001)continue
   const at=slot.absolute+(dyn?.[2]||0)+offset
   if(at>=length())break
   const k=blockAt(at+.000001)
   const target=printedSlots[k]?.find(q=>Math.abs(q.absolute-at)<.001)
   if(!target||target===from.slot||track.bars[k]?.[s]?.[target.c]!=null)continue
   const to={slot:target,b:k,s}
   from.slot.written=offset-previous
   target.written=duration-offset
   target.continuations??={}
   target.continuations[s]=fret
   connect(from,to);from=to;previous=offset
  }
 }
}
let writtenLinks=[]
function rhythmMarks(track,b,slots,bar){
 if(!bar)return ''
 const div=song.div||2,w=gridWidth(b),measure=barOfBlock(b)
 const [num,den]=meterAt(measure).split('/').map(Number)
 const pulseSize=den===8&&num>=6&&num%3===0?1.5:den===2?2:1
 let last,ink='',brackets=''
 const x=v=>+(v*100/w).toFixed(4)
 const line=(left,right,y,z,cls)=>'<line class="'+cls+'" x1="'+left+'%" x2="'+right+'%" y1="'+y+'" y2="'+z+'"/>'
 for(const slot of slots){
  if(slot.whole&&slot.j===0&&slot.count===3)
   brackets+='<b class="triplet" style="left:'+x(slot.left)+'%;width:'+x(slot.width*3)+'%">3</b>'
  if(!slot.ink&&!slot.continuations)continue
  let duration=Infinity,dotted=false
  for(let s=0;s<bar.length;s++){
   if(bar[s][slot.c]==null)continue
   const id=noteId(b,slot.c,s),fx=track.fx?.[id]
   const span=noteSteps(fx,track.dynamics?.[id],slot.span)
   if(span<duration){duration=span;dotted=!!fx?.dotted}
  }
  duration=(slot.written??duration)/div
  if(!Number.isFinite(duration))continue
  const center=x(slot.left+slot.width/2)
  if(slot.count!==3&&Math.abs(Math.log2(duration/1.5)-Math.round(Math.log2(duration/1.5)))<.003)dotted=true
  const value=duration/(dotted?1.5:1)*(slot.count===3?1.5:1)
  const flags=Math.min(4,Math.max(0,Math.round(-Math.log2(value))))
  const local=(slot.absolute-sectionStep(measure))/div
  const beat=Math.floor((local+.00001)/pulseSize)
  if(value<3.99)ink+=line(center,center,value>=1.99?10:1,19,'stem')
  else ink+='<ellipse cx="'+center+'%" cy="11" rx="4" ry="2.5" class="stem"/>'
  if(dotted)ink+='<circle cx="'+center+'%" cy="5" r="1.7" style="transform:translateX(4px)"/>'
  const joint=last&&beat===last.beat&&local-last.end<.02?Math.min(last.flags,flags):0
  if(last)finish(last,joint)
  for(let i=0;i<joint;i++)ink+=line(last.center,center,18-i*4,18-i*4,'beam')
  last={center,flags,beat,end:local+duration,joint}
 }
 function finish(note,next){
  for(let i=Math.max(note.joint,next);i<note.flags;i++){
   const direction=note.joint||note.center>95?-1:1
   const dx=Math.min(2.6,100/slots.length*.36)*direction
   ink+=line(note.center,note.center+dx,18-i*4,18-i*4-(note.joint||next?0:3),'beam')
  }
 }
 if(last)finish(last,0)
 return '<div class="rhythmLane" aria-hidden="true"><svg class="notation">'+ink+'</svg>'+brackets+'</div>'
}
