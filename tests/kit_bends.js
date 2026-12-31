const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,headless:true})
try{
const p=await b.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true})
p.setDefaultTimeout(5000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.addInitScript({content:"(()=>{"+fs.readFileSync('web/tabs.js','utf8')+"\nlocalStorage.setItem('fretline-tour-seen','1');localStorage.setItem('fretline-launch','sheet');if(!localStorage.getItem('fretline-v1'))localStorage.setItem('fretline-v1',JSON.stringify({songs:[demo()],active:0}))})()"})
await p.route('**/*',r=>r.request().url().endsWith('Fretline.html')?r.fulfill({path:process.argv[2]||'build/Fretline.html',contentType:'text/html'}):r.abort())
await p.goto('https://appassets.androidplatform.net/Fretline.html')
for(const [width,height] of [[360,800],[740,360],[320,568]]){
 await p.setViewportSize({width,height})
 for(const edit of [false,true]){
  const result=await p.evaluate(edit=>{
   const track=activeTrack()
   track.bars=[blank(),blank()]
   for(let j=0;j<8;j++){
    track.bars[0][5][j]=j+3
    track.bars[1][5][j]=j+3
   }
   track.bars[0][4][3]=10;track.bars[0][0][5]=5
   track.fx={}
   setEditing(edit);draw()
   const geometry=()=>[...document.querySelectorAll('[data-bar="0"] .string,[data-bar="0"] .cell')].map(el=>{
    const {x,y,width,height}=el.getBoundingClientRect()
    return [x,y,width,height]
   })
   const before=geometry()
   for(const [j,s] of [[0,5],[2,5],[5,0],[7,5]]){
    track.fx[noteId(0,j,s)]={bend:[[0,0],[60,200]]}
   }
   draw()
   return [JSON.stringify(before)===JSON.stringify(geometry()),document.querySelectorAll('.pitchMark').length]
  },edit)
  if(process.env.SHOTS)await p.screenshot({path:'build/bends'+width+edit+'.png'})
  assert.deepEqual(result,[true,4])
 }
}
console.log(await p.evaluate(async()=>{
 await loadPreset(128)
 if(!presets.get(128).metal)throw Error('Missing samples')
 const stats=[]
 for(const metal of [false,true]){
  context=new OfflineAudioContext(1,32000*5,32000)
  output=context.createGain();output.connect(createMaster(context))
  reverb=context.createGain()
  const track={percussion:true,metal},ch=connectTrack(track)
  ch.bus.gain.value=1
  const hits=[]
  for(let i=0;i<16;i++){
   const t=i*.25
   playPitch(track,ch,42,t,.2,100)
   hits.push(ch.voices.hat.p.playbackRate.value)
   if(i%2===0)playPitch(track,ch,i%4===0?36:38,t,.2,110)
   if(i%8===0)playPitch(track,ch,49,t,.2,90)
  }
  const samples=(await context.startRendering()).getChannelData(0)
  const peak=samples.reduce((m,x)=>Math.max(m,Math.abs(x)),0)
  if(!(peak>.02&&peak<1&&new Set(hits).size>=6))throw Error('Bad output '+peak)
  stats.push({metal,peak})
 }
 for(const pitch of [35,36,38,40,49,51,52,53,55,57,59]){
  const {gain}=drumStrike({},pitch)
  if(!(pitch<=40?gain>1:gain<1))throw Error('Bad gain')
 }
 return stats
}))
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
