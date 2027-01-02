const trackColors=['#6755e5','#008575','#d06419','#3474c3','#c34885','#648620','#a554cb','#2385a3']
const kitLabels={35:'Kick',36:'Kick',37:'Rim',38:'Sn',39:'Clap',40:'Sn',41:'Tom',42:'HH',43:'Tom',44:'HH',45:'Tom',46:'OH',47:'Tom',48:'Tom',49:'Cr',50:'Tom',51:'Ride',52:'Cr',53:'Bell',55:'Cr',57:'Cr',59:'Ride'}
function eventCells(track,b,slots){
 let html=''
 for(const {c} of slots){
  const notes=track.events[blockStart(b)+c]||[]
  const labels=notes.map(([p])=>track.percussion?(kitLabels[p]||'D'+p):
   ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][p%12]+(Math.floor(p/12)-1))
  html+='<button class="eventStep" data-col="'+c+'" aria-label="Step '+(c+1)+' '+labels.join(' ')+'">'+labels.map(l=>'<span>'+l+'</span>').join('')+'</button>'
 }
 return html
}
const activityHits=new WeakMap()
function activity(track){
 const hits=new Set()
 if(track.events){
  for(const slot of Object.keys(track.events))hits.add(measureAt(+slot))
 }else track.bars.forEach((bar,i)=>{
  if(bar.some(row=>row.some(v=>v!=null)))hits.add(barOfBlock(i))
 })
 activityHits.set(track,hits)
 return activityStrip(hits)
}
function activityStrip(hits){
 // The strip is often only 50px wide. Collapse consecutive occupied
 // bars into one path instead of restyling thousands of children per tick.
 const count=measures(song)
 if(count>54){
  let path=''
  for(let i=0;i<count;){
   if(!hits.has(i)){i++;continue}
   const start=i++
   while(i<count&&hits.has(i))i++
   path+='M'+start+' 0H'+i+'V1H'+start+'Z'
  }
  return '<svg aria-hidden="true" viewBox="0 0 '+count+' 1" preserveAspectRatio="none"><path d="'+path+'"/></svg>'
 }
 return Array.from({length:count},(_,i)=>'<i'+(hits.has(i)?' class="hit"':'')+'></i>').join('')
}
function mixHeight(){
 if($('#mixer').classList.contains('resizing'))return
 document.body.style.setProperty('--mixHeight',$('#mixer').offsetHeight+'px')
}
// Height is measured in complete rows. Keep independent sizes for the two
// phone orientations and keep each song's existing open/closed state.
const mixSizes={}
const shortScreen=matchMedia('(orientation: landscape) and (max-height: 500px)')
// Preserve the regular per-song preference when the phone rotates.
function mixKey(){return shortScreen.matches?'landscapeMixOpen':'mixOpen'}
function preferredMix(){return song[mixKey()]??(!shortScreen.matches&&tracks().length>1)}
try{Object.assign(mixSizes,JSON.parse(localStorage.getItem('fretline-mixer-rows')))}catch{}
const mixOrientation=()=>(compactMix?'compact-':'')+(innerWidth>innerHeight?'landscape':'portrait')
function mixLimits(){
 const list=$('#trackList')
 const row=rowHeight()
 const available=Math.min(innerHeight*.54,innerHeight-$('.player').offsetHeight-142-$('#instrumentView').offsetHeight)
 const max=Math.min(list.childElementCount,Math.max(1,Math.floor(available/row)))
 return {row,max}
}
function fitMixer(request=mixSizes[mixOrientation()]){
 const list=$('#trackList'),grip=$('#mixResize'),{row,max}=mixLimits()
 list.style.maxHeight=request?Math.max(1,Math.min(request,max))*row+'px':''
 const shown=list.hidden?0:Math.round(list.offsetHeight/row)
 grip.setAttribute('aria-valuemax',max)
 grip.setAttribute('aria-valuenow',shown)
 grip.setAttribute('aria-valuetext',shown?shown+(shown===1?' track':' tracks'):'Collapsed')
 mixHeight()
}
function initMixGrip(){
 const grip=$('#mixResize'),list=$('#trackList')
 const mixer=$('#mixer')
 let drag=null,frame=0,settle=null
 function set(rows){
  const n=Math.max(0,Math.min(rows,mixLimits().max))
  if(n)mixSizes[mixOrientation()]=n
  if(list.hidden===(n>0))expandMix(n>0)
  else fitMixer()
 }
 function commit(){
  song[mixKey()]=!list.hidden
  try{localStorage.setItem('fretline-mixer-rows',JSON.stringify(mixSizes))}catch{}
  saveControls()
  if(!list.hidden)$('#mixer').style.setProperty('--pos',Math.min(100,cursor*100/length())+'%')
 }
 // Lay out the open list once, then slide it under the fixed viewer.
 // A scrolled list uses its actual height so its first visible row stays put.
 const viewer=$('#instrumentView')
 const translate=y=>'translate3d(0,'+y+'px,0)'
 const crop=y=>'inset(0 0 '+y+'px 0)'
 function paint(){
  frame=0
  if(!drag)return
  if(!drag.slide){list.style.maxHeight=drag.pixels+'px';return}
  const offset=drag.extent-drag.pixels
  mixer.style.transform=translate(offset)
  if(!viewer.hidden){
   viewer.style.transform=translate(-offset)
   list.style.clipPath=crop(offset)
  }
 }
 function finish(){
  grip.classList.remove('grabbing')
  cancelAnimationFrame(frame);frame=0
  const d=drag
  drag=null
  if(!d?.moved)return
  const target=d.rows*d.row
  const animations=[]
  function commitSize(){
   for(const a of animations){a.onfinish=null;a.cancel()}
   mixer.style.transform=viewer.style.transform=list.style.clipPath=''
   mixer.classList.remove('resizing')
   set(d.rows);commit()
   settle=null
  }
  if(reduceMotion.matches||Math.abs(target-d.pixels)<1){commitSize();return}
  const options={duration:125,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'}
  if(d.slide){
   const from=d.extent-d.pixels,to=d.extent-target
   animations.push(mixer.animate({transform:[translate(from),translate(to)]},options))
   if(!viewer.hidden){
    animations.push(viewer.animate({transform:[translate(-from),translate(-to)]},options))
    animations.push(list.animate({clipPath:[crop(from),crop(to)]},options))
   }
  }else animations.push(list.animate({maxHeight:[d.pixels+'px',target+'px']},options))
  settle=animations[0].onfinish=commitSize
 }
 function move(e){
  if(drag?.id!==e.pointerId)return
  const dy=drag.y-e.clientY
  if(!drag.moved){
   if(Math.abs(dy)<4)return
   drag.moved=true
   mixer.classList.add('resizing')
   if(list.hidden){
    list.hidden=false
    document.body.classList.add('mixOpen')
    $('#clearMix').hidden=false
   }
   if(drag.slide)list.style.maxHeight=drag.extent+'px'
  }
  drag.pixels=Math.max(0,Math.min(drag.max*drag.row,drag.height+dy))
  const delta=Math.abs(dy)<8?0:Math.sign(dy)*Math.max(1,Math.round(Math.abs(dy)/drag.row))
  drag.rows=Math.max(0,Math.min(drag.max,drag.start+delta))
  if(!drag.ticked&&drag.rows!==drag.start){
   touchTick(e);drag.ticked=true
  }
  if(!drag.painted){drag.painted=true;paint()}
  else if(!frame)frame=requestAnimationFrame(paint)
 }
 // A short touch drag can end over a button that just moved underneath
 // the finger. Pointerup handles the tap, so suppress the synthetic click.
 grip.addEventListener('touchend',e=>e.preventDefault(),{passive:false})
 grip.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||drag)return
  settle?.()
  const {row,max}=mixLimits(),height=list.offsetHeight,start=Math.round(height/row)
  drag={id:e.pointerId,y:e.clientY,x:e.clientX,start,row,max,height,extent:max*row,slide:!list.scrollTop&&!compactMix}
  grip.classList.add('grabbing')
  grip.setPointerCapture(e.pointerId)
 }
 grip.onpointermove=move
 grip.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return
  move(e)
  if(!drag.moved&&Math.abs(drag.x-e.clientX)<8){touchTick(e);toggleMixer()}
  finish()
 }
 grip.onpointercancel=grip.onlostpointercapture=e=>{if(drag?.id===e.pointerId)finish()}
 grip.onkeydown=e=>{
  settle?.()
  if(e.key===' '||e.key==='Enter'){
   e.preventDefault();e.stopPropagation()
   if(!e.repeat)toggleMixer()
   return
  }
  const n=Number(grip.getAttribute('aria-valuenow'))
  const next={ArrowUp:n+1,ArrowDown:n-1,Home:0,End:mixLimits().max}[e.key]
  if(next==null)return
  e.preventDefault();set(next);commit()
 }
 window.addEventListener('resize',()=>{finish();settle?.();fitMixer()})
}
function expandMix(open){
 document.body.classList.toggle('mixOpen',open)
 $('#trackList').hidden=!open
 if(!open&&compactMix)mixerDetails()
 $('#clearMix').hidden=!open
 fitMixer()
}
let previousMix=null
function mixOptions(){
 const canRestore=previousMix?.length===tracks().length
 dialog('Mix options','<p>Reset all volumes to '+(song.tracks?85:100)+'% and clear mute and solo on every track.</p>'+
  '<button class="wide" id="resetLevels">Reset mix</button>'+
  (canRestore?'<button class="wide primary" id="restoreLevels">Undo last reset</button>':''),true)
 $('#resetLevels').onclick=()=>{
  previousMix=tracks().map(({volume,mute,solo})=>({volume,mute,solo}))
  tracks().forEach(t=>{t.mute=t.solo=false;t.volume=song.tracks?85:100})
  refreshMix();saveControls();modal.close();message('Mix reset. Undo in Mix options.')
 }
 if(canRestore)$('#restoreLevels').onclick=()=>{
  tracks().forEach((t,i)=>Object.assign(t,previousMix[i]))
  previousMix=null
  refreshMix();saveControls();modal.close();message('Mix restored')
 }
}
function quickMix(solo){
 const part=activeTrack()
 for(const key of ['mute','solo']){
  const button=$(key==='mute'?'#quickMute':'#quickSolo')
  button.setAttribute('aria-pressed',String(!!part[key]))
  button.setAttribute('aria-label',(key==='mute'?'Mute ':'Solo ')+trackName(part))
 }
 $('#trackCount').classList.toggle('otherSolo',solo&&!part.solo)
}
function volumeDisplay(row,vol){
 const value=vol.value+'%'
 vol.title=value
 vol.style.setProperty('--progress',value)
 row.dataset.volume=value
 row.style.setProperty('--level',value)
 row.querySelector('.level').textContent=value
}
// Lock direction after touch slop. Leave vertical swipes to native scrolling
// and capture only horizontal drags so ordinary button taps still click.
function rowVolume(row,input,part){
 let hold
 const settings=()=>trackSettings(part||activeTrack())
 row.oncontextmenu=e=>{
  e.preventDefault()
  if(e.pointerType==='touch'||modal.open||drag&&block)return
  clearTimeout(hold);drag=null;settings()
 }
 row.addEventListener('keydown',e=>{
  if(e.key==='ContextMenu'||(e.key==='F10'&&e.shiftKey)){
   e.preventDefault();settings()
  }
 })
 let vol
 let drag,block=false
 row.addEventListener('click',e=>{
  if(block&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
 },true)
 row.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||drag)return
  block=false
  vol=input||$('#trackList').children[song.selected||0].querySelector('input')
  if(e.target===vol)return
  if(!e.target.closest('.mute,.solo'))hold=setTimeout(()=>{
   if(!drag||block||!row.isConnected||modal.open)return
   block=true;drag=null
   // The release click can land on the newly opened dialog or its backdrop.
   const clear=()=>{
    window.removeEventListener('click',swallow,true)
    window.removeEventListener('pointerdown',clear,true)
   }
   function swallow(click){
    clear()
    if(click.detail){click.preventDefault();click.stopImmediatePropagation()}
   }
   window.addEventListener('click',swallow,true)
   window.addEventListener('pointerdown',clear,true)
   touchTick(e);settings()
  },480)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:+vol.value,width:Math.min(300,row.clientWidth*.68)}
 }
 row.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(!block){
   if(Math.max(Math.abs(dx),Math.abs(dy))<8)return
   clearTimeout(hold)
   if(Math.abs(dy)>=Math.abs(dx)){drag=null;return}
   block=true
   row.setPointerCapture(e.pointerId)
   row.classList.add('adjusting')
  }
  const value=Math.max(0,Math.min(100,Math.round(drag.start+100*dx/drag.width)))
  if(+vol.value!==value){vol.value=value;vol.oninput()}
  if(!input)row.textContent=trackName(activeTrack())+' '+value+'%'
 }
 row.onpointerup=row.onpointercancel=row.onlostpointercapture=e=>{
  if(!drag||drag.id!==e.pointerId||e.type==='lostpointercapture'&&e.target!==row)return
  clearTimeout(hold)
  if(block){
   row.classList.remove('adjusting')
   if(e.type!=='pointerup'){vol.value=drag.start;vol.oninput()}
   else if(+vol.value!==drag.start)saveControls()
   if(!input)row.textContent=trackName(activeTrack())
  }
  drag=null
 }
}
function refreshMix(){
 const all=tracks(),solo=all.some(t=>t.solo)
 quickMix(solo)
 $('#focusName').title='Tap to choose, swipe for volume, hold for settings'
 $('#focusName').textContent=song.tracks?activeTrack().name:song.trackName||'Guitar'
 for(const [i,row] of [...$('#trackList').children].entries()){
  const t=all[i],selected=t===activeTrack()
  row.classList.toggle('selected',selected)
  row.classList.toggle('quiet',!audible(t,solo))
  row.querySelector('.pickTrack').setAttribute('aria-pressed',String(selected))
  for(const key of ['mute','solo'])row.querySelector('.'+key).setAttribute('aria-pressed',String(!!t[key]))
  const volume=row.querySelector('input')
  volume.value=t.volume??100
  volumeDisplay(row,volume)
 }
 mix()
}
function renderMixer(){
 const list=$('#trackList'),previous=list.scrollTop,all=tracks()
 const changed=list.dataset.active!==String(library.active)||list.dataset.title!==song.name
 list.dataset.active=library.active;list.dataset.title=song.name
 $('#trackCount').textContent=all.length
 list.replaceChildren()
 all.forEach((track,i)=>{
  const row=document.createElement('div')
  row.className='trackRow'
  row.style.setProperty('--color',track.trackColor||trackColors[i%trackColors.length])
  const name=trackName(track)
  row.innerHTML='<button class="pickTrack"><b></b><span><strong></strong><small></small></span></button>'+
   '<button class="mute" title="Mute">M</button><button class="solo" title="Solo">S</button>'+
   '<span class="level" aria-hidden="true" title="Swipe across the row to adjust volume"></span>'+
   '<input type="range" min="0" max="100" step="1">'+
   '<span aria-hidden="true" class="overview">'+activity(track)+'</span>'
  const pick=row.querySelector('.pickTrack')
  const badge=pick.querySelector('b')
  badge.textContent=i+1
  const rgb=row.style.getPropertyValue('--color').match(/[a-f0-9]{2}/gi)
  if(rgb?.length===3){
   const [r,g,b]=rgb.map(hex=>{
    const v=parseInt(hex,16)/255
    return v<=.04045?v/12.92:((v+.055)/1.055)**2.4
   })
   badge.style.color=.2126*r+.7152*g+.0722*b>.179?'black':'white'
  }
  pick.querySelector('strong').textContent=name
  const sound=shortSound(track)
  pick.querySelector('small').textContent=' - '+sound
  pick.title=name+' - '+sound
  pick.title+=' - Hold for track settings'
  pick.setAttribute('aria-description','Hold or press Shift+F10 for track settings')
  pick.onclick=()=>{
   if(compactMix)mixerDetails(row.classList.contains('expanded')?-1:i)
   switchPart(i)
  }
  for(const key of ['mute','solo']){
   const toggle=row.querySelector('.'+key)
   toggle.setAttribute('aria-label',toggle.title+' '+name)
   toggle.onclick=()=>{
    track[key]=!track[key]
    if(track[key])track[key==='mute'?'solo':'mute']=false
    mix()
    for(const state of ['mute','solo'])row.querySelector('.'+state).setAttribute('aria-pressed',String(!!track[state]))
    const solo=all.some(t=>t.solo)
    quickMix(solo)
    all.forEach((t,index)=>list.children[index].classList.toggle('quiet',!audible(t,solo)))
    saveControls()
   }
  }
  const vol=row.querySelector('input')
  vol.setAttribute('aria-label',name+' volume')
  vol.oninput=()=>{
   track.volume=+vol.value
   volumeDisplay(row,vol)
   mix()
  }
  vol.onchange=saveControls
  rowVolume(row,vol,track)
  const chart=row.querySelector('.overview')
  if(measures(song)>54)chart.style.gap='0'
  list.append(row)
 })
 if(compactMix)mixerDetails()
 expandMix(preferredMix())
 list.scrollTop=changed?0:previous
 refreshMix()
}
function toggleMixer(){
 const open=$('#trackList').hidden
 song[mixKey()]=open
 expandMix(open)
 saveControls()
 if(open)$('#mixer').style.setProperty('--pos',cursor*100/length()+'%')
}
function initMixer(){
 initMixGrip()
 shortScreen.addEventListener('change',()=>{if(song)expandMix(preferredMix())})
 // Route through the same buttons so solo exclusion and gain ramps stay identical.
 $('#quickMute').onclick=()=>$('#trackList').children[song.selected||0].querySelector('.mute').click()
 $('#quickSolo').onclick=()=>$('#trackList').children[song.selected||0].querySelector('.solo').click()
 initTrackPicker()
 try{setCompactMix(localStorage.getItem('fretline-compact-mix')==='yes')}catch{}
 $('#miniMix').onclick=()=>{
  setCompactMix(!compactMix)
  try{localStorage.setItem('fretline-compact-mix',compactMix?'yes':'no')}catch{}
  message(compactMix?'Compact mixer · Tap a name for controls':'Full mixer')
 }
 $('#clearMix').onclick=mixOptions
 new ResizeObserver(mixHeight).observe($('#mixer'))
}

// General MIDI program numbers index the same banks as the offline player.
const programNames=[
 'Grand piano','Bright piano','Electric grand','Honky-tonk','Electric piano 1','Electric piano 2','Harpsichord','Clavinet',
 'Celesta','Glockenspiel','Music box','Vibraphone','Marimba','Xylophone','Tubular bells','Dulcimer',
 'Drawbar organ','Percussive organ','Rock organ','Church organ','Reed organ','Accordion','Harmonica','Tango accordion',
 'Nylon guitar','Steel guitar','Jazz guitar','Clean guitar','Muted guitar','Overdrive','Distortion','Harmonics',
 'Acoustic bass','Finger bass','Picked bass','Fretless bass','Slap bass 1','Slap bass 2','Synth bass 1','Synth bass 2',
 'Violin','Viola','Cello','Contrabass','Tremolo strings','Pizzicato','Harp','Timpani',
 'Strings 1','Strings 2','Synth strings 1','Synth strings 2','Choir','Voice oohs','Synth voice','Orchestra hit',
 'Trumpet','Trombone','Tuba','Muted trumpet','French horn','Brass section','Synth brass 1','Synth brass 2',
 'Soprano sax','Alto sax','Tenor sax','Baritone sax','Oboe','English horn','Bassoon','Clarinet',
 'Piccolo','Flute','Recorder','Pan flute','Blown bottle','Shakuhachi','Whistle','Ocarina',
 'Square lead','Saw lead','Calliope','Chiff','Charang','Voice lead','Fifths','Bass + lead',
 'New age','Warm pad','Polysynth','Choir pad','Bowed pad','Metallic','Halo','Sweep',
 'Rain','Soundtrack','Crystal','Atmosphere','Brightness','Goblins','Echoes','Sci-fi',
 'Sitar','Banjo','Shamisen','Koto','Kalimba','Bagpipe','Fiddle','Shanai',
 'Tinkle bell','Agogo','Steel drums','Woodblock','Taiko drum','Melodic tom','Synth drum','Reverse cymbal',
 'Fret noise','Breath noise','Seashore','Bird tweet','Telephone','Helicopter','Applause','Gunshot'
]
const trackName=t=>song.tracks?t.name:t.trackName||'Guitar'
const shortSound=t=>t.percussion?(t.metal?'Metal kit':'Standard kit'):programNames[programOf(t)]
const pitchName=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1)
function trackSettings(track){
 const kit=track.percussion
 // For old pitch-event tracks build an editable copy only when saving.
 const draft=track.events&&!kit?{...track}:track
 if(draft!==track)ensureTab(song,draft)
 dialog('Track settings','<form id="trackForm">'+
  '<div class="trackIdentity"><label>Track name<input id="trackLabel" type="text" required maxlength="96"></label><label>Color<input type="color" id="trackColor"></label></div><div class="trackPalette"></div>'+
  (kit?'<label for="editKit">Drum kit</label><select id="editKit"><option value="standard">Standard</option><option value="metal">Metal</option></select>':'')+
  '<label for="tone">'+(kit?'Tone':'Sound')+'</label><select id="tone"></select>'+
  (kit?'<label for="kitPitch">Drum pitch</label><select id="kitPitch"></select>':
   '<label class="barToggle" id="ampLabel"><input type="checkbox" id="ampOn"> Guitar amp &amp; cabinet</label>'+
   '<label for="trackShift">Transpose this track</label><select id="trackShift"></select><small>Playback only. Adds to the song transpose.</small>')+
  (kit?'':'<details id="stringOptions"><summary>Strings, tuning and capo</summary><label for="capo">Capo fret</label><input id="capo" type="number" min="0" max="24" required><label for="tunePreset">Tuning</label><select id="tunePreset"></select><p>String 1 is at the top. Tuning changes pitches and keeps the written frets.</p><div id="stringsEditor"></div></details>')+
  '<div class="row"><strong>Live EQ</strong><button type="button" id="resetBands">Flat</button></div><div class="trackBands"></div>'+
  '<p id="err" role="alert"></p><button class="primary wide">Apply to track</button></form>',true)
 $('#close').focus({preventScroll:true})
 modal.scrollTop=0
 $('#trackColor').value=track.trackColor||trackColors[tracks().indexOf(track)%trackColors.length]
 const color=$('#trackColor')
 trackColors.forEach((value,i)=>{
  const button=document.createElement('button')
  button.type='button'
  button.style.setProperty('--swatch',value)
  button.setAttribute('aria-label',['Indigo','Teal','Orange','Blue','Pink','Green','Violet','Cyan'][i])
  button.onclick=()=>{color.value=value;color.oninput()}
  $('.trackPalette').append(button)
 })
 color.oninput=()=>{
  for(const [i,button] of [...$('.trackPalette').children].entries())button.setAttribute('aria-pressed',color.value===trackColors[i])
 }
 color.oninput()
 $('#trackLabel').value=trackName(track)
 buildEq($('.trackBands'),$('#resetBands'),()=>track)
 const tone=$('#tone')
 let fields=[]
 if(kit){
  $('#editKit').value=track.metal?'metal':'standard'
  for(const name of ['','Bright','Warm'])tone.add(new Option(name||'Neutral',name))
  tone.value=track.kitTone||''
  for(let n=-12;n<=12;n++)$('#kitPitch').add(new Option((n>0?'+':'')+n+' semitones',n))
  $('#kitPitch').value=track.kitPitch||0
 }else{
  tone.add(new Option('Original · '+programNames[track.program??25],''))
  programNames.forEach((name,i)=>tone.add(new Option(name,i)))
  tone.value=track.tone??''
  $('#ampOn').checked=!track.dry
  tone.onchange=()=>{
   const p=tone.value===''?track.program??25:+tone.value
   $('#ampLabel').hidden=p<24||p>31
  }
  tone.onchange()
  for(let n=-12;n<=12;n++)$('#trackShift').add(new Option(n===0?'Original pitch':(n>0?'+':'')+n+' semitones',n))
  $('#trackShift').value=track.trackShift||0
  $('#stringOptions').open=editing
  $('#capo').oninvalid=()=>$('#stringOptions').open=true
  $('#capo').value=draft.capo||0
  const original=draft.originalTuning||draft.tuning||tuning
  const presets={'Original':original}
  const lowBass=programOf(track)>=32&&programOf(track)<=39||original[0]<50
  const standard=lowBass?[43,38,33,28,23,18]:[64,59,55,50,45,40,35,30,25]
  if(lowBass&&original.length===6)standard.splice(0,6,48,43,38,33,28,23)
  if(original.length>=4&&original.length<=standard.length){
   const base=standard.slice(0,original.length)
   presets['Standard']=base
   presets['Half step down']=base.map(n=>n-1)
   presets['Whole step down']=base.map(n=>n-2)
   for(const shift of [0,2]){
    const dropped=base.map(n=>n-shift)
    dropped[dropped.length-1]-=2
    presets['Drop '+pitchName(dropped.at(-1)).replace(/-?\d+$/,'')]=dropped
   }
  }
  const preset=$('#tunePreset')
  for(const name of Object.keys(presets))preset.add(new Option(name,name))
  preset.add(new Option('Custom','custom'))
  const current=draft.tuning||tuning
  preset.value=Object.keys(presets).find(k=>presets[k].join()===current.join())||'custom'
  current.forEach((value,i)=>{
   const label=document.createElement('label')
   label.textContent='String '+(i+1)
   const select=document.createElement('select')
   for(let p=0;p<=127;p++)select.add(new Option(pitchName(p),p))
   select.value=value
   select.onchange=()=>preset.value='custom'
   fields.push(select);label.append(select);$('#stringsEditor').append(label)
  })
  preset.onchange=()=>{if(preset.value!=='custom')fields.forEach((field,i)=>field.value=presets[preset.value][i])}
 }
 $('#trackForm').onsubmit=e=>{
  e.preventDefault()
  const name=$('#trackLabel').value.trim()
  if(!name){$('#err').textContent='Enter a track name.';return}
  if(kit){
   track.metal=$('#editKit').value==='metal'
   track.kitTone=tone.value;track.kitPitch=+$('#kitPitch').value
  }else{
   const next=fields.map(f=>+f.value),capo=+$('#capo').value
   const retuned=next.join()!==(draft.tuning||tuning).join()||capo!==(draft.capo||0)
   if(retuned){
   for(const bar of draft.bars)for(let s=0;s<next.length;s++){
    if(bar[s].some(f=>f!=null&&next[s]+capo+f>127)){
     $('#err').textContent='String '+(s+1)+' would play above MIDI note 127. Use a lower tuning.'
     return
    }
   }
   if(draft!==track){Object.assign(track,draft,{eq:track.eq});delete track.events}
   track.originalTuning??=(track.tuning||tuning).slice()
   track.tuning=next;track.capo=capo
   }
   track.trackShift=+$('#trackShift').value
   track.dry=!$('#ampOn').checked
   if(tone.value==='')delete track.tone
   else track.tone=+tone.value
  }
  track.trackColor=$('#trackColor').value
  track[song.tracks?'name':'trackName']=name
  if(practice.viewer)instrumentSignature=''
  modal.close();saveControls()
  draw()
  if(practice.viewer)queueInstrument()
  }
}

// In compact mode at most one instrument exposes its full set of controls.
let compactMix=false
function rowHeight(){return compactMix?29:innerWidth>680?36:34}
function mixerDetails(index=-1){
 const list=$('#trackList')
 for(const [i,row] of [...list.children].entries()){
  const expanded=compactMix&&i===index
  row.classList.toggle('expanded',expanded)
  const button=row.querySelector('.pickTrack')
  if(compactMix)button.setAttribute('aria-expanded',expanded)
  else button.removeAttribute('aria-expanded')
 }
 if(!list.hidden&&index>=0){
  const row=list.children[index]
  const top=row.getBoundingClientRect().top-list.getBoundingClientRect().top
  if(top<0)list.scrollTop+=top
  else if(top+row.offsetHeight>list.clientHeight)list.scrollTop+=top+row.offsetHeight-list.clientHeight
 }
}
function setCompactMix(value){
 compactMix=value
 $('#mixer').classList.toggle('compactMix',value)
 $('#miniMix').setAttribute('aria-checked',String(value))
 mixerDetails();fitMixer()
}
function switchPart(i){
 const all=tracks()
 if(!all[i]||i===(song.selected||0))return
 stopPreview();closePad();clearSelection();clip=null
 if(inkMode)finishInk(false)
 song.selected=i
 if(inkMode)refreshInkTools()
 draw(false,false,true);refreshMix();showCursor(cursor,true);saveControls(true)
}
function initTrackPicker(){
 rowVolume($('#focusName'))
 $('#focusName').onclick=()=>{
  if(tracks().length===1)return trackSettings(activeTrack())
  dialog('Switch instrument','<div id="partPicker"></div>',true)
  tracks().forEach((track,i)=>{
   const button=document.createElement('button')
   button.textContent=(i+1)+' · '+trackName(track)
   button.setAttribute('aria-pressed',String(track===activeTrack()))
   button.onclick=()=>{modal.close();switchPart(i)}
   $('#partPicker').append(button)
  })
 }
}
