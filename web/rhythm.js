// The transport stays on the imported time grid. A track can subdivide one
// quarter-note beat without shifting later notes or the other instruments.
function noteId(b,c,s,n=rows()){
 return slotId(blockStart(b),gridWidth(b),b,c,s,n)
}
function slotId(start,w,b,c,s,n){
 // Reserve a separate range for 32nds so existing 0.3.6 keys still work.
 if(c>=3*w)return 'x'+b+'-'+c+'-'+s
 return c<w?(start+c)*n+s:-1-((start*2+c-w)*n+s)
}
function beatSlots(track,b){
 const w=gridWidth(b),base=song.div||2,slots=[]
 for(let c=0;c<w;){
  const step=blockStart(b)+c
  const size=Math.min(w-c,base-(song.layout?c:step)%base)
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
// Carry rhythm choices only within the current part. A repeated beat is
// proposed on a blank downbeat and committed with the fret, never on tap.
const entryDefaults=new WeakMap()
function entryFor(track){
 if(!entryDefaults.has(track))entryDefaults.set(track,{})
 return entryDefaults.get(track)
}
function suggestedBeat(track,b,slot){
 const count=entryFor(track).count
 if(!count||!slot.whole||slot.j||slot.count===count||track.grids?.[slot.step])return
 const group=printedSlots[b].filter(x=>x.step===slot.step)
 if(group.some(x=>track.bars[b]?.some(row=>row[x.c]!=null)||x.continuations||restAt(track,b,x.at)))return
 return count
}
function changeBeat(count){
 const {b,c,s}=selection,track=activeTrack(),slots=beatSlots(track,b)
 const chosen=slots.find(slot=>slot.c===c)
 if(!chosen.whole)return
 if(count===chosen.count){
  entryFor(track).count=count
  if(selection.proposed){
   selection.proposed=null
   openPad(b,s,c,pad.dataset.upper==='yes',selection)
  }
  return
 }
 const group=slots.filter(slot=>slot.step===chosen.step)
 const bar=track.bars[b]
 const occupied=group.filter(slot=>bar?.some(row=>row[slot.c]!=null))
 if(occupied.length>count){message('Clear a note column before reducing the beat.');return}
 entryFor(track).count=count
 selection.proposed=null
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
const techniques={H:'Hammer-on',P:'Pull-off',T:'Tapping',short:'Staccato',accent:'Accent',fadeIn:'Fade in',fadeOut:'Fade out',vibrato:'Vibrato',dead:'Dead note',ghost:'Ghost',ring:'Let ring',dotted:'Dotted'}
const lengths=[0,1,2,4,8,16,32]
const lengthLabel=n=>n===0?'Auto':n===1?'1/1':'1/'+n
const bendHeights={50:'¼',100:'½',200:'Full',300:'1½',400:'2'}
const bendPeak=points=>points.reduce((highest,p)=>Math.max(highest,p[1]),0)
function slideLabel(fx,fret){
 if(fx.slide==null)return fx.toNext?'Slide to next fret':''
 if(fx.toNext)return (fx.legato?'Legato slide':'Shift slide')+' to fret '+(fret+fx.slide)
 return 'Slide '+(fx.slide<0?'down':'up')+' '+Math.abs(fx.slide)+' frets'
}
function fxLabel(fx,fret){
 if(!fx)return ''
 return [fx.velocity&&dynamicNames[(fx.velocity-25)/12],fx.harmonic&&harmonicNames[fx.harmonic.type]+' harmonic',fx.grace&&'Grace fret '+fx.grace.fret,fx.tied&&'Tied',fx.arm&&'Tremolo bar',fx.bend&&'Bend '+bendPeak(fx.bend)+' cents',fx.slideIn&&(fx.slideIn<0?'Slide in from below':'Slide in from above'),slideLabel(fx,fret),
  fx.repeat==='trill'&&'Trill to fret '+fx.target,fx.repeat==='tremolo'&&'Tremolo picking',
  fx.repeat&&'1/'+fx.rate,fx.vibrato&&(fx.vibrato==='wide'?'Hard vibrato':'Light vibrato'),fx.dead&&'Dead note',fx.ghost&&'Ghost note',fx.ring&&'Let ring',fx.dotted&&'Dotted',techniques[fx.kind],fx.short&&'Staccato',fx.accent&&'Accent',fx.fadeIn&&'Fade in',fx.fadeOut&&'Fade out',fx.len&&lengthLabel(fx.len)].filter(Boolean).join(', ')
}
// Only the strings with a pitch arrow need extra clearance. All bars on
// the same line share these row sizes, including the tuning at the left.
function techniqueRoom(fx,fret){
 // Estimate the space used by the single shared articulation line.
 let marks=fx.vibrato?25:0
 if(fx.velocity)marks+=24
 if(fx.repeat)marks+=fx.repeat==='trill'?21:15
 else if(fx.kind)marks+=9
 if(fx.harmonic)marks+=23
 if(fx.slideIn)marks+=14
 if(fx.toNext||fx.slide!=null)marks+=fx.toNext?25:12
 if(fx.short)marks+=6
 if(fx.accent)marks+=9
 if(fx.fadeIn||fx.fadeOut)marks+=20
 const wide=fx.ghost||fret>=10
 const space=(fx.ghost?29:wide?26:18)+(fx.grace?25:0)+(fx.slideIn||fx.toNext||fx.slide!=null?17:0)
 return Math.max(space,marks+6,fx.kind?30:0)
}
function pitchRows(track,first,count,weights){
 const style=' style="--measures:'+weights+';'
 if(track.events||!track.fx)return style+'"'
 const marked=new Set(),belowTie=new Set(),stacked=new Set()
 let decorated=false
 for(let b=first;b<first+count&&b<track.bars.length;b++){
  const bar=track.bars[b]
  for(const {c,arcs,connections} of printedSlots[b])for(let s=0;s<bar.length;s++){
   // A tie curves below the fret, into the gap above the next string.
   if(arcs?.[s]&&s+1<bar.length)belowTie.add(s+1)
   const fx=track.fx[noteId(b,c,s)]
   if(connections?.[s]?.slur){
    decorated=true
    marked.add(s)
    if(fx&&(fx.velocity||fx.harmonic||fx.repeat||fx.vibrato||fx.short||fx.accent||fx.fadeIn||fx.fadeOut||fx.kind==='T'))stacked.add(s)
   }
   if(!fx)continue
   if(fx.velocity||fx.grace||fx.harmonic||fx.tied||fx.repeat||fx.kind||fx.slideIn||fx.slide!=null||fx.toNext||
      fx.vibrato||fx.short||fx.accent||fx.fadeIn||fx.fadeOut){decorated=true;marked.add(s)}
  }
 }
 const attrs=decorated?'" data-decorated':'"'
 if(!marked.size&&!belowTie.size)return style+attrs
 const extra=s=>(marked.has(s)?' + var(--markGap,0px)':'')+(belowTie.has(s)?' + var(--tieGap,0px)':'')+(stacked.has(s)?' + 13px':'')
 const heights=Array.from({length:rows()},(_,s)=>'calc(var(--height)'+extra(s)+')')
 return style+'--marked:'+marked.size+';--rowSizes:'+heights.join(' ')+';--firstRise:calc(0px'+extra(0)+')'+attrs
}
// Keep pitch reversals, skip redundant points and show the held part of a
// pre-bend with a dashed line. Playback still uses the complete source curve.
function pitchMark(curve,row,slots,j){
 const levels=[]
 for(const [,value] of curve){
  const prev=levels.at(-1),before=levels.at(-2)
  if(value===prev)continue
  if((prev-before)*(value-prev)>0)levels.pop()
  levels.push(value)
 }
 const high=Math.max(0,...levels),low=Math.min(0,...levels)
 if(high===low)return ''
 const start=levels[0]!==0
 const moves=Math.max(1,levels.length-1)
 const y=v=>3+22*(high-v)/(high-low)
 const x=i=>start?10+82*i/moves:3+89*i/moves
 let path='',tips=''
 function tip(at,v,up){
  tips+='<b class="pitchTip '+(up?'up':'down')+'" style="left:'+at+'%;top:'+y(v)/28*100+'%"></b>'
 }
 if(start){
  path+='M10 '+y(0)+'V'+y(levels[0])
  tip(10,levels[0],levels[0]>0)
 }
 const hold=levels.length===1?'<path d="M10 '+y(levels[0])+'H92" vector-effect="non-scaling-stroke" stroke-dasharray="3 2"/>':''
 for(let i=1;i<levels.length;i++){
  const from=y(levels[i-1]),to=y(levels[i])
  const a=x(i-1),b=x(i)
  path+='M'+a+' '+from+'C'+(a+(b-a)*.64)+' '+from+' '+b+' '+from+' '+b+' '+to
  tip(b,levels[i],to<from)
 }
 const amount=Math.max(high,-low)
 const label=(low<0&&-low>high?'&minus;':'')+(amount===200?'full':bendHeights[amount]||+(amount/200).toFixed(2))
 const peak=levels.indexOf(high>=-low?high:low)
 // Stretch into empty columns only. Dense or final notes keep the whole
 // symbol directly above their own number, clear of the next fret and bar.
 let end=j+1
 while(end<slots.length&&row[slots[end].c]==null&&end<j+3)end++
 const width=(slots[end-1].left+slots[end-1].width-slots[j].left)/slots[j].width
 const compact=end===j+1
 const style=compact?(j===slots.length-1?'left:12%':''):'width:clamp(12px,calc('+(width-.5)*100+'% - 16px),48px)'
 return '<i class="pitchMark'+(compact?' compact':'')+'" style="'+style+'" aria-hidden="true">'+
  '<svg viewBox="0 0 100 28" preserveAspectRatio="none"><path d="'+path+'" vector-effect="non-scaling-stroke"/>'+hold+'</svg>'+
  tips+'<strong style="left:'+x(peak)+'%">'+label+'</strong></i>'
}
function vibratoMark(depth){
 if(!depth)return ''
 const wide=depth==='wide'
 const wave=wide?'M0 5 Q3 -3 6 5 T12 5 T18 5 T24 5':'M0 5 Q2 1 4 5 T8 5 T12 5 T16 5 T20 5 T24 5'
 return '<svg class="wave'+(wide?' wideWave':'')+'" viewBox="0 0 24 10"><path d="'+wave+'"/></svg>'
}
function tremoloMark(rate){
 const lines=Math.log2(rate)-2
 return '<svg class="strokes" viewBox="0 0 14 12">'+Array.from({length:lines},(_,i)=>
  '<path d="M2 '+(12-lines*1.25+i*2.5)+'l10 -4"/>').join('')+'</svg>'
}
// Connect consecutive notes on each string within the same printed grid.
// Outside that grid the standalone technique label stays with the fret.
function prepareLegato(track,{bar,b,group}){
 if(!bar||!track.fx)return
 for(let s=0;s<bar.length;s++){
  let prior
  for(const slot of group){
   const fret=bar[s][slot.c]
   if(fret==null)continue
   const fx=track.fx[noteId(b,slot.c,s)]
   if(prior){
    const from=prior.slot,slide=prior.fx?.toNext&&prior.fret!==fret
    const hp=fx?.kind==='H'||fx?.kind==='P'
    const gap=slot.left+slot.width/2-from.left-from.width/2
    const link=q=>((q.connections??={})[s]??={})
    if(slide)link(from).next={width:100*gap/from.width+'%',fret}
    if(hp)link(slot).previous={width:100*gap/slot.width+'%'}
    if(hp||slide&&prior.fx.legato){
     link(from).slur=true
     link(slot).slur=true
     if(slide&&!hp)link(from).slideSlur=true
    }
   }
   prior={slot,fx,fret}
  }
 }
}
function noteMark(fx,fret,row,slots,j,connection){
 if(!fx)return ''
 const {previous,next,slideSlur}=connection||{}
 const pitch=fx.bend||fx.arm
 let links=''
 function slur(width,side,letter){
  return '<i class="legato '+side+'" aria-hidden="true" style="width:'+width+'">'+
   '<svg viewBox="0 0 100 12" preserveAspectRatio="none"><path d="M0 12 Q50 -7 100 12 Q50 -2 0 12"/></svg>'+
   (letter?'<b>'+letter+'</b>':'')+'</i>'
 }
 if(previous)links+=slur(previous.width,'incoming',fx.kind)
 if(next&&fx.slide){
  const start=fret>=10?14:10,end=next.fret>=10?14:10
  links+='<svg aria-hidden="true" class="slideLink" style="left:calc(50% + '+start+'px);width:max(5px,calc('+next.width+' - '+(start+end)+'px))" viewBox="0 0 100 12" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="'+(fx.slide>0?'M1 11L99 1':'M1 1L99 11')+'"/></svg>'
  if(slideSlur)links+=slur(next.width,'outgoing','')
 }
 const label=fx.repeat==='trill'?'tr'+fx.target:fx.repeat==='tremolo'?tremoloMark(fx.rate):previous?'':fx.kind||''
 const fallback=fx.toNext&&!next?(fx.slide==null?'&#8605;':(fx.slide===0?'&rarr;':fx.slide<0?'&#8600;':'&#8599;')+(fret+fx.slide)):''
 const fade=fx.fadeIn||fx.fadeOut?'<svg class="fadeMark" viewBox="0 0 24 10"><path d="'+
  (fx.fadeIn&&fx.fadeOut?'M1 5L11 1M1 5L11 9M13 1L23 5L13 9':fx.fadeIn?'M23 1L1 5L23 9':'M1 1L23 5L1 9')+'"/></svg>':''
 const parts=[fade,fx.harmonic&&harmonicShort[fx.harmonic.type],label,fx.bend&&fx.arm&&'TB',fallback,
  vibratoMark(fx.vibrato),fx.short&&'&bull;',fx.accent&&'&gt;']
 const dynamic=fx.velocity?dynamicNames[(fx.velocity-25)/12]:''
 if(dynamic)parts.push('<em>'+dynamic+'</em>')
 const text=parts.filter(Boolean).join('')
 const mark=text?'<i class="articulation" aria-hidden="true">'+text+'</i>':''
 const slash=(from,up)=>'<i aria-hidden="true" style="--inset:'+(fret>=10?14:9)+'px" class="glide '+(from?'from':'to')+(up?' up':' down')+'"></i>'
 const grace=fx.grace?'<i class="grace" aria-hidden="true">'+fx.grace.fret+'</i>':''
 return grace+mark+links+(pitch?pitchMark(pitch,row,slots,j):'')+(fx.slideIn?slash(true,fx.slideIn<0):'')+(fx.slide&&!fx.toNext?slash(false,fx.slide>0):'')
}
const trillRates={16:'16th',32:'32nd',64:'64th'}
function repeatPanel(type){
 const {fx,b,c,s}=selection
 const trill=type==='trill',current=fx.repeat===type
 const fret=activeTrack().bars[b]?.[s][c]
 const options=trill?Object.keys(trillRates).map(Number):[8,16,32,64]
 const rate=current&&options.includes(fx.rate)?fx.rate:trill?32:16
 const target=current?fx.target:fret==null?'auto':Math.min(36,fret+2)
 const choices=options.map(n=>{
  const label=trill?trillRates[n]+'<small>'+n/4+' notes</small>':'1/'+n
  return '<button data-key="rate'+n+'" aria-pressed="'+(n===rate)+'">'+label+'</button>'
 }).join('')
 const preview=trill&&fret!=null?'<button data-key="previewTrill">'+icon('play')+'Preview</button>':''
 const frets=Array.from({length:37},(_,i)=>'<option value="'+i+'" '+(target===i?'selected':'')+' '+(fret===i?'disabled':'')+'>'+i+'</option>').join('')
 const field=trill?'<label>Second fret<select id="trillTarget">'+(fret==null?'<option value="auto">Two frets up</option>':'')+frets+'</select></label>':''
 const html='<div class="row"><strong>'+(trill?'Trill':'Tremolo picking')+'</strong><button data-key="back">Back</button></div>'+
  (trill?'':'<p>Pick the same note repeatedly. Set Length for a longer passage.</p>')+field+
  '<div class="row"><b id="rateLabel">'+(trill?'Trill speed':'Speed')+'</b>'+preview+'</div>'+
  (trill?'<p>Notes per quarter note</p>':'')+
  '<div class="rates" role="group" aria-labelledby="rateLabel">'+choices+'</div><div class="row">'+
  (fx.repeat?'<button data-key="clearRepeat">Remove</button>':'')+'<button class="primary" data-key="applyRepeat">Apply</button></div>'
 const arm=trill?'':'<button data-key="arm" aria-pressed="'+!!fx.arm+'">Tremolo bar · Dip or dive</button>'
 pad.innerHTML='<div class="repeatPanel" data-repeat="'+type+'">'+html+arm+'</div>'
 pad.scrollTop=0
 if(trill)$('#trillTarget').onchange=previewRepeat
 previewRepeat()
}
function previewRepeat(){
 const repeat=pad.querySelector('.repeatPanel').dataset.repeat
 const rate=+pad.querySelector('.rates [aria-pressed=true]').dataset.key.slice(4)
 const fx={...selection.fx,repeat,rate}
 if(repeat==='trill')fx.target=+$('#trillTarget').value
 previewEdit(selection,fx,true)
}
function editRepeat(key){
 const {s,b,c,fx}=selection
 const cur=activeTrack().bars[b]?.[s][c]
 const back=()=>openPad(b,s,c,pad.dataset.upper==='yes',selection)
 if(key==='trill'||key==='tremolo'){repeatPanel(key);return}
 if(key==='back'){back();return}
 if(key.startsWith('rate')){
  for(const button of pad.querySelectorAll('.rates button'))button.setAttribute('aria-pressed',button.dataset.key===key)
  return previewRepeat()
 }
 if(key==='previewTrill')return previewRepeat()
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

const bendShapes={rise:'Bend',return:'Bend & release',pre:'Pre-bend',release:'Pre-bend & release'}
const armShapes={dip:'Dip & return',dive:'Dive',scoop:'Scoop',lift:'Lift & return'}
function bendCurve(shape,h){
 switch(shape){
  case 'dip':return [[0,0],[.5,-h],[1,0]]
  case 'dive':return [[0,0],[.15,0],[1,-h]]
  case 'scoop':return [[0,-h],[.5,0],[1,0]]
  case 'lift':return [[0,0],[.5,h],[1,0]]
  case 'return':return [[0,0],[.4,h],[.6,h],[1,0]]
  case 'pre':return [[0,h],[1,h]]
  case 'release':return [[0,h],[.35,h],[.9,0],[1,0]]
  default:return [[0,0],[.1,0],[.65,h],[1,h]]
 }
}
function pitchChoices(name,choices,selected){
 return '<div class="rates '+name+'">'+Object.entries(choices).map(([v,label])=>
  '<button data-key="'+v+'" aria-pressed="'+(v===String(selected))+'">'+label+'</button>').join('')+'</div>'
}
function pitchPanel(type){
 const {s,b,c,fx}=selection
 const track=activeTrack(),fret=track.bars[b]?.[s][c]
 const arm=type==='arm',curve=fx[type]
 const heading=arm?'Tremolo bar':type==='bend'?'String bend':'Slide'
 let body='<div class="row"><strong>'+heading+'</strong><button data-key="back">Back</button></div>'
 const active=type==='slide'?fx.slideIn||fx.slide!=null||fx.toNext:curve
 if(type!=='slide'){
  const shapes=arm?armShapes:bendShapes
  const peak=curve&&curve.reduce((v,p)=>Math.max(v,Math.abs(p[1])),0)
  const shape=curve&&Object.keys(shapes).find(k=>JSON.stringify(bendCurve(k,peak))===JSON.stringify(curve))
  const custom=curve&&(!shape||!bendHeights[peak])
  body+='<div id="bendGraph"></div><b>Shape</b>'+pitchChoices('shapes',custom?{...shapes,custom:'Original curve'}:shapes,custom?'custom':shape||Object.keys(shapes)[0])+
   '<b>Pitch in tones</b>'+pitchChoices('heights',bendHeights,bendHeights[peak]?peak:200)
 }else{
  const next=followingNote(track,b,c,s)
  const target=next?'fret '+next.fret:'next note'
  const out=fx.toNext?(fx.legato?'legato':'shift'):fx.slide!=null?(fx.slide<0?'down':'up'):fx.slideIn?'none':'shift'
  body+='<p>Shift picks the next note on this string. Legato glides into it without a fresh pick.</p>'+
   '<b>Slide in</b>'+pitchChoices('incoming',{off:'None',below:'From below',above:'From above'},fx.slideIn?(fx.slideIn<0?'below':'above'):'off')+
   '<b>Slide out</b>'+pitchChoices('outgoing',{shift:'Shift → '+target,legato:'Legato → '+target,up:'Out up ↗',down:'Out down ↘',none:'None'},out)
  if(!next)body+='<p>Enter the next fret on this string to complete a shift or legato slide.</p>'
 }
 pad.innerHTML='<div class="repeatPanel pitchPanel" data-type="'+type+'">'+body+'<div class="row">'+
  (active?'<button data-key="removePitch">Remove</button>':'')+'<button class="primary" data-key="applyPitch">Apply</button></div></div>'
 if(type!=='slide')drawBend()
 // A custom curve can add a row to the panel.
 pad.scrollTop=0
}
const pitchChoice=name=>pad.querySelector('.'+name+' [aria-pressed=true]').dataset.key
function selectedBend(){
 const shape=pitchChoice('shapes')
 return shape==='custom'?selection.fx[pad.querySelector('.pitchPanel').dataset.type]:bendCurve(shape,+pitchChoice('heights'))
}
function drawBend(){
 const curve=selectedBend(),peak=bendPeak(curve)
 const low=curve.reduce((v,p)=>Math.min(v,p[1]),0)
 const y=n=>58-50*(n-low)/Math.max(200,peak-low)
 const level=Math.abs(low)>peak?low:peak
 const points=curve.map(([at,n])=>[6+208*at,y(n)].join(',')).join(' ')
 $('#bendGraph').innerHTML='<svg viewBox="0 0 270 68" role="img" aria-label="Pitch curve, '+level+' cents">'+
  '<path d="M6 '+y(0)+'H215 M6 '+y(level)+'H215" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="4 4"/>'+
  '<polyline points="'+points+'" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>'+
  '<text x="225" y="'+(y(level)+5)+'" fill="currentColor">'+(level<0?'−':'')+(bendHeights[Math.abs(level)]||Math.abs(level)+'¢')+'</text></svg>'
}
function editPitch(key){
 if(key==='bend'||key==='slide'||key==='arm'){pitchPanel(key);previewEdit(selection,pitchDraft(key));return}
 const {s,b,c,fx}=selection
 const cur=activeTrack().bars[b]?.[s][c]
 const back=()=>openPad(b,s,c,pad.dataset.upper==='yes',selection)
 if(key==='back'){back();return}
 const type=pad.querySelector('.pitchPanel').dataset.type
 if(key!=='applyPitch'&&key!=='removePitch'){
  const option=pad.querySelector('[data-key="'+key+'"]')
  const select=btn=>{
   for(const el of btn.parentElement.children)el.setAttribute('aria-pressed',el===btn)
  }
  select(option)
  if(type!=='slide'){
   if(option.closest('.heights')&&pitchChoice('shapes')==='custom')select(pad.querySelector('.shapes button'))
   drawBend()
  }
  return previewEdit(selection,pitchDraft(type))
 }
 selection.fx=pitchDraft(type,key==='removePitch')
 if(cur!=null)place(cur)
 else back()
}
function pitchDraft(type,remove=false){
 const fx={...selection.fx}
 if(type!=='slide'){
  if(remove)delete fx[type]
  else fx[type]=selectedBend()
 }else{
  for(const field of ['slide','slideIn','toNext','legato'])delete fx[field]
  if(!remove){
   const incoming=pitchChoice('incoming'),out=pitchChoice('outgoing')
   if(incoming!=='off')fx.slideIn=incoming==='below'?-3:3
   if(out==='shift'||out==='legato'){
    fx.toNext=true
    if(out==='legato')fx.legato=true
   }else if(out!=='none')fx.slide=out==='up'?3:-3
  }
 }
 return fx
}
