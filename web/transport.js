// Written steps index the editable score. Played steps include every pass.
// The clock converts played steps to seconds at each tempo boundary.
let elapsedStep=0,plan=null
const blockStart=b=>song.layout?song.layout.blocks[b]:b*gridWidth()
const blockAt=n=>song.layout?blockFor(song,n):Math.floor(n/gridWidth())
const barOfBlock=b=>song.layout?indexAt(song.layout.first,b):Math.floor(b/groups())
const firstBlock=bar=>song.layout?song.layout.first[bar]:bar*groups()
const measureAt=n=>song.layout?indexAt(song.layout.starts,n):Math.floor(n/(groups()*gridWidth()))
const sectionStep=bar=>song.layout?song.layout.starts[bar]:bar*groups()*gridWidth()
const meterAt=bar=>song.layout?.signatures[bar]||song.signature||'4/4'
const tempoScale=()=>song.bpm/(song.baseBpm||song.bpm)
function playbackOrder(){
 const order=[]
 let current=0
 for(const [a,b,count] of song.repeats||[]){
  while(current<a)order.push(current++)
  for(let pass=0;pass<count;pass++){
   let mask=0
   for(let bar=a;bar<=b;bar++){
    if(bar!==a||song.endings?.[bar]!==2)mask=song.endings?.[bar]||mask
    if(!mask||mask&(1<<pass))order.push(bar)
   }
  }
  current=b+1
 }
 while(current<measures(song))order.push(current++)
 return order
}
function timeline(){
 const practicing=!!ab&&playing
 const speed=practicing?percent/100:1
 if(plan&&plan.song===song&&plan.bpm===song.bpm&&plan.practicing===practicing&&plan.speed===speed)return plan
 const runs=[],played=[],first=[],ticks=[],seconds=[],rates=[]
 const changes=song.tempos||[],positions=changes.map(x=>x[0])
 const div=song.div||2
 let elapsed=0,previous=-1,current=song.bpm
 function tempo(at,bpm){
  const prev=rates.length-1,rate=60/(div*bpm*speed)
  if(prev>=0&&rate===rates[prev])return
  const time=prev<0?0:seconds[prev]+(at-ticks[prev])*rates[prev]
  ticks.push(at);seconds.push(time);rates.push(rate)
 }
 for(const bar of practicing?Array.from({length:measures(song)},(_,i)=>i):playbackOrder()){
  const start=sectionStep(bar),end=sectionStep(bar+1)
  first[bar]??=elapsed
  runs.push({bar,start,at:elapsed,end:elapsed+end-start})
  played.push(elapsed)
  let i=indexAt(positions,start)
  if(positions[i]<=start) i++
  // Rewind tempo at the repeat start. When skipping a first ending,
  // skip its tempo events too, unless the destination sets a new one.
  if(bar<=previous||positions[i-1]===start)current=i?changes[i-1][1]*tempoScale():song.bpm
  previous=bar
  tempo(elapsed,current)
  while(positions[i]<end){
   current=changes[i][1]*tempoScale()
   tempo(elapsed+positions[i]-start,current)
   i++
  }
  elapsed+=end-start
 }
 return plan={song,practicing,speed,bpm:song.bpm,runs,played,first,ticks,seconds,rates,total:elapsed}
}
function playLength(){return timeline().total}
function writtenAt(position){
 const {runs,played}=timeline(),run=runs[indexAt(played,position)]
 return run.start+(position-run.at)
}
function firstPass(position){
 const bar=measureAt(position)
 return (timeline().first[bar]??0)+(position-sectionStep(bar))
}
function secondsAt(position){
 const {ticks,seconds,rates}=timeline(),i=indexAt(ticks,position)
 return seconds[i]+(position-ticks[i])*rates[i]
}
function stepsAt(time){
 const {ticks,seconds,rates}=timeline(),i=indexAt(seconds,time)
 return ticks[i]+(time-seconds[i])/rates[i]
}
function bpmAt(position){
 const {ticks,rates}=timeline()
 return 60/((song.div||2)*rates[indexAt(ticks,position)])
}
// Repeat marks belong to the outer blocks of the written measure.
function repeatMarks({repeatStart,repeatEnd},strings){
 if(!repeatStart&&!repeatEnd)return ''
 const mid=Math.floor(strings/2)
 function mark(close){
  const label=close?'Repeat from bar '+(repeatEnd[0]+1)+', '+repeatEnd[2]+' plays':'Repeat start'
  const side=close?'closeRepeat':'openRepeat'
  const count=close?'<b aria-hidden="true">&times;'+repeatEnd[2]+'</b>':''
  // Each dot uses the actual gap between strings, even with extra space for bends.
  const gaps=strings>=3?[mid-(strings%2===0?1:0),mid+1]:[]
  const dots=gaps.map(i=>'<i aria-hidden="true" class="repeatDot '+side+'" style="grid-row:'+(i+1)+' / span 1"></i>').join('')
  return '<span role="img" aria-label="'+label+'" class="repeatLine '+side+(gaps.length?'':' compactDots')+'">'+count+'</span>'+dots
 }
 return (repeatStart?mark(false):'')+(repeatEnd?mark(true):'')
}
function repeatBadge(block){
 const marks=[],bar=barOfBlock(block),at=blockStart(block)
 let ending=''
 if(block===firstBlock(bar)){
  if(song.layout&&(!bar||meterAt(bar)!==meterAt(bar-1)))marks.push(meterAt(bar))
  const mask=song.endings?.[bar]
  if(mask){
   const label=Array.from({length:8},(_,i)=>mask&(1<<i)?(i+1)+'.':'').filter(Boolean).join(' ')
   ending='<span class="volta" aria-label="Ending '+label+'">'+label+'</span>'
  }
 }
 const tempos=song.tempos?.filter(([t])=>t>=at&&t<sectionStep(bar+1))
 if(tempos?.length||!block&&song.tempos?.length){
  const values=tempos.map(([,bpm])=>Math.round(bpm*tempoScale()))
  if(!block)values.unshift(song.bpm)
  marks.push(values.join('→')+' BPM')
 }
 return ending+(marks.length?'<span class="repeatBadge">'+marks.join(' · ')+'</span>':'')
}
