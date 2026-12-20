const picker=$('#file')
function chooseMidi(){
 stop();closePad()
 picker.value=''
 picker.click()
}
$('#midi').onclick=chooseMidi
picker.onchange=async()=>{
 const file=picker.files[0]
 if(!file)return
 try{
  if(file.size>MIDI_LIMIT)throw Error('Choose a MIDI file up to 8 MB.')
  const midi=readMidi(new Uint8Array(await file.arrayBuffer()))
  midiPreview(midi,file.name.replace(/\.(midi|mid)$/i,'').trim().slice(0,64))
 }catch(error){
  dialog('Couldn’t import MIDI','<p id="err" role="alert"></p><button class="primary wide" id="retry">Choose another file</button>')
  $('#err').textContent=error.message
  $('#retry').onclick=()=>{modal.close();chooseMidi()}
 }finally{picker.value=''}
}
function midiPreview(midi,title){
 dialog('Import MIDI','<form id="midiForm"><label for="midiTitle">Tab name</label><input id="midiTitle" type="text" maxlength="64" required>'+
 '<div id="parts"><label for="part">Instrument part</label><select id="part"></select></div>'+
 '<label for="octave">Pitch</label><select id="octave"><option value="0">Original pitch</option><option value="12">One octave higher</option><option value="-12">One octave lower</option></select>'+
 '<div id="midiInfo" role="status"></div><p class="importHelp">Fretline suggests positions for standard tuning. You can edit any fret after import.</p>'+
 '<p id="err" role="alert"></p><button class="primary wide" id="importTab">Import as new tab</button></form><button id="chooseAgain">Choose another file</button>')
 const part=$('#part'),octave=$('#octave'),info=$('#midiInfo'),submit=$('#importTab')
 $('#midiTitle').value=title||midi.parts[0].name.slice(0,64)
 midi.parts.forEach((p,i)=>{
  const label=p.name+' · '+p.notes.length+(p.notes.length===1?' note':' notes')+(p.guitar&&!/guitar|gtr/i.test(p.name)?' · Guitar':'')
  part.add(new Option(label,i))
 })
 if(midi.parts.length>1)part.add(new Option('All pitched parts',-1))
 else $('#parts').hidden=true
 let preview
 function update(){
  preview=null;info.textContent='';submit.disabled=true;$('#err').textContent=''
  try{
   preview=midiToTab(midi,+part.value,+octave.value)
   const {song:t,kept,measures:n,warnings}=preview
   const line=document.createElement('b')
   line.textContent=kept+(kept===1?' note':' notes')+' · '+n+(n===1?' bar':' bars')+' · '+t.bpm+' BPM'
   info.append(line,t.signature+' · '+({2:'Eighth notes',3:'Triplets',4:'Sixteenth notes'})[t.div]+(midi.drums?' · Drums excluded':''))
   if(warnings.length){
    const note=document.createElement('p');note.textContent=warnings.join(' ');info.append(note)
   }
   submit.disabled=false
  }catch(error){$('#err').textContent=error.message}
  info.hidden=!preview
 }
 part.onchange=octave.onchange=update
 $('#chooseAgain').onclick=()=>{modal.close();chooseMidi()}
 $('#midiForm').onsubmit=e=>{
  e.preventDefault()
  const name=$('#midiTitle').value.trim()
  if(!name){$('#err').textContent='Enter a tab name.';return}
  if(!preview)return
  library.songs.unshift({...preview.song,name});selectSong(0)
 }
 update()
}
