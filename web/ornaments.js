// Natural harmonics sound relative to the open string. The other types
// add a partial above a fretted pitch. Keep the written fret unchanged.
const harmonicNames=['','Natural','Artificial','Pinch','Tapped','Semi','Feedback']
const harmonicShort=['','N.H.','A.H.','P.H.','T.H.','S.H.','Fdb.']
const nodes={3:31,4:28,5:24,6:34,7:19,8:36,9:28,10:34,12:12,15:34,16:28,17:36,19:19,22:36,24:24}
function soundingFret(fret,h){
 if(!h)return fret
 return h.type===1?(nodes[fret]??h.pitch):fret+h.pitch
}
function editOrnament(key){
 const {b,c,s,fx}=selection,fret=activeTrack().bars[b]?.[s]?.[c]
 const back=()=>openPad(b,s,c,pad.dataset.upper==='yes',selection)
 if(key==='back'){back();return}
 if(key==='harmonic'||key==='grace'){
  const grace=key==='grace',current=fx[key]
  const option=(n,name,value)=>'<option value="'+n+'" '+(n===value?'selected':'')+'>'+name+'</option>'
  const field=grace?
   '<label>Grace fret<select id="graceFret">'+Array.from({length:37},(_,i)=>option(i,i,current?.fret??Math.max(0,(fret??2)-2))).join('')+'</select></label>'+
   '<p>A short note at the start of the beat leads into the main fret.</p>':
   '<label>Type<select id="harmonicType">'+harmonicNames.slice(1,6).map((name,i)=>option(i+1,name,current?.type??(fret==null||nodes[fret]?1:3))).join('')+'</select></label>'+
   '<label id="partialRow">Partial<select id="partial">'+[12,7,5].map(i=>option(i,"+"+nodes[i]+" semitones",current?.value??12)).join('')+'</select></label>'+
   '<p id="nodeHint">For a natural harmonic, use a touch point such as fret 5, 7 or 12.</p>'
  pad.innerHTML='<div class="repeatPanel ornament" data-ornament="'+key+'"><div class="row"><strong>'+(grace?'Grace note':'Harmonic')+'</strong><button data-key="back">Back</button></div>'+field+
   '<div class="row">'+(current?'<button data-key="removeOrnament">Remove</button>':'')+'<button class="primary" data-key="applyOrnament">Apply</button></div></div>'
  if(!grace){
   const type=$('#harmonicType')
   type.onchange=()=>{
    $('#partialRow').hidden=+type.value===1
    $('#nodeHint').hidden=+type.value!==1
   }
   type.onchange()
  }
  for(const field of pad.querySelectorAll('select'))field.addEventListener('change',()=>editOrnament('preview'))
  editOrnament('preview')
  pad.scrollTop=0;return
 }
 const kind=pad.querySelector('.ornament').dataset.ornament
 const draft={...fx}
 if(key==='removeOrnament')delete draft[kind]
 else if(kind==='grace')draft.grace={fret:+$('#graceFret').value}
 else{
  const type=+$('#harmonicType').value,value=type===1?fret:+$('#partial').value
  if(type===1&&fret!=null&&!nodes[fret]){if(key!=='preview')message('Use a natural harmonic fret, such as 5, 7 or 12.');return}
  draft.harmonic={type,value,pitch:nodes[value]}
 }
 if(key==='preview')return previewEdit(selection,draft)
 selection.fx=draft
 if(fret==null)back()
 else place(fret)
}
