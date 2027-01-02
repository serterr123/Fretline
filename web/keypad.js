// The same draft stays active while changing pages. Only a fret or an
// applied edit commits it. Keep the page buttons in a fixed position.
let padPage='frets'
// Match the eight levels used by the Guitar Pro reader and writer.
const dynamicNames=['ppp','pp','p','mp','mf','f','ff','fff']
const dynamicVelocity=i=>25+12*i
function velocityRow(track,id,fx){
 const imported=track.dynamics?.[id]?.[1]
 const value=fx.velocity??imported
 const level=value==null?-1:Math.max(0,Math.min(7,Math.round((value-25)/12)))
 return '<div class="velocityTitle"><b>Dynamics'+(value==null?'':' · '+value)+'</b><button data-key="velReset" '+(fx.velocity==null?'disabled':'')+'>'+(imported==null?'Default':'Original')+'</button></div>'+
  '<div class="velocities" role="group" aria-label="Note dynamics">'+dynamicNames.map((name,i)=>
   '<button data-key="vel'+i+'" aria-pressed="'+(i===level)+'">'+name+'</button>').join('')+'</div>'
}
function notePages(track,b,s,c,slot,cur,fx,pm,upper){
 const choice=(key,label,on)=>'<button data-key="'+key+'" aria-pressed="'+!!on+'">'+label+'</button>'
 const group=items=>'<div class="techniques">'+items.join('')+'</div>'
 const start=upper?12:0
 let keys='<div class="keys">'
 for(let i=start;i<=start+12;i++)keys+='<button class="'+(cur===i?'pressed':'')+'" data-key="'+i+'">'+i+'</button>'
 keys+='<button class="alt" data-key="more">'+(upper?'0–12':'12–24')+'</button><button class="alt" aria-label="Clear fret" data-key="erase">'+icon('erase')+'</button></div>'
 const dynamics=velocityRow(selection?track:{},selection?noteId(b,c,s):0,fx)+group(['accent','ghost'].map(k=>choice(k,techniques[k],fx[k])))+
  group(['fadeIn','fadeOut'].map(k=>choice(k,techniques[k],fx[k])))
 let timing='<div class="padOptions lengths" role="group" aria-label="Note length"><b>Length</b>'+lengths.map(n=>choice('len'+n,lengthLabel(n),n===(fx.len||0))).join('')+'</div>'
 let advanced=''
 if(slot.whole)advanced+='<div class="padOptions" role="group" aria-label="Beat subdivision"><b>Grid</b>'+[2,3,4,8].map((n,i)=>choice('beat'+n,['8ths','Triplet','16ths','32nds'][i],slot.count===n)).join('')+'</div>'
 const rhythm=group([choice('dotted','Dotted',fx.dotted),choice('tie','Tie',fx.tied),choice('rest',selection&&restAt(track,b,slot.at)?'Clear rest':'Rest')])
 advanced+=group([choice('fill','Fill rests'),choice('grace','Grace note',fx.grace)])
 const hands=group([
  ...['H','P','T'].map(k=>choice(k,techniques[k],fx.kind===k)),choice('palm','Palm mute',pm),
  choice('slide','Slide',fx.toNext||fx.slide!=null||fx.slideIn),choice('harmonic','Harmonic',fx.harmonic),
  choice('ring',techniques.ring,fx.ring),
  choice('bend','Bend',fx.bend),
  choice('trill',fx.repeat==='trill'?'Trill · '+trillRates[fx.rate]:'Trill',fx.repeat==='trill'),
  choice('tremolo','Tremolo',fx.repeat==='tremolo'||fx.arm),
  choice('vibrato','Light vibrato',fx.vibrato&&fx.vibrato!=='wide'),choice('wide','Hard vibrato',fx.vibrato==='wide'),
  choice('arm','Tremolo bar',fx.arm),choice('short','Staccato',fx.short),choice('dead','Dead note',fx.dead),
  '<button data-key="range" '+(cur==null?'disabled':'')+'>PM range</button>'])
 const pages={frets:['Frets','<div>'+keys+timing+'</div><div>'+rhythm+advanced+'</div>'],hands:['Techniques',hands],dynamics:['Dynamics',dynamics]}
 pad.innerHTML='<div class="padTabs" role="tablist" aria-label="Note tools">'+Object.entries(pages).map(([id,[label]])=>
  '<button role="tab" id="padTab-'+id+'" aria-controls="panel-'+id+'" data-page="'+id+'">'+label+'</button>').join('')+'</div>'+
  Object.entries(pages).map(([id,[,contents]])=>'<div role="tabpanel" data-panel="'+id+'" id="panel-'+id+'" aria-labelledby="padTab-'+id+'">'+contents+'</div>').join('')
 if(!selection)for(const button of pad.querySelectorAll('[data-key]:not([data-key=more])'))button.disabled=true
 choosePage(padPage)
}
function choosePage(page){
 padPage=page
 for(const button of pad.querySelectorAll('[data-page]')){
  button.setAttribute('aria-selected',button.dataset.page===page)
 }
 for(const panel of pad.querySelectorAll('[data-panel]'))panel.hidden=panel.dataset.panel!==page
 pad.scrollTop=0
}
// Keep the editor mounted while browsing. No draft or audition until a cell is tapped.
function idlePad(upper=false){
 const track=activeTrack()
 pad.hidden=false
 pad.dataset.upper=upper?'yes':'no'
 $('#editTarget').textContent=track.events?'': 'Tap a fret'
 if(track.events){
  pad.innerHTML='<p class="eventHint">Select a tablature track to edit frets.</p>'
  return
 }
 notePages(track,0,0,0,{whole:true,count:song.div||2},null,{},false,upper)
}
function keepPadVisible(){
 if(!editing||!selection)return
 const cell=score.querySelector('.chosen')
 if(!cell)return
 const a=cell.getBoundingClientRect()
 const top=$('.player').getBoundingClientRect().bottom+4
 const bottom=$('#mixer').getBoundingClientRect().top-6
 const dy=a.bottom>bottom?a.bottom-bottom:a.top<top?a.top-top:0
 if(Math.abs(dy)>.6)window.scrollBy({top:dy,behavior:'instant'})
}
