// Palm mute is stored by absolute time step and string, just like dynamics.
let rangeStart=null
function palmLane(track,measure){
 if(track.events||!track.palm)return ''
 const runs=[]
 let run,at=0
 const total=measure.blocks.reduce((sum,block)=>sum+block.weight,0)
 for(const {b,bar,group} of measure.blocks)for(const {c,weight} of group){
  const mid=(at+weight/2)/total
  at+=weight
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
  const style='left:'+100*first+'%;width:'+100*(last-first)+'%'
  return '<span class="pmRun'+(first===last?' single':'')+'" style="'+style+'"><b>PM</b></span>'
 }).join('')+'</div>'
}
// A chord contributes one visual mark even if only one string rings.
// Empty subdivisions sustain the run. Written rests and unmarked attacks end it.
function ringRuns(slots){
 if(!slots.some(q=>q.ring))return []
 const runs=[]
 let run,open=true
 for(const q of slots){
  if(!q.ink&&!q.writtenRest)continue
  if(!q.ring){run=null;open=false;continue}
  if(!run){
   run={first:q,last:q,open}
   runs.push(run)
   q.room=Math.max(q.room,46)
   open=false
  }else run.last=q
 }
 if(run)run.through=true
 return runs
}
// Keep spans local to a rendered line so a wrapped passage gets a fresh label.
function ringLanes(line){
 if(!line.some(m=>m.rings.length))return
 const joins=i=>line[i-1]?.rings.at(-1)?.through&&line[i]?.rings[0]?.open&&
  !line[i-1].blocks.at(-1).repeatEnd&&!line[i].blocks[0].repeatStart
 return line.map((m,i)=>{
  const total=m.blocks.reduce((sum,k)=>sum+k.weight,0)
  let x=0
  for(const block of m.blocks)for(const slot of block.group){
   if(slot.ring)slot.ringMid=100*(x+slot.weight/2)/total
   x+=slot.weight
  }
  return '<div class="ringLane" aria-hidden="true">'+m.rings.map(run=>{
   const from=run.open&&joins(i),to=run.through&&joins(i+1)
   const left=from?'0':'calc('+run.first.ringMid+'% - 21px)'
   const single=!from&&!to&&run.first===run.last
   const right=single?'auto':to?'0':(100-run.last.ringMid)+'%'
   return '<div class="ringRun'+(single?' single':'')+(to?' continues':'')+'" style="left:'+left+';right:'+right+'">'+
    (from?'':'<i>let ring</i>')+(single?'':'<b></b>')+'</div>'
  }).join('')+'</div>'
 })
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
 const note=rangeStart
 const start=blockStart(rangeStart.b)+rangeStart.at
 const low=Math.min(start,end),high=Math.max(start,end)
 for(let b=blockAt(low);b<=blockAt(high);b++){
  const bar=track.bars[b]
  if(!bar)continue
  for(const {at,c} of beatSlots(track,b)){
   if(blockStart(b)+at<low||blockStart(b)+at>high)continue
   for(let s=0;s<bar.length;s++)if(bar[s][c]!=null)ids.push(noteId(b,c,s))
  }
 }
 cancelRange()
 if(!ids.length)return
 const on=!ids.every(id=>track.palm?.[id])
 remember()
 for(const id of ids)setPalm(track,id,on)
 save();draw(false)
 previewEdit(note)
 message((on?'Palm muted ':'Removed palm mute from ')+ids.length+(ids.length===1?' note':' notes'))
}
