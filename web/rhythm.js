// The transport stays on the imported time grid. A track can subdivide one
// quarter-note beat without shifting later notes or the other instruments.
function noteId(b,c,s,n=rows()){
 const w=gridWidth()
 // Reserve a separate range for 32nds so existing 0.3.6 keys still work.
 if(c>=3*w)return 'x'+b+'-'+c+'-'+s
 return c<w?(b*w+c)*n+s:-1-((b*2*w+c-w)*n+s)
}
function beatSlots(track,b){
 const w=gridWidth(),base=song.div||2,slots=[]
 for(let c=0;c<w;){
  const step=b*w+c
  const size=Math.min(w-c,base-step%base)
  const whole=size===base
  const count=whole?(track.grids?.[step]||base):size
  for(let j=0;j<count;j++){
   const col=j<size?c+j:j<size+2?w+c*2+j-size:3*w+2*c+j-size-2
   slots.push({c:col,at:c+j*size/count,span:size/count,step,j,count,whole})
  }
  c+=size
 }
 // At phone widths, give every fret an equal target in dense, mixed beats.
 const dense=slots.some(x=>w/x.span>12)
 slots.forEach((slot,i)=>{
  slot.left=dense?i*w/slots.length:slot.at
  slot.width=dense?w/slots.length:slot.span
 })
 return slots
}
function changeBeat(count){
 const {b,c,s}=selection,track=activeTrack(),slots=beatSlots(track,b)
 const chosen=slots.find(slot=>slot.c===c)
 if(!chosen.whole||count===chosen.count)return
 const group=slots.filter(slot=>slot.step===chosen.step)
 const bar=track.bars[b]
 const occupied=group.filter(slot=>bar?.some(row=>row[slot.c]!=null))
 if(occupied.length>count){message('Clear a note column before reducing the beat.');return}
 // Keep the downbeat fixed and preserve straight eighths when switching to sixteenths.
 const map=new Map()
 let last=-1
 occupied.forEach((slot,k)=>{
  const target=Math.min(count-occupied.length+k,Math.max(last+1,Math.floor(slot.j*count/group.length)))
  map.set(slot.j,target);last=target
 })
 remember()
 const saved=[]
 for(const slot of group)for(let r=0;r<rows();r++){
  const fret=bar?.[r][slot.c]
  if(fret==null)continue
  const id=noteId(b,slot.c,r)
  saved.push({r,fret,j:map.get(slot.j),dyn:track.dynamics?.[id],pm:track.palm?.[id],fx:track.fx?.[id]})
  bar[r][slot.c]=null
  for(const field of ['dynamics','palm','fx'])if(track[field])delete track[field][id]
 }
 if(count===(song.div||2))delete track.grids[chosen.step]
 else (track.grids??={})[chosen.step]=count
 const next=beatSlots(track,b).filter(slot=>slot.step===chosen.step)
 for(const {r,fret,j,dyn,pm,fx} of saved){
  const col=next[j].c,id=noteId(b,col,r)
  bar[r][col]=fret
  if(dyn)track.dynamics[id]=dyn.slice(0,2)
  if(pm)track.palm[id]=pm
  if(fx)track.fx[id]=fx
 }
 const index=map.get(chosen.j)??Math.floor(chosen.j*count/group.length)
 const draft=selection,upper=pad.dataset.upper==='yes'
 closePad();save();draw(false)
 openPad(b,s,next[index].c,upper,bar?.[s][next[index].c]==null?draft:null)
}
const techniques={H:'Hammer-on',P:'Pull-off',T:'Tapping',short:'Staccato',accent:'Accent',vibrato:'Vibrato',dead:'Dead note',ghost:'Ghost',ring:'Let ring',dotted:'Dotted'}
const lengths=[0,1,2,4,8,16,32]
const lengthLabel=n=>n===0?'Auto':n===1?'1/1':'1/'+n
function fxLabel(fx){
 if(!fx)return ''
 return [fx.bend&&'Bend',fx.slide!=null&&'Slide',fx.repeat==='trill'&&'Trill to fret '+fx.target,fx.repeat==='tremolo'&&'Tremolo picking',
  fx.repeat&&'1/'+fx.rate,fx.vibrato&&'Vibrato',fx.dead&&'Dead note',fx.ghost&&'Ghost note',fx.ring&&'Let ring',fx.dotted&&'Dotted',techniques[fx.kind],fx.short&&'Staccato',fx.accent&&'Accent',fx.len&&lengthLabel(fx.len)].filter(Boolean).join(', ')
}
function noteMark(fx){
 if(!fx)return ''
 const label=fx.repeat==='trill'?'tr'+fx.target:fx.repeat==='tremolo'?'TP':fx.kind||''
 const text=label+(fx.bend?'B':'')+(fx.slide==null?'':fx.slide<0?'↘':'↗')+(fx.vibrato?'~':'')+(fx.ring?'⌒':'')+(fx.short?'•':'')+(fx.accent?'>':'')
 return text?'<i class="articulation" aria-hidden="true">'+text+'</i>':''
}
function rhythmLane(track,b,slots,bar){
 if(!bar)return ''
 let html=''
 for(const slot of slots){
  const {c,left:at,count,j,whole,width:span}=slot
  const pos='left:'+100*at/gridWidth()+'%;'
  if(whole&&j===0&&count===3)
   html+='<b class="triplet" style="'+pos+'width:'+100*span*count/gridWidth()+'%">3</b>'
  const labels=new Set()
  if(track.fx)for(let s=0;s<bar.length;s++){
   const fx=track.fx[noteId(b,c,s)]
   if(fx?.len)labels.add(lengthLabel(fx.len)+(fx.dotted?'·':''))
   else if(fx?.dotted)labels.add('·')
  }
  if(labels.size)html+='<em style="'+pos+'width:'+100*span/gridWidth()+'%">'+(labels.size>1?'mix':[...labels][0])+'</em>'
 }
 return html?'<div class="rhythmLane">'+html+'</div>':''
}
function repeatPanel(type){
 const {fx,b,c,s}=selection
 const trill=type==='trill',current=fx.repeat===type
 const fret=activeTrack().bars[b]?.[s][c]
 const options=trill?[16,32,64]:[8,16,32,64]
 const rate=current?fx.rate:trill?32:16
 const target=current?fx.target:fret==null?'auto':Math.min(36,fret+2)
 const choices=options.map(n=>'<button data-key="rate'+n+'" aria-pressed="'+(n===rate)+'">1/'+n+'</button>').join('')
 const frets=Array.from({length:37},(_,i)=>'<option value="'+i+'" '+(target===i?'selected':'')+' '+(fret===i?'disabled':'')+'>'+i+'</option>').join('')
 const field=trill?'<label>Second fret<select id="trillTarget">'+(fret==null?'<option value="auto">Two frets up</option>':'')+frets+'</select></label>':''
 const html='<div class="row"><strong>'+(trill?'Trill':'Tremolo picking')+'</strong><button data-key="back">Back</button></div>'+
  '<p>'+(trill?'Alternate between the written fret and a second fret.':'Pick the same note repeatedly.')+' Set Length for a longer passage.</p>'+field+
  '<b>Speed</b><div class="rates">'+choices+'</div><div class="row">'+
  (fx.repeat?'<button data-key="clearRepeat">Remove</button>':'')+'<button class="primary" data-key="applyRepeat">Apply</button></div>'
 pad.innerHTML='<div class="repeatPanel" data-repeat="'+type+'">'+html+'</div>'
 pad.scrollTop=0
}
function editRepeat(key){
 const {s,b,c,fx}=selection
 const cur=activeTrack().bars[b]?.[s][c]
 const back=()=>openPad(b,s,c,pad.dataset.upper==='yes',selection)
 if(key==='trill'||key==='tremolo'){repeatPanel(key);return}
 if(key==='back'){back();return}
 if(key.startsWith('rate')){
  for(const button of pad.querySelectorAll('.rates button'))button.setAttribute('aria-pressed',button.dataset.key===key)
  return
 }
 delete fx.repeat;delete fx.rate;delete fx.target;delete fx.alternate
 if(key==='applyRepeat'){
  fx.repeat=pad.querySelector('.repeatPanel').dataset.repeat
  fx.rate=+pad.querySelector('.rates [aria-pressed=true]').dataset.key.slice(4)
  if(fx.repeat==='trill'){
   const target=$('#trillTarget').value
   fx.target=target==='auto'?null:Number(target)
  }
 }
 if(cur!=null)place(cur)
 else back()
}
