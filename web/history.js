// Store just the changed part. Capture the reverse operation at undo time.
let redoStack=[]
function recordChange(entry){
 recentLayouts.clear()
 if(!entry.fret)activityHits.delete(activeTrack())
 redoStack.length=0
 historyStack.push(entry)
 if(historyStack.length>40)historyStack.shift()
}
function trackState(){
 const {bars,dynamics,palm,fx,grids,rests}=activeTrack()
 return {part:song.selected||0,data:JSON.stringify({bars,dynamics,palm,fx,grids,rests}),cursor,blocks:song.blocks}
}
// A fret edit touches one storage block, one beat grid and one bar's rests.
// Keep a detached copy so later edits cannot change what Undo restores.
function fretState({b,id,step,bar}){
 const track=activeTrack()
 const keys={fx:id,dynamics:id,palm:id,grids:step,rests:bar}
 const fields={}
 for(const [name,key] of Object.entries(keys)){
  if(key==null)continue
  fields[name]=[key,track[name]!=null,track[name]?.[key]]
 }
 const data=JSON.stringify({block:track.bars[b],size:track.bars.length,fields})
 return {fret:{b,id,step,bar},part:song.selected||0,data,cursor}
}
function restoreFret(old){
 const track=activeTrack(),{block,size,fields}=JSON.parse(old.data)
 const b=old.fret.b
 while(track.bars.length<size)track.bars.push(blank(gridWidth(track.bars.length),rows()))
 track.bars.length=size
 if(block)track.bars[b]=block
 for(const [name,[key,exists,value]] of Object.entries(fields)){
  if(!exists)delete track[name]
  else if(value==null)delete (track[name]??={})[key]
  else (track[name]??={})[key]=value
 }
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
  // Arrangement operations do not change track order. Keep the current mix.
  tracks().forEach((part,i)=>{
   const source=current.tracks?.[i]||current
   for(const field of ['volume','mute','solo','eq','tone','metal','kitTone','kitPitch','trackShift','trackColor','dry','tuning','originalTuning','capo','trackName']){
    if(source[field]===undefined)delete part[field]
    else part[field]=source[field]
   }
   if(current.tracks)part.name=source.name
  })
  // Music history must never roll back library organization.
  for(const field of ['name','artist','favorite','openedAt','shelf','positionKey','transpose']){
   if(current[field]===undefined)delete song[field]
   else song[field]=current[field]
  }
 }else if(old.fret){
  if(song.tracks)song.selected=old.part
  to.push(fretState(old.fret))
  restoreFret(old)
 }else{
  if(song.tracks)song.selected=old.part
  to.push(trackState())
  if(song.tracks)song.blocks=old.blocks
  Object.assign(activeTrack(),{dynamics:{},palm:{},fx:{},grids:{},rests:undefined},JSON.parse(old.data))
 }
 cursor=Math.min(old.cursor,length()-.00001);plan=null;elapsedStep=firstPass(cursor)
 save();draw();showCursor(cursor,true)
}
