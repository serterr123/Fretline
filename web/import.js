const picker=$('#file')
function chooseScore(){
 stop();closePad()
 picker.value=''
 picker.click()
}
$('#import').onclick=chooseScore
function loadGuitarPro(bytes){
 const url=URL.createObjectURL(new Blob([$('#gpReader').textContent],{type:'text/javascript'}))
 let worker,timer,cancel
 return new Promise((resolve,reject)=>{
  cancel=()=>resolve(null)
  modal.addEventListener('close',cancel,{once:true})
  worker=new Worker(url)
  timer=setTimeout(()=>reject(Error('Reading took too long. Try exporting a smaller score.')),15000)
  worker.onerror=()=>reject(Error('Couldn’t load the Guitar Pro reader. Update Android System WebView and try again.'))
  worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data.score)
  worker.postMessage(bytes,[bytes.buffer])
 }).finally(()=>{modal.removeEventListener('close',cancel);clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url)})
}
picker.onchange=async()=>{
 const file=picker.files[0]
 if(!file)return
 try{
  if(file.size>MIDI_LIMIT)throw Error('Choose a MIDI or Guitar Pro file up to 8 MB.')
  const bytes=new Uint8Array(await file.arrayBuffer())
  const header=String.fromCharCode(...bytes.slice(0,32))
  let score
  if(header.startsWith('MThd'))score=readMidi(bytes)
  else if(/^.(FICHIER GUITAR PRO|FICHIER GUITARE PRO)/i.test(header)||/^(BCFS|BCFZ|PK\x03\x04)/.test(header)){
   dialog('Reading Guitar Pro','<p>Loading tracks on this device…</p>')
   const loading=$('#body p')
   score=await loadGuitarPro(bytes)
   if(!score||!modal.open||!loading.isConnected)return
  }else throw Error('Choose a Standard MIDI (.mid, .midi) or Guitar Pro file (.gp3, .gp4, .gp5, .gpx, .gp).')
  scorePreview(score,score.title||file.name.replace(/\.(midi|mid|gp[3-8x]?)$/i,'').trim().slice(0,64))
 }catch(error){
  dialog('Couldn’t import file','<p id="err" role="alert"></p><button class="primary wide" id="retry">Choose another file</button>')
  $('#err').textContent=error.message
  $('#retry').onclick=()=>{modal.close();chooseScore()}
 }finally{picker.value=''}
}
function scorePreview(midi,title){
 dialog(midi.gp?'Import Guitar Pro':'Import MIDI','<form id="midiForm"><label for="midiTitle">Tab name</label><input id="midiTitle" type="text" maxlength="64" required>'+
 '<div id="parts"><label for="part">Instrument part</label><select id="part"></select></div>'+
 '<label for="octave" id="pitchLabel">Pitch</label><select id="octave"><option value="0">Original pitch</option><option value="12">One octave higher</option><option value="-12">One octave lower</option></select>'+
 '<div id="midiInfo" role="status"></div><p class="importHelp">Fretline suggests positions for standard tuning. You can edit any fret after import.</p>'+
 '<p id="err" role="alert"></p><button class="primary wide" id="importTab">Import as new tab</button></form><button id="chooseAgain">Choose another file</button>')
 const part=$('#part'),octave=$('#octave'),info=$('#midiInfo'),submit=$('#importTab')
 $('#midiTitle').value=title||midi.parts[0].name.slice(0,64)
 midi.parts.forEach((p,i)=>{
  const label=p.name+' · '+p.notes.length+(p.notes.length===1?' note':' notes')+(!midi.gp&&p.guitar&&!/guitar|gtr/i.test(p.name)?' · Guitar':'')
  part.add(new Option(label,i))
 })
 if(midi.parts.length>1&&!midi.gp)part.add(new Option('All pitched parts',-1))
 else if(!midi.gp)$('#parts').hidden=true
 if(midi.gp){
  const credit=document.createElement('p')
  credit.className='credit';credit.textContent='Guitar Pro reader · ♪ alphaTab.net'
  $('#chooseAgain').after(credit)
 }
 let preview
 function update(){
  preview=null;info.textContent='';submit.disabled=true;$('#err').textContent=''
  try{
   if(midi.gp){
    const fixed=midi.parts[+part.value].exact
    octave.hidden=$('#pitchLabel').hidden=fixed
    if(fixed)octave.value='0'
    $('.importHelp').textContent=(fixed?'Keeps the written strings and frets. ':'This part will be arranged for six strings in standard tuning. ')+
      'Repeats play once. Effects are simplified.'
   }
   preview=midiToTab(midi,+part.value,+octave.value)
   const {song:t,kept,measures:n,warnings}=preview
   const line=document.createElement('b')
   line.textContent=kept+(kept===1?' note':' notes')+' · '+n+(n===1?' bar':' bars')+' · '+t.bpm+' BPM'
   if(midi.gp)info.append(tuningName(t),document.createElement('br'))
   info.append(line,t.signature+' · '+({2:'Eighth notes',3:'Triplets',4:'Sixteenth notes'})[t.div]+(midi.drums?' · Drums excluded':''))
   if(warnings.length){
    const note=document.createElement('p');note.textContent=warnings.join(' ');info.append(note)
   }
   submit.disabled=false
  }catch(error){$('#err').textContent=error.message}
  info.hidden=!preview
 }
 part.onchange=octave.onchange=update
 $('#chooseAgain').onclick=()=>{modal.close();chooseScore()}
 $('#midiForm').onsubmit=e=>{
  e.preventDefault()
  const name=$('#midiTitle').value.trim()
  if(!name){$('#err').textContent='Enter a tab name.';return}
  if(!preview)return
  library.songs.unshift({...preview.song,name});selectSong(0)
 }
 update()
}
