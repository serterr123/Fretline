// Section starts are written measures, shared by every track. A single
// measure can wrap into multiple blocks or play several times in a repeat.
let sectionStarts=[],shownMeasure=-1
const canMark=()=>editing
function sectionAt(bar){
 for(let i=sectionStarts.length-1;i>=0;i--)if(sectionStarts[i]<=bar)return sectionStarts[i]
 return 0
}
function updateSection(n){
 const bar=measureAt(n)
 if(bar===shownMeasure)return
 shownMeasure=bar
 const start=sectionAt(bar)
 markSection(start)
 const name=song.sections?.[start]||(sectionStarts.length?'Start':'Sections')
 $('#liveSection strong').textContent=sectionStarts.length?name:song.name
 $('#liveSection small').textContent='Bar '+(bar+1)+' / '+measures(song)
 $('#liveSection').setAttribute('aria-label',name+', bar '+(bar+1)+'. Choose a section')
 $('#sectionName').textContent=name
 $('#sectionBar').textContent=bar+1
 $('#sectionMenu').setAttribute('aria-label',name+', bar '+(bar+1)+'. Choose a section')
 const list=$('#sectionList')
 if(list&&modal.open){
  list.querySelector('[aria-current]')?.removeAttribute('aria-current')
  list.querySelector('[data-go="'+start+'"]')?.setAttribute('aria-current','location')
 }
}
function sectionHeaders(root=score){
 sectionStarts=Object.keys(song.sections||{}).map(Number).sort((a,b)=>a-b)
 shownMeasure=-1
 if(root===score)buildSectionMap()
 if(!sectionStarts.length&&!canMark()){
  for(const old of root.querySelectorAll('.sectionMark'))old.remove()
  updateSection(cursor);return
 }
 for(const head of root.querySelectorAll('.barHead')){
  const block=+head.parentElement.dataset.first
  const bar=barOfBlock(block),name=song.sections?.[bar]
  if(block!==firstBlock(bar))continue
  let button=head.querySelector('.sectionMark')
  if(!name&&!canMark()){button?.remove();continue}
  if(!button){
   button=document.createElement('button')
   button.className='sectionMark'
   head.firstElementChild.after(button)
  }
  button.classList.toggle('empty',!name)
  if(button.textContent!==(name||'+ Section'))button.textContent=name||'+ Section'
  button.title=(canMark()?(name?'Edit ':'Add section'):'Go to ')+(name||'')+' · Bar '+(bar+1)
 }
 updateSection(cursor)
}
function goToSection(bar){
 clearSelection();closePad()
 modal.close()
 jump(sectionStep(bar))
 const block=score.querySelector('[data-bar="'+firstBlock(bar)+'"]')
 const top=block.closest('.measure').getBoundingClientRect().top-$('.player').offsetHeight-12
 window.scrollBy({top,behavior:'instant'})
}
function sectionPicker(){
 const current=sectionAt(measureAt(cursor))
 const options=sectionStarts.slice()
 if(options[0]!==0)options.unshift(0)
 const edit=canMark()
 const hint=edit?'Tap a name to jump or a pencil to change it.':
  'Use the pencil beside the section strip to edit the song structure.'
 dialog('Sections','<p id="sectionHint"></p><div id="sectionList"></div>'+
  (edit?'<div class="sectionActions"><button id="loadSections">Load from file</button><button id="markHere" class="primary">Add section</button></div>':''),true)
 $('#sectionHint').textContent=(sectionStarts.length?'':'No sections marked yet. ')+hint
 const list=$('#sectionList')
 for(const bar of options){
  const name=song.sections?.[bar]
  const row=document.createElement('div')
  row.className='sectionRow'
  row.innerHTML='<button data-go="'+bar+'"><small>'+(bar+1)+'</small><strong></strong><time>'+time(secondsAt(firstPass(sectionStep(bar))))+'</time></button>'
  const button=row.firstElementChild
  button.querySelector('strong').textContent=name||'Start'
  button.style.setProperty('--segment',sectionColor(name||'Start'))
  button.setAttribute('aria-label',(name||'Start')+', bar '+(bar+1))
  button.onclick=()=>goToSection(bar)
  if(bar===current)button.setAttribute('aria-current','location')
  if(edit&&name){
   const pen=document.createElement('button')
   pen.className='square'
   pen.innerHTML=icon('pen')
   pen.setAttribute('aria-label','Edit '+name+' at bar '+(bar+1))
   pen.onclick=()=>sectionEditor(bar)
   row.append(pen)
  }
  list.append(row)
 }
 if(edit){
  const source=picker.cloneNode()
  source.id='sectionFile'
  source.onchange=()=>readScoreFile(source.files[0],true)
  $('#loadSections').after(source)
  $('#loadSections').onclick=()=>source.click()
  $('#markHere').onclick=()=>sectionEditor(measureAt(cursor),true)
 }
 modal.scrollTop=0
 const selected=list.querySelector('[aria-current]')
 list.scrollTop=Math.max(0,selected.offsetTop-list.clientHeight/2)
}
function sectionEditor(bar,adding=false){
 if(!canMark())return
 const previous=adding?null:song.sections?.[bar]
 const total=measures(song)
 dialog(previous?'Edit section':'Add section',
  '<form id="sectionForm"><div class="sectionFields">'+
  '<label>Name<input id="sectionText" type="text" maxlength="120" placeholder="Verse 1" required></label>'+
  '<label>From bar<input id="startBar" type="number" inputmode="numeric" min="1" max="'+total+'" value="'+(bar+1)+'" required></label></div>'+
  '<div id="sectionPresets"></div><p id="err" role="alert"></p><div class="row">'+
  (previous?'<button type="button" id="removeSection">Remove label</button>':'')+
  '<button class="primary" type="submit">Save section</button></div></form>')
 modal.scrollTop=0
 const field=$('#sectionText')
 field.value=previous||''
 for(const name of ['Intro','Verse','Pre-chorus','Chorus','Hook','Bridge','Break','Solo','Outro']){
  const option=document.createElement('button')
  option.type='button';option.textContent=name
  option.onclick=()=>{field.value=previous===name?name:uniqueSection(name);$('#err').textContent=''}
  $('#sectionPresets').append(option)
 }
 function commit(target,name){
  const next={...song.sections}
  if(previous)delete next[bar]
  if(name)next[target]=name
  if(target!==bar||name!==previous){
   saveSections(next)
  }
  modal.close()
 }
 if(previous)$('#removeSection').onclick=()=>commit(bar,null)
 $('#sectionForm').onsubmit=e=>{
  e.preventDefault()
  const name=field.value.trim(),target=$('#startBar').valueAsNumber-1
  if(!name){$('#err').textContent='Enter a section name.';return}
  if(song.sections?.[target]&&(!previous||target!==bar)){
   $('#err').textContent='That bar already has a section. Choose another bar or edit its name.'
   return
  }
  commit(target,name)
 }
}

function saveSections(next){
 recordChange({sections:song.sections||{}})
 song.sections=next
 save();sectionHeaders();modeControls()
}
function previewSections(midi,filename){
 const all=readSections(midi)
 const bars=Object.keys(all).filter(bar=>bar<measures(song)&&!song.sections?.[bar])
 const count=bars.length
 dialog('Load sections','<p id="sectionSource"></p><div id="sectionList"></div><p id="sectionSummary"></p>'+
  '<div class="sectionActions"><button id="backSections">Back</button><button class="primary" id="mergeSections">Add sections</button></div>')
 $('#sectionSource').textContent=filename+' → '+song.name
 const list=$('#sectionList')
 for(const bar of bars){
  const item=document.createElement('div')
  item.className='sectionImport'
  item.textContent=(Number(bar)+1)+' · '+all[bar]
  list.append(item)
 }
 $('#sectionSummary').textContent=count?
  'Add '+count+(count===1?' section':' sections')+' by bar number. Existing headings, notes and tracks stay unchanged.':
  Object.keys(all).length?'No new headings fit the unmarked bars in this tab.':'This file has no section markers.'
 $('#mergeSections').disabled=!count
 $('#mergeSections').onclick=()=>{
  const next={...song.sections}
  for(const bar of bars)next[bar]=all[bar]
  saveSections(next)
  modal.close()
  message(count+(count===1?' section added':' sections added'))
 }
 $('#backSections').onclick=sectionPicker
 modal.scrollTop=0
}

function uniqueSection(name){
 const used=new Set(Object.values(song.sections||{}).map(v=>v.toLowerCase()))
 const base=name.replace(/\s+\d+$/,'')
 for(let n=2;used.has(name.toLowerCase());n++)name=base+' '+n
 return name
}
function songParts(){
 const starts=[0,...sectionStarts.filter(Boolean)]
 return starts.map((start,i)=>({start,name:song.sections?.[start]||'Start',size:(starts[i+1]??measures(song))-start}))
}
// Every entry in the new arrangement points back to an original written
// measure. A null source inserts silence in the preceding meter.
function arrangeParts(parts,focus){
 const order=[],sections={},meters=[],widths=[]
 let target=0
 for(const part of parts){
  if(part===focus)target=order.length
  sections[order.length]=part.name
  for(let k=0;k<part.size;k++){
   const bar=part.start+Math.min(k,(part.original??part.size)-1)
   order.push(k>=(part.original??part.size)?null:bar)
   meters.push(meterAt(bar))
   widths.push(sectionStep(bar+1)-sectionStep(bar))
  }
 }
 if(!order.length||order.length>MAX_BARS||widths.reduce((a,b)=>a+b,0)>MAX_STEPS)
  return structureError('Keep at least one bar and at most '+scoreLimit+'.')
 const repeats=[],endings={}
 for(const [a,b,n] of song.repeats||[]){
  const end=b+(song.endings?.[b+1]===2?1:0)
  for(let j=0;j<order.length;j++){
   const i=order[j]
   if(i==null||i<a||i>end)continue
   if(i!==a||order.slice(j,j+end-a+1).length!==end-a+1||
      order.slice(j,j+end-a+1).some((v,k)=>v!==a+k))
    return structureError('This would split a repeat. Keep its bars and endings together.')
   repeats.push([j,j+b-a,n])
   for(let k=a;k<=end;k++)if(song.endings?.[k])endings[j+k-a]=song.endings[k]
   j+=end-a
  }
 }
 if(repeats.reduce((s,[a,b,n])=>s+(b-a+1)*(n-1),order.length)>4096)return structureError('Too many repeats.')
 const next=structuredClone(song),layout=layoutFor(widths,meters,gridWidth())
 Object.assign(next,{layout,sections,repeats,endings,signature:meters[0],tempos:[]})
 if(next.tracks)next.blocks=layout.blocks.length-1
 const originalTempo=song.baseBpm||song.bpm,changes=song.tempos||[]
 let current=originalTempo
 order.forEach((bar,j)=>{
  if(bar==null)return
  const start=sectionStep(bar),end=sectionStep(bar+1),at=layout.starts[j]
  const tempo=changes.findLast(([t])=>t<=start)?.[1]??originalTempo
  if(!j&&tempo!==originalTempo){next.baseBpm=tempo;next.bpm=Math.round(tempo*tempoScale())}
  else if(j&&tempo!==current)next.tempos.push([at,tempo])
  current=tempo
  for(const [t,value] of changes)if(t>start&&t<end){
   next.tempos.push([at+t-start,value]);current=value
  }
 })
 tracks().forEach((track,i)=>unpackBars(next,next.tracks?.[i]??next,order.map(bar=>bar==null?null:packBar(track,bar))))
 rememberScore();clearLoop();clip=null;modal.close()
 library.songs[library.active]=song=next;plan=null
 finishEdit(sectionStep(target))
}
function structureError(reason){
 dialog('Cannot change structure','<p id="changeText"></p><button class="wide" id="backStructure">Back to sections</button>')
 $('#changeText').textContent=reason
 $('#backStructure').onclick=structureEditor
}
function partActions(parts,i){
 const part=parts[i],{start,name,size}=part
 dialog('Edit section','<h3 id="partTitle"></h3><div class="sectionFields"><label>Bars in section<input type="number" inputmode="numeric" id="partSize" min="1" max="512"></label><button id="resizePart">Apply</button></div>'+
  '<p>Extra bars are empty. Shortening removes bars from the end on every track.</p>'+
  '<div id="arrangeActions"><button id="renamePart">Edit label</button><button id="copyPart">Duplicate</button>'+
  '<button id="upPart">Move up</button><button id="downPart">Move down</button>'+
  '<button id="backStructure">Back</button><button id="deletePart" class="danger">Delete bars</button></div>')
 $('#partTitle').textContent=name+' / Bars '+(start+1)+'-'+(start+size)
 $('#partSize').value=size
 $('#backStructure').onclick=structureEditor
 $('#renamePart').onclick=()=>sectionEditor(start)
 $('#copyPart').onclick=()=>{
  const copy={...part,name:uniqueSection(name)}
  parts.splice(i+1,0,copy);arrangeParts(parts,copy)
 }
 for(const [id,d] of [['#upPart',-1],['#downPart',1]]){
  $(id).disabled=!parts[i+d]
  $(id).onclick=()=>movePart(parts,i,i+d)
 }
 $('#deletePart').disabled=parts.length===1
 $('#deletePart').onclick=()=>confirmChange('Delete section','Remove '+name+' and all '+size+' bars from every track?',()=>{
  parts.splice(i,1);arrangeParts(parts,parts[i]||parts.at(-1))
 })
 $('#resizePart').onclick=()=>{
  const field=$('#partSize'),n=+field.value
  if(!n||!field.reportValidity())return
  if(n===size)return structureEditor()
  const apply=()=>{part.original=size;part.size=n;arrangeParts(parts,part)}
  if(n<size)confirmChange('Shorten section','Remove bars '+(start+n+1)+'-'+(start+size)+' from all tracks?',apply)
  else apply()
 }
}
function movePart(parts,i,to){
 if(i===to)return
 const [part]=parts.splice(i,1)
 parts.splice(to,0,part);arrangeParts(parts,part)
}
function structureEditor(){
 const parts=songParts(),bar=measureAt(cursor)
 dialog('Song structure','<button class="primary wide" id="startHere"></button><p>Tap a section to edit it. Drag the handle to move its music on all tracks.</p><div id="arrange"></div>')
 const list=$('#arrange')
 $('#startHere').textContent=(song.sections?.[bar]?'Edit section at bar ':'Start section here at bar ')+(bar+1)
 $('#startHere').onclick=()=>sectionEditor(bar)
 parts.forEach((part,i)=>{
  const row=document.createElement('div')
  row.className='arrangeRow'
  row.innerHTML='<button class="handle" aria-label="Move section">&#9776;</button><button class="partName"><strong></strong><small></small></button><button aria-label="Edit section">'+icon('pen')+'</button>'
  row.style.setProperty('--segment',sectionColor(part.name))
  row.querySelector('strong').textContent=part.name
  row.querySelector('small').textContent='Bars '+(part.start+1)+'-'+(part.start+part.size)
  const grip=row.firstElementChild
  row.lastElementChild.onclick=row.children[1].onclick=()=>partActions(parts,i)
  grip.onclick=e=>{if(!e.detail)partActions(parts,i)}
  grip.onpointerdown=e=>{
   if(!e.isPrimary)return
   grip.setPointerCapture(e.pointerId)
   let to=i
   grip.onpointermove=ev=>{
    const rect=list.getBoundingClientRect()
    if(ev.clientY<rect.top+22)list.scrollTop-=12
    if(ev.clientY>rect.bottom-22)list.scrollTop+=12
    const index=Math.max(0,Math.min(parts.length-1,Math.floor((ev.clientY-rect.top+list.scrollTop)/row.offsetHeight)))
    list.children[to].classList.remove('target')
    to=index;list.children[to].classList.add('target')
   }
   grip.onpointerup=grip.onpointercancel=ev=>{
    grip.onpointermove=grip.onpointerup=grip.onpointercancel=null
    list.children[to].classList.remove('target')
    if(ev.type==='pointerup')movePart(parts,i,to)
   }
  }
  list.append(row)
 })
 modal.scrollTop=0
 list.scrollTop=parts.findIndex(p=>p.start===sectionAt(bar))*list.firstElementChild.offsetHeight-list.clientHeight/2
}
