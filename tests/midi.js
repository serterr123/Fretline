const assert=require('node:assert/strict')
const fs=require('node:fs')
const code=['tabs.js','midi.js'].map(x=>fs.readFileSync(__dirname+'/../web/'+x,'utf8')).join('\n')
const {readMidi,midiToTab,tuning,arrangement,ensureTab}=new Function(code+'\nreturn {readMidi,midiToTab,tuning,arrangement,ensureTab}')()
function vlq(n){
 const bytes=[n&127]
 while(n>>=7)bytes.unshift(128+(n&127))
 return bytes
}
function chunk(tag,body){
 const n=body.length
 return [...Buffer.from(tag),n>>>24,n>>>16&255,n>>>8&255,n&255,...body]
}
function file(...tracks){
 return Buffer.from([...chunk('MThd',[0,tracks.length>1?1:0,0,tracks.length,1,224]),
  ...tracks.flatMap(track=>chunk('MTrk',[...track,0,255,47,0]))])
}
function name(s){return [0,255,3,...vlq(Buffer.byteLength(s)),...Buffer.from(s)]}
const conductor=[0,255,81,3,9,39,192,0,255,88,4,4,2,24,8]
const melody=[...name('Clean guitar'),0,192,27]
for(const pitch of [40,47,52,55,59,64,59,55,43,47,50,55,59,67,62,55]){
 melody.push(0,144,pitch,94,...vlq(240),pitch,0)
}
const chord=[40,47,52,55,59,64]
for(const pitch of chord)melody.push(0,144,pitch,85)
chord.forEach((p,i)=>melody.push(...vlq(i?0:1920),128,p,0))
const percussion=[0,153,36,95,120,137,36,0]
const bass=[...name('Bass'),0,193,33,0,145,35,100,...vlq(480),129,35,0]
const multi=file(conductor,bass,melody,percussion)
const midi=readMidi(multi)
assert.equal(midi.bpm,100)
assert.equal(midi.parts.length,3)
assert.equal(midi.parts[0].name,'Clean guitar')
assert.equal(midi.drums,1)
const tab=midiToTab(midi,0)
assert.equal(tab.measures,3)
assert.equal(tab.kept,22)
assert.equal(tab.song.div,2)
assert.deepEqual(tab.song.bars[2].map((r,s)=>r[0]+tuning[s]).reverse(),chord)
assert.deepEqual(tab.song.dynamics[5],[1,94])
assert.throws(()=>midiToTab(midi,1),/octave/)
assert.equal(midiToTab(midi,1,12).kept,1)
assert.ok(midiToTab(midi,-1).warnings.length)
const riff=file([0,144,40,90,120,40,0,0,144,45,90,120,45,0])
const short=midiToTab(readMidi(riff),0)
assert.equal(short.song.div,4)
assert.equal(short.song.bars[0][4][1],0)
assert.equal(short.song.groups,2)
const triplets=file([0,255,88,4,3,2,24,8,0,144,60,90,...vlq(160),60,0,0,144,62,99,120,62,0])
const three=midiToTab(readMidi(triplets),0).song
assert.equal(three.div,3)
assert.equal(three.signature,'3/4')
assert.equal(three.columns,3)
assert.equal(three.groups,3)
const running=readMidi(file([0,144,60,90,0,64,90,0,67,90,...vlq(480),60,0,0,64,0,0,67,0]))
assert.equal(midiToTab(running,0).kept,3)
assert.equal(running.parts[0].notes[2].end,480)
assert.equal(running.bpm,120)
const band=arrangement(midi)
assert.equal(band.song.tracks.length,3)
assert.equal(band.song.selected,1)
assert.equal(band.song.tracks[0].events[0][0][0],35)
assert.equal(band.song.tracks[1].bars[2][5][0],0)
assert.equal(band.song.tracks[2].events[0][0][0],36)
assert.equal(band.kept,24)
assert.equal(arrangement(readMidi(file(percussion))).song.tracks[0].percussion,true)
assert.throws(()=>readMidi(file([0,144,129,20])))
assert.throws(()=>readMidi(file([0,60,90])))
assert.throws(()=>readMidi(file([255,255,255,255,127])))
assert.throws(()=>readMidi(file([0,255,3,127,3])))
// A note at the last 32nd of bar 512 needs the entire 16,384-step grid.
const longScore=bars=>readMidi(file([0,192,27,...vlq(1920*bars-60),144,66,100,60,128,66,0],percussion))
for(const convert of [m=>midiToTab(m,0),m=>arrangement(m)]){
 assert.equal(convert(longScore(301)).measures,301)
 const full=convert(longScore(512))
 assert.equal(full.measures,512)
 assert.equal(full.song.div,8)
 assert.equal((full.song.tracks?.[0]||full.song).bars.length,2048)
 assert.throws(()=>convert(longScore(513)),/512 bars/)
}
for(let i=0;i<multi.length;i++)assert.throws(()=>readMidi(multi.subarray(0,i)))
const testdir=__dirname+'/../build/'
fs.mkdirSync(testdir,{recursive:true})
fs.writeFileSync(testdir+'Fretline-demo.mid',multi)
fs.writeFileSync(testdir+'short.midi',riff)
console.log('MIDI unit tests passed')

const bassTrack=band.song.tracks[0]
ensureTab(band.song,bassTrack)
assert.deepEqual(bassTrack.tuning,[43,38,33,28])
assert.equal(bassTrack.bars[0][2][0],2)
const keys={program:0,events:{0:[24,36,48,60,67,70,95].map(p=>[p,2,90])}}
ensureTab(band.song,keys)
const pitches=keys.bars[0].flatMap((row,i)=>row[0]===null?[]:[keys.tuning[i]+row[0]])
assert.deepEqual(pitches.sort((a,b)=>a-b),[24,36,48,60,67,70,95])
const drum=band.song.tracks[2]
ensureTab(band.song,drum)
assert.equal(drum.events[0][0][0],36)
console.log('Pitched grids and unchanged percussion passed')

// Non-quantized starts survive both guitar conversion and mixer event storage.
const onsets=[0,58,125,179,240,303,354,422]
function timedLine(channel,program,pitch){
 const bytes=[0,192+channel,program]
 let previous=0
 for(const time of onsets){
  bytes.push(...vlq(time-previous),144+channel,pitch,96,44,128+channel,pitch,0)
  previous=time+44
 }
 return bytes
}
const live=file(timedLine(0,30,40),timedLine(1,33,34),timedLine(9,0,42))
fs.writeFileSync(testdir+'live.mid',live)
const liveMidi=readMidi(live),mix=arrangement(liveMidi).song
assert.equal(mix.div,8)
assert.equal(mix.blocks,4)
function checkPositions(data){
 const played=Object.entries(data).map(([id,d])=>Math.floor(id/6)+(d[2]||0))
 assert.deepEqual(played.map(t=>Math.round(t*60)),onsets)
}
checkPositions(midiToTab(liveMidi,0).song.dynamics)
checkPositions(mix.tracks[0].dynamics)
for(const track of mix.tracks.slice(1)){
 assert.deepEqual(Object.entries(track.events).map(([i,events])=>Math.round((Number(i)+(events[0][5]||0))*60)),onsets)
}
ensureTab(mix,mix.tracks[1])
assert.equal(Object.keys(mix.tracks[1].dynamics).length,8)
const mixed=liveMidi.parts[0]
mixed.notes.push(...[480,640,800].map(tick=>({pitch:40,tick,end:tick+160,velocity:90,triplet:true})))
const mixedTab=midiToTab(liveMidi,0).song
assert.equal(mixedTab.div,8)
assert.equal(mixedTab.grids[8],3)
assert.deepEqual(mixedTab.bars[1][5].slice(0,3),[0,0,0])
console.log('32nd notes, triplets, MIDI dynamics and unquantized starts passed')
// Conductor-track markers can be separate from the instrument notes.
const marker=(dt,text)=>[...vlq(dt),255,6,...vlq(Buffer.byteLength(text)),...Buffer.from(text)]
const marked=readMidi(file([...conductor,...marker(0,'Verse'),...marker(1920,'Chorus'),...marker(1920,'Verse')],melody,bass))
assert.deepEqual(arrangement(marked).song.sections,{0:'Verse',1:'Chorus',2:'Verse'})
assert.deepEqual(midiToTab(marked,0).song.sections,{0:'Verse',1:'Chorus',2:'Verse'})
assert.deepEqual(arrangement(marked,[marked.parts[1]]).song.sections,{0:'Verse'})
fs.writeFileSync(__dirname+'/../build/markers.mid',file([...conductor,...marker(0,'Verse'),...marker(1920,'Chorus'),...marker(1920,'Verse')],melody,bass))
console.log('MIDI section markers passed')
