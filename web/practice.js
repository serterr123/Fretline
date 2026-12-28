// The click shares the audio clock with the notes but bypasses all track
// channels. Muting a part never silences the count-in or adds it to MIDI.
const practice={click:false,bars:0,volume:55,follow:true}
try{Object.assign(practice,JSON.parse(localStorage.getItem('fretline-practice')))}catch{}
const clicks=new Set(),regularClicks=new Set()
let countStart=0,countPeriod=0,countBeats=0,nextClick=0,clickBar=0
function pulse(bar){
 const [num,den]=meterAt(bar).split('/').map(Number)
 const group=den===8&&num>=6&&num%3===0?3:1
 return {beats:num/group,span:(song.div||2)*4*group/den}
}
function playClick(when,accent,regular=false){
 const source=context.createOscillator(),gain=context.createGain()
 source.frequency.value=accent?1580:1040
 gain.gain.setValueAtTime(.0001,when)
 gain.gain.linearRampToValueAtTime(practice.volume*(accent ? .0045 : .003),when+.0015)
 gain.gain.exponentialRampToValueAtTime(.0001,when+.048)
 source.connect(gain);gain.connect(output)
 clicks.add(source)
 if(regular)regularClicks.add(source)
 source.onended=()=>{clicks.delete(source);regularClicks.delete(source)}
 source.start(when);source.stop(when+.05)
}
function stopClicks(){
 for(const source of clicks)try{source.stop()}catch{}
 clicks.clear();regularClicks.clear()
 countBeats=0
}
function startClicks(withCount){
 const {runs,played}=timeline()
 clickBar=indexAt(played,scheduledStart)
 const {beats,span}=pulse(runs[clickBar].bar)
 countStart=context.currentTime+.05
 countPeriod=span*60/((song.div||2)*bpmAt(scheduledStart))
 countBeats=withCount?practice.bars*beats:0
 for(let i=0;i<countBeats;i++)playClick(countStart+i*countPeriod,i%beats===0)
 alignClick(scheduledStart)
 return countStart+countBeats*countPeriod
}
function alignClick(position){
 const {runs,played}=timeline()
 clickBar=indexAt(played,position)
 const {at,bar}=runs[clickBar],{span}=pulse(bar)
 nextClick=at+Math.ceil((position-at)/span-.000001)*span
}
function scheduleClicks(now,ahead=.18){
 if(!practice.click)return
 const {runs}=timeline()
 while(clickBar<runs.length){
  const run=runs[clickBar]
  if(nextClick>=run.end-.000001){nextClick=run.end;clickBar++;continue}
  if(ab&&nextClick>=ab.end)return
  const when=origin+secondsAt(nextClick)
  if(when>now+ahead)break
  if(when>=now-.025)playClick(Math.max(when,now),nextClick===run.at,true)
  nextClick+=pulse(run.bar).span
 }
}
function counting(now){
 if(!countBeats)return false
 const left=countBeats-Math.max(0,Math.floor((now-countStart)/countPeriod))
 if(left<=0){
  countBeats=0;wakeControls()
  $('#play').innerHTML=icon('pause')+'Pause'
  return false
 }
 if($('#play strong')?.textContent!==String(left))
  $('#play').innerHTML='<strong>'+left+'</strong><span>Pause count-in</span>'
 return true
}
