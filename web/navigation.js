// The overview follows written measures. Repeated passes return to the
// same section, just like tapping a section name in the picker.
const sectionPalette=['#6352d5','#007b71','#ba571c','#aa3872','#3264b8','#6c6230','#785394']
function sectionColor(name){
 const text=name.toLowerCase().trim()
 if(text==='start')return '#596682'
 if(text.startsWith('hook'))return '#2352ab'
 const known=['intro','verse','chorus','bridge','solo','breakdown','outro']
 const i=known.findIndex(part=>text.startsWith(part))
 if(i>=0)return sectionPalette[i]
 let hash=0
 for(const c of text.replace(/[\d\s]+$/g,''))hash=(31*hash+c.charCodeAt(0))>>>0
 return sectionPalette[hash%sectionPalette.length]
}
// Pick the longest legible name using the actual font and segment width.
const labelMeter=document.createElement('canvas').getContext('2d')
function fitSectionLabels(){
 const map=document.getElementById('sectionMap')
 if(!map.clientWidth||!map.firstElementChild)return
 const widths=Array.from(map.children,b=>b.clientWidth-4)
 labelMeter.font='750 '+getComputedStyle(map.firstElementChild).fontSize+' DM, sans-serif'
 for(const [i,button] of Array.from(map.children).entries()){
  const label=button.firstElementChild
  const text=button.options.find(v=>labelMeter.measureText(v).width<=widths[i])||button.options.at(-1)
  if(label.textContent!==text)label.textContent=text
 }
}
new ResizeObserver(fitSectionLabels).observe(document.getElementById('sectionMap'))
document.fonts.ready.then(fitSectionLabels)
let lastSectionMap
function buildSectionMap(){
 const map=$('#sectionMap')
 const key=JSON.stringify([length(),sectionStarts.map(i=>[i,sectionStep(i),song.sections[i]])])
 if(key===lastSectionMap)return
 lastSectionMap=key
 map.replaceChildren()
 map.hidden=!sectionStarts.length
 if(map.hidden)return
 const starts=sectionStarts.slice()
 if(starts[0]!==0)starts.unshift(0)
 const seen=new Map()
 const names=starts.map(bar=>song.sections[bar]||'Start')
 for(const [i,bar] of starts.entries()){
  const name=names[i],end=starts[i+1]??measures(song)
  const button=document.createElement('button')
  button.dataset.jump=bar
  button.style.flexGrow=sectionStep(end)-sectionStep(bar)
  button.style.setProperty('--segment',sectionColor(name))
  button.title=name+' · Bar '+(bar+1)
  button.setAttribute('aria-label',button.title)
  const n=(seen.get(name)||0)+1
  seen.set(name,n)
  const base=name.replace(/[\s#-]*\d+$/,'').trim()||name
  const suffix=name.match(/\d+$/)?.[0]||((n>1||names.includes(name,i+1))?String(n):'')
  const words=base.match(/[\p{L}\p{N}]+/gu)||[base]
  const initials=words.map(w=>Array.from(w)[0]).join('').toUpperCase()
  const short=({verse:'V',chorus:'Ch',intro:'In',bridge:'Br',breakdown:'Bd',outro:'Out',solo:'So',
   'pre-chorus':'PC','pre chorus':'PC',hook:'H'})[base.toLowerCase()]
  const letters=Array.from(base)
  const abbr=typeof short==='string'?short:words.length>1?initials:letters.slice(0,3).join('')
  button.options=[name,base+suffix,words[0]+suffix,abbr+suffix,initials.slice(0,2)+suffix,
   Array.from(words[0]).slice(0,2).join('')+suffix,letters[0]+suffix,suffix||letters[0]]
  button.style.minWidth=Math.max(22,Math.min(42,Math.min(3,initials.length+suffix.length)*7+6))+'px'
  const label=document.createElement('span')
  label.textContent=name
  button.append(label)
  button.onclick=()=>goToSection(bar)
  map.append(button)
 }
 fitSectionLabels()
}
function markSection(start){
 const map=$('#sectionMap')
 if(map.hidden)return
 const old=map.querySelector('[aria-current]'),next=map.querySelector('[data-jump="'+start+'"]')
 if(old===next)return
 old?.removeAttribute('aria-current')
 if(!next)return
 next.setAttribute('aria-current','location')
 if(map.scrollWidth>map.clientWidth)map.scrollLeft=next.offsetLeft-(map.clientWidth-next.offsetWidth)/2
}

// Translate the existing playhead on the compositor between scheduled
// columns. The audio clock remains the authority at every subdivision.
let cursorMotion,upcoming=[]
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
function clearMotion(){
 cursorMotion?.cancel();cursorMotion=null
 cursorMark.classList.remove('moving')
 for(const cell of upcoming)cell.classList.remove('upcoming')
 upcoming=[]
}
function glideCursor(grid,slot,b){
 clearMotion()
 if(!playing||!context||!channels.length||!grid.isConnected)return
 const now=context.currentTime,elapsed=stepsAt(now-origin)
 if(elapsed<scheduledStart-.0001||elapsed>=loopEnd())return
 const t=writtenAt(elapsed)
 if(blockAt(t)!==b)return
 const slots=printedSlots[b],index=slots.indexOf(slot)
 const at=blockStart(b)+slot.at
 if(index<0||t<at-.0001||t>=at+slot.span)return
 const end=Math.min(loopEnd(),elapsed+at+slot.span-t)
 if(!reduceMotion.matches&&end>elapsed+.000001){
  // At a bar boundary meet the previous glide at the left grid edge.
  // An explicit start or seek always begins on the selected note.
  const next=slots[index+1],start=index===0&&elapsed-(t-at)>scheduledStart+.0001?-50:0
  const finish=(.5+(next?next.width/(2*slot.width):0))*100
  const fraction=(t-at)/slot.span
  const transform=f=>'translateX('+(start+(finish-start)*f)+'%)'
  cursorMark.classList.add('moving')
  const from=secondsAt(elapsed),duration=secondsAt(end)-from
  const frames=[{transform:transform(fraction),offset:0}]
  // A printed column can span tempo changes. Interpolate on the audio timeline.
  const ticks=timeline().ticks
  for(let i=indexAt(ticks,elapsed)+1;ticks[i]<end;i++){
   const tick=ticks[i]
   frames.push({transform:transform(fraction+(tick-elapsed)/slot.span),offset:(secondsAt(tick)-from)/duration})
  }
  frames.push({transform:transform(fraction+(end-elapsed)/slot.span),offset:1})
  cursorMotion=cursorMark.animate(frames,{duration:Math.max(1,1000*duration),fill:'forwards',easing:'linear'})
 }
 // Keep the hint local. Do not mount off-screen lines to find a note.
 if(scheduled<loopEnd()&&origin+secondsAt(scheduled)-now<.08)return
 let pos=end
 for(let k=0;k<32&&pos<loopEnd()-.00001&&pos-elapsed<=(song.div||2);k++){
  const written=writtenAt(pos+.000001),target=blockAt(written)
  const next=printedSlots[target]?.findLast(x=>x.absolute<=written+.000001)
  if(!next)break
  if(next.ink){
   const el=barNodes[target].firstElementChild
   upcoming=[...el.querySelectorAll('[data-col="'+next.c+'"]:has(span)')]
   for(const cell of upcoming)cell.classList.add('upcoming')
   break
  }
  pos+=next.absolute+next.span-written+.000001
 }
}
