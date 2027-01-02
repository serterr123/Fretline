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
  return {bars:measures(song),tracks:tracks().length,part:median(part),edit:median(mode),fret:median(note),mounted:score.querySelectorAll('.cell').length}
 },count))
}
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
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
