// The tour points at live controls without changing the song, mixer or cursor.
const tour=document.getElementById('tour')
const tourKey='fretline-tour-seen'
let tourIndex=0
function tourStops(){
 const sections=!$('#sectionMap').hidden
 const mix=editing?'#viewMode':inkMode?'#inkDone':'#mixResize'
 return [
  ['#play','Welcome to Fretline','Tap Play to start or pause. Tap a note to jump there or drag the playback slider. The examples in this tour leave your song untouched.'],
  [sections?'#sectionMap':'#sectionMenu','Read the tab',sections?
    'Pinch to zoom. Tap a colored section to jump to it. Use the pencil to change the song structure.':
    'Scroll to read and pinch to zoom. Tap the song title to find sections.'],
  [mix,'Mix the band',editing||inkMode?'Tap Done to return to the mixer. Tap a track to read its part. Swipe across it to set volume. M mutes and S solos.':
    'Tap a track to see its part. Swipe across it to set volume. M mutes and S solos. Drag this grip to resize the mixer or tap to collapse it.'],
  ['#edgeHandle','Open the left drawer','Swipe right from the left gold handle or tap it. In Practice, slow the tempo, turn on the metronome or add a count-in. Transpose changes playback only.','Practice'],
  ['#edgeHandle','Follow your instrument','Display shows the notes being played on the fretboard or drum kit. Turn on Follow playback to keep your place. In Audio, adjust track EQ or sync sound and picture.','Display Audio'],
  ['#edgeHandle','Repeat a tricky part','In Loop, choose Current bar or Current section. For a custom loop, tap Pick A-B and select the start and end. Speed trainer raises the tempo as you repeat.','Loop'],
  ['#inkHandle','Open the right drawer','Swipe left from the right gold handle or tap it. Switch on one mode at a time. The drawer closes and your tools replace the mixer. Tap Done to bring it back.','modes'],
  ['#inkHandle','Write on the tab','Turn on Annotation mode. Pick a pen or highlighter and a color. Write with a finger or stylus. Try circling the 7 below.','ink'],
  ['#inkHandle','Keep or hide your marks','Use two fingers to scroll or zoom while writing. Erase a stroke or undo the last change. Marks save locally per track. Turn off Show annotations to hide them without erasing.','marks'],
  ['#inkHandle','Enter a fret','Turn on Edit mode. Tap a string at the beat you want, then pick a number in Frets. Use 12-24 for higher frets. Try changing the 7 below.','fret'],
  ['#inkHandle','Shape the note','Set length and rests in Rhythm, add bends or let ring in Techniques, and adjust volume in Dynamics. The tab stays open as you move between notes. Undo and Redo revise edits.','pages'],
  ['#logo','Open the gold pick','Import Guitar Pro or MIDI files in Library. Find zoom and dark mode in Display. To run this guide again, open Settings and tap Quick tour.']
 ]
}
// All examples live inside the dialog. Never send practice gestures to the score.
function tourExample(kind){
 const box=$('#tourExample')
 box.replaceChildren()
 box.hidden=!kind
 if(!kind)return
 const strip=(labels,active)=>'<div class="tourStrip" aria-hidden="true">'+labels.map(label=>'<span class="'+(active.includes(label)?'lit':'')+'">'+label+'</span>').join('')+'</div>'
 const staff='<div class="tourStaff"><strong>7</strong></div>'
 if(kind==='modes'||kind==='marks'){
  box.innerHTML=kind==='modes'?strip([icon('note')+' Edit mode',icon('pen')+' Annotation mode'],[]):
   strip([icon('rubber')+' Erase',icon('undo')+' Undo','Done'],['Done'])
 }else if(kind==='pages'){
  box.innerHTML=strip(['Frets','Rhythm','Techniques','Dynamics'],['Rhythm','Techniques','Dynamics'])
 }else if(kind==='fret'){
  box.innerHTML=staff+'<div class="tourKeys">'+[5,6,7,8,9].map(n=>'<button aria-pressed="'+(n===7)+'">'+n+'</button>').join('')+'</div>'
  box.querySelector('strong').setAttribute('aria-live','polite')
  for(const key of box.querySelectorAll('button'))key.onclick=()=>{
   box.querySelector('strong').textContent=key.textContent
   for(const k of box.querySelectorAll('button'))k.setAttribute('aria-pressed',k===key)
  }
 }else if(kind==='ink'){
  box.innerHTML=staff+'<canvas width="720" height="160" aria-label="Practice drawing here"></canvas><button aria-label="Clear practice drawing">'+icon('undo')+'</button>'
  const canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d')
  let pointer=null
  function line(e,start){
   const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height
   if(start){ctx.beginPath();ctx.moveTo(x,y)}
   ctx.lineTo(x,y);ctx.stroke()
  }
  ctx.lineWidth=6;ctx.strokeStyle='#ed5656';ctx.lineCap=ctx.lineJoin='round'
  canvas.onpointerdown=e=>{
   if(pointer!==null)return
   pointer=e.pointerId;canvas.setPointerCapture(pointer);line(e,true)
  }
  canvas.onpointermove=e=>{if(pointer===e.pointerId)line(e,false)}
  canvas.onlostpointercapture=e=>{if(pointer===e.pointerId)pointer=null}
  box.querySelector('button').onclick=()=>ctx.clearRect(0,0,canvas.width,canvas.height)
 }else box.innerHTML=strip(['Practice','Display','Audio','Loop'],kind.split(' '))
}
function placeTour(){
 if(!tour.open)return
 const target=$(tourStops()[tourIndex][0]).getBoundingClientRect()
 const card=$('#tourCard'),ring=$('#tourTarget')
 const w=tour.clientWidth,h=tour.clientHeight
 const left=Math.max(2,target.left-4),top=Math.max(2,target.top-4)
 const right=Math.min(w-2,target.right+4),bottom=Math.min(h-2,target.bottom+4)
 Object.assign(ring.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'})
 const edge=left<12||right>w-12
 const side=edge&&w-card.offsetWidth>right-left+32&&w>440
 const below=top<h-bottom
 const space=side?h:below?h-bottom:top
 card.style.maxHeight=Math.max(130,space-24)+'px'
 const x=side?(left<12?right+16:left-card.offsetWidth-16):(left+right-card.offsetWidth)/2
 const y=side?(top+bottom-card.offsetHeight)/2:below?bottom+14:top-14-card.offsetHeight
 card.style.left=Math.max(10,Math.min(w-card.offsetWidth-10,x))+'px'
 card.style.top=Math.max(8,Math.min(h-card.offsetHeight-8,y))+'px'
}
function showTourStop(index){
 const stops=tourStops(),last=index===stops.length-1
 tourIndex=index
 const [,title,copy,example]=stops[index]
 tourExample(example)
 $('#tourTitle').textContent=title
 $('#tourCopy').textContent=copy
 $('#tourCount').textContent='Quick tour · '+(index+1)+' of '+stops.length
 $('#tourSteps').innerHTML=stops.map((_,i)=>'<i class="'+(i===index?'here':i<index?'past':'')+'"></i>').join('')
 $('#tourBack').hidden=!index
 $('#tourSkip').hidden=last
 $('#tourNext').textContent=last?'Done':'Next'
 $('#tourCard').scrollTop=0
 if(!tour.open)tour.showModal()
 placeTour()
 if(document.activeElement===tour||document.activeElement?.hidden)$('#tourNext').focus({preventScroll:true})
}
function finishTour(){
 try{localStorage.setItem(tourKey,'1')}catch{}
 tour.close()
 tourExample()
}
function initTour(){
 $('#tourSkip').onclick=finishTour
 $('#tourNext').onclick=()=>tourIndex===tourStops().length-1?finishTour():showTourStop(tourIndex+1)
 $('#tourBack').onclick=()=>showTourStop(tourIndex-1)
 tour.oncancel=e=>{e.preventDefault();finishTour()}
 $('#replayTour').onclick=()=>{menu.close();if(playing)stop();showTourStop(0)}
 $('#shareApp').onclick=shareFretline
 window.addEventListener('resize',placeTour)
 new ResizeObserver(placeTour).observe(tour)
 document.fonts.ready.then(placeTour)
}
function offerTour(){
 let seen=false
 try{seen=localStorage.getItem(tourKey)==='1'}catch{}
 if(!seen)showTourStop(0)
}
async function shareFretline(){
 menu.close()
 const url=document.querySelector('link[rel=canonical]').href
 if(location.origin==='https://appassets.androidplatform.net'){
  location.assign('/share')
  return
 }
 if(navigator.share){
  try{await navigator.share({title:'Fretline',url});return}
  catch(error){if(error.name==='AbortError')return}
 }
 try{await navigator.clipboard.writeText(url);message('Fretline link copied');return}catch{}
 dialog('Share Fretline','<p>Copy this link to share the app. Your saved tabs stay on this device.</p><input type="text" readonly id="appLink" aria-label="Fretline link">',true)
 const field=$('#appLink')
 field.value=url
 field.onclick=()=>field.select()
 field.select()
}
