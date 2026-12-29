// Practice is deliberately separate from the written score and its repeats.
let ab=null,chooseAB=false,pointA=null,fullSheet=false
let pass=1,percent=100
const training={enabled:false,start:60,increment:5,every:1,count:0}
try{Object.assign(training,JSON.parse(localStorage.getItem('fretline-trainer')))}catch{}
const loopEnd=()=>ab?ab.end:playLength()
function updateLoop(){
 const first=ab&&measureAt(ab.start)+1,last=ab&&measureAt(ab.end-.00001)+1
 const name=!ab?'No loop':first===last?'Bar '+first:'Bars '+first+'–'+last
 $('#loopLabel').textContent=ab?name+' · '+percent+'% · Pass '+pass:name
 $('#clearLoop').hidden=!ab
 $('#loopFlag').hidden=!ab&&!chooseAB
 $('#loopFlag').textContent=chooseAB?(pointA?'Tap last note · Cancel':'Tap first note · Cancel'):'↻ '+name+' · '+percent+'%  ×'
 $('#trainerOn').checked=training.enabled
 $('#trainerOn').closest('label').hidden=!ab
 $('#trainerOptions').hidden=!ab||!training.enabled
 $('#loopGap').hidden=!ab
 $('#startPercent').value=training.start
 $('#increment').value=training.increment
 $('#trainEvery').value=training.every
 $('#loopCount').value=training.count
}
function markLoop(){
 for(const el of score.querySelectorAll('.looped,.loopStrip,.markedBar,.markedNote')){
  if(el.classList.contains('loopStrip'))el.remove()
  else el.classList.remove('looped','markedBar','markedNote')
 }
 if(ab)for(let b=blockAt(ab.start);b<=blockAt(ab.end-.00001);b++){
  const start=blockStart(b),w=gridWidth(b),grid=barNodes[b]?.firstElementChild
  if(!grid)continue
  if(start>=ab.start&&start+w<=ab.end)grid.classList.add('looped')
  else{
   const edge=at=>{
    if(at<=start)return 0
    if(at>=start+w)return 100
    const slot=printedSlots[b].findLast(x=>x.at<=at-start+.00001)
    return 100*(slot.left+slot.width*(at-start-slot.at)/slot.span)/w
   }
   const band=document.createElement('i')
   band.className='loopStrip'
   band.style.left=edge(ab.start)+'%';band.style.width=(edge(ab.end)-edge(ab.start))+'%'
   grid.parentElement.append(band)
  }
 }
 paintSelection()
}
function clearLoop(){
 if(ab&&playing)stop()
 chooseAB=false;pointA=null;ab=null;pass=1;percent=100;plan=null
 elapsedStep=firstPass(cursor)
 updateLoop();markLoop();timing(cursor)
}
function setLoop(start,end){
 stop();closePad();clearSelection()
 ab={start,end};chooseAB=false;pointA=null;pass=1;percent=training.enabled?training.start:100
 cursor=start;elapsedStep=start;plan=null;edited=false
 updateLoop();markLoop();timing(cursor,start);showCursor(cursor,true)
}
function loopPoint(point){
 if(!pointA){
  pointA=point;updateLoop()
  jump(point.at);return
 }
 const a=pointA.at<=point.at?pointA:point,z=a===point?pointA:point
 setLoop(a.at,z.end)
}
function nextPass(){
 const boundary=origin+secondsAt(ab.end)
 if(scheduledStart===ab.start)pass++
 if(training.enabled)percent=Math.min(100,training.start+Math.floor((pass-1)/training.every)*training.increment)
 // Use the previous audio deadline to avoid accumulating display-frame delay.
 plan=null;scheduledStart=ab.start;scheduled=Math.floor(ab.start)
 let resume=boundary
 if(training.count){
  countBeats=training.count
  countStart=Math.max(boundary,context.currentTime)
  countPeriod=pulse(measureAt(ab.start)).span*60/((song.div||2)*bpmAt(ab.start))
  for(let i=0;i<countBeats;i++)playClick(countStart+i*countPeriod,i===0)
  resume=countStart+countPeriod*countBeats
 }
 origin=resume-secondsAt(ab.start)
 if(origin+secondsAt(ab.end)<=context.currentTime)origin=context.currentTime-secondsAt(ab.start)
 resetInstrument()
 playingStep=-1
 alignClick(ab.start);updateLoop();schedule()
 if(!delayedPasses.length){
  cursor=ab.start;elapsedStep=ab.start
  timing(cursor,ab.start);showCursor(cursor,practice.follow)
 }
}
function instrumentOnly(on){
 document.body.classList.toggle('instrumentOnly',on)
 $('#bigViewer').textContent=on?'Exit fullscreen instrument':'Fullscreen instrument'
 if(fullSheet!==on)setFull(on)
 instrumentSignature='';queueInstrument()
}
function setFull(on){
 if(on&&inkMode)setInk(false)
 if(!on&&document.body.classList.contains('instrumentOnly')){
  document.body.classList.remove('instrumentOnly')
  $('#bigViewer').textContent='Fullscreen instrument'
 }
 clearSelection();closePad()
 if(on&&editing)setEditing(false)
 fullSheet=on;document.body.classList.toggle('fullSheet',on)
 $('#fullScreen').textContent=on?'Exit performance mode':'Performance mode'
 window.FretlineFiles?.fullscreen?.(on)
 mixHeight()
 if(layoutWidth!==staffWidth())draw(false,true)
 showCursor(cursor,true)
}
function rememberPosition(){
 if(!song||!length())return
 try{
  if(!song.positionKey){
   if(!cursor)return
   song.positionKey='fretline-position-'+Date.now()+'-'+Math.random().toString(36).slice(2)
   save()
  }
  localStorage.setItem(song.positionKey,String(cursor))
 }catch{}
}
function restorePosition(){
 try{
  const at=Number(localStorage.getItem(song.positionKey))
  if(!(at>0&&at<length()))return
  jump(at)
  const line=barNodes[blockAt(at)].closest('.line')
  fillLine(line)
  window.scrollBy(0,line.getBoundingClientRect().top-$('.player').offsetHeight-8)
 }catch{}
}
function initRehearsal(){
 $('#fullScreen').onclick=()=>{setFull(!fullSheet);closePlayback()}
 $('#exitFull').onclick=()=>setFull(false)
 $('#liveSection').onclick=sectionPicker
 $('#liveReset').onclick=()=>$('#reset').click()
 const rhythm=$('#notationToggle')
 function notation(on){
  rhythm.setAttribute('aria-checked',on)
  document.body.classList.toggle('noRhythm',!on)
 }
 try{notation(localStorage.getItem('fretline-rhythm')!=='off')}catch{}
 rhythm.onclick=()=>{
  const bar=visibleBar(),before=bar?.getBoundingClientRect().top
  const on=rhythm.getAttribute('aria-checked')!=='true'
  notation(on)
  if(bar&&scrollY)window.scrollBy(0,bar.getBoundingClientRect().top-before)
  try{localStorage.setItem('fretline-rhythm',on?'on':'off')}catch{}
 }
 $('#floatPlay').onclick=()=>$('#play').click()
 const sync=()=>{
  $('#floatPlay').innerHTML=icon(playing?'pause':'play')
  $('#floatPlay').setAttribute('aria-label',playing?'Pause':'Play')
 }
 new MutationObserver(sync).observe($('#play'),{childList:true})
 sync()
 $('#pickAB').onclick=()=>{
  stop();clearLoop();clearSelection();closePlayback();chooseAB=true;updateLoop()
 }
 $('#loopSection').onclick=()=>{
  const start=sectionAt(measureAt(cursor))
  const end=sectionStarts.find(bar=>bar>start)??measures(song)
  setLoop(sectionStep(start),sectionStep(end));closePlayback()
 }
 $('#oneBar').onclick=()=>{
  const i=measureAt(cursor)
  setLoop(sectionStep(i),sectionStep(i+1));closePlayback()
 }
 $('#clearLoop').onclick=$('#loopFlag').onclick=clearLoop
 for(const [id,k] of [['trainerOn','enabled'],['startPercent','start'],['increment','increment'],['trainEvery','every'],['loopCount','count']]){
  $('#'+id).onchange=e=>{
   training[k]=k==='enabled'?e.target.checked:+e.target.value
   try{localStorage.setItem('fretline-trainer',JSON.stringify(training))}catch{}
   if(ab)setLoop(ab.start,ab.end)
   else updateLoop()
  }
 }
 updateLoop()
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||tour.open||playback.open||modal.open)return
  if(picked)clearSelection()
  else if(chooseAB)clearLoop()
  else if(fullSheet)setFull(false)
 })
 window.addEventListener('pagehide',rememberPosition)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)rememberPosition()})
}
