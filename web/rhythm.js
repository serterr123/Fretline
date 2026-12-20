// The transport stays on the imported time grid. A track can subdivide one
// quarter-note beat without shifting later notes or the other instruments.
function noteId(b,c,s,n=rows()){
 const w=gridWidth()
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
   const col=j<size?c+j:w+c*2+j-size
   slots.push({c:col,at:c+j*size/count,span:size/count,step,j,count,whole})
  }
  c+=size
 }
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
  if(dyn)track.dynamics[id]=dyn
  if(pm)track.palm[id]=pm
  if(fx)track.fx[id]=fx
 }
 const index=map.get(chosen.j)??Math.floor(chosen.j*count/group.length)
 const draft=selection,upper=pad.dataset.upper==='yes'
 closePad();save();draw(false)
 openPad(b,s,next[index].c,upper,bar?.[s][next[index].c]==null?draft:null)
}
const techniques={H:'Hammer-on',P:'Pull-off',T:'Tapping',short:'Staccato',accent:'Accent'}
const lengths=[0,1,2,4,8,16]
const lengthLabel=n=>n===0?'Auto':n===1?'Whole':'1/'+n
function fxLabel(fx){
 if(!fx)return ''
 return [techniques[fx.kind],fx.short&&'Staccato',fx.accent&&'Accent',fx.len&&lengthLabel(fx.len)].filter(Boolean).join(', ')
}
function noteMark(fx){
 if(!fx)return ''
 const text=(fx.kind||'')+(fx.short?'•':'')+(fx.accent?'>':'')
 return text?'<i class="articulation" aria-hidden="true">'+text+'</i>':''
}
function rhythmLane(track,b,slots,bar){
 if(!bar)return ''
 let html=''
 for(const slot of slots){
  const {c,at,count,j,whole,span}=slot
  const pos='left:'+100*at/gridWidth()+'%;'
  if(whole&&j===0&&count===3)
   html+='<b class="triplet" style="'+pos+'width:'+100*span*count/gridWidth()+'%">3</b>'
  const labels=new Set()
  if(track.fx)for(let s=0;s<bar.length;s++){
   const len=track.fx[noteId(b,c,s)]?.len
   if(len)labels.add(len)
  }
  if(labels.size)html+='<em style="'+pos+'width:'+100*span/gridWidth()+'%">'+(labels.size>1?'mixed':lengthLabel([...labels][0]))+'</em>'
 }
 return html?'<div class="rhythmLane">'+html+'</div>':''
}
