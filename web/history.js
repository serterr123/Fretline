// Store just the changed part. Capture the reverse operation at undo time.
let redoStack=[]
function recordChange(entry){
 recentLayouts.clear()
 redoStack.length=0
 historyStack.push(entry)
 if(historyStack.length>40)historyStack.shift()
}
function trackState(){
 const {bars,dynamics,palm,fx,grids,rests}=activeTrack()
 return {data:JSON.stringify({bars,dynamics,palm,fx,grids,rests}),cursor,blocks:song.blocks}
}
function scoreState(){return {score:JSON.stringify(song),cursor}}
function remember(){recordChange(trackState())}
function rememberScore(){recordChange(scoreState())}
function restoreChange(from,to){
 if(!from.length||!editing)return
 stop();closePad();clearSelection();clip=null;clearLoop()
 const old=from.pop()
 if(old.sections){
  to.push({sections:song.sections||{}})
  song.sections=old.sections
  save();sectionHeaders();modeControls()
  return
 }
 if(old.score){
  to.push(scoreState())
  const current=song
  library.songs[library.active]=song=JSON.parse(old.score)
  // Music history must never roll back library organization.
  for(const field of ['name','artist','favorite','openedAt','shelf','positionKey','transpose']){
   if(current[field]===undefined)delete song[field]
   else song[field]=current[field]
  }
 }else{
  to.push(trackState())
  if(song.tracks)song.blocks=old.blocks
  Object.assign(activeTrack(),{dynamics:{},palm:{},fx:{},grids:{},rests:undefined},JSON.parse(old.data))
 }
 cursor=Math.min(old.cursor,length()-.00001);plan=null;elapsedStep=firstPass(cursor)
 save();draw();showCursor(cursor,true)
}
