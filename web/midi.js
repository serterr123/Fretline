// Offline Standard MIDI File reader. A "part" is one pitched channel in one track.
const MIDI_LIMIT=8*1024*1024
const tuning=[64,59,55,50,45,40]
function readMidi(bytes){
 if(bytes.length>MIDI_LIMIT)throw Error('Choose a MIDI file up to 8 MB.')
 let pos=0,limit=bytes.length,events=0
 const bad=()=>{throw Error('This MIDI file is incomplete or damaged. Try exporting it again.')}
 function take(n){
  if(n>limit-pos)bad()
  const i=pos;pos+=n;return bytes.subarray(i,pos)
 }
 const byte=()=>{if(pos>=limit)bad();return bytes[pos++]}
 const word=()=>byte()*256+byte()
 const size=()=>word()*65536+word()
 const tag=()=>String.fromCharCode(...take(4))
 function variable(){
  let value=0
  for(let i=0;i<4;i++){
   const x=byte();value=value*128+(x&127)
   if(x<128)return value
  }
  bad()
 }
 if(bytes.length<14||tag()!=='MThd')throw Error('Choose a Standard MIDI file (.mid or .midi).')
 const header=size()
 if(header<6||header>limit-pos)bad()
 const format=word(),trackCount=word(),ppq=word()
 if(format>1)throw Error('Export your MIDI as type 0 or 1.')
 if(!trackCount||!ppq||(format===0&&trackCount!==1))bad()
 if(ppq&32768)throw Error('Choose a beat-based MIDI file. SMPTE timing is unsupported.')
 take(header-6)
 const parts=[],tempos=[],meters=[],markers=[]
 let drums=0
 for(let track=0;track<trackCount;){
  const chunk=tag(),n=size()
  if(n>bytes.length-pos)bad()
  if(chunk!=='MTrk'){take(n);continue}
  track++;limit=pos+n
  let tick=0,last=0,name='',ended=false
  const channels=new Map(),active=new Map(),programs=new Uint8Array(16)
  while(pos<limit&&!ended){
   if(++events>300000)throw Error('This file has too many events. Export just the guitar part.')
   tick+=variable()
   let status=byte()
   if(status<128){if(!last)bad();pos--;status=last}
   last=status<240?status:0
   if(status===255){
    const type=byte(),data=take(variable())
    if(type===47)ended=true
    if(type===6&&data.length)markers.push({tick,name:new TextDecoder().decode(data.subarray(0,480))})
    if(type===3&&!name)name=new TextDecoder().decode(data.subarray(0,120)).replace(/[\x00-\x1f]/g,'').trim()
    if(type===81&&data.length===3){
     const us=data[0]*65536+data[1]*256+data[2]
     if(us)tempos.push({tick,us})
    }
    if(type===88&&data.length>=2&&data[0])meters.push({tick,num:data[0],den:2**data[1]})
    continue
   }
   if(status===240||status===247){take(variable());continue}
   if(status>239)bad()
   const channel=status&15,kind=status>>4,pitch=byte(),velocity=(kind===12||kind===13)?0:byte()
   if(pitch>127||velocity>127)bad()
   if(kind===12)programs[channel]=pitch
   if(kind!==8&&kind!==9)continue
   if(channel===9&&kind===9&&velocity)drums++
   const key=channel*128+pitch
   let group=active.get(key)
   if(kind===9&&velocity){
    if(!group||group[0].tick!==tick){
     if(group)for(const held of group)held.end=tick
     active.set(key,group=[])
    }
    if(!channels.has(channel))channels.set(channel,{track,channel,program:programs[channel],notes:[]})
    const part=channels.get(channel)
    const note={pitch,tick,velocity}
    part.notes.push(note);group.push(note)
   }else if(group){
    group.pop().end=tick
    if(!group.length)active.delete(key)
   }
  }
  pos=limit;limit=bytes.length
  for(const part of channels.values()){
   part.name=name||'Track '+track
   if(channels.size>1)part.name+=' · Ch '+(part.channel+1)
   part.percussion=part.channel===9
   part.order=track
   part.guitar=!part.percussion&&((part.program>=24&&part.program<=31)||/guitar|gtr|guitare/i.test(name))
   parts.push(part)
  }
 }
 if(!parts.length)throw Error('No MIDI notes found.')
 parts.sort((a,b)=>Number(b.guitar)-Number(a.guitar)||b.notes.length-a.notes.length)
 tempos.sort((a,b)=>a.tick-b.tick);meters.sort((a,b)=>a.tick-b.tick)
 const us=tempos.find(x=>x.tick===0)?.us||500000
 const bpm=Math.round(60000000/us)
 const meter=meters.find(x=>x.tick===0)||{num:4,den:4}
 return {parts,ppq,bpm,meter,markers,drums,meters,tempos:tempos.map(t=>({tick:t.tick,bpm:60000000/t.us})),tempoChanges:tempos.some(t=>t.us!==us),meterChanges:meters.some(t=>t.num!==meter.num||t.den!==meter.den)}
}

// Dynamic programming over descending pitches and string numbers. Prefer open
// strings, low frets, small hand shifts and strings that are no longer sounding.
function midiFingering(notes,position,held,at){
 const best=Array(7).fill(null)
 best[0]={cost:0,frets:[]}
 for(const note of notes){
  for(let s=5;s>=0;s--){
   const f=note.pitch-tuning[s]
   if(f<0||f>24)continue
   for(let prev=0;prev<=s;prev++){
    if(!best[prev])continue
    const base=best[prev],last=base.frets[base.frets.length-1]?.f
    const cost=base.cost-1000+f*.75+(f?Math.abs(f-position)*.4:-1)+
      (last&&f?Math.abs(last-f)*1.6:0)+(held[s]>at?9:0)-note.velocity*.025
    if(!best[s+1]||cost<best[s+1].cost)best[s+1]={cost,frets:[...base.frets,{s,f,note}]}
   }
  }
 }
 return best.filter(Boolean).sort((a,b)=>a.cost-b.cost)[0].frets
}

// All times in a saved tab are written grid positions. Variable-length
// measures can wrap at different places without inserting silent padding.
function indexAt(starts,value){
 let lo=0,hi=starts.length
 while(lo+1<hi){
  const mid=(lo+hi)>>1
  if(starts[mid]<=value)lo=mid
  else hi=mid
 }
 return lo
}
function layoutFor(widths,signatures,columns){
 const starts=[0],blocks=[0],first=[0]
 for(const width of widths){
  const end=starts.at(-1)+width
  while(blocks.at(-1)<end)blocks.push(Math.min(end,blocks.at(-1)+columns))
  starts.push(end);first.push(blocks.length-1)
 }
 return {starts,blocks,first,signatures}
}
function scoreBars(midi,until){
 if(midi.barMap)return midi.barMap
 const changes=midi.meters||[],map=[]
 let i=0,tick=0,m=midi.meter
 while(tick<until&&map.length<=MAX_BARS){
  while(changes[i]?.tick<=tick)m=changes[i++]
  const duration=Math.min(m.num*4*midi.ppq/m.den,(changes[i]?.tick??Infinity)-tick)
  if(!Number.isFinite(duration)||duration<=0)throw Error('Unsupported time signature.')
  map.push({tick,duration,num:m.num,den:m.den})
  tick+=duration
 }
 return map
}
function scoreGrid(midi,notes){
 const {meter,ppq}=midi
 const warnings=[]
 const end=notes.reduce((at,n)=>Math.max(at,n.end||0,n.tick+1),1)
 const map=scoreBars(midi,end)
 if(map.length>MAX_BARS)throw Error('Choose a shorter part with up to '+MAX_BARS+' bars.')
 if(map.some(m=>m.num<1||m.den>32||m.duration<=0||m.duration>ppq*32))throw Error('Unsupported measure length or time signature.')
 const signature=meter.num+'/'+meter.den
 const bpm=Math.min(999,Math.max(4,midi.bpm))
 if(bpm!==midi.bpm)warnings.push('Tempo adjusted to '+bpm+' BPM.')
 const fits=div=>map.every(m=>Math.abs(m.duration*div/ppq-Math.round(m.duration*div/ppq))<.00001)&&
  notes.every(n=>(n.triplet&&div>=4||Math.abs(n.tick/ppq*div-Math.round(n.tick/ppq*div))<.055)&&
   (!n.fx?.links||n.fx.links.every(q=>Math.abs(q*div-Math.round(q*div))<.055)))
 const div=fits(2)?2:fits(3)?3:fits(4)?4:8
 const widths=map.map(m=>Math.round(m.duration*div/ppq))
 if(map.some((m,i)=>!widths[i]||Math.abs(widths[i]-m.duration*div/ppq)>.00001))
  throw Error('A measure ends between grid lines. Align meter changes to a 32nd note.')
 const width=widths[0]
 const signatures=map.map(m=>m.num+'/'+m.den)
 const mixed=widths.some(w=>w!==width)||signatures.some(s=>s!==signature)||width!==meter.num*4*div/meter.den
 let groups=Math.ceil(width/8)
 while(width%groups)groups++
 const columns=mixed?Math.floor(8/div)*div:width/groups
 const layout=mixed?layoutFor(widths,signatures,columns):null
 return {signature,bpm,div,width,groups,columns,warnings,layout,bars:map.length}
}
function blockFor(t,at){
 return t.layout?Math.min(t.layout.blocks.length-2,indexAt(t.layout.blocks,at)):Math.floor(at/t.columns)
}
function columnFor(t,at,b){
 return t.layout?at-t.layout.blocks[b]:at%t.columns
}
function blockSize(t,b){
 return t.layout?t.layout.blocks[b+1]-t.layout.blocks[b]:t.columns
}

function beatStart(tick,div,ppq,layout){
 const pos=tick*div/ppq
 const at=layout?layout.starts[indexAt(layout.starts,pos)]:0
 return at+Math.floor((pos-at)/div)*div
}
function tripletGrids(notes,div,columns,ppq,layout){
 // On a mixed straight/triplet score, use three physical
 // slots in the beat. Only subdivide when every onset in that beat fits.
 const grids={}
 if(div>=4&&columns%div===0){
  const conflicting=new Set()
  for(const n of notes){
   const beat=beatStart(n.tick,div,ppq,layout),offset=n.tick/ppq-beat/div
   if(layout&&beat+div>layout.starts[indexAt(layout.starts,beat)+1])continue
   if(n.triplet)grids[beat]=3
   if(Math.abs(offset*3-Math.round(offset*3))>.055)conflicting.add(beat)
  }
  for(const k of conflicting)delete grids[k]
 }
 return grids
}
function displaySlot(n,div,ppq,grids,layout){
 const start=beatStart(n.tick,div,ppq,layout)
 const count=grids[start]||div
 const local=Math.round((n.tick/ppq*div-start)*count/div)
 const slot=start+(local===count?div:local)
 return layout?Math.min(slot,layout.starts.at(-1)-1):slot
}
// Label a written measure only once even if the score repeats it or
// displays it in multiple blocks. Use the same mapping for section-only imports.
function readSections(midi,measures=Infinity){
 const starts=scoreBars(midi,(midi.markers||[]).reduce((end,m)=>Math.max(end,m.tick+1),1)).map(m=>m.tick)
 const sections={}
 for(const marker of midi.markers||[]){
  const bar=indexAt(starts,marker.tick)
  const name=marker.name.replace(/[\x00-\x1f]/g,' ').trim().slice(0,120)
  if(name&&bar>=0&&bar<measures&&!sections[bar])sections[bar]=name
 }
 return sections
}
function withStructure(song,midi,measures,warnings,layout){
 if(layout)song.layout=layout
 const tempos=[]
 let last=song.bpm
 for(const change of midi.tempos||[]){
  const at=change.tick*song.div/midi.ppq
  const bpm=Math.max(4,Math.min(999,change.bpm))
  if(at===0){song.bpm=last=Math.round(bpm);continue}
  if(Math.abs(bpm-last)<.001)continue
  if(tempos.at(-1)?.[0]===at)tempos.pop()
  tempos.push([at,bpm]);last=bpm
 }
 if(tempos.length>8192)throw Error('Too many tempo changes. Simplify the tempo track.')
 if(tempos.length){song.tempos=tempos;song.baseBpm=song.bpm}

 if(midi.markers?.length){
  const sections=readSections(midi,measures)
  if(Object.keys(sections).length)song.sections=sections
 }
 if(midi.repeats===null)warnings.push('Complex repeats play once.')
 else if(midi.repeats?.length){
  // A single imported part can end before the rest of the song.
  const ranges=midi.repeats.filter(([first,last])=>first<measures&&last<measures)
  if(ranges.length){
   song.repeats=ranges
   if(midi.endings&&Object.keys(midi.endings).length)song.endings=midi.endings
  }
 }
 return song
}

function midiToTab(midi,partIndex,shift=0,grid=null){
 const {ppq}=midi
 const part=midi.parts[partIndex]
 const preserveStrings=part?.exact&&!shift
 const notes=partIndex===-1?midi.parts.filter(p=>!p.percussion).flatMap(p=>p.notes):midi.parts[partIndex].notes
 if(notes.length>40000)throw Error('Select a smaller part with up to 40,000 notes.')
 grid??=scoreGrid(midi,notes)
 const {signature,bpm,div,width,groups,columns,warnings:common,layout}=grid
 const warnings=common.slice()
 const rows=preserveStrings?part.strings.length:6
 if(part?.skipped)warnings.push(part.skipped+' muted or unsupported notes skipped.')
 const grids=tripletGrids(notes,div,columns,ppq,layout)
 const blocks=new Map()
 let excluded=0,rounded=0,last=0
 for(const n of notes){
  const pitch=n.pitch+shift
  if(preserveStrings?n.f>36:pitch<40||pitch>88){excluded++;continue}
  const start=beatStart(n.tick,div,ppq,layout)
  const count=grids[start]||div
  const slot=displaySlot(n,div,ppq,grids,layout)
  // The slot controls notation only. Preserve the difference in transport steps.
  const offset=n.tick/ppq*div-(slot>=start+div?slot:start+(slot-start)*div/count)
  if(Math.abs(offset)>.00001)rounded++
  const end=n.end>n.tick?slot+(n.end-n.tick)*div/ppq:slot+1
  last=Math.max(last,slot+1,n.end>n.tick?Math.ceil(n.end*div/ppq-1e-6):slot+1)
  if(!blocks.has(slot))blocks.set(slot,[])
  blocks.get(slot).push({...n,pitch,end,offset})
 }
 if(!blocks.size)throw Error('No notes fit frets 0–24. Try another part or change the octave.')
 const measures=layout?grid.bars:Math.max(grid.bars,Math.ceil(last/width))
 const steps=layout?layout.starts.at(-1):measures*width
 const blockTotal=layout?layout.blocks.length-1:measures*groups
 if(measures>MAX_BARS||steps>MAX_STEPS)throw Error('Choose a shorter part with up to ' + scoreLimit + '.')
 const bars=Array.from({length:blockTotal},(_,b)=>blank(blockSize(grid,b),rows))
 const held=Array(rows).fill(0),dynamics={},palm={},fx={}
 let position=3,kept=0
 for(const at of [...blocks.keys()].sort((a,b)=>a-b)){
  const chord=blocks.get(at).sort((a,b)=>b.pitch-a.pitch)
  // Keep the written fingering, including unisons played on different strings.
  const fingers=preserveStrings?[...new Map(chord.map(note=>[note.s,{s:note.s,f:note.f,note}])).values()]:
   midiFingering(chord,position,held,at)
  const fretted=fingers.filter(x=>x.f>0)
  if(fretted.length)position=fretted.reduce((n,x)=>n+x.f,0)/fretted.length
  for(const {s,f,note} of fingers){
   const b=blockFor(grid,at)
   bars[b][s][columnFor(grid,at,b)]=f
   held[s]=note.end
   if(note.pm)palm[at*rows+s]=true
   if(note.fx)fx[at*rows+s]=note.fx
   const dyn=[note.end-at,note.velocity]
   if(Math.abs(note.offset)>.00001)dyn.push(note.offset)
   dynamics[at*rows+s]=dyn
   kept++
  }
 }
 const unmatched=notes.length-excluded-kept
 if(excluded)warnings.push(excluded+' out-of-range '+(excluded===1?'note was':'notes were')+' skipped.')
 if(unmatched)warnings.push(unmatched+' notes could not fit the available strings.')
 if(rounded)warnings.push('Some notes sit between grid lines. Playback keeps their original timing.')
 const song={bars,bpm,signature,groups,columns,div,dynamics}
 if(Object.keys(palm).length)song.palm=palm
 if(Object.keys(fx).length)song.fx=fx
 if(Object.keys(grids).length)song.grids=grids
 if(preserveStrings){song.tuning=part.strings;song.capo=part.capo}
 if(part?.rests)song.rests=part.rests
 if(midi.gp)song.guitarPro=true
 return {song:withStructure(song,midi,measures,warnings,layout),measures,kept,warnings}
}

// Both file readers feed one shared time grid. Never transpose a backing track
// just to make its notes fit the guitar. Non-tab parts keep their full pitches.
function instrumentName(part){
 if(part.percussion)return 'Drum kit'
 const p=part.program??25
 if(p>=24&&p<=39)return ['Nylon guitar','Steel guitar','Jazz guitar','Clean guitar','Muted guitar','Overdrive','Distortion','Harmonics',
  'Acoustic bass','Finger bass','Picked bass','Fretless bass','Slap bass','Slap bass','Synth bass','Synth bass'][p-24]
 return ['Piano','Mallets','Organ','Guitar','Bass','Strings','Ensemble','Brass','Reeds','Flute','Synth lead','Synth pad','Synth effects','World','Percussion','Effects'][p>>3]||'Keys'
}
function arrangement(midi,source=midi.parts){
 const parts=source.slice().sort((a,b)=>a.order-b.order)
 const notes=parts.flatMap(p=>p.notes)
 if(notes.length>100000||parts.length>96)throw Error('Choose a smaller score or import one part.')
 const grid=scoreGrid(midi,notes)
 const {bpm,signature,columns,groups,width,div,warnings,layout}=grid
 let last=0,rounded=0
 const slot=n=>Math.round(n.tick*div/midi.ppq)
 const duration=n=>n.end>n.tick?Math.max(.001,(n.end-n.tick)*div/midi.ppq):1
 for(const n of notes){
  const at=slot(n)
  if(!n.triplet&&Math.abs(n.tick*div/midi.ppq-at)>.055)rounded++
  last=Math.max(last,at+1,n.end>n.tick?Math.ceil(n.end*div/midi.ppq-1e-6):at+1)
 }
 const measures=layout?grid.bars:Math.max(grid.bars,Math.ceil(last/width))
 const steps=layout?layout.starts.at(-1):measures*width
 const blockTotal=layout?layout.blocks.length-1:measures*groups
 if(!measures||measures>MAX_BARS||steps>MAX_STEPS)throw Error('Choose a shorter song or import one part (up to ' + scoreLimit + ').')
 if(rounded)warnings.push('Some notes sit between grid lines. Playback keeps their original timing.')
 const skipped=parts.reduce((sum,p)=>sum+(p.skipped||0),0)
 if(skipped)warnings.push(skipped+' muted or unsupported notes skipped.')
 const tracks=parts.map(part=>{
  const instrument=instrumentName(part)
  const track={name:part.name,rests:part.rests,instrument,program:part.program,percussion:part.percussion,volume:85,mute:false,solo:false}
  if((part.exact||part.guitar)&&part.notes.length<=40000&&part.notes.some(n=>part.exact?n.f<=36:n.pitch>=40&&n.pitch<=88)){
   const tab=midiToTab({...midi,parts:[part]},0,0,grid)
   if(tab.kept===part.notes.length){
    const {bars,dynamics,tuning,capo,palm,fx,grids}=tab.song
    return {...track,bars,dynamics,tuning,capo,palm,fx,grids}
   }
  }
  const events={}
  const grids=part.percussion?tripletGrids(part.notes,div,columns,midi.ppq,layout):{}
  if(Object.keys(grids).length)track.grids=grids
  for(const n of part.notes){
   const at=displaySlot(n,div,midi.ppq,grids,layout)
   const event=[n.pitch,duration(n),n.velocity]
   if(n.pm||n.fx)event.push(!!n.pm)
   if(n.fx)event.push(n.fx)
   const delay=n.tick*div/midi.ppq-at
   if(Math.abs(delay)>.00001)event[5]=delay
   ;(events[at]??=[]).push(event)
  }
  return part.exact?{...track,events,tuning:part.strings,capo:part.capo}:{...track,events}
 })
 let selected=tracks.findIndex((t,i)=>t.bars&&parts[i].guitar)
 if(selected<0)selected=Math.max(0,tracks.findIndex(t=>t.bars))
 const song={tracks,selected,bpm,signature,columns,groups,div,blocks:blockTotal}
 return {song:withStructure(song,midi,measures,warnings,layout),measures,kept:notes.length,warnings}
}

// Older imports stored non-guitar parts as pitch events. Build a fret grid
// on selection so those songs also benefit without reimporting the file.
function ensureTab(score,track){
 if(!track.events||track.percussion)return
 const prog=track.program??0
 const isBass=prog>=32&&prog<=39||/\bbass\b/i.test(track.name||'')
 const bowed={40:[76,69,62,55],41:[69,62,55,48],42:[57,50,43,36],43:[43,38,33,28]}
 const open=(track.tuning||bowed[prog]||(isBass?[43,38,33,28]:tuning)).slice()
 const capo=track.capo||0
 const blocks=Object.entries(track.events)
 // Add low or high strings only where the written pitches require them.
 for(const [,chord] of blocks)for(const [pitch] of chord){
  while(open.length<12&&open.at(-1)>0&&pitch-capo<open.at(-1))open.push(Math.max(0,open.at(-1)-5))
  while(open.length<12&&pitch-capo>open[0]+24)open.unshift(Math.min(127,open[0]+5))
 }
 const placed=[],extra={}
 const held=new Map()
 let hand=3
 for(const [key,chord] of blocks){
  const at=Number(key),used=new Set()
  for(const note of [...chord].sort((a,b)=>a[0]-b[0])){
   const [pitch,duration,velocity]=note
   let best=-1,cost=Infinity
   for(let s=0;s<open.length;s++){
    const f=pitch-capo-open[s]
    if(f<0||f>24||used.has(s))continue
    const weight=f*.75+Math.abs(f-hand)*.45+(held.get(s)>at?9:0)
    if(weight<cost){best=s;cost=weight}
   }
   if(best===-1){
    // Wide keyboard chords may require additional strings. Keep impossible
    // unisons in the backing audio rather than discarding their pitches.
    if(open.length>=12||pitch<capo){(extra[key]??=[]).push(note);continue}
    best=open.length
    open.push(Math.max(0,pitch-capo-3))
   }
   const fret=pitch-capo-open[best]
   used.add(best);held.set(best,at+duration)
   if(fret)hand=fret
   placed.push([at,best,fret,duration,velocity,note[3],note[4],note[5]])
  }
 }
 const order=open.map((_,i)=>i).sort((a,b)=>open[b]-open[a])
 const bars=[],dynamics={}
 for(const [at,index,fret,duration,velocity,pm,fx,delay] of placed){
  const b=blockFor(score,at),s=order.indexOf(index)
  while(bars.length<=b)bars.push(blank(blockSize(score,bars.length),open.length))
  bars[b][s][columnFor(score,at,b)]=fret
  if(fx)(track.fx??={})[at*open.length+s]=fx
  if(pm)(track.palm??={})[at*open.length+s]=true
  dynamics[at*open.length+s]=delay?[duration,velocity,delay]:[duration,velocity]
 }
 track.tuning=order.map(i=>open[i])
 track.bars=bars;track.dynamics=dynamics
 if(Object.keys(extra).length)track.extra=extra
 delete track.events
}
