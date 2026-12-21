// The click shares the audio clock with the notes but bypasses all track
// channels. Muting a part never silences the count-in or adds it to MIDI.
const practice={click:false,bars:0,volume:55}
try{Object.assign(practice,JSON.parse(localStorage.getItem('fretline-practice')))}catch{}
const clicks=new Set()
let countStart=0,countPeriod=0,countBeats=0,nextClick=0,clickBar=0
function pulse(bar){
 const [num,den]=meterAt(bar).split('/').map(Number)
 const group=den===8&&num>=6&&num%3===0?3:1
 return {beats:num/group,span:(song.div||2)*4*group/den}
}
function playClick(when,accent){
 const source=context.createOscillator(),gain=context.createGain()
 source.frequency.value=accent?1580:1040
 gain.gain.setValueAtTime(.0001,when)
 gain.gain.linearRampToValueAtTime(practice.volume*(accent ? .0045 : .003),when+.0015)
 gain.gain.exponentialRampToValueAtTime(.0001,when+.048)
 source.connect(gain);gain.connect(output)
 clicks.add(source);source.onended=()=>clicks.delete(source)
 source.start(when);source.stop(when+.05)
}
function stopClicks(){
 for(const source of clicks)try{source.stop()}catch{}
 clicks.clear()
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
 const at=runs[clickBar].at
 nextClick=at+Math.ceil((scheduledStart-at)/span-.000001)*span
 return countStart+countBeats*countPeriod
}
function scheduleClicks(now){
 if(!practice.click)return
 const {runs}=timeline()
 while(clickBar<runs.length){
  const run=runs[clickBar]
  if(nextClick>=run.end-.000001){nextClick=run.end;clickBar++;continue}
  const when=origin+secondsAt(nextClick)
  if(when>now+.18)break
  if(when>=now-.025)playClick(Math.max(when,now),nextClick===run.at)
  nextClick+=pulse(run.bar).span
 }
}
function counting(now){
 if(!countBeats)return false
 const left=countBeats-Math.max(0,Math.floor((now-countStart)/countPeriod))
 if(left<=0){
  countBeats=0
  $('#play').innerHTML=icon('pause')+'Pause'
  return false
 }
 if($('#play strong')?.textContent!==String(left))
  $('#play').innerHTML='<strong>'+left+'</strong><span>Pause count-in</span>'
 return true
}
function practicePanel(){
 dialog('Playback & practice',
  '<div class="row"><button id="slower" class="square" aria-label="Slower">'+icon('minus')+'</button><b id="rate"></b><button id="faster" class="square" aria-label="Faster">'+icon('plus')+'</button></div>'+
  '<input id="speed" type="range" min="40" max="220" aria-label="Starting tempo">'+
  (song.tempos?.length?'<p>Starting tempo. All changes scale together.</p><button id="originalSpeed" class="wide">Reset to '+song.baseBpm+' BPM</button>':'')+
  '<div class="practice"><label>Metronome<input id="clickOn" type="checkbox"></label>'+
  '<label>Count-in<select id="countBars"><option value="0">Off</option><option value="1">1 bar</option><option value="2">2 bars</option></select></label>'+
  '<label>Click volume<input id="clickVolume" type="range" min="1" max="100"></label></div>'+
  '<button id="done" class="primary wide">Done</button>')
 const r=$('#speed')
 r.min=Math.min(40,song.bpm,song.baseBpm||40)
 r.max=Math.max(220,song.bpm,song.baseBpm||220)
 r.value=song.bpm
 function update(){
  const changed=song.bpm!==+r.value
  song.bpm=+r.value
  $('#rate').textContent=song.bpm+' BPM'
  r.style.setProperty('--progress',100*(song.bpm-r.min)/(r.max-r.min)+'%')
  if(changed){headline();save()}
 }
 r.oninput=update;update()
 $('#slower').onclick=()=>{r.stepDown();update()};$('#faster').onclick=()=>{r.stepUp();update()}
 if($('#originalSpeed'))$('#originalSpeed').onclick=()=>{r.value=song.baseBpm;update()}
 $('#clickOn').checked=practice.click
 $('#countBars').value=practice.bars
 $('#clickVolume').value=practice.volume
 function adjust(){
  practice.click=$('#clickOn').checked
  practice.bars=+$('#countBars').value
  practice.volume=+$('#clickVolume').value
  $('#clickVolume').style.setProperty('--progress',practice.volume+'%')
  try{localStorage.setItem('fretline-practice',JSON.stringify(practice))}catch{}
 }
 $('.practice').oninput=adjust;adjust()
 modal.addEventListener('close',()=>draw(),{once:true})
 $('#done').onclick=()=>modal.close()
}
