// Runs in a disposable, offline worker with the bundled alphaTab reader.
// Keep one editable copy of each written bar. Reject ambiguous or excessive
// repeat maps rather than guessing alternate endings or nested repeat order.
function scoreRepeats(bars){
 if(!bars.some(bar=>bar.repeatCount>1))return []
 const sections=[]
 let start=null,implicit=0,played=bars.length
 for(const bar of bars){
  if(bar.alternateEndings||bar.isAnacrusis||bar.timeSignatureNumerator!==bars[0].timeSignatureNumerator||
     bar.timeSignatureDenominator!==bars[0].timeSignatureDenominator)return null
  if(bar.isRepeatStart){
   if(start!==null)return null
   start=bar.index
  }
  if(bar.repeatCount>1){
   const first=start??implicit
   played+=(bar.index-first+1)*(bar.repeatCount-1)
   if(played>4096||!Number.isInteger(played))return null
   sections.push([first,bar.index,bar.repeatCount])
   implicit=bar.index+1;start=null
  }
 }
 return sections
}
// Guitar Pro bend offsets run from 0 to 60 and heights are quarter tones.
// Keep each tied beat's curve in its own portion of the sustained note.
function appendBend(note,n,tick,end){
 appendCurve(note,'bend',n.bendPoints,tick,end)
 appendCurve(note,'arm',n.beat.whammyBarPoints,tick,end)
}
function appendCurve(note,key,source,tick,end){
 if(!source?.length&&!note.fx?.[key])return
 const fx=note.fx??={}
 const points=fx[key]??=[]
 const duration=end-note.tick
 if(!points.length&&tick>note.tick)points.push([0,0],[(tick-note.tick)/duration,0])
 else if(points.length){
  for(const p of points)p[0]*=(note.end-note.tick)/duration
  points.push([(tick-note.tick)/duration,points.at(-1)[1]])
 }
 for(const p of source||[]){
  if(!Number.isFinite(p.value)||!Number.isFinite(p.offset))continue
  const at=(tick-note.tick+Math.max(0,Math.min(60,p.offset))/60*(end-tick))/duration
  points.push([at,Math.max(-2400,Math.min(2400,p.value*50))])
 }
 if(!points.length)delete fx[key]
}
function readGuitarPro(bytes){
 const settings=new alphaTab.Settings()
 settings.importer.maxDecodingBufferSize=24*1024*1024
 const score=alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes,settings)
 const first=score.masterBars[0],parts=[]
 const meter={num:first.timeSignatureNumerator,den:first.timeSignatureDenominator}
 let drums=false,muted=0,count=0
 for(const track of score.tracks){
  for(const staff of track.staves){
   const percussion=staff.isPercussion
   if(percussion)drums=true
   const notes=[],ties=new Map()
   const strings=Array.from(staff.tuning),capo=staff.capo||0
   let skipped=0
   for(const bar of staff.bars)for(const voice of bar.voices)for(const beat of voice.beats){
    const tick=Math.max(0,beat.absolutePlaybackStart)
    const end=tick+Math.max(1,beat.playbackDuration)
    for(const n of beat.notes){
     if(++count>150000)throw Error('limit')
     if(n.isDead&&(percussion||!n.string)){skipped++;muted++;continue}
     const prev=ties.get(n.tieOrigin)
     if(n.isTieDestination&&prev){
      if(!percussion&&end>prev.end)appendBend(prev,n,tick,end)
      prev.end=Math.max(prev.end,end);ties.set(n,prev);continue
     }
     const pitch=n.realValueWithoutHarmonic
     if(!Number.isInteger(pitch)||pitch<0||pitch>127){skipped++;continue}
     const note={pitch,tick,end,s:strings.length-n.string,f:n.fret,velocity:Math.min(127,Math.max(25,25+beat.dynamics*12))}
     if(!percussion){
      if(n.isPalmMute)note.pm=true
      const fx={}
      if(beat.tap||n.isLeftHandTapped)fx.kind='T'
      else if(n.hammerPullOrigin)fx.kind=n.fret>n.hammerPullOrigin.fret?'H':'P'
      if(n.isTrill&&Number.isInteger(n.trillFret)&&n.trillFret>=0&&n.trillFret<=36){
       fx.repeat='trill';fx.target=n.trillFret;fx.alternate=n.trillValue
       fx.rate=[16,32,64].includes(n.trillSpeed)?n.trillSpeed:32
      }else if(beat.tremoloSpeed){
       fx.repeat='tremolo';fx.rate=[8,16,32,64].includes(beat.tremoloSpeed)?beat.tremoloSpeed:16
      }
      const vibrato=Math.max(n.vibrato||0,beat.vibrato||0)
      if(vibrato)fx.vibrato=vibrato===2?'wide':true
      if(n.isDead)fx.dead=true
      if(n.isGhost)fx.ghost=true
      if(n.isLetRing)fx.ring=true
      if(n.isStaccato)fx.short=true
      if(n.accentuated===1||n.accentuated===2)fx.accent=true
      if(n.slideInType===1||n.slideInType===2)fx.slideIn=n.slideInType===1?-3:3
      if(n.slideOutType===3||n.slideOutType===4)fx.slide=n.slideOutType===3?3:-3
      if((n.slideOutType===1||n.slideOutType===2)&&n.slideTarget){
       const interval=n.slideTarget.fret-n.fret
       if(Number.isInteger(interval)&&Math.abs(interval)<=36){
        fx.slide=interval
        if(n.slideOutType===2)fx.legato=true
        if(n.string&&n.string===n.slideTarget.string)fx.toNext=true
       }
      }
      if(Object.keys(fx).length)note.fx=fx
      appendBend(note,n,tick,end)
     }
     if(beat.tupletNumerator===3&&beat.tupletDenominator===2&&beat.duration===8)note.triplet=true
     notes.push(note)
     if(n.tieDestination)ties.set(n,note)
    }
   }
   if(!notes.length)continue
   const exact=!percussion&&strings.length>0&&strings.length<=12&&strings.every(k=>Number.isInteger(k)&&k>=15&&k<=100)&&
    Number.isInteger(capo)&&capo>=0&&capo<=24&&notes.every(n=>n.s>=0&&n.s<strings.length&&Number.isInteger(n.f)&&n.f>=0)
   let name=(track.name||'').trim().slice(0,100)||'Track '+(track.index+1)
   if(track.staves.length>1)name+=' · Staff '+(staff.index+1)
   const program=track.playbackInfo.program
   parts.push({name,notes,skipped,exact,strings,capo,percussion,program,order:track.index,
    guitar:!percussion&&(program>=24&&program<32||/guitar|gtr/i.test(name))})
  }
 }
 if(!parts.length)throw Error(drums||muted?'unpitched':'empty')
 const markers=[]
 for(const bar of score.masterBars){
  const name=bar.section?.text?.trim()||bar.section?.marker?.trim()
  if(name)markers.push({tick:bar.start,name:name.slice(0,120)})
 }
 return {gp:true,markers,repeats:scoreRepeats(score.masterBars),title:(score.title||'').trim().slice(0,64),parts,ppq:960,bpm:Math.round(score.tempo)||120,meter,drums,
  tempoChanges:score.masterBars.some(b=>b.tempoAutomations?.some(t=>t.value!==score.tempo)),
  meterChanges:score.masterBars.some(b=>b.timeSignatureNumerator!==meter.num||b.timeSignatureDenominator!==meter.den)}
}
self.onmessage=event=>{
 try{self.postMessage({score:readGuitarPro(event.data)})}
 catch(e){
  const messages={limit:'This score is too large. Export just the guitar track.',unpitched:'Only muted notes found. Choose a different track.',empty:'This score has no playable notes.'}
  self.postMessage({error:messages[e.message]||'Couldn’t read this Guitar Pro file. Try exporting it as GP5 or GP.'})
 }
}
