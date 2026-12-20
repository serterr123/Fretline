// Palm mute is stored by absolute time step and string, just like dynamics.
let rangeStart=null
function palmLane(track,bar,b,slots){
 if(!bar||!track.palm)return ''
 const runs=[]
 let run
 for(const {c,left:at,width:span} of slots){
  const mid=at+span/2
  if(!bar.some(row=>row[c]!=null))continue
  if(!bar.some((row,s)=>row[c]!=null&&track.palm[noteId(b,c,s)])){
   run=null
   continue
  }
  if(!run){run={first:mid,last:mid};runs.push(run)}
  else run.last=mid
 }
 if(!runs.length)return ''
 return '<div class="pmLane" aria-hidden="true">'+runs.map(({first,last})=>{
  const style='left:'+100*first/gridWidth()+'%;width:'+100*(last-first)/gridWidth()+'%'
  return '<span class="pmRun'+(first===last?' single':'')+'" style="'+style+'"><b>PM</b></span>'
 }).join('')+'</div>'
}
function setPalm(track,id,on){
 if(on)(track.palm??={})[id]=true
 else if(track.palm)delete track.palm[id]
}
function cancelRange(){
 rangeStart=null
 $('#rangeHint').hidden=true
 score.querySelector('.rangeFrom')?.classList.remove('rangeFrom')
}
function markRangeStart(){
 const {b,c,s}=rangeStart
 score.querySelector('[data-bar="'+b+'"] [data-string="'+s+'"][data-col="'+c+'"]').classList.add('rangeFrom')
}
function beginRange(){
 rangeStart=selection
 markRangeStart()
 closePad()
 $('#rangeHint').hidden=false
}
function finishRange(end){
 const track=activeTrack(),ids=[]
 const start=rangeStart.b*gridWidth()+rangeStart.at
 const low=Math.min(start,end),high=Math.max(start,end)
 for(let b=Math.floor(low/gridWidth());b<=Math.floor(high/gridWidth());b++){
  const bar=track.bars[b]
  if(!bar)continue
  for(const {at,c} of beatSlots(track,b)){
   if(b*gridWidth()+at<low||b*gridWidth()+at>high)continue
   for(let s=0;s<bar.length;s++)if(bar[s][c]!=null)ids.push(noteId(b,c,s))
  }
 }
 cancelRange()
 if(!ids.length)return
 const on=!ids.every(id=>track.palm?.[id])
 remember()
 for(const id of ids)setPalm(track,id,on)
 save();draw(false)
 message((on?'Palm muted ':'Removed palm mute from ')+ids.length+(ids.length===1?' note':' notes'))
}
