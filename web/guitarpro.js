// Runs in a disposable, offline worker with the bundled alphaTab reader.
function readGuitarPro(bytes){
 const settings=new alphaTab.Settings()
 settings.importer.maxDecodingBufferSize=24*1024*1024
 const score=alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes,settings)
 const first=score.masterBars[0],parts=[]
 const meter={num:first.timeSignatureNumerator,den:first.timeSignatureDenominator}
 let drums=false,muted=0,count=0
 for(const track of score.tracks){
  for(const staff of track.staves){
   if(staff.isPercussion){drums=true;continue}
   const notes=[],ties=new Map()
   const strings=Array.from(staff.tuning),capo=staff.capo||0
   let skipped=0
   for(const bar of staff.bars)for(const voice of bar.voices)for(const beat of voice.beats){
    const tick=Math.max(0,beat.absolutePlaybackStart)
    const end=tick+Math.max(1,beat.playbackDuration)
    for(const n of beat.notes){
     if(++count>150000)throw Error('limit')
     if(n.isPercussion){drums=true;continue}
     if(n.isDead){skipped++;muted++;continue}
     const prev=ties.get(n.tieOrigin)
     if(n.isTieDestination&&prev){
      prev.end=Math.max(prev.end,end);ties.set(n,prev);continue
     }
     const pitch=n.realValueWithoutHarmonic
     if(!Number.isInteger(pitch)||pitch<0||pitch>127){skipped++;continue}
     const note={pitch,tick,end,s:strings.length-n.string,f:n.fret,velocity:Math.min(127,Math.max(25,25+beat.dynamics*12))}
     notes.push(note)
     if(n.tieDestination)ties.set(n,note)
    }
   }
   if(!notes.length)continue
   const exact=strings.length===6&&strings.every(k=>Number.isInteger(k)&&k>=15&&k<=100)&&
    Number.isInteger(capo)&&capo>=0&&capo<=24&&notes.every(n=>n.s>=0&&n.s<6&&Number.isInteger(n.f)&&n.f>=0)
   let name=(track.name||'').trim().slice(0,100)||'Track '+(track.index+1)
   if(track.staves.length>1)name+=' · Staff '+(staff.index+1)
   parts.push({name,notes,skipped,exact,strings,capo,guitar:exact||/guitar|gtr/i.test(name)})
  }
 }
 if(!parts.length)throw Error(drums||muted?'unpitched':'empty')
 parts.sort((a,b)=>Number(b.exact)-Number(a.exact)||Number(b.guitar)-Number(a.guitar))
 return {gp:true,title:(score.title||'').trim().slice(0,64),parts,ppq:960,bpm:Math.round(score.tempo)||120,meter,drums,
  tempoChanges:score.masterBars.some(b=>b.tempoAutomations?.some(t=>t.value!==score.tempo)),
  meterChanges:score.masterBars.some(b=>b.timeSignatureNumerator!==meter.num||b.timeSignatureDenominator!==meter.den)}
}
self.onmessage=event=>{
 try{self.postMessage({score:readGuitarPro(event.data)})}
 catch(e){
  const messages={limit:'This score is too large. Export just the guitar track.',unpitched:'Only drums or muted notes found. Choose a pitched guitar track.',empty:'This score has no playable notes.'}
  self.postMessage({error:messages[e.message]||'Couldn’t read this Guitar Pro file. Try exporting it as GP5 or GP.'})
 }
}
