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
  cancel=()=>{if(!modal.open)resolve(null)}
  modal.addEventListener('close',cancel)
  worker=new Worker(url)
  timer=setTimeout(()=>reject(Error('Processing took too long. Try exporting a smaller score.')),15000)
  worker.onerror=()=>reject(Error('Couldn’t load the Guitar Pro reader. Update Android System WebView and try again.'))
  worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data.score)
  worker.postMessage(bytes,bytes.exportGP?[]:[bytes.buffer])
 }).finally(()=>{modal.removeEventListener('close',cancel);clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url)})
}
picker.onchange=()=>readScoreFile(picker.files[0])
let importJob=0
async function readScoreFile(file,sectionsOnly=false){
 const job=++importJob
 if(!file)return
 try{
  if(file.size>MIDI_LIMIT)throw Error('Choose a MIDI or Guitar Pro file up to 8 MB.')
  const bytes=new Uint8Array(await file.arrayBuffer())
  let digest=''
  if(!sectionsOnly&&globalThis.crypto?.subtle){
   const hash=await crypto.subtle.digest('SHA-256',bytes)
   digest=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
  }
  if(job!==importJob)return
  const header=String.fromCharCode(...bytes.slice(0,32))
  let score
  if(header.startsWith('MThd'))score=readMidi(bytes)
  else if(/^.(FICHIER GUITAR PRO|FICHIER GUITARE PRO)/i.test(header)||/^(BCFS|BCFZ|PK\x03\x04)/.test(header)){
   dialog('Reading Guitar Pro','<p>Loading tracks on this device…</p>')
   const loading=$('#body p')
   score=await loadGuitarPro(bytes)
   if(job!==importJob||!score||!modal.open||!loading.isConnected)return
  }else throw Error('Choose a Standard MIDI (.mid, .midi) or Guitar Pro file (.gp3, .gp4, .gp5, .gpx, .gp).')
  if(sectionsOnly){previewSections(score,file.name);return}
  scorePreview(score,score.title||file.name.replace(/\.(midi|mid|gp[3-8x]?)$/i,'').trim().slice(0,64),{file:file.name.slice(-256),digest})
 }catch(error){
  if(job!==importJob)return
  dialog('Couldn’t import file','<p id="err" role="alert"></p><button class="primary wide" id="retry">Choose another file</button>')
  $('#err').textContent=error.message
  $('#retry').onclick=()=>{if(sectionsOnly)sectionPicker();else{modal.close();chooseScore()}}
 }finally{picker.value=''}
}
function matchImport(source,title){
 const copies=library.songs.filter(t=>source.digest&&t.source?.digest===source.digest)
 const similar=copies.length?copies:library.songs.filter(t=>
  t.source?.file===source.file||!t.starter&&searchKey(t.name)===searchKey(title))
 if(!similar.length)return
 const box=document.createElement('div')
 box.id='existingTab'
 box.innerHTML='<p></p><button type="button" id="openSaved">Open saved tab</button>'
 box.firstChild.textContent=copies.length?'Already imported. Open your saved copy or import again to keep both.':
  'A saved tab has the same file name or title. Importing keeps both versions.'
 const options=document.createElement('select')
 options.setAttribute('aria-label','Saved versions')
 similar.forEach((t,i)=>options.add(new Option([t.name,t.shelf,t.bpm+' BPM',measures(t)+' bars'].filter(Boolean).join(' · '),i)))
 box.lastChild.onclick=()=>selectSong(library.songs.indexOf(similar[+options.value]))
 box.lastChild.before(options)
 $('#midiForm').before(box)
}
function scorePreview(midi,title,source){
 dialog(midi.gp?'Import Guitar Pro':'Import MIDI','<form id="midiForm"><label for="midiTitle">Tab name</label><input id="midiTitle" type="text" maxlength="64" required>'+
 '<div id="parts"><label for="part">Instrument part</label><select id="part"></select></div>'+
 '<label for="octave" id="pitchLabel">Pitch</label><select id="octave"><option value="0">Original pitch</option><option value="12">One octave higher</option><option value="-12">One octave lower</option></select>'+
 '<div id="midiInfo" role="status"></div><p class="importHelp">Fretline suggests positions for standard tuning. You can edit any fret after import.</p>'+
 '<p id="err" role="alert"></p><button class="primary wide" id="importTab">Import as new tab</button></form><button id="chooseAgain">Choose another file</button>')
 const part=$('#part'),octave=$('#octave'),info=$('#midiInfo'),submit=$('#importTab')
 $('#midiTitle').value=title||midi.parts[0].name.slice(0,64)
 if(source)matchImport(source,$('#midiTitle').value)
 const multi=midi.parts.length>1
 if(multi)part.add(new Option('All instruments · '+midi.parts.length+' tracks','all'))
 midi.parts.forEach((p,i)=>{
  const label=p.name+' · '+instrumentName(p)+' · '+p.notes.length+(p.notes.length===1?' note':' notes')
  part.add(new Option(label,i))
 })
 if(!midi.gp&&midi.parts.filter(p=>!p.percussion).length>1)part.add(new Option('Combine pitched parts on one guitar',-1))
 if(!multi&&!midi.gp)$('#parts').hidden=true
 if(midi.gp){
  const credit=document.createElement('p')
  credit.className='credit';credit.textContent='Guitar Pro reader · ♪ alphaTab.net'
  $('#chooseAgain').after(credit)
 }
 let preview
 function update(){
  preview=null;info.textContent='';submit.disabled=true;$('#err').textContent=''
  try{
   const all=part.value==='all',chosen=midi.parts[+part.value]
   const nativePart=chosen?.percussion||midi.gp&&chosen&&!chosen.exact||!multi&&!midi.gp&&!chosen.notes.some(n=>n.pitch>=40&&n.pitch<=88)
   const fixed=all||nativePart||chosen?.exact
   octave.hidden=$('#pitchLabel').hidden=!!fixed
   if(fixed)octave.value='0'
   $('.importHelp').textContent=(all?'Play all tracks together. Tap a track to view it, or use Mute and Solo in the bottom panel.':
     chosen?.percussion?'Tap a beat to seek in the drum grid.':
     nativePart?'Fretline assigns strings and frets while keeping the original pitches.':
     chosen?.exact?'Keeps the written strings and frets.':'Fretline suggests positions for standard tuning. You can edit any fret after import.')+
     (midi.gp?' Some playing techniques are simplified.':'')
   preview=all?arrangement(midi):nativePart?arrangement(midi,[chosen]):midiToTab(midi,+part.value,+octave.value)
   const {song:t,kept,measures:n,warnings}=preview
   if(chosen&&!t.tracks){
    t.trackName=chosen.name
    if(midi.gp){t.instrument=instrumentName(chosen);t.program=chosen.program}
   }
   const line=document.createElement('b')
   line.textContent=kept+(kept===1?' note':' notes')+' · '+n+(n===1?' bar':' bars')+' · '+t.bpm+' BPM'
   if(all){
    const summary=document.createElement('strong')
    summary.textContent=t.tracks.length+' tracks'
    const names=document.createElement('div')
    names.className='importTracks'
    names.textContent=t.tracks.map(track=>track.name).join(' · ')
    info.append(summary,names)
   }else if(midi.gp&&!nativePart)info.append(tuningName(t),document.createElement('br'))
   info.append(line,t.signature+' · '+({2:'Eighth notes',3:'Triplets',4:'Sixteenth notes',8:'32nd notes'})[t.div]+(midi.drums&&!all&&!chosen?.percussion?' · Drums excluded':''))
   if(t.sections){
    const count=Object.keys(t.sections).length
    info.append(' · '+count+(count===1?' section':' sections'))
   }
   if(t.tempos?.length)info.append(' · '+t.tempos.length+' tempo changes')
   if(t.layout)info.append(' · '+[...new Set(t.layout.signatures)].join(' → '))
   if(t.endings)info.append(' · Alternate endings')
   if(t.repeats){
    const repeat=document.createElement('div')
    repeat.textContent='Repeats · '+t.repeats.map(([start,end,count])=>(start+1)+'–'+(end+1)+' ×'+count).join(', ')
    info.append(repeat)
   }
   if(warnings.length){
    const note=document.createElement('p');note.textContent=warnings.join(' ');info.append(note)
   }
   submit.disabled=false
  }catch(error){$('#err').textContent=error.message}
  info.hidden=!preview
 }
 part.onchange=octave.onchange=update
 $('#chooseAgain').onclick=()=>{modal.close();chooseScore()}
 $('#midiForm').onsubmit=async e=>{
  e.preventDefault()
  const name=$('#midiTitle').value.trim()
  if(!name){$('#err').textContent='Enter a tab name.';return}
  if(!preview||importSaving)return
  const imported={...preview.song,source,name,artist:midi.artist||'',openedAt:Date.now()}
  rememberPosition()
  importSaving=true
  modal.inert=true
  modal.oncancel=e=>e.preventDefault()
  submit.disabled=true
  submit.textContent='Saving…'
  $('#err').textContent=''
  try{
   await persistLibrary({...library,active:0,songs:[imported,...library.songs]},[imported])
  }catch(error){
   $('#err').textContent=storageError(error)
   return
  }finally{
   importSaving=false
   modal.inert=false
   modal.oncancel=null
   submit.disabled=false
   submit.textContent='Import as new tab'
   queueMicrotask(deliverFiles)
  }
  library.songs.unshift(imported);selectSong(0,true)
 }
 update()
}
