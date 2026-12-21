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
function buildSectionMap(){
 const map=$('#sectionMap')
 map.replaceChildren()
 map.hidden=!sectionStarts.length
 if(map.hidden)return
 const starts=sectionStarts.slice()
 if(starts[0]!==0)starts.unshift(0)
 const seen=new Map()
 const names=starts.map(bar=>song.sections[bar]||'Start')
 for(const [i,bar] of starts.entries()){
  const name=song.sections[bar]||'Start',end=starts[i+1]??measures(song)
  const button=document.createElement('button')
  button.dataset.jump=bar
  button.style.flexGrow=sectionStep(end)-sectionStep(bar)
  button.style.setProperty('--segment',sectionColor(name))
  button.title=name+' · Bar '+(bar+1)
  button.setAttribute('aria-label',button.title)
  const label=document.createElement('span')
  const n=(seen.get(name)||0)+1
  seen.set(name,n)
  const letters=Array.from(name.trim())
  const number=name.match(/\d+$/)?.[0]
  const suffix=number||((n>1||names.includes(name,i+1))?n:'')
  const short=(letters[0]||'·')+(suffix||letters[1]||'')
  label.textContent=name
  label.classList.toggle('brief',letters.length<=5)
  label.dataset.short=short
  label.dataset.mid=suffix?short:letters.slice(0,4).join('')
  button.classList.toggle('longName',letters.length>8)
  button.append(label)
  button.onclick=()=>goToSection(bar)
  map.append(button)
 }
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
 if(!reduceMotion.matches&&end>elapsed){
  const next=slots[index+1],travel=(.5+(next?next.width/(2*slot.width):0))*100
  const fraction=(t-at)/slot.span
  const transform=f=>'translateX('+(travel*f)+'%)'
  cursorMark.classList.add('moving')
  cursorMotion=cursorMark.animate([{transform:transform(fraction)},{transform:transform(fraction+(end-elapsed)/slot.span)}],
    {duration:Math.max(1,1000*(secondsAt(end)-secondsAt(elapsed))),fill:'forwards',easing:'linear'})
 }
 // Keep the hint local. Do not mount off-screen lines to find a note.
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
