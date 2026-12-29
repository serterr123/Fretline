// The tour points at live controls without changing the song, mixer or cursor.
const tour=document.getElementById('tour')
const tourKey='fretline-tour-seen'
let tourIndex=0
function tourStops(){
 const sections=!$('#sectionMap').hidden
 return [
  ['#play','Welcome to Fretline','Tap Play to hear the tab. Tap again to pause. Drag the slider down, then sideways for precise seeking.'],
  [sections?'#sectionMap':'#sectionMenu','Find your place',sections?
    'Tap a colored section to jump there. Use the pencil to edit song structure. Pinch to zoom.':
    'Tap the title to find sections. Scroll to read, pinch to zoom, or tap a note in View to move playback.'],
  ['#edgeHandle','Practice at your pace','Swipe in from the left. Practice groups tempo, pitch, metronome and count-in. Loop repeats a section. Display shows your instrument.'],
  ['#inkHandle','Write on the tab','Swipe in from the right and turn on Annotation mode. Draw with a finger or pen. Use two fingers to move around. Done brings back the mixer.'],
  ['#mixResize','Mix the band','Swipe a track left or right to adjust volume. M mutes and S solos. Drag the top handle to resize, or tap it to hide tracks.'],
  ['#tabMode','Change a note','Tap Edit and choose a fret. Listen as you change the note, dynamics or techniques, even on a muted track. Tap Done to return.'],
  ['#logo','Make it yours','Tap the pick and choose Library to import a Guitar Pro or MIDI file. Display has zoom and dark mode. Replay this tour in Settings.']
 ]
}
function placeTour(){
 if(!tour.open)return
 const target=$(tourStops()[tourIndex][0]).getBoundingClientRect()
 const card=$('#tourCard'),ring=$('#tourTarget')
 const w=tour.clientWidth,h=tour.clientHeight
 const left=Math.max(2,target.left-4),top=Math.max(2,target.top-4)
 const right=Math.min(w-2,target.right+4),bottom=Math.min(h-2,target.bottom+4)
 Object.assign(ring.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'})
 const side=tourIndex===2&&w>440
 const below=top<h-bottom
 const space=side?h:below?h-bottom:top
 card.style.maxHeight=Math.max(130,space-24)+'px'
 const x=side?right+16:(left+right-card.offsetWidth)/2
 const y=side?(top+bottom-card.offsetHeight)/2:below?bottom+14:top-14-card.offsetHeight
 card.style.left=Math.max(10,Math.min(w-card.offsetWidth-10,x))+'px'
 card.style.top=Math.max(8,Math.min(h-card.offsetHeight-8,y))+'px'
}
function showTourStop(index){
 const stops=tourStops(),last=index===stops.length-1
 tourIndex=index
 const [,title,copy]=stops[index]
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
