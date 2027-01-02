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
await p.waitForFunction('!!song')
for(const count of [69,512]){
 console.log(await p.evaluate(async count=>{
  const data=bandDemo(),g=data.tracks[0]
  data.name='Audit '+count
  data.tracks=Array.from({length:7},(_,i)=>({...g,name:'Track '+(i+1),bars:Array.from({length:count},(_,j)=>structuredClone(g.bars[j%g.bars.length]))}))
  data.blocks=count
  library.songs.unshift(data)
  selectSong(0)
  const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  await frame()
  const run=fn=>{const t=performance.now();fn();void score.offsetHeight;return Math.round(performance.now()-t)}
  const mode=[],part=[],note=[]
  for(let i=0;i<5;i++){
   part.push(run(()=>switchPart((i+1)%7)));await frame()
   mode.push(run(()=>setEditing(true)));await frame()
   openPad(0,5,0)
   note.push(run(()=>place(8+i)));await frame()
   setEditing(false);await frame()
  }
  const median=v=>v.sort((a,b)=>a-b)[2]
  return {bars:measures(song),tracks:tracks().length,part:median(part),edit:median(mode),fret:median(note),undoChars:historyStack.at(-1)?.data.length,fullTrackChars:trackState().data.length,mounted:score.querySelectorAll('.cell').length}
 },count))
}
await p.evaluate(()=>{switchPart(1);switchPart(2);switchPart(3)})
await p.waitForTimeout(300)
assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('fretline-v1')).songs[0].selected),3)
// Jump to a distant bar, then compare the reused layout with a fresh one.
await p.evaluate(()=>{
 setEditing(true)
 const last=barNodes.at(-1)
 last.scrollIntoView({block:'center'})
})
await p.waitForSelector('[data-bar="511"] .cell')
await p.evaluate(()=>{
 const frames=sheetLines.map(line=>line.frame)
 draw(false)
 if(sheetLines.some((line,i)=>line.frame!==frames[i]))throw Error('Layout mismatch')
 window.scrollTo(0,0)
 setEditing(false)
})
for(const [width,height] of [[360,800],[320,568],[740,360]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(300)
 await p.tap('#logo')
 await p.waitForTimeout(180)
 console.log(await p.evaluate(()=>{
  const rect=q=>document.querySelector(q).getBoundingClientRect()
  return {width:innerWidth,menuOverflow:menu.scrollHeight-menu.clientHeight,exportVisible:rect('#exportMidi').bottom<=rect('#menu').bottom,importText:$('#import').innerText,exportText:$('#exportMidi').innerText}
 }))
 if(process.env.SHOTS)await p.screenshot({path:'build/menu'+width+'.png'})
 await p.tap('#closeMenu')
 await p.evaluate(()=>{window.scrollTo(0,0);setEditing(true);openPad(0,5,0);choosePage('dynamics')})
 await p.waitForTimeout(150)
 console.log(await p.evaluate(()=>({sheetHeight:Math.round($('#mixer').getBoundingClientRect().top-$('.player').getBoundingClientRect().bottom),padOverflow:pad.scrollHeight-pad.clientHeight,controls:['.number','.duplicateBar','#viewMode','[data-key=vel3]'].map(q=>[q,$(q).offsetWidth,$(q).offsetHeight])})))
 if(process.env.SHOTS)await p.screenshot({path:'build/dynamics'+width+'.png'})
 await p.tap('#viewMode')
}
// A single note can change the beat grid, explicit rests and playback data.
await p.evaluate(()=>{
 const data={name:'Undo',bpm:110,bars:Array.from({length:64},()=>blank()),rests:{0:[[0,4]]}}
 library.songs.unshift(data)
 selectSong(0);setEditing(true)
 const state=()=>JSON.parse(trackState().data)
 const initial=state()
 openPad(0,5,0)
 selection.proposed=4
 selection.pm=true
 selection.fx={len:4,fadeIn:true}
 place(7)
 const added=state()
 if(!activityHits.get(data).has(0)||!added.grids[0]||added.rests[0][0][0]!==1)throw Error('Insert failed')
 place(null)
 if(activityHits.get(data).has(0))throw Error('Activity not cleared')
 const erased=state()
 for(const [button,expected] of [['undo',added],['undo',initial],['redo',added],['redo',erased]]){
  document.getElementById(button).click()
  if(JSON.stringify(state())!==JSON.stringify(expected))throw Error(button+' failed')
 }
})
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
