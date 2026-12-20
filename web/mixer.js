const trackColors=['#6755e5','#008575','#d06419','#3474c3','#c34885','#648620','#a554cb','#2385a3']
const kitLabels={35:'Kick',36:'Kick',37:'Rim',38:'Sn',39:'Clap',40:'Sn',41:'Tom',42:'HH',43:'Tom',44:'HH',45:'Tom',46:'OH',47:'Tom',48:'Tom',49:'Cr',50:'Tom',51:'Ride',52:'Cr',53:'Bell',55:'Cr',57:'Cr',59:'Ride'}
function eventCells(track,b){
 let html=''
 for(let c=0;c<gridWidth();c++){
  const notes=track.events[b*gridWidth()+c]||[]
  const labels=notes.map(([p])=>track.percussion?(kitLabels[p]||'D'+p):
   ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][p%12]+(Math.floor(p/12)-1))
  html+='<button class="eventStep" data-col="'+c+'" aria-label="Step '+(c+1)+' '+labels.join(' ')+'">'+labels.map(l=>'<span>'+l+'</span>').join('')+'</button>'
 }
 return html
}
function activity(track){
 const hits=new Set()
 if(track.events){
  for(const slot of Object.keys(track.events))hits.add(Math.floor(slot/(gridWidth()*groups())))
 }else track.bars.forEach((bar,i)=>{
  if(bar.some(row=>row.some(v=>v!=null)))hits.add(Math.floor(i/groups()))
 })
 return Array.from({length:measures(song)},(_,i)=>'<i'+(hits.has(i)?' class="hit"':'')+'></i>').join('')
}
function mixHeight(){
 document.body.style.setProperty('--mixHeight',$('#mixer').offsetHeight+'px')
}
function expandMix(open){
 document.body.classList.toggle('mixOpen',open)
 $('#trackList').hidden=!open
 $('#toggleMix').setAttribute('aria-expanded',String(open))
 $('#clearMix').hidden=!open
 mixHeight()
}
function refreshMix(){
 const all=tracks(),solo=all.some(t=>t.solo)
 $('#focusName').textContent=song.tracks?activeTrack().name:song.trackName||'Guitar'
 for(const [i,row] of [...$('#trackList').children].entries()){
  const t=all[i],selected=t===activeTrack()
  row.classList.toggle('selected',selected)
  row.classList.toggle('quiet',!audible(t,solo))
  row.querySelector('.pickTrack').setAttribute('aria-pressed',String(selected))
  for(const key of ['mute','solo'])row.querySelector('.'+key).setAttribute('aria-pressed',String(!!t[key]))
  const volume=row.querySelector('input')
  volume.value=t.volume??100
  volume.style.setProperty('--progress',volume.value+'%')
  volume.title=volume.value+'%'
 }
 mix()
}
function renderMixer(){
 const list=$('#trackList'),previous=list.scrollTop,all=tracks()
 const changed=list.dataset.active!==String(library.active)||list.dataset.title!==song.name
 list.dataset.active=library.active;list.dataset.title=song.name
 $('#trackCount').textContent=all.length
 list.replaceChildren()
 all.forEach((track,i)=>{
  const row=document.createElement('div')
  row.className='trackRow'
  row.style.setProperty('--color',trackColors[i%trackColors.length])
  const name=song.tracks?track.name:track.trackName||'Guitar'
  row.innerHTML='<button class="pickTrack"><b></b><span><strong></strong><small></small></span></button>'+
   '<button class="mute" title="Mute">M</button><button class="solo" title="Solo">S</button>'+
   '<input type="range" min="0" max="100" step="1">'+
   '<button class="overview">'+activity(track)+'</button>'
  const pick=row.querySelector('.pickTrack')
  pick.querySelector('b').textContent=i+1
  pick.querySelector('strong').textContent=name
  pick.querySelector('small').textContent=track.tone!=null?instrumentName({program:track.tone}):track.instrument||instrumentName(track)
  pick.title=name
  pick.onclick=()=>{
   if(!song.tracks||activeTrack()===track)return
   closePad()
   song.selected=i;historyStack=[];save();draw(false);refreshMix()
   showCursor(cursor,true)
  }
  for(const key of ['mute','solo']){
   const toggle=row.querySelector('.'+key)
   toggle.setAttribute('aria-label',toggle.title+' '+name)
   toggle.onclick=()=>{
    track[key]=!track[key]
    if(track[key])track[key==='mute'?'solo':'mute']=false
    refreshMix();save()
   }
  }
  const vol=row.querySelector('input')
  vol.setAttribute('aria-label',name+' volume')
  vol.oninput=()=>{track.volume=+vol.value;refreshMix()}
  vol.onchange=save
  const chart=row.querySelector('.overview')
  if(measures(song)>54)chart.style.gap='0'
  chart.setAttribute('aria-label','Seek by bar on '+name)
  chart.onclick=e=>{
   const rect=chart.getBoundingClientRect()
   const ratio=e.detail?(e.clientX-rect.left)/rect.width:0
   const bar=Math.min(measures(song)-1,Math.max(0,Math.floor(ratio*measures(song))))
   jump(bar*groups()*gridWidth());showCursor(cursor,true)
  }
  list.append(row)
 })
 expandMix(song.mixOpen??(all.length>1))
 list.scrollTop=changed?0:previous
 refreshMix()
}
function initMixer(){
 $('#toggleMix').onclick=()=>{
  song.mixOpen=$('#trackList').hidden;expandMix(song.mixOpen);save();timing(cursor)
 }
 $('#clearMix').onclick=()=>{
  tracks().forEach(t=>{t.mute=t.solo=false;t.volume=song.tracks?85:100})
  refreshMix();save()
 }
 new ResizeObserver(mixHeight).observe($('#mixer'))
}
