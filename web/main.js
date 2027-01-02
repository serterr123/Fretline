'use strict'
const $=q=>document.querySelector(q)
const paths={
 marker:'M16 3 21 8 11 18 6 13Z M7 14 4 17 7 20 10 17 M3 22H21',
 rubber:'M3 14 14 3 21 10 11 20H9Z M7 10 15 18 M11 20H21',
 home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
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
const score=$('#score'),pad=$('#pad'),modal=$('#modal'),seek=$('#seek')
let cursor=0,selection=null,historyStack=[],lastLayout=0,noticeTimer
let edited=false,playing=false,origin=0,scheduled=0,scheduledStart=0,clock,playingStep=-1
function message(t){
 clearTimeout(noticeTimer);$('#notice').textContent=t
 noticeTimer=setTimeout(()=>$('#notice').textContent='',2900)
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
 $('#editMode').setAttribute('aria-checked',editing)
 $('#editDock').hidden=!editing
 $('#mixer').setAttribute('aria-label',editing?'Tab editor':inkMode?'Drawing tools':'Instrument mixer')
 if(editing){
  $('#editTrack strong').textContent=trackName(activeTrack())
  $('#editTrack').disabled=tracks().length<2
  if(!selection)idlePad()
 }else pad.hidden=true
 mixHeight()
 $('.below').hidden=events||!editing
 $('#add').disabled=events||!editing
 $('#undo').disabled=!editing||!historyStack.length
 $('#redo').disabled=!editing||!redoStack.length
 $('#hint').textContent=events?'Tap a beat to start there. Switch to a tab track to edit frets.':
  editing?'Tap a string and use the controls below. Hold and drag to select notes.':'Tap to seek. Double-tap to play. Hold and drag across bars to loop.'
}
function setEditing(on){
 if(on&&inkMode)setInk(false)
 if(on&&fullSheet)setFull(false)
 if(on&&chooseAB)clearLoop()
 if(editing===on)return
 if(!on)stopPreview()
 clip=null
 closePad();cancelRange();clearSelection()
 const anchor=visibleBar()?.dataset.bar
 editing=on
 if(on)padPage='frets'
 draw(false,false,false,true)
 if(anchor&&scrollY){
  const el=score.querySelector('[data-bar="'+anchor+'"]').closest('.measure')
  window.scrollBy(0,el.getBoundingClientRect().top-$('.player').offsetHeight-6)
 }
}
$('#viewMode').onclick=()=>setEditing(false)
$('#editMode').onclick=e=>{
 touchTick(e)
 if(!editing&&playing)stop()
 setEditing(!editing)
 closePlayback()
}
$('#editTrack').onclick=()=>$('#focusName').click()
$('#editSettings').onclick=()=>trackSettings(activeTrack())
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
    if(track.palm?.[noteId(b,c,s)])slot.room=Math.max(slot.room||0,24)
    if(track.fx){
     const id=noteId(b,c,s),fx=track.fx[id]
     if(fx?.ring)slot.ring=true
     if(fx?.links)writtenLinks.push({slot,b,s,fret,fx,dyn:track.dynamics?.[id]})
     if(fx?.grace)large=true
     if(fx)slot.room=Math.max(slot.room||0,techniqueRoom(fx,fret))
    }
   }else occupied=track.events[blockStart(b)+c]?.length
   if(!occupied&&track.rests?.[index]&&restAt(track,b,slot.at))slot.writtenRest=true
   slot.ink=occupied?(large?1.35:1):0
   slot.room=Math.max(slot.room||0,large?26:occupied?18:2)
   slot.absolute=blockStart(b)+slot.at
   slots.push(slot)
  }
  printedSlots[b]=group
  blocks.push({b,bar,group})
 }
 return spaceMeasure(track,index,first,end,blocks,slots)
}
function spaceMeasure(track,index,first,end,blocks,slots){
 const base=song.div||2
 const rings=ringRuns(slots)
 // Give a longer interval more space without making long rests as wide
 // as a run of individual notes. Retain every empty tap target and onset.
 for(let i=0;i<slots.length;){
  let j=i+1
  while(j<slots.length&&!slots[j].ink)j++
  const duration=(slots[j]?.absolute??sectionStep(index+1))-slots[i].absolute
  const gap=Math.sqrt(duration*2/base)
  for(let k=i;k<j;k++){
   const s=slots[k]
   // Reserve enough width for the actual marks in a chord, including
   // the pitch label and any incoming or outgoing slide.
   s.weight=editing?Math.max(1,s.room/23):Math.max(s.room/11,s.ink*.9+gap*s.span/duration)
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
 for(const block of blocks)prepareLegato(track,block)
 const start=song.repeats?.some(r=>r[0]===index)
 const finish=song.repeats?.find(r=>r[1]===index)
 if(start)blocks[0].repeatStart=true
 if(finish)blocks.at(-1).repeatEnd=finish
 const edgeSpace=(start?16:0)+(finish?22:0)
 const min=Math.max(editing?185:112,weight*(editing?23:11))
 const ideal=editing?Math.max(220,min):Math.max(134,min,55+weight*10)
 return {first,end,blocks,rings,min:min+edgeSpace,ideal:ideal+edgeSpace,weight:Math.max(7,weight)}
}
function drawBlock(track,{b,bar,group:slots}){
 const w=gridWidth(b)
 // Reserve space for stacked hits even when a distant drum row is unloaded.
 let hits=0
 if(track.events){
  const start=blockStart(b)
  for(const {c} of slots)hits=Math.max(hits,track.events[start+c]?.length||0)
 }
 let html='<div class="bar '+(b===blockCount(song)-1?'end':'')+'" data-bar="'+b+'"><div class="grid" style="--cols:'+slots.length+(hits?';--hits:'+hits:'')+'">'
 return html+'</div></div>'
}
function drawCells(track,block){
 const {b,bar,group:slots}=block
 const w=gridWidth(b)
 let html=repeatMarks(block,bar?.length||0)
 if(bar)for(let s=0;s<rows();s++)html+='<div class="string" style="--s:'+s+'"></div>'
 for(const slot of slots)if(slot.j===0&&(slot.at>0||b!==firstBlock(barOfBlock(b))))
  html+='<div class="beat" style="left:'+slot.left*100/w+'%"></div>'
 if(track.events)html+=eventCells(track,b,slots)
 else bar.forEach((row,s)=>slots.forEach(({c,at,width},j)=>{
  const id=noteId(b,c,s),f=row[c],fx=resolveSlide(track,b,c,s,f,track.fx?.[id])
  const muted=f!=null&&track.palm?.[id],held=slots[j].continuations?.[s]
  const label='Bar '+(barOfBlock(b)+1)+', step '+(blockStart(b)-sectionStep(barOfBlock(b))+j+1)+', string '+(s+1)+', '+(f==null?held==null?'empty':'tied fret '+held:'fret '+f)+(muted?', palm muted':'')+(fx?', '+fxLabel(fx,f):'')
  html+='<button class="cell'+(slots[j].connections?.[s]?.slur?' hasSlur':'')+(muted?' palmNote':'')+'" data-col="'+c+'" data-at="'+at+'" data-string="'+s+'" aria-label="'+label+'"'+(f==null?'':' style="--cols:'+w/width+'"')+'>'+(f==null?held==null?'':'<span class="continued">'+held+'</span>':'<span>'+(fx?.dead?'×':fx?.ghost?'('+f+')':f)+'</span>'+noteMark(fx,f,row,slots,j,slots[j].connections?.[s]))+(slots[j].arcs?.[s]||'')+'</button>'
 }))
 return html+restSymbols(track,b,slots)+rhythmMarks(track,b,slots,bar)
}
function lineFrame(track,line,i){
 const weights=line.map(m=>'minmax('+Math.round(m.min)+'px,'+m.ideal+'fr)').join(' ')
 const count=line.at(-1).end-line[0].first
 let html='<div class="line'+(track.events?'':line.some(m=>m.blocks.some(k=>k.group.some(x=>x.count===3)))?' hasRhythm hasTuplet':' hasRhythm')+'" data-start="'+line[0].first+'"'+pitchRows(track,line[0].first,count,weights)+'><div class="strings">'+(track.events?[]:stringNames(track)).map(s=>'<span>'+s+'</span>').join('')+'</div>'
 const lanes=ringLanes(line)
 for(const [position,m] of line.entries()){
  const number=i+1
  const edges=(m.blocks[0].repeatStart?' startsRepeat':'')+(m.blocks.at(-1).repeatEnd?' endsRepeat':'')
  const columns=m.blocks.map(block=>'minmax(0,'+block.weight+'fr)').join(' ')
  const duplicate=editing&&!track.events?'<button class="duplicateBar" aria-label="Duplicate bar '+number+' on all tracks" title="Duplicate bar on all tracks"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H3V3h13v2M11 14.5h7m-3.5-3.5v7"/></svg></button>':''
  const countText=m.count+(m.balance?' &middot; '+m.balance:'')
  const counter=!m.count?'':m.remaining>0?
   '<button class="beatCounter" title="Fill missing time with rests" aria-label="Bar '+number+', '+countText+'. Fill with rests">'+countText+'</button>':
   '<span class="beatCounter">'+countText+'</span>'
  const warning=m.warning?'<span class="shortfall">'+m.warning+'</span>':''
  html+='<div class="measure'+edges+(warning||m.remaining?' incomplete':'')+'" data-first="'+m.first+'"><div class="barHead"><button class="number" title="Bar '+number+'">'+number+'</button>'+duplicate+warning+counter+repeatBadge(m.first)+'</div>'+(lanes?.[position]||'')+palmLane(track,m)+'<div class="staff" style="grid-template-columns:'+columns+'">'
  for(const block of m.blocks)html+=drawBlock(track,block)
  html+='</div></div>'
  i++
 }
 const blocks=line.flatMap(m=>m.blocks)
 const cells=blocks.reduce((sum,block)=>sum+block.group.length*rows(),0)
 if(editing&&!track.events&&measures(song)>24&&layoutWidth>=300&&line.length===1&&line[0].count&&
    !/data-decorated|--rowSizes|pmLane|ringLane|repeatBadge|volta|shortfall/.test(html)){
  html=html.replace('class="line ','class="line uniformEdit ')
 }
 return {html:html+'</div>',blocks,cells}
}
let measureCache=[]
// Keep only the three most recently displayed parts. Each snapshot owns
// geometry and headings, never DOM nodes. Invalidate before any score edit.
const recentLayouts=new Map()
let layoutWidth=0
function staffWidth(){
 const style=getComputedStyle(score)
 return Math.floor(score.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight)-parseFloat(style.getPropertyValue('--label')))
}
function arrangeMeasures(track,all,available){
 const lines=[]
 for(let i=0;i<all.length;){
  const line=[all[i]]
  let used=all[i].ideal
  while(line.length<8&&i+line.length<all.length){
   const next=all[i+line.length]
   if(used+next.ideal>available)break
   used+=next.ideal
   line.push(next)
  }
  lines.push(lineFrame(track,line,i))
  i+=line.length
 }
 return lines
}
function draw(refreshMixer=true,keepRange=false,switching=false,modeChange=false){
 // Reuse the current beat grid for a pure mode switch. Technique geometry
 // (ties, legato, etc.) is width-dependent and requires a fresh pass.
 const current=activeTrack()
 const reuse=modeChange&&!current.events&&!current.fx&&recentLayouts.get(current)?.all
 if(playing&&channels.length&&switching&&length()>8192)schedule(1.15)
 else if(playing)bufferPlayback()
 if(!switching){
  recentLayouts.clear();markupCache.clear()
  playGrids=new WeakMap()
  tieMaps=new WeakMap()
  plan=null
 }
 if(!keepRange)cancelRange()
 const track=activeTrack()
 ensureTab(song,track)
 if(refreshMixer)renderMixer()
 // Measure once before changing the old staff's row count or notation.
 lastLayout=barsPerLine()
 layoutWidth=staffWidth()
 score.classList.toggle('eventScore',!!track.events)
 score.style.setProperty('--rows',rows())
 let snapshot=recentLayouts.get(track)
 recentLayouts.delete(track)
 if(snapshot&&snapshot.width===layoutWidth){
  printedSlots=snapshot.slots
  measureCache=snapshot.all
 }else{
  writtenLinks=[]
  if(reuse&&reuse===measureCache){
   measureCache=reuse.map(({first,end,blocks},i)=>
    spaceMeasure(track,i,first,end,blocks,blocks.flatMap(k=>k.group)))
  }else{
   printedSlots=[]
   measureCache=Array.from({length:measures(song)},(_,i)=>measureLayout(track,i))
  }
  prepareTies(track)
  barWarnings(track,measureCache)
  for(const m of measureCache)if(m.warning)m.ideal=Math.max(m.ideal,editing?305:224)
  snapshot={slots:printedSlots,all:measureCache,lines:arrangeMeasures(track,measureCache,layoutWidth),width:layoutWidth}
 }
 recentLayouts.set(track,snapshot)
 if(recentLayouts.size>3)recentLayouts.delete(recentLayouts.keys().next().value)
 // Apply the target row heights before the first viewport measurement.
 document.body.classList.toggle('editing',editing)
 renderSheet(snapshot.lines);sectionHeaders();headline();showCursor(cursor);markLoop()
 // Refill before the browser paints the new track or delivers observers.
 if(switching&&playing&&length()>8192)bufferPlayback()
 if(rangeStart!==null)markRangeStart()
 if(refreshMixer)warmSounds()
}
function closePad(refresh=true){
 if(selection)stopPreview()
 selection=null
 if(editing&&refresh)idlePad()
 else pad.hidden=true
 score.querySelector('.chosen')?.classList.remove('chosen')
}
function place(fret){
 if(!selection)return
 const {s,c,b,span,proposed}=selection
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
 const wasEmpty=track.bars[b]?.[s][c]==null
 const linked=track.fx?.[id]?.tied||fx?.tied||track.fx?.[id]?.links||fx?.links
 const changed=(track.bars[b]?.[s][c]??null)!==fret
 if(changed||muted!==!!track.palm?.[id]||JSON.stringify(fx)!==JSON.stringify(track.fx?.[id])){
  const step=proposed&&fret!==null?printedSlots[b].find(x=>x.c===c).step:null
  recordChange(fretState({b,id,step,bar:barOfBlock(b)}))
  if(step!=null){
   ;(track.grids??={})[step]=proposed
   playGrids.delete(track)
  }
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
 const keep=fret!==null&&!pad.hidden
 const upper=pad.dataset.upper==='yes'
 if(!keep)closePad()
 else{stopPreview();selection=null;score.querySelector('.chosen')?.classList.remove('chosen')}
 if(linked||!refreshFret(track,b,s))draw(false)
 const bar=barOfBlock(b)
 // Only insertion or removal can change a bar's activity marker.
 if(wasEmpty!==(fret===null)){
  const chart=$('#trackList').children[song.selected||0].querySelector('.overview')
  const hit=fret!==null||track.bars.slice(firstBlock(bar),firstBlock(bar+1)).some(staff=>staff.some(row=>row.some(v=>v!=null)))
  if(measures(song)>54){
   const hits=activityHits.get(track)
   if(!hits||hits.has(bar)!==hit){
    if(hits){if(hit)hits.add(bar);else hits.delete(bar)}
    chart.innerHTML=hits?activityStrip(hits):activity(track)
   }
  }else chart.children[bar].classList.toggle('hit',hit)
 }
 if(keep&&printedSlots[b]?.some(slot=>slot.c===c)){
  openPad(b,s,c,upper,null,true)
 }else{
  closePad()
  previewEdit({b,c,s,span},fx)
 }
}
function openPad(b,s,c,upper=false,draft=null,keepPage=false){
 if(!editing)return
 if(!keepPage){stop();closePad(false);$('#notice').textContent=''}
 const track=activeTrack(),id=noteId(b,c,s)
 fillLine(barNodes[b].closest('.line'))
 const slot=printedSlots[b].find(x=>x.c===c)
 cursor=blockStart(b)+Math.floor(slot.at);elapsedStep=firstPass(cursor);showCursor(blockStart(b)+slot.at);timing(cursor)
 const pm=draft?.pm??!!track.palm?.[id]
 const cur=track.bars[b]?.[s][c]
 const proposed=draft?draft.proposed:suggestedBeat(track,b,slot)
 const span=proposed?(song.div||2)/proposed:slot.span
 const fx={...(draft?.fx??track.fx?.[id])}
 if(!draft&&cur==null){
  const defaults=entryFor(track)
  if(defaults.len)fx.len=defaults.len
  if(defaults.dotted)fx.dotted=true
 }
 selection={b,s,c,pm,fx,at:slot.at,span,proposed,inherit:draft?draft.inherit:cur==null}
 const cell=barNodes[b].querySelector('[data-string="'+s+'"][data-col="'+c+'"]')
 cell.classList.add('chosen')
 if(!draft){
  if(cur!=null)previewEdit(selection)
 }
 notePages(track,b,s,c,proposed?{...slot,count:proposed}:slot,cur,fx,pm,upper)
 pad.hidden=false
 pad.dataset.upper=upper?'yes':'no'
 $('#editTarget').textContent='Bar '+(barOfBlock(b)+1)+' \u00b7 '+stringNames(track)[s]
 keepPadVisible()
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
 if(editing&&e.target.closest('.beatCounter')){
  const index=barOfBlock(b)
  if(measureCache[index].remaining>0)editRest(true,index)
  return
 }
 if(e.target.closest('.sectionMark')){
  if(canMark())sectionEditor(barOfBlock(b))
  else goToSection(barOfBlock(b))
  return
 }
 if(editing&&e.target.closest('.duplicateBar')){
  stop();closePad()
  const i=barOfBlock(b)
  spliceMeasures(i,i,false,true)
  return
 }
 if(e.target.closest('.number')){if(editing)measureEditor(barOfBlock(b));else jump(blockStart(b));return}
 const stepButton=e.target.closest('.eventStep')
 if(stepButton){jump(blockStart(b)+Number(stepButton.dataset.col));return}
 if(cell&&!editing){jump(blockStart(b)+Number(cell.dataset.at));return}
 if(cell&&editing){
  const s=+cell.dataset.string,c=+cell.dataset.col
  const fret=activeTrack().bars[b]?.[s][c]
  openPad(b,s,c,fret==null?pad.dataset.upper==='yes':fret>12)
 }
}
new ResizeObserver(keepPadVisible).observe(pad)
pad.onclick=e=>{
 const page=e.target.closest('[data-page]')?.dataset.page
 if(page){choosePage(page);return}
 const k=e.target.closest('button')?.dataset.key
 if(k==='more'&&!selection){idlePad(pad.dataset.upper!=='yes');return}
 if(!k||!selection)return
 const {s,b,c,fx}=selection,cur=activeTrack().bars[b]?.[s][c]
 // The remembered length applies to new attacks. A rest or a tie
 // uses the tapped grid slot unless its length was explicitly selected.
 if((k==='tie'||k==='rest')&&selection.inherit){
  delete fx.len;delete fx.dotted
  selection.span=printedSlots[b].find(x=>x.c===c).span
  selection.proposed=null
 }
 if(k==='dotted'||k.startsWith('len'))selection.inherit=false
 if(k.startsWith('vel')){
  if(k==='velReset')delete fx.velocity
  else fx.velocity=dynamicVelocity(+k.slice(3))
  if(cur!=null)place(cur)
  else openPad(b,s,c,pad.dataset.upper==='yes',selection)
  return
 }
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
   entryFor(activeTrack()).len=len
   if(len)fx.len=len
   else delete fx.len
  }else if(k.length===1){
   if(fx.kind===k)delete fx.kind
   else fx.kind=k
  }else if(fx[k])delete fx[k]
  else fx[k]=true
  if(k==='dotted')entryFor(activeTrack()).dotted=!!fx.dotted
  if(cur!=null||k==='dead')place(cur??0)
  else openPad(b,s,c,pad.dataset.upper==='yes',selection)
 }
 else if(k==='range')beginRange()
 else if(k==='close')closePad()
 else place(k==='erase'?null:+k)
}
$('#cancelRange').onclick=cancelRange
$('#undo').onclick=()=>restoreChange(historyStack,redoStack)
$('#redo').onclick=()=>restoreChange(redoStack,historyStack)
$('#add').onclick=addMeasure
function stop(){
 resumeFollow()
 const loopWasPlaying=playing&&ab
 if(playing)rememberPosition()
 loadId++
 clearMotion();stopClicks();highlightMeasure(-1)
 delayedPasses.length=0
 playing=false;wakeControls();clearTimeout(clock);silence();restAudio()
 if(practice.viewer)instrumentAt(cursor)
 flushControls()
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
// Cover a layout or a large save without extending the normal tempo response.
function bufferPlayback(){
 if(playing&&channels.length)schedule(length()>8192 ? .65 : .40)
}
function schedule(ahead=.22){
 if(!playing)return
 const now=context.currentTime
 scheduleClicks(now,ahead)
 while(scheduled<loopEnd()&&origin+secondsAt(scheduled)<now+ahead){
  const at=scheduled++,i=writtenAt(at),skip=Math.max(0,scheduledStart-at)
  if(origin+secondsAt(at+skip)<now-.12)continue
  // The note engine describes durations at the base BPM. Convert both
  // endpoints so a sustained note can cross an in-beat tempo change.
  const real=offset=>origin+secondsAt(at+offset/step())
  if(ab)real.until=origin+secondsAt(ab.end)
  tracks().forEach((track,index)=>playStep(track,channels[index],i,0,skip,real))
 }
}
function displayNow(){return context.currentTime-(practice.delay||0)/1000}
// The compensated display may still be showing the preceding loop when
// audio starts the next one. Retain only the tempo maps within that delay.
const delayedPasses=[]
function tick(){
 if(!playing)return
 const now=displayNow()
 if(ab&&context.currentTime>=origin+secondsAt(ab.end)){
  if(practice.delay)delayedPasses.push({origin,until:origin+secondsAt(ab.end),start:scheduledStart,map:timeline()})
  nextPass()
 }
 while(delayedPasses.length&&now>=delayedPasses[0].until)delayedPasses.shift()
 if(delayedPasses.length){
  const prior=delayedPasses[0],{ticks,seconds,rates}=prior.map
  const sec=now-prior.origin,i=indexAt(seconds,sec)
  const at=ticks[i]+(sec-seconds[i])/rates[i]
  if(at>=prior.start&&at<ab.end)displayStep(at,at)
  return
 }
 if(counting(now)||now<origin+secondsAt(scheduledStart))return
 const elapsed=Math.max(scheduledStart,stepsAt(now-origin))
 if(elapsed>=playLength()){
  stop();cursor=0;rememberPosition();timing(0,0);showCursor(0);return
 }
 displayStep(writtenAt(elapsed),elapsed)
}
function displayStep(t,elapsed){
 const n=Math.floor(t),base=song.div||2,beat=n-(song.layout?n-blockStart(blockAt(n)):n)%base
 const count=activeTrack().grids?.[beat]||base
 const phase=beat+Math.floor((t-beat)*count/base)*base/count
 if(playingStep!==phase){
  playingStep=phase
  // Slow frames can skip the first subdivision of a new line.
  showCursor(t,practice.follow&&currentBar!==barNodes[blockAt(n)])
 }
 if(practice.viewer)instrumentPulse(t,elapsed)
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
 const now=displayNow()
 const position=Math.max(scheduledStart,stepsAt(now-origin))
 let next=now<origin+secondsAt(scheduledStart)?scheduledStart:Math.min(loopEnd(),Math.floor(position)+1)
 const at=writtenAt(position),b=blockAt(at),local=at-blockStart(b)
 const slot=printedSlots[b]?.find(x=>x.at>local+.00001)
 if(slot)next=Math.min(next,position+slot.at-local)
 const wait=1000*Math.min(delayedPasses.length?Math.min(.016,delayedPasses[0].until-now):origin+secondsAt(next)-now,ab?origin+secondsAt(ab.end)-context.currentTime:Infinity)
 clock=setTimeout(transportPulse,Math.max(4,Math.min(45,Math.ceil(wait))))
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
 playing=true;stopSyncTest();wakeControls()
 $('#play').innerHTML=icon('pause')+'Pause'
 await prepareSounds()
 if(loadId!==id||!playing)return
 connectTracks()
 resetInstrument()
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
// Drag below the rail for quarter-speed seeking without jumping when
// entering or leaving precision mode. Use the native input for keyboards.
seek.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 e.preventDefault()
 const box=seek.getBoundingClientRect(),width=Math.max(1,box.width-16)
 const scale=+seek.max/width,original=+seek.value
 let x=e.clientX,value=original,frame=0
 seek.setPointerCapture(e.pointerId)
 const apply=()=>{
  frame=0
  seek.value=Math.round(value)
  seek.oninput()
 }
 const move=ev=>{
  if(ev.pointerId!==e.pointerId)return
  const fine=ev.clientY-e.clientY>38
  seek.parentNode.classList.toggle('fine',fine)
  value=Math.max(0,Math.min(+seek.max-1,value+(ev.clientX-x)*scale*(fine ? .25 : 1)))
  x=ev.clientX
  if(!frame)frame=requestAnimationFrame(apply)
 }
 if(Math.abs((x-box.left-8)*scale-original)>10*scale)value=(x-box.left-8)*scale
 move(e)
 seek.onpointermove=move
 seek.onpointerup=seek.onpointercancel=seek.onlostpointercapture=ev=>{
  if(ev.pointerId!==e.pointerId)return
  seek.onpointermove=seek.onpointerup=seek.onpointercancel=seek.onlostpointercapture=null
  if(frame)cancelAnimationFrame(frame)
  if(ev.type!=='pointerup')value=original
  seek.parentNode.classList.remove('fine')
  apply();seek.onchange()
 }
}
$('#structure').onclick=structureEditor
$('#sectionMenu').onclick=sectionPicker
function dialog(title,content,keepPlaying=false){
 if(!keepPlaying)stop()
 closePad()
 $('#body').innerHTML='<div class="row"><h2>'+title+'</h2><button class="square" id="close" aria-label="Close">'+icon('close')+'</button></div>'+content
 $('#close').onclick=()=>modal.close()
 if(!modal.open)modal.showModal()
}
modal.addEventListener('click',e=>{if(!importSaving&&e.target===modal){const a=modal.getBoundingClientRect();if(e.clientX<a.left||e.clientX>a.right||e.clientY<a.top||e.clientY>a.bottom)modal.close()}})
function selectSong(i,alreadySaved=false){
 if(inkMode)setInk(false)
 rememberPosition();clearSelection();clip=null;clearLoop()
 closePad();editing=false
 edited=false;library.active=i;song=library.songs[i];historyStack=[];redoStack=[];previousMix=null;cursor=0;elapsedStep=0
 if(!alreadySaved){song.openedAt=Date.now();save()}
 modal.close();draw();window.scrollTo(0,0);restorePosition()
 if(home.open)leaveHome()
}
function writeTitle(){
 dialog('New tab','<form id="form"><label for="name">Tab name</label><input id="name" type="text" maxlength="64" required placeholder="Untitled riff">'+
 '<label for="paste">Paste a six-string tab (optional)</label><textarea id="paste" maxlength="160000" rows="7" spellcheck="false" placeholder="e|----------------|&#10;B|----------0-----|&#10;G|--------0---0---|&#10;D|------2-------2-|&#10;A|----2-----------|&#10;E|--0-------------|"></textarea><p>Leave this blank to start with an empty bar. Pasted notes are spaced evenly in each bar. Use numbers, dashes and bar lines.</p>'+
 '<p id="err" role="alert"></p><button class="primary wide">Create tab</button></form>')
 const field=$('#name')
 field.focus()
 $('#form').onsubmit=e=>{
  e.preventDefault()
  const name=field.value.trim()
  if(!name){$('#err').textContent='Enter a tab name.';return}
  try{
   const bars=$('#paste').value.trim()?parseTab($('#paste').value):[blank()]
   library.songs.unshift({name,bars,bpm:96});selectSong(0)
  }catch(err){$('#err').textContent=err.message}
 }
}
const menu=$('#menu')
const menuTabs=[...menu.querySelectorAll('[role=tab]')]
function showMenuTab(tab){
 for(const item of menuTabs){
  const selected=item===tab
  item.setAttribute('aria-selected',selected)
  item.tabIndex=selected?0:-1
  document.getElementById(item.getAttribute('aria-controls')).hidden=!selected
 }
 menu.scrollTop=0
}
menuTabs.forEach((tab,i)=>{
 tab.onclick=()=>showMenuTab(tab)
 tab.onkeydown=e=>{
  const n=menuTabs.length
  const to={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key]
  if(to===undefined)return
  e.preventDefault()
  showMenuTab(menuTabs[to]);menuTabs[to].focus()
 }
})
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
$('#logo').onclick=()=>{closePad();showMenuTab(menuTabs[0]);menu.showModal();menu.scrollTop=0}
$('#closeMenu').onclick=()=>menu.close()
menu.addEventListener('click',e=>{
 if(e.target.closest('.actions button'))menu.close()
 if(e.target===menu){
  const r=menu.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)menu.close()
 }
},true)
$('#new').onclick=()=>writeTitle()
$('#rename').onclick=()=>editTabDetails(song,true)
if(location.origin==='https://appassets.androidplatform.net'){
 const updates=document.createElement('a')
 updates.className='appUpdates'
 updates.href='https://appassets.androidplatform.net/updates'
 updates.innerHTML=icon('import')+'App updates'
 $('#appPanel').append(updates)
 updates.onclick=()=>menu.close()
}
$('#library').onclick=()=>{
 Object.assign(catalog,{view:'all',search:'',folder:''})
 openCollection()
}
document.addEventListener('keydown',e=>{
 if(!song||home.open||tour.open||playback.open||modal.open||menu.open||e.target.tagName==='INPUT')return
 if(inkMode&&e.key==='Escape'){setInk(false);return}
 if(e.key==='Escape'){if(editing&&!selection&&rangeStart===null)setEditing(false);else{closePad();cancelRange()}return}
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
 if(!song)return
 closePad()
 if(barsPerLine()===lastLayout&&layoutWidth===staffWidth())return
 // Reflow only the sheet. Keep the playing pass, mixer and audio clock.
 const anchor=playing?blockAt(cursor):Number(visibleBar()?.dataset.bar||0)
 draw(false,true)
 const bar=score.querySelector('[data-bar="'+anchor+'"]')
 if(bar&&(scrollY||playing))window.scrollBy({top:bar.closest('.measure').getBoundingClientRect().top-$('.player').offsetHeight-6,behavior:'instant'})
})
window.addEventListener('pagehide',()=>stop())
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
function startEditor(){
 if(!song.starter)song.openedAt??=Date.now()
 initMixer()
 initReading()
 initDrawer()
 initInstrument()
 initInk()
 initZoom()
 initRehearsal()
 initSelection()
 draw()
 restorePosition()
 initTour()
}
