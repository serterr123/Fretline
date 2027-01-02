// Runs in the same disposable offline worker as the Guitar Pro reader.
// 48 units per quarter covers straight 64ths and triplets exactly.
function writeGP(data){
 const pitches=[...new Set(data.tracks.filter(p=>p.kit).flatMap(p=>p.notes.map(n=>n.s)))]
 const kitMap=pitches.length?alphaTab.importer.ScoreLoader.loadAlphaTex('\\track "Kit" \\instrument percussion :4 '+pitches.join(' ')).tracks[0].percussionArticulations:[]
 const M=alphaTab.model,score=new M.Score()
 score.title=data.title;score.artist=data.artist||''
 const lengths=[]
 for(const value of [1,2,4,8,16,32,64,128]){
  const n=192/value
  if(Number.isInteger(n))lengths.push([n,value,0,1])
  if(Number.isInteger(n*1.5))lengths.push([n*1.5,value,1,1])
  lengths.push([n*2/3,value,0,3])
 }
 lengths.sort((a,b)=>b[0]-a[0])
 for(const spec of data.bars){
  const bar=new M.MasterBar()
  bar.timeSignatureNumerator=spec.num
  bar.timeSignatureDenominator=spec.den
  bar.isAnacrusis=spec.end-spec.start<spec.num*192/spec.den
  if(spec.name){bar.section=new M.Section();bar.section.text=spec.name}
  bar.isRepeatStart=spec.open
  bar.repeatCount=spec.count
  bar.alternateEndings=spec.endings
  for(const [ratio,bpm] of spec.tempos)bar.tempoAutomations.push(M.Automation.buildTempoAutomation(false,ratio,bpm,2))
  score.addMasterBar(bar)
 }
 let size=0
 for(const [i,part] of data.tracks.entries()){
  const t=new M.Track(),staff=new M.Staff()
  t.name=part.name
  t.shortName=part.name.slice(0,10)
  const channel=part.kit?9:i%15+(i%15>=9?1:0)
  Object.assign(t.playbackInfo,{program:part.kit?0:part.program,primaryChannel:channel,secondaryChannel:channel,volume:Math.round(part.volume*16/100)})
  if(part.kit)t.percussionArticulations=kitMap
  staff.isPercussion=part.kit
  staff.showTablature=!part.kit
  if(!part.kit)staff.stringTuning=new M.Tuning('',part.strings,false)
  staff.capo=part.capo
  t.addStaff(staff);score.addTrack(t)
  const active=new Map(),origins=new Map()
  let j=0
  for(const spec of data.bars){
   const bar=new M.Bar(),voice=new M.Voice()
   staff.addBar(bar);bar.addVoice(voice)
   for(let at=spec.start;at<spec.end;){
    for(const [key,n] of active)if(n.end<=at)active.delete(key)
    while(j<part.notes.length&&part.notes[j].start<=at){
     const n=part.notes[j++]
     active.set(n.s,n)
    }
    let until=Math.min(spec.end,part.notes[j]?.start??Infinity)
    for(const n of active.values()){
     until=Math.min(until,n.end)
     // Preserve written ties within one beat as well as over bar lines.
     for(const link of n.fx?.links||[]){
      const boundary=n.start+Math.round(link*48)
      if(boundary>at){until=Math.min(until,boundary);break}
     }
    }
    const [span,value,dots,tuplet]=lengths.find(x=>x[0]<=until-at)
    if(++size>120000)throw Error('limit')
    const ornaments=[...active.values()].filter(n=>n.start===at&&n.fx?.grace)
    if(ornaments.length){
     const grace=new M.Beat()
     grace.graceType=M.GraceType.OnBeat;grace.duration=32
     voice.addBeat(grace)
     for(const n of ornaments){
      const small=new M.Note()
      small.string=part.strings.length-n.s;small.fret=n.fx.grace.fret
      grace.addNote(small)
     }
    }
    const beat=new M.Beat()
    beat.duration=value;beat.dots=dots
    if(tuplet>1){beat.tupletNumerator=3;beat.tupletDenominator=2}
    voice.addBeat(beat)
    for(const n of active.values()){
     const note=new M.Note(),fx=n.fx||{}
     if(part.kit){
      note.percussionArticulation=t.percussionArticulations.findIndex(a=>a.outputMidiNumber===n.s)
      if(note.percussionArticulation<0)throw Error('drum')
     }
     else{note.string=part.strings.length-n.s;note.fret=n.f}
     const prev=origins.get(n.s)
     if(prev&&(at>n.start||fx.tied&&prev.fret===n.f)){
      note.isTieDestination=true;note.tieOrigin=prev;prev.tieDestination=note
     }
     if(fx.harmonic){
      note.harmonicType=fx.harmonic.type
      note.harmonicValue=fx.harmonic.value
     }
     note.isPalmMute=!!n.pm
     note.isGhost=!!fx.ghost;note.isDead=!!fx.dead;note.isLetRing=!!fx.ring
     note.isStaccato=!!fx.short;note.accentuated=fx.accent?1:0
     note.vibrato=fx.vibrato==='wide'?2:fx.vibrato?1:0
     note.dynamics=beat.dynamics=Math.max(0,Math.min(7,Math.round((n.velocity-25)/12)))
     if(at===n.start&&!part.kit){
      // Guitar Pro stores the fade on the entire beat.
      beat.fade|=(fx.fadeIn?1:0)|(fx.fadeOut?2:0)
      if(fx.kind==='T')beat.tap=true
      if(prev&&(fx.kind==='H'||fx.kind==='P'))prev.isHammerPullOrigin=true
      if(fx.slideIn)note.slideInType=fx.slideIn<0?1:2
      if(fx.toNext)note.slideOutType=fx.legato?2:1
      else if(fx.slide)note.slideOutType=fx.slide<0?3:4
      if(fx.repeat==='trill'){
       note.trillValue=part.strings[n.s]+part.capo+fx.target
       note.trillSpeed=fx.rate
      }
      for(const [p,h] of fx.bend||[])note.addBendPoint(new M.BendPoint(Math.round(60*p),Math.round(h/50)))
      for(const [p,h] of fx.arm||[])beat.addWhammyBarPoint(new M.BendPoint(Math.round(60*p),Math.round(h/50)))
     }
     if(fx.repeat==='tremolo'){
      beat.tremoloPicking=new M.TremoloPickingEffect()
      beat.tremoloPicking.marks=Math.max(1,Math.round(Math.log2(fx.rate/value)))
     }
     beat.addNote(note);origins.set(n.s,note)
    }
    at+=span
   }
  }
 }
 score.finish(new alphaTab.Settings())
 const bytes=new alphaTab.exporter.Gp7Exporter().export(score)
 const check=loadScore(bytes,new alphaTab.Settings())
 if(check.tracks.length!==data.tracks.length||check.masterBars.length!==data.bars.length)throw Error('roundtrip')
 return bytes
}
