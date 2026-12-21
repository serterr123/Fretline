'use strict'
const $=q=>document.querySelector(q)
const paths={
 moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
 folder:'M3 19V5h7l2 3h9v11H3Z',
 export:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',
 restore:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
 import:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 library:'M4 4v16M9 4v16M14 5l5 15',
 plus:'M5 12h14M12 5v14',pen:'M4 16 16.5 3.5a2.83 2.83 0 0 1 4 4L8 20l-5 1Z M14 6l4 4',
 tuning:'M4 4v6m0 4v6M12 4v10m0 4v2M20 4v2m0 4v10M1 10h6m2 6h6m2-8h6',
 reset:'M5 5v14M19 5 9 12l10 7Z',
 play:'M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z',pause:'M5 4h5v16H5ZM14 4h5v16h-5Z',
 note:'M15 16a5 4 0 1 1-10 0 5 4 0 1 1 10 0ZM15 16V3l5 2',
 down:'m6 9 6 6 6-6',undo:'m9 5-6 6 6 6M4 11h10q7 0 7 8',
 cursor:'M4 3l16 8-7 2-3 7Zm10 11 6 6',close:'M6 6l12 12M6 18 18 6',
 trash:'M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7',
 erase:'M9 5h12v14H9l-7-7Zm3 4 6 6m-6 0 6-6',minus:'M5 12h14'
}
function icon(name){
 return '<svg viewBox="0 0 24 24" fill="'+(['play','pause','reset','note'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(['pause','play'].includes(name)?0:2)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'
}
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i))
const key='fretline-v1',score=$('#score'),pad=$('#pad'),modal=$('#modal'),seek=$('#seek')
let library
try{library=JSON.parse(localStorage.getItem(key))}catch{}
if(!library?.songs?.length)library={songs:[demo()],active:0}
let song=library.songs[library.active],cursor=0,selection=null,historyStack=[],lastLayout=0,noticeTimer
let edited=false,playing=false,origin=0,scheduled=0,scheduledStart=0,clock,playingStep=-1
function message(t){
 clearTimeout(noticeTimer);$('#notice').textContent=t
 noticeTimer=setTimeout(()=>$('#notice').textContent='',2900)
}
function save(){
 try{localStorage.setItem(key,JSON.stringify(library))}
 catch{message('Storage unavailable. Changes last only until you close this page.')}
}
const time=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const gridWidth=b=>song.layout&&b!=null?blockSize(song,b):song.columns||8
const groups=()=>song.groups||1
const blockCount=t=>t.blocks??t.bars.length
const measures=t=>t.layout?.signatures.length??blockCount(t)/(t.groups||1)
const rows=()=>activeTrack().tuning?.length||6
const length=()=>blockStart(blockCount(song))
const step=()=>60/(song.bpm*(song.div||2))
function timing(n,elapsed=writtenAt(elapsedStep)===n?elapsedStep:firstPass(n)){
 const total=playLength()
 updateSection(n)
 const signature=meterAt(measureAt(n))
 if($('#meter').textContent!==signature)$('#meter').textContent=signature
 elapsedStep=elapsed
 if(playback.open)syncTransport()
 if(!$('#trackList').hidden)$('#mixer').style.setProperty('--pos',Math.min(100,n*100/length())+'%')
 if(+seek.max!==total)seek.max=total
 if(+seek.value!==elapsed)seek.value=elapsed
 seek.style.setProperty('--progress',100*elapsed/total+'%')
 const current=time(secondsAt(elapsed)),end=time(secondsAt(total))
 if($('#elapsed').textContent!==current)$('#elapsed').textContent=current
 if($('#total').textContent!==end)$('#total').textContent=end
}
function stringNames(t){
 if(!t.tuning||t.tuning.length===6&&t.tuning.every((v,i)=>v===tuning[i]))return strings
 return t.tuning.map(n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12])
}
function tuningName(t){
 const labels=stringNames(t)
 const name=labels===strings?'Standard tuning':labels.slice().reverse().join(' ')
 return name+(t.capo?' · Capo '+t.capo:'')
}
// Viewing is the default every time a score opens. Switching modes on a long
// sheet keeps the current scroll position, playback and undo history intact.
let editing=false
function modeControls(){
 const events=!!activeTrack().events
 document.body.classList.toggle('editing',editing)
 $('#viewMode').setAttribute('aria-pressed',!editing)
 $('#editMode').setAttribute('aria-pressed',editing)
 $('.below').hidden=events||!editing
 $('#add').disabled=events||!editing
 $('#undo').disabled=events||!editing||!historyStack.length
 $('#redo').disabled=events||!editing||!redoStack.length
 $('#hint').textContent=events?'Tap a beat to start there. Switch to a tab track to edit frets.':
  editing?'Hold a fret and choose Note. Tap more frets or drag your selection.':'Tap to seek. Double-tap to play. Hold a bar to loop it.'
}
function setEditing(on){
 if(editing===on)return
 clip=null
 closePad();cancelRange();clearSelection()
 const anchor=visibleBar()?.dataset.bar
 editing=on
 draw(false)
 if(anchor&&scrollY){
  const el=score.querySelector('[data-bar="'+anchor+'"]').closest('.measure')
  window.scrollBy(0,el.getBoundingClientRect().top-$('.player').offsetHeight-6)
 }
}
$('#viewMode').onclick=()=>setEditing(false)
$('#editMode').onclick=()=>setEditing(true)
function headline(){
 const track=activeTrack()
 $('#tuning').textContent=track.events?track.instrument:tuningName(track)
 modeControls()
 score.setAttribute('aria-label',track.events?track.instrument+' notes':'Tablature')
 $('#menuTitle').textContent=$('#title').textContent=song.name
 document.title=song.name+' · Fretline'
 $('#counts').textContent=measures(song)+(measures(song)===1?' bar':' bars')
 $('#meter').textContent=song.signature||'4/4'
 timing(cursor)
}
// Storage blocks keep note IDs stable across upgrades. The sheet lays out
// complete measures, using the same spacing for the strings in a chord.
let printedSlots=[]
function measureLayout(track,index){
 const first=firstBlock(index),end=firstBlock(index+1),slots=[],blocks=[]
 const base=song.div||2
 for(let b=first;b<end;b++){
  const bar=track.events?null:track.bars[b]||blank(gridWidth(b),rows())
  const group=beatSlots(track,b)
  for(const slot of group){
   const {c}=slot
   let occupied=0,large=false
   if(bar)for(let s=0;s<bar.length;s++){
    const fret=bar[s][c]
    if(fret==null)continue
    occupied++
    if(fret>=10)large=true
    if(track.fx){
     const id=noteId(b,c,s),fx=track.fx[id]
     if(fx?.links)writtenLinks.push({slot,b,s,fret,fx,dyn:track.dynamics?.[id]})
     if(fx?.grace)large=true
    }
   }else occupied=track.events[blockStart(b)+c]?.length
   slot.ink=occupied?(large?1.35:1):0
   slot.absolute=blockStart(b)+slot.at
   slots.push(slot)
  }
  printedSlots[b]=group
  blocks.push({b,bar,group})
 }
 // Give a longer interval more space without making long rests as wide
 // as a run of individual notes. Retain every empty tap target and onset.
 for(let i=0;i<slots.length;){
  let j=i+1
  while(j<slots.length&&!slots[j].ink)j++
  const duration=(slots[j]?.absolute??sectionStep(index+1))-slots[i].absolute
  const gap=Math.sqrt(duration*2/base)
  for(let k=i;k<j;k++){
   const s=slots[k]
   s.weight=editing?1:s.ink*.9+gap*s.span/duration
  }
  i=j
 }
 let weight=0
 for(const block of blocks){
  const total=block.group.reduce((sum,s)=>sum+s.weight,0)
  block.weight=total
  weight+=total
  let left=0
  for(const slot of block.group){
   slot.left=left
   slot.width=slot.weight*gridWidth(block.b)/total
   left+=slot.width
  }
 }
 const min=editing?slots.length*23:slots.reduce((sum,s)=>sum+(s.ink?s.ink*13:2),0)
 return {first,end,blocks,min,weight:Math.max(7,weight)}
}
function drawBlock(track,{b,bar,group:slots}){
 const w=gridWidth(b)
 const layout=slots.map(({width})=>'minmax(0,'+width+'fr)').join(' ')
 let html='<div class="bar '+(b===blockCount(song)-1?'end':'')+'" data-bar="'+b+'"><div class="grid" style="grid-template-columns:'+layout+';--cols:'+slots.length+'">'
 return html+'</div></div>'
}
function drawCells(track,{b,bar,group:slots}){
 const w=gridWidth(b)
 let html=''
 if(bar)for(let s=0;s<rows();s++)html+='<div class="string" style="--s:'+s+'"></div>'
 for(const slot of slots)if(slot.j===0&&(slot.at>0||b!==firstBlock(barOfBlock(b))))
  html+='<div class="beat" style="left:'+slot.left*100/w+'%"></div>'
 if(track.events)html+=eventCells(track,b,slots)
 else bar.forEach((row,s)=>slots.forEach(({c,at,width},j)=>{
  const id=noteId(b,c,s),f=row[c],fx=resolveSlide(track,b,c,s,f,track.fx?.[id])
  const muted=f!=null&&track.palm?.[id],held=slots[j].continuations?.[s]
  const label='Bar '+(barOfBlock(b)+1)+', step '+(blockStart(b)-sectionStep(barOfBlock(b))+j+1)+', string '+(s+1)+', '+(f==null?held==null?'empty':'tied fret '+held:'fret '+f)+(muted?', palm muted':'')+(fx?', '+fxLabel(fx,f):'')
  html+='<button class="cell'+(muted?' palmNote':'')+'" data-col="'+c+'" data-at="'+at+'" data-string="'+s+'" aria-label="'+label+'"'+(f==null?'':' style="--cols:'+w/width+'"')+'>'+(f==null?held==null?'':'<span class="continued">'+held+'</span>':'<span>'+(fx?.dead?'×':fx?.ghost?'('+f+')':f)+'</span>'+noteMark(fx,f,row,slots,j))+(slots[j].arcs?.[s]||'')+'</button>'
 }))
 return html+restSymbols(track,b,slots)+rhythmMarks(track,b,slots,bar)
}
function lineFrame(track,line,i){
 const weights=line.map(m=>'minmax('+Math.round(m.min)+'px,'+Math.sqrt(m.weight)+'fr)').join(' ')
 const count=line.at(-1).end-line[0].first
 let html='<div class="line'+(track.events?'':line.some(m=>m.blocks.some(k=>k.group.some(x=>x.count===3)))?' hasRhythm hasTuplet':' hasRhythm')+'" data-start="'+line[0].first+'"'+pitchRows(track,line[0].first,count,weights)+'><div class="strings">'+(track.events?[]:stringNames(track)).map(s=>'<span>'+s+'</span>').join('')+'</div>'
 for(const m of line){
  const number=i+1
  const columns=m.blocks.map(block=>'minmax(0,'+block.weight+'fr)').join(' ')
  const warning=m.warning?'<span class="shortfall">'+m.warning+'</span>':''
  html+='<div class="measure'+(warning?' incomplete':'')+'" data-first="'+m.first+'"><div class="barHead"><button class="number" title="Bar '+number+'">'+number+'</button>'+warning+repeatBadge(m.first)+'</div>'+palmLane(track,m)+'<div class="staff" style="grid-template-columns:'+columns+'">'
  for(const block of m.blocks)html+=drawBlock(track,block)
  html+='</div></div>'
  i++
 }
 const blocks=line.flatMap(m=>m.blocks)
 const cells=blocks.reduce((sum,block)=>sum+block.group.length*rows(),0)
 return {html:html+'</div>',blocks,cells}
}
let measureCache=[]
function draw(refreshMixer=true,keepRange=false){
 playGrids=new WeakMap()
 tieMaps=new WeakMap()
 plan=null
 if(!keepRange)cancelRange()
 const track=activeTrack()
 ensureTab(song,track)
 if(refreshMixer)renderMixer()
 score.classList.toggle('eventScore',!!track.events)
 score.style.setProperty('--rows',rows())
 const n=barsPerLine()
 lastLayout=n
 printedSlots=[];writtenLinks=[]
 const all=Array.from({length:measures(song)},(_,i)=>measureLayout(track,i))
 prepareTies(track)
 measureCache=all
 barWarnings(track,all)
 const lines=[]
 for(let i=0;i<all.length;){
  // Pack whole measures. A dense passage takes the space of two sparse ones.
  const line=[all[i]]
  let used=Math.max(210,all[i].min)
  while(line.length<n&&i+line.length<all.length){
   const next=all[i+line.length]
   if(used+Math.max(210,next.min)>n*241)break
   used+=Math.max(210,next.min)
   line.push(next)
  }
  lines.push(lineFrame(track,line,i))
  i+=line.length
 }
 renderSheet(lines);sectionHeaders();headline();showCursor(cursor);markLoop()
 if(rangeStart!==null)markRangeStart()
 if(refreshMixer)prepareSounds()
}
function closePad(){
 pad.hidden=true;selection=null
 score.querySelector('.chosen')?.classList.remove('chosen')
}
function place(fret){
 if(!selection)return
 const {s,c,b,span}=selection
 const track=activeTrack(),id=noteId(b,c,s)
 const muted=fret!==null&&selection.pm
 const fx=fret!==null&&Object.keys(selection.fx).length?selection.fx:undefined
 if(fx?.harmonic?.type===1&&fret!==track.bars[b]?.[s]?.[c]){
  if(!nodes[fret]){message('Choose a natural harmonic fret, such as 5, 7 or 12.');return}
  fx.harmonic={type:1,value:fret,pitch:nodes[fret]}
 }
 if(fx?.repeat==='trill'){
  if(fx.target==null)fx.target=Math.min(36,fret+2)
  if(fx.target===fret){message('Choose a different second fret for the trill.');repeatPanel('trill');return}
 }
 const linked=track.fx?.[id]?.tied||fx?.tied||track.fx?.[id]?.links||fx?.links
 const changed=(track.bars[b]?.[s][c]??null)!==fret
 if(changed||muted!==!!track.palm?.[id]||JSON.stringify(fx)!==JSON.stringify(track.fx?.[id])){
  remember()
  while(track.bars.length<=b)track.bars.push(blank(gridWidth(track.bars.length),rows()))
  track.bars[b][s][c]=fret
  if(fret===null&&track.dynamics)delete track.dynamics[id]
  if(fx)(track.fx??={})[id]=fx
  else if(track.fx)delete track.fx[id]
  if(fret!==null){
   const bar=barOfBlock(b),div=song.div||2,start=(blockStart(b)+selection.at-sectionStep(bar))/div
   cutRest(track,bar,start,start+noteSteps(fx,track.dynamics?.[id],span)/div)
  }
  setPalm(track,id,muted)
  edited=true;save()
 }
 closePad()
 if(linked||!refreshFret(track,b,s))draw(false)
 // A fret edit can only change activity in this track and measure.
 const bar=barOfBlock(b)
 const hit=track.bars.slice(firstBlock(bar),firstBlock(bar+1)).some(staff=>staff.some(row=>row.some(v=>v!=null)))
 $('#trackList').children[song.selected||0].querySelector('.overview').children[bar].classList.toggle('hit',hit)
 if(fret!==null){
  unlock();silence()
  perform(track,null,b,c,s,fret,context.currentTime,span)
 }
}
function openPad(b,s,c,upper=false,draft=null){
 if(!editing)return
 stop();closePad()
 const track=activeTrack(),id=noteId(b,c,s)
 fillLine(barNodes[b].closest('.line'))
 const slot=printedSlots[b].find(x=>x.c===c)
 cursor=blockStart(b)+Math.floor(slot.at);elapsedStep=firstPass(cursor);showCursor(blockStart(b)+slot.at);timing(cursor)
 const pm=draft?.pm??!!track.palm?.[id]
 const fx={...(draft?.fx??track.fx?.[id])}
 selection={b,s,c,pm,fx,at:slot.at,span:slot.span}
 const cell=barNodes[b].querySelector('[data-string="'+s+'"][data-col="'+c+'"]')
 const cur=track.bars[b]?.[s][c]
 cell.classList.add('chosen')
 const start=upper?12:0
 const choice=(key,label,on)=>'<button data-key="'+key+'" aria-pressed="'+on+'">'+label+'</button>'
 let body='<div class="row"><strong>Fret · '+stringNames(track)[s]+' string</strong><button data-key="dead" aria-pressed="'+!!fx.dead+'">× Dead</button><button data-key="range" '+(cur==null?'disabled':'')+'>PM range</button><button class="square" aria-label="Close" data-key="close">'+icon('close')+'</button></div><div class="keys">'
 for(let i=start;i<=start+12;i++)body+='<button class="'+(cur===i?'pressed':'')+'" data-key="'+i+'">'+i+'</button>'
 body+='<button class="alt" data-key="more">'+(upper?'0–12':'12–24')+'</button><button class="alt" aria-label="Clear fret" data-key="erase">'+icon('erase')+'</button></div>'
 body+='<div class="padOptions lengths" role="group" aria-label="Note length"><b>Length</b>'+lengths.map(n=>choice('len'+n,lengthLabel(n),n===(fx.len||0))).join('')+'</div>'
 if(slot.whole)body+='<div class="padOptions" role="group" aria-label="Beat subdivision"><b>Beat</b>'+[2,3,4,8].map((n,i)=>choice('beat'+n,['8ths','Triplet','16ths','32nds'][i],slot.count===n)).join('')+'</div>'
 body+='<div class="techniques" role="group" aria-label="Note techniques">'
 for(const key of ['H','P','T','palm','short','accent']){
  const on=key==='palm'?pm:key.length===1?fx.kind===key:!!fx[key]
  body+=choice(key,techniques[key]||'Palm mute',on)
 }
 body+=choice('slide','Slide',!!(fx.toNext||fx.slide!=null||fx.slideIn))+choice('bend','Bend',!!fx.bend)+choice('trill',fx.repeat==='trill'?'Trill · '+trillRates[fx.rate]:'Trill',fx.repeat==='trill')
 body+=choice('vibrato','Light vibrato',!!fx.vibrato&&fx.vibrato!=='wide')+choice('wide','Hard vibrato',fx.vibrato==='wide')+choice('tremolo','Tremolo',fx.repeat==='tremolo'||!!fx.arm)
 for(const key of ['ghost','ring','dotted'])body+=choice(key,techniques[key],!!fx[key])
 body+=choice('harmonic','Harmonic',!!fx.harmonic)+choice('grace','Grace note',!!fx.grace)
 body+=choice('rest',restAt(track,b,slot.at)?'Clear rest':'Rest',false)+choice('tie','Tie',!!fx.tied)+choice('fill','Fill rests',false)
 pad.innerHTML=body+'</div>'
 pad.hidden=false
 pad.dataset.upper=upper?'yes':'no'
 const a=cell.getBoundingClientRect(),width=pad.offsetWidth,h=pad.offsetHeight
 pad.style.left=Math.max(6,Math.min(innerWidth-width-6,a.left+a.width/2-width/2))+'px'
 pad.style.top=Math.max(5,Math.min(innerHeight-h-6,a.bottom+10+h>innerHeight&&a.top>innerHeight-a.bottom?a.top-h-8:a.bottom+9))+'px'
}
score.onclick=e=>{
 if(handlePoint(e.target))return
 const cell=e.target.closest('.cell'),bar=e.target.closest('.bar,.measure')
 if(!bar)return
 const b=+(bar.dataset.bar??bar.dataset.first)
 if(rangeStart!==null){
  if(cell)finishRange(blockStart(b)+Number(cell.dataset.at))
  return
 }
 if(editing&&!activeTrack().events&&e.target.closest('.shortfall')){editRest(true,barOfBlock(b));return}
 if(e.target.closest('.sectionMark')){
  if(canMark())sectionEditor(barOfBlock(b))
  else goToSection(barOfBlock(b))
  return
 }
 if(e.target.closest('.number')){if(editing)measureEditor(barOfBlock(b));else jump(blockStart(b));return}
 const stepButton=e.target.closest('.eventStep')
 if(stepButton){jump(blockStart(b)+Number(stepButton.dataset.col));return}
 if(cell&&!editing){jump(blockStart(b)+Number(cell.dataset.at));return}
 if(cell&&editing){
  const s=+cell.dataset.string,c=+cell.dataset.col
  openPad(b,s,c,activeTrack().bars[b]?.[s][c]>12)
 }
}
pad.onclick=e=>{
 const k=e.target.closest('button')?.dataset.key
 if(!k||!selection)return
 const {s,b,c,fx}=selection,cur=activeTrack().bars[b]?.[s][c]
 if(k==='grace'||k==='harmonic'||pad.querySelector('.ornament'))editOrnament(k)
 else if(k==='rest'||k==='fill')editRest(k==='fill')
 else if(k==='tie')editTie()
 else if(k==='bend'||k==='slide'||k==='arm'||pad.querySelector('.pitchPanel'))editPitch(k)
 else if(k==='trill'||k==='tremolo'||pad.querySelector('.repeatPanel'))editRepeat(k)
 else if(k==='more')openPad(b,s,c,pad.dataset.upper!=='yes',selection)
 else if(k.startsWith('beat'))changeBeat(+k.slice(4))
 else if(k==='palm'||k==='wide'||techniques[k]||k.startsWith('len')){
  if(k==='palm')selection.pm=!selection.pm
  else if(k==='wide'||k==='vibrato'){
   const depth=k==='wide'?'wide':true
   if(fx.vibrato===depth)delete fx.vibrato
   else fx.vibrato=depth
  }else if(k.startsWith('len')){
   const len=+k.slice(3)
   if(len)fx.len=len
   else delete fx.len
  }else if(k.length===1){
   if(fx.kind===k)delete fx.kind
   else fx.kind=k
  }else if(fx[k])delete fx[k]
  else fx[k]=true
  if(cur!=null||k==='dead')place(cur??0)
  else openPad(b,s,c,pad.dataset.upper==='yes',selection)
 }
 else if(k==='range')beginRange()
 else if(k==='close')closePad()
 else place(k==='erase'?null:+k)
}
$('#cancelRange').onclick=cancelRange
document.addEventListener('pointerdown',e=>{if(!pad.hidden&&!pad.contains(e.target))closePad()})
window.addEventListener('scroll',()=>{if(!pad.hidden)closePad()},{passive:true})
$('#undo').onclick=()=>restoreChange(historyStack,redoStack)
$('#redo').onclick=()=>restoreChange(redoStack,historyStack)
$('#add').onclick=addMeasure
function stop(){
 const loopWasPlaying=playing&&ab
 if(playing)rememberPosition()
 loadId++
 stopClicks();highlightMeasure(-1)
 playing=false;clearTimeout(clock);silence();restAudio()
 if(loopWasPlaying){elapsedStep=firstPass(cursor);timing(cursor,elapsedStep)}
 $('#play').innerHTML=icon('play')+'Play'
}
function jump(n){
 edited=false;const was=playing;stop();closePad()
 if(ab&&(n<ab.start||n>=ab.end))clearLoop()
 cursor=Math.min(n,length()-.00001);timing(cursor,firstPass(cursor));showCursor(cursor)
 if(was)start(false)
 else rememberPosition()
}
function schedule(){
 if(!playing)return
 const now=context.currentTime
 scheduleClicks(now)
 while(scheduled<loopEnd()&&origin+secondsAt(scheduled)<now+.18){
  const at=scheduled++,i=writtenAt(at),skip=Math.max(0,scheduledStart-at)
  if(origin+secondsAt(at+skip)<now-.12)continue
  // The note engine describes durations at the base BPM. Convert both
  // endpoints so a sustained note can cross an in-beat tempo change.
  const real=offset=>origin+secondsAt(at+offset/step())
  if(ab)real.until=origin+secondsAt(ab.end)
  tracks().forEach((track,index)=>playStep(track,channels[index],i,0,skip,real))
 }
}
function tick(){
 if(!playing)return
 if(counting(context.currentTime)||context.currentTime<origin+secondsAt(scheduledStart)){
  return
 }
 const elapsed=Math.max(0,stepsAt(context.currentTime-origin))
 if(ab&&elapsed>=ab.end){nextPass();showCursor(cursor,practice.follow);return}
 if(elapsed>=playLength()){
  stop();cursor=0;rememberPosition();timing(0,0);showCursor(0);return
 }
 const t=writtenAt(elapsed)
 const n=Math.floor(t),base=song.div||2,beat=n-(song.layout?n-blockStart(blockAt(n)):n)%base
 const count=activeTrack().grids?.[beat]||base
 const phase=beat+Math.floor((t-beat)*count/base)*base/count
 if(playingStep!==phase){
  playingStep=phase
  showCursor(t,practice.follow&&phase===blockStart(blockAt(n)))
 }
 cursor=n
 if(elapsedStep!==Math.floor(elapsed))timing(t,Math.floor(elapsed))
}
// One wake-up drives the display and the audio lookahead. On a slow beat
// the cursor can sleep until the next column, even on a 120 Hz screen.
function transportPulse(){
 if(!playing)return
 schedule()
 tick()
 if(!playing)return
 const now=context.currentTime
 const position=Math.max(scheduledStart,stepsAt(now-origin))
 let next=Math.min(loopEnd(),Math.floor(position)+1)
 const at=writtenAt(position),b=blockAt(at),local=at-blockStart(b)
 const slot=printedSlots[b]?.find(x=>x.at>local+.00001)
 if(slot)next=Math.min(next,position+slot.at-local)
 const wait=1000*(origin+secondsAt(next)-now)
 clock=setTimeout(transportPulse,Math.max(4,Math.min(55,Math.ceil(wait))))
}
async function start(withCount=true){
 clearSelection();cancelRange();closePad();unlock();silence()
 if(!tracks().some(t=>t.events||t.bars.some(bar=>bar.some(row=>row.some(v=>v!=null))))){message('Select a string and enter a fret to start.');return}
 if(ab){
  if(edited||cursor<ab.start||cursor>=ab.end)cursor=ab.start
  elapsedStep=cursor
 }else if(edited||cursor>=length()){cursor=0;elapsedStep=0}
 if(!ab&&Math.abs(writtenAt(elapsedStep)-cursor)>.00001)elapsedStep=firstPass(cursor)
 edited=false
 const id=++loadId
 playing=true
 $('#play').innerHTML=icon('pause')+'Pause'
 await prepareSounds()
 if(loadId!==id||!playing)return
 connectTracks()
 playingStep=-1;scheduledStart=elapsedStep;scheduled=Math.floor(elapsedStep)
 origin=startClicks(withCount)-secondsAt(elapsedStep)
 showCursor(cursor,practice.follow)
 transportPulse()
}
$('#play').onclick=()=>playing?stop():start()
$('#reset').onclick=()=>{stop();jump(ab?.start??0);showCursor(cursor,true)}
let resumeSeek=false
seek.oninput=()=>{
 edited=false
 if(playing){stop();resumeSeek=true}
 elapsedStep=Math.min(+seek.value,playLength()-1);cursor=writtenAt(elapsedStep);timing(cursor,elapsedStep);showCursor(cursor)
}
seek.onchange=()=>{
 if(ab&&(cursor<ab.start||cursor>=ab.end))clearLoop()
 if(resumeSeek)start(false)
 else{showCursor(cursor,true);rememberPosition()}
 resumeSeek=false
}
$('#sectionMenu').onclick=sectionPicker
function dialog(title,content,keepPlaying=false){
 if(!keepPlaying)stop()
 closePad()
 $('#body').innerHTML='<div class="row"><h2>'+title+'</h2><button class="square" id="close" aria-label="Close">'+icon('close')+'</button></div>'+content
 $('#close').onclick=()=>modal.close()
 if(!modal.open)modal.showModal()
}
modal.addEventListener('click',e=>{if(e.target===modal){const a=modal.getBoundingClientRect();if(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom)modal.close()}})
function selectSong(i,alreadySaved=false){
 rememberPosition();clearSelection();clip=null;clearLoop()
 closePad();editing=false
 edited=false;library.active=i;song=library.songs[i];historyStack=[];redoStack=[];cursor=0;elapsedStep=0
 if(!alreadySaved)save()
 modal.close();draw();window.scrollTo(0,0);restorePosition()
}
function writeTitle(create){
 dialog(create?'New tab':'Rename tab','<form id="form"><label for="name">Tab name</label><input id="name" type="text" maxlength="64" required placeholder="Untitled riff">'+
 (create?'<label for="paste">Paste a six-string tab (optional)</label><textarea id="paste" maxlength="40000" rows="7" spellcheck="false" placeholder="e|----------------|&#10;B|----------0-----|&#10;G|--------0---0---|&#10;D|------2-------2-|&#10;A|----2-----------|&#10;E|--0-------------|"></textarea><p>Leave this blank to start with an empty bar. Pasted notes are spaced evenly in each bar. Use numbers, dashes and bar lines.</p>':'')+
 '<p id="err" role="alert"></p><button class="primary wide">'+(create?'Create tab':'Save name')+'</button></form>')
 const field=$('#name')
 if(!create)field.value=song.name
 field.focus()
 $('#form').onsubmit=e=>{
  e.preventDefault()
  const name=field.value.trim()
  if(!name){$('#err').textContent='Enter a tab name.';return}
  if(!create){song.name=name;save();headline();modal.close();return}
  try{
   const bars=$('#paste').value.trim()?parseTab($('#paste').value):[blank()]
   if(bars.length>256)throw Error('Please paste up to 256 bars at a time.')
   library.songs.unshift({name,bars,bpm:96});selectSong(0)
  }catch(err){$('#err').textContent=err.message}
 }
}
const menu=$('#menu')
if(window.FretlineFiles?.setOrientation){
 const orientation=$('#orientation')
 orientation.hidden=false
 orientation.value=window.FretlineFiles.orientation()
 orientation.onchange=()=>{
  menu.close()
  window.FretlineFiles.setOrientation(orientation.value)
 }
}
function setTheme(dark){
 document.documentElement.classList.toggle('dark',dark)
 $('#theme').setAttribute('aria-checked',dark)
 $('meta[name=theme-color]').content=dark?'#141620':'#f6f7fb'
 window.FretlineFiles?.theme?.(dark)
}
try{setTheme(localStorage.getItem('fretline-dark')==='yes')}catch{}
$('#theme').onclick=()=>{
 const next=!document.documentElement.classList.contains('dark')
 setTheme(next)
 try{localStorage.setItem('fretline-dark',next?'yes':'no')}catch{}
}
$('#logo').onclick=()=>{closePad();menu.showModal();menu.scrollTop=0}
$('#closeMenu').onclick=()=>menu.close()
menu.addEventListener('click',e=>{
 if(e.target.closest('.actions button'))menu.close()
 if(e.target===menu){
  const r=menu.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)menu.close()
 }
},true)
$('#new').onclick=()=>writeTitle(true)
$('#rename').onclick=()=>writeTitle(false)
if(location.origin==='https://appassets.androidplatform.net'){
 const updates=document.createElement('a')
 updates.className='appUpdates'
 updates.href='https://appassets.androidplatform.net/updates'
 updates.innerHTML=icon('import')+'App updates'
 menu.append(updates)
 updates.onclick=()=>menu.close()
}
$('#library').onclick=()=>{
 dialog('My tabs','<p>Changes are saved on this device.</p><div id="list"></div>')
 library.songs.forEach((t,i)=>{
  const row=document.createElement('div');row.className='row item'
  row.innerHTML='<button class="'+(song===t?'current':'')+'">'+icon('note')+'<span></span></button><button aria-label="Delete tab" class="square">'+icon('trash')+'</button>'
  row.querySelector('span').textContent=t.name
  const desc=document.createElement('small');desc.textContent=measures(t)+(measures(t)===1?' bar':' bars')+' · '+t.bpm+' BPM'
  row.querySelector('span').append(desc)
  row.firstChild.onclick=()=>selectSong(i)
  row.lastChild.onclick=()=>{
   dialog('Delete this tab?','<p id="confirm"></p><button id="remove" class="primary wide">Delete tab</button><button class="wide" id="cancel">Cancel</button>')
   $('#confirm').textContent='“'+t.name+'” will be removed from this device.'
   $('#cancel').onclick=()=>$('#library').click()
   $('#remove').onclick=()=>{
    library.songs.splice(i,1)
    if(!library.songs.length)library.songs.push({name:'Untitled',bpm:96,bars:[blank()]})
    selectSong(Math.max(0,library.songs.indexOf(song)))
   }
  }
  $('#list').append(row)
 })
}
document.addEventListener('keydown',e=>{
 if(playback.open||modal.open||menu.open||e.target.tagName==='INPUT')return
 if(e.key==='Escape'){closePad();cancelRange();return}
 if(e.key===' '&&!e.repeat&&(!e.target.matches('button:focus-visible')||e.target.id==='play')){e.preventDefault();$('#play').click();return}
 if(!editing)return
 if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){
  e.preventDefault();$(e.shiftKey||e.key.toLowerCase()==='y'?'#redo':'#undo').click();return
 }
 if(selection){
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();place(null)}
  else if(/^[0-9]$/.test(e.key))place(+e.key)
 }
})
window.addEventListener('resize',()=>{
 closePad()
 if(barsPerLine()===lastLayout)return
 // Reflow only the sheet. Keep the playing pass, mixer and audio clock.
 const anchor=playing?blockAt(cursor):Number(visibleBar()?.dataset.bar||0)
 draw(false,true)
 const bar=score.querySelector('[data-bar="'+anchor+'"]')
 if(bar&&(scrollY||playing))window.scrollBy({top:bar.closest('.measure').getBoundingClientRect().top-$('.player').offsetHeight-6,behavior:'instant'})
})
window.addEventListener('pagehide',()=>stop())
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
initMixer()
initDrawer()
initZoom()
initRehearsal()
initSelection()
draw()
restorePosition()
