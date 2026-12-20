// Palm mute is stored by absolute time step and string, just like dynamics.
let rangeStart=null
function palmKey(b,c,s){
 return (b*gridWidth()+c)*rows()+s
}
function palmLane(track,bar,b){
 if(!bar||!track.palm)return ''
 const runs=[]
 let run
 for(let c=0;c<gridWidth();c++){
  if(!bar.some(row=>row[c]!=null))continue
  if(!bar.some((row,s)=>row[c]!=null&&track.palm[palmKey(b,c,s)])){
   run=null
   continue
  }
  if(!run){run={first:c,last:c};runs.push(run)}
  else run.last=c
 }
 if(!runs.length)return ''
 return '<div class="pmLane" aria-hidden="true">'+runs.map(({first,last})=>{
  const style='left:'+100*(first+.5)/gridWidth()+'%;width:'+100*(last-first)/gridWidth()+'%'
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
 const start=rangeStart.b*gridWidth()+rangeStart.c
 for(let i=Math.min(start,end);i<=Math.max(start,end);i++){
  const bar=track.bars[Math.floor(i/gridWidth())]
  if(!bar)continue
  for(let s=0;s<bar.length;s++)if(bar[s][i%gridWidth()]!=null)ids.push(i*bar.length+s)
 }
 cancelRange()
 if(!ids.length)return
 const on=!ids.every(id=>track.palm?.[id])
 remember()
 for(const id of ids)setPalm(track,id,on)
 save();draw(false)
 message((on?'Palm muted ':'Removed palm mute from ')+ids.length+(ids.length===1?' note':' notes'))
}
