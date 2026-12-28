// Section starts are written measures, shared by every track. A single
// measure can wrap into multiple blocks or play several times in a repeat.
let sectionStarts=[],shownMeasure=-1
const canMark=()=>editing&&!activeTrack().events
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
  activeTrack().events?'Sections are shared across all instruments.':'Choose Edit beside Tracks to add or change sections.'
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
  '<label>Start bar<input id="startBar" type="number" inputmode="numeric" min="1" max="'+total+'" value="'+(bar+1)+'" required></label></div>'+
  '<div id="sectionPresets"></div><p id="err" role="alert"></p><div class="row">'+
  (previous?'<button type="button" id="removeSection">Remove</button>':'')+
  '<button class="primary" type="submit">Save section</button></div></form>')
 modal.scrollTop=0
 const field=$('#sectionText')
 field.value=previous||''
 for(const name of ['Intro','Verse','Pre-chorus','Chorus','Hook','Bridge','Break','Solo','Outro']){
  const option=document.createElement('button')
  option.type='button';option.textContent=name
  option.onclick=()=>{field.value=name;$('#err').textContent=''}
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
