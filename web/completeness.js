// Durations are written time, in quarter notes. Articulation and repeated
// attacks change playback only. A chord occupies its longest note once.
function noteSteps(fx,dyn,span){
 const div=song.div||2
 const duration=fx?.len?4*div/fx.len:dyn?.[0]??(fx?.repeat?div:span)
 return duration*(fx?.dotted?1.5:1)
}
function writtenSpans(track,measure){
 const div=song.div||2,spans=[]
 for(const {b,bar,group} of measure.blocks)for(const slot of group){
  const add=(duration,offset=0)=>{
   const at=(slot.absolute+offset)/div
   spans.push([at,at+duration/div])
  }
  // Drum delays are relative to the stored column, including on triplets.
  const events=(bar?track.extra:track.events)?.[blockStart(b)+slot.c]
  for(const event of events||[])add(event[1],slot.c-slot.at+(event[5]||0))
  if(!bar||!slot.ink)continue
  for(let s=0;s<bar.length;s++){
   if(bar[s][slot.c]==null)continue
   const id=noteId(b,slot.c,s),fx=track.fx?.[id],dyn=track.dynamics?.[id]
   const tie=tiesFor(track).get(id)
   add(tie&&tie.id===id?tie.end-tie.at:noteSteps(fx,dyn,slot.span),dyn?.[2])
  }
 }
 return spans
}
function gaps(spans,end){
 let at=0
 const missing=[]
 for(const [a,b] of spans.sort((x,y)=>x[0]-y[0])){
  if(a>at+1e-6)missing.push([at,Math.min(a,end)])
  at=Math.max(at,b)
  if(at>=end)return missing
 }
 if(at<end-1e-6)missing.push([at,end])
 return missing
}
function beatText(n){
 const fractions=['','⅛','⅙','¼','⅓','⅜','½','⅝','⅔','¾','⅚','⅞']
 const index=[0,3,4,6,8,9,12,15,16,18,20,21].findIndex(x=>Math.abs((n%1)*24-x)<.001)
 if(index>0)return (Math.floor(n)||'')+fractions[index]
 return String(+n.toFixed(3))
}
function barWarnings(track,all,first=0,heldUntil=0){
 const div=song.div||2
 // MIDI and older imports have no explicit rest symbols. Capture their
 // original gaps once, before editing, so deleting a note still shows up.
 const infer=!track.rests&&!!(track.events||track.dynamics&&song.div)
 if(infer)track.rests={}
 for(const [index,m] of all.entries()){
  const i=index+first
  m.heldIn=heldUntil
  const start=sectionStep(i)/div,end=sectionStep(i+1)/div
  const notes=writtenSpans(track,m)
  let missing
  if(track.rests||tiesFor(track).size){
   // Union simultaneous voices and include notes tied from the previous bar.
   const spans=[[0,heldUntil-start]]
   for(const [a,b] of notes){
    spans.push([a-start,b-start])
    heldUntil=Math.max(heldUntil,b)
   }
   m.heldOut=heldUntil
   if(infer){
    const rests=gaps(spans,end-start)
    if(rests.length)track.rests[i]=rests
    continue
   }
   spans.push(...(track.rests?.[i]||[]))
   missing=gaps(spans,end-start).reduce((sum,[a,b])=>sum+b-a,0)
  }else{
   const chords=new Map()
   for(const [a,b] of notes)chords.set(a,Math.max(chords.get(a)||0,b-a))
   missing=end-start
   for(const duration of chords.values())missing-=duration
  }
  // The actual written width also handles shortened pickup measures.
  if(missing<1e-5)continue
  const unit=Number(meterAt(i).split('/')[1])
  const total=(end-start)*unit/4,left=missing*unit/4
  const name=unit===4?'beat':({1:'whole',2:'half',8:'eighth',16:'16th',32:'32nd'})[unit]+' note'
  m.warning=beatText(total-left)+'/'+beatText(total)+' · '+beatText(left)+' '+name+(left>1.00001?'s':'')+' missing'
 }
}
