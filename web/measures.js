// A measure edit is shared by all tracks. Build a replacement first so a
// conflicting note on any instrument leaves the complete song untouched.
function resizeMeasure(next,bar,signature){
 const [num,den]=signature.split('/').map(Number)
 if(num*4/den>32)throw Error('Choose a meter up to 32 quarter notes per bar.')
 const div=song.div||2,width=num*4*div/den
 if(!Number.isInteger(width))throw Error('This beat grid cannot fit that meter. Try a different denominator.')
 const end=sectionStep(bar+1),delta=width-(end-sectionStep(bar))
 if(length()+delta>8192)throw Error('This change would exceed 8,192 steps.')
 const widths=Array.from({length:measures(song)},(_,i)=>sectionStep(i+1)-sectionStep(i))
 const names=widths.map((_,i)=>meterAt(i))
 widths[bar]=width;names[bar]=signature
 const layout=layoutFor(widths,names,gridWidth())
 next.layout=layout;next.signature=names[0]
 if(next.tracks)next.blocks=layout.blocks.length-1
 const conflict='Shortening this bar would cut notes or timing changes. Clear them first.'
 function move(at){
  if(at>=end)return at+delta
  if(at>=end+delta)throw Error(conflict)
  return at
 }
 for(const change of next.tempos||[])change[0]=move(change[0])
 for(const track of next.tracks||[next]){
  for(const key of ['events','extra','grids']){
   if(!track[key])continue
   const shifted={}
   for(const [keyAt,value] of Object.entries(track[key])){
    const at=Number(keyAt)
    if(key==='grids'&&at<end&&at+div>end+delta&&delta<0)throw Error(conflict)
    shifted[move(at)]=value
   }
   track[key]=shifted
  }
  if(!track.bars)continue
  const n=track.tuning?.length||track.bars[0]?.length||6
  const bars=Array.from({length:layout.blocks.length-1},(_,b)=>blank(blockSize(next,b),n))
  const fields=['dynamics','fx','palm'].filter(k=>track[k])
  const meta=Object.fromEntries(fields.map(k=>[k,{}]))
  track.bars.forEach((staff,old)=>{
   const w=gridWidth(old)
   staff.forEach((row,s)=>row.forEach((fret,c)=>{
    if(fret==null)return
    const base=move(blockStart(old))
    const b=blockFor(next,base),size=blockSize(next,b)
    if(c<w&&c>=size)throw Error(conflict)
    const col=c<w?c:c<3*w?c-w+size:c-3*w+3*size
    const before=noteId(old,c,s,n)
    const after=slotId(layout.blocks[b],size,b,col,s,n)
    bars[b][s][col]=fret
    for(const field of fields)if(track[field][before]!=null)meta[field][after]=track[field][before]
   }))
  })
  Object.assign(track,meta,{bars})
 }
}
function addMeasure(){
 const last=measures(song)-1,signature=meterAt(last)
 const [num,den]=signature.split('/').map(Number)
 const width=num*4*(song.div||2)/den
 if(!Number.isInteger(width)||measures(song)>=256||length()+width>8192){
  message('This tab has reached its measure or grid limit.');return
 }
 stop();closePad()
 if(song.layout){
  rememberScore()
  const {starts,first,blocks,signatures}=song.layout
  starts.push(starts.at(-1)+width)
  signatures.push(signature)
  while(blocks.at(-1)<starts.at(-1)){
   const size=Math.min(gridWidth(),starts.at(-1)-blocks.at(-1))
   blocks.push(blocks.at(-1)+size)
   if(song.tracks)song.blocks++
   else song.bars.push(blank(size,rows()))
  }
  first.push(blocks.length-1)
 }else{
  remember()
  if(song.tracks)song.blocks+=groups()
  else for(let i=0;i<groups();i++)song.bars.push(blank(gridWidth(),rows()))
 }
 edited=true;cursor=sectionStep(last+1);save();draw();showCursor(cursor,true)
}
function rememberScore(){
 historyStack.push({score:JSON.stringify(song),cursor})
 if(historyStack.length>40)historyStack.shift()
}
function measureEditor(bar){
 if(!editing)return
 const start=sectionStep(bar),meter=meterAt(bar)
 const [num,den]=meter.split('/')
 const repeat=song.repeats?.find(r=>r[1]===bar)
 const firstEnding=repeat&&Array.from({length:bar-repeat[0]+1},(_,i)=>i+repeat[0]).find(i=>song.endings?.[i]===1)
 const tempo=bar?song.tempos?.find(t=>t[0]===start)?.[1]:song.baseBpm||song.bpm
 dialog('Bar '+(bar+1),'<form id="barForm">'+
  '<div class="barFields"><label>Meter<span><input aria-label="Beats" id="beats" type="number" inputmode="numeric" min="1" max="32" required><select aria-label="Beat unit" id="unit"></select></span></label>'+
  '<label>Tempo · BPM<input id="barTempo" type="number" inputmode="numeric" min="4" max="999" '+(bar?'':'required')+'></label></div>'+
  '<p>Meter applies to this bar. Tempo continues until the next change.'+(bar?' Leave tempo blank to inherit it.':'')+'</p>'+
  '<label class="barToggle"><input type="checkbox" id="repeatHere"> Repeat ends here</label>'+
  '<div id="repeatFields"><div class="barFields"><label>From bar<input id="repeatFrom" type="number" inputmode="numeric" min="1" max="'+(bar+1)+'" required></label>'+
  '<label>Plays<input id="repeatTimes" type="number" inputmode="numeric" min="2" max="32" required></label></div>'+
  '<label>First ending<select id="endingFrom"></select></label><p id="endingHint"></p></div>'+
  '<p id="err" role="alert"></p><button class="primary wide">Apply to all tracks</button></form>')
 $('#beats').value=num
 for(const d of [1,2,4,8,16,32])$('#unit').add(new Option('/ '+d,d))
 $('#unit').value=den
 const field=$('#barTempo')
 field.value=tempo==null?'':Math.round(tempo)
 field.placeholder=Math.round(bpmAt(firstPass(start))/tempoScale())
 const enabled=$('#repeatHere'),from=$('#repeatFrom'),times=$('#repeatTimes'),ending=$('#endingFrom')
 enabled.checked=!!repeat
 from.value=(repeat?.[0]??0)+1
 times.value=repeat?.[2]||2
 function options(){
  $('#repeatFields').hidden=!enabled.checked
  from.disabled=times.disabled=!enabled.checked
  const old=ending.value
  ending.replaceChildren(new Option('None',''))
  if(bar+1<measures(song)&&+times.value===2){
   for(let i=Math.max(1,+from.value);i<=bar+1;i++)ending.add(new Option('Starts at bar '+i,i))
   $('#endingHint').textContent='The second ending starts at bar '+(bar+2)+'.'
  }else $('#endingHint').textContent='Two endings need two plays and a following bar.'
  if(old&&+old>=+from.value&&ending.options.length>1)ending.value=old
 }
 enabled.onchange=from.oninput=times.oninput=options
 options()
 if(firstEnding!=null&&ending.options.length>1)ending.value=firstEnding+1
 $('#barForm').onsubmit=e=>{
  e.preventDefault()
  try{
   const next=JSON.parse(JSON.stringify(song))
   const signature=+$('#beats').value+'/'+$('#unit').value
   if(meter!==signature)resizeMeasure(next,bar,signature)
   if(field.value!==(tempo==null?'':String(Math.round(tempo)))){
    if(!bar)next.baseBpm=next.bpm=+field.value
    else{
     next.baseBpm??=next.bpm
     next.tempos=(next.tempos||[]).filter(t=>t[0]!==start)
     if(field.value)next.tempos.push([start,+field.value])
     next.tempos.sort((a,b)=>a[0]-b[0])
    }
   }
   const a=+from.value-1,passes=+times.value,volta=ending.value?+ending.value-1:null
   if(enabled.checked!==!!repeat||enabled.checked&&(repeat?.[0]!==a||repeat?.[2]!==passes||volta!==(firstEnding??null))){
    const ranges=(next.repeats||[]).filter(r=>r[1]!==bar)
    if(repeat&&next.endings){
     for(let i=repeat[0];i<=bar;i++)delete next.endings[i]
     if(next.endings[bar+1]===2)delete next.endings[bar+1]
    }
    if(enabled.checked){
     if(ranges.some(([left,right])=>a<=right&&bar>=left))throw Error('Choose a range outside existing repeats.')
     ranges.push([a,bar,passes])
     if(volta!=null){
      next.endings??={}
      next.endings[volta]=1;next.endings[bar+1]=2
     }
    }
    if(ranges.reduce((n,[x,y,k])=>n+(y-x+1)*(k-1),measures(song))>4096)throw Error('Too many repeated bars.')
    next.repeats=ranges.sort((a,b)=>a[0]-b[0])
   }
   rememberScore();clearLoop();clearSelection();clip=null
   library.songs[library.active]=song=next
   modal.close();save();plan=null;cursor=sectionStep(bar);elapsedStep=firstPass(cursor);edited=false
   draw();showCursor(cursor,true)
  }catch(error){$('#err').textContent=error.message}
 }
}
