// Playback and practice controls live in the edge panel.
const playback=document.querySelector('#playback')
let drawerDrag=null,drawerTimer=0,tempoDirty=false
function syncTransport(){
 if(!playback.open)return
 const button=$('#sidePlay')
 const count=$('#play strong')?.textContent
 const label=count?'Pause count-in':playing?'Pause':'Play'
 if(button.getAttribute('aria-label')!==label||button.dataset.count!==(count||'')){
  button.setAttribute('aria-label',label)
  button.dataset.count=count||''
  button.innerHTML=count||icon(playing?'pause':'play')
 }
 const bar=measureAt(cursor)
 const name=song.sections?.[sectionAt(bar)]||song.name
 const position='Bar '+(bar+1)+' · '+meterAt(bar)+' · '+Math.round(bpmAt(elapsedStep))+' BPM'
 if($('#sideSection').textContent!==name)$('#sideSection').textContent=name
 if($('#sidePosition').textContent!==position)$('#sidePosition').textContent=position
}
function showRate(){
 const speed=$('#speed')
 const base=song.baseBpm||song.bpm
 speed.min=Math.min(40,song.bpm,base)
 speed.max=Math.max(220,song.bpm,base)
 speed.value=song.bpm
 speed.style.setProperty('--progress',100*(song.bpm-speed.min)/(speed.max-speed.min)+'%')
 $('#rate').innerHTML=song.bpm+' <small>BPM</small>'
 $('.tempoLabel label').textContent=song.tempos?.length?'Starting tempo':'Tempo'
 $('#originalSpeed span').textContent=base+' BPM'
 $('#originalSpeed').disabled=song.bpm===base
}
function changeRate(value){
 if(song.bpm===value)return
 // Keep the audio clock continuous, including the current repeat pass.
 // A count-in already in progress finishes its announced beats.
 const running=playing&&channels.length
 const oldTime=running?context.currentTime-origin:0
 const position=running?Math.max(scheduledStart,stepsAt(oldTime)):0
 const before=running?secondsAt(position):0
 song.baseBpm??=song.bpm
 song.bpm=value
 if(running){origin+=before-secondsAt(position);playingStep=-1}
 tempoDirty=true
 showRate();timing(cursor,elapsedStep)
}
function updatePractice(){
 const volume=$('#clickVolume')
 volume.value=practice.volume
 volume.style.setProperty('--progress',practice.volume+'%')
 $('#clickOn').checked=practice.click
 $('#followPlay').checked=practice.follow
 for(const button of playback.querySelectorAll('[data-bars]'))
  button.setAttribute('aria-pressed',+button.dataset.bars===practice.bars)
}
function storePractice(){
 updatePractice()
 try{localStorage.setItem('fretline-practice',JSON.stringify(practice))}catch{}
}
function drawerProgress(progress,dragging=false){
 playback.classList.toggle('dragging',dragging)
 playback.style.setProperty('--open',Math.min(1,Math.max(0,progress)))
}
function practicePanel(dragging=false){
 if(playback.open||modal.open)return
 closePad()
 showRate();updatePractice();showPitch()
 drawerPage('songTools')
 drawerProgress(0,true)
 playback.showModal()
 $('.edgeCard').scrollTop=0
 $('#edgeHandle').setAttribute('aria-expanded','true')
 syncTransport()
 if(!dragging){
  playback.offsetWidth
  drawerProgress(1)
 }
}
function closePlayback(){
 drawerDrag=null
 drawerProgress(0)
 clearTimeout(drawerTimer)
 drawerTimer=setTimeout(()=>playback.close(),matchMedia('(prefers-reduced-motion: reduce)').matches?0:175)
}
function drawerPage(id){
 for(const button of playback.querySelectorAll('[data-drawer]')){
  const selected=button.dataset.drawer===id
  button.setAttribute('aria-pressed',selected)
  document.getElementById(button.dataset.drawer).hidden=!selected
 }
 $('.edgeCard').scrollTop=0
}
function showPitch(){
 const n=song.transpose||0
 $('#shiftValue').textContent=(n>0?'+':'')+n+' semitone'+(Math.abs(n)===1?'':'s')
 $('#pitchDown').disabled=n<=-12
 $('#pitchUp').disabled=n>=12
 $('#resetPitch').disabled=!n
}
let vibrationOn=true
function touchTick(e){
 if(!vibrationOn)return
 if(e.pointerType!=='touch')return
 try{
  if(window.FretlineFiles?.drawerTick)window.FretlineFiles.drawerTick()
  else navigator.vibrate?.(22)
 }catch{} // Haptics are optional, including in embedded browsers.
}
function initDrawer(){
 const feedback=$('#touchFeedback')
 try{vibrationOn=localStorage.getItem('fretline-vibration')!=='off'}catch{}
 feedback.setAttribute('aria-checked',vibrationOn)
 feedback.onclick=e=>{
  vibrationOn=!vibrationOn
  feedback.setAttribute('aria-checked',vibrationOn)
  try{localStorage.setItem('fretline-vibration',vibrationOn?'on':'off')}catch{}
  if(vibrationOn)touchTick(e)
 }
 for(const button of playback.querySelectorAll('[data-drawer]'))
  button.onclick=()=>drawerPage(button.dataset.drawer)
 for(const [id,delta] of [['pitchDown',-1],['pitchUp',1],['resetPitch',0]])
  $('#'+id).onclick=()=>{
   song.transpose=delta?Math.max(-12,Math.min(12,(song.transpose||0)+delta)):0
   showPitch();saveControls()
   if(practice.viewer)instrumentAt(cursor)
  }
 const edge=$('#edgeHandle'),card=$('.edgeCard')
 const threshold=34
 function tick(d,e){
  if(d.ticked||(e.clientX-d.x)*(d.opening?1:-1)<=threshold)return
  d.ticked=true
  touchTick(e)
 }
 $('#sidePlay').onclick=()=>$('#play').click()
 $('#sideReset').onclick=()=>$('#reset').click()
 new MutationObserver(syncTransport).observe($('#play'),{childList:true})
 $('#speed').oninput=e=>changeRate(+e.target.value)
 $('#speed').onchange=saveControls
 for(const [id,direction] of [['slower',-1],['faster',1],['originalSpeed',0]]){
  $('#'+id).onclick=()=>{
   const r=$('#speed')
   if(direction>0)r.stepUp()
   else if(direction<0)r.stepDown()
   else r.value=song.baseBpm||song.bpm
   changeRate(+r.value);saveControls()
  }
 }
 $('#clickOn').onchange=e=>{
  practice.click=e.target.checked
  if(playing&&channels.length){
   if(practice.click)alignClick(Math.max(scheduledStart,stepsAt(context.currentTime-origin)))
   else for(const click of regularClicks)click.stop()
  }
  storePractice()
 }
 $('#followPlay').onchange=e=>{
  resumeFollow()
  practice.follow=e.target.checked
  if(playing&&practice.follow)showCursor(cursor,true)
  storePractice()
 }
 $('#clickVolume').oninput=e=>{practice.volume=+e.target.value;storePractice()}
 for(const button of playback.querySelectorAll('[data-bars]'))
  button.onclick=()=>{practice.bars=+button.dataset.bars;storePractice()}
 $('#done').onclick=closePlayback
 playback.oncancel=e=>{e.preventDefault();closePlayback()}
 playback.onclose=()=>{
  clearTimeout(drawerTimer);drawerTimer=0;drawerDrag=null
  edge.setAttribute('aria-expanded','false')
  if(tempoDirty){
   tempoDirty=false;recentLayouts.clear();saveControls()
   // Only the tempo labels need refreshing. Keep the current scroll position.
   for(const head of score.querySelectorAll('.barHead')){
    head.closest('.line').frame=null
    const block=Number(head.parentElement.dataset.first)
    head.querySelectorAll('.repeatBadge,.volta').forEach(mark=>mark.remove())
    head.insertAdjacentHTML('beforeend',repeatBadge(block))
   }
  }
 }
 let suppressClick=false
 edge.onclick=e=>{if(!suppressClick){touchTick(e);practicePanel()}}
 playback.onclick=e=>{if(e.target===playback&&!suppressClick)closePlayback()}
 function begin(e,opening){
  if(e.button!==0||!e.isPrimary||drawerTimer)return
  suppressClick=false
  if(!opening&&e.target.closest('input,button,label'))return
  drawerDrag={id:e.pointerId,x:e.clientX,y:e.clientY,opening,moving:false,frame:null}
 }
 edge.onpointerdown=e=>begin(e,true)
 playback.onpointerdown=e=>begin(e,false)
 document.addEventListener('pointermove',e=>{
  const d=drawerDrag
  if(!d||d.id!==e.pointerId)return
  const dx=e.clientX-d.x,dy=e.clientY-d.y
  if(!d.moving){
   if(Math.max(Math.abs(dx),Math.abs(dy))<6)return
   if(Math.abs(dy)>Math.abs(dx)||d.opening!==(dx>0)){
    drawerDrag=null;return
   }
   d.moving=true
   if(d.opening)practicePanel(true)
   d.width=card.offsetWidth
   playback.setPointerCapture(e.pointerId)
  }
  tick(d,e)
  d.progress=(d.opening?0:1)+dx/d.width
  if(d.frame===null)d.frame=requestAnimationFrame(()=>{
   d.frame=null
   if(drawerDrag===d)drawerProgress(d.progress,true)
  })
 },true)
 function finish(e){
  const d=drawerDrag
  if(!d||d.id!==e.pointerId)return
  drawerDrag=null
  if(!d.moving)return
  suppressClick=true
  setTimeout(()=>suppressClick=false,250)
  if(d.frame!==null)cancelAnimationFrame(d.frame)
  const moved=e.type==='pointerup'&&(e.clientX-d.x)*(d.opening?1:-1)>threshold
  if(moved)tick(d,e)
  if(d.opening===moved)drawerProgress(1)
  else closePlayback()
 }
 document.addEventListener('pointerup',finish,true)
 document.addEventListener('pointercancel',finish,true)
}
