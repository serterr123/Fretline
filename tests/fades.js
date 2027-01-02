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
assert.equal(await p.textContent('#import'),'Import Tab')
assert.equal(await p.textContent('#exportMidi'),'Export Tab')
await p.evaluate(()=>{
 library.songs.unshift({name:'Fade test',bpm:120,bars:[blank()]})
 selectSong(0);setEditing(true)
})
const key=k=>p.tap('#pad [data-key="'+k+'"]')
const cell=c=>p.tap('[data-bar="0"] [data-string="5"][data-col="'+c+'"]')
await cell(0);await key('len4');await key('5')
await p.tap('[data-page=dynamics]');await key('fadeIn')
assert.equal(await p.getAttribute('[data-key=fadeIn]','aria-pressed'),'true')
await p.tap('#undo');assert.equal(await p.locator('.fadeMark').count(),0)
await p.tap('#redo');assert.equal(await p.locator('.fadeMark').count(),1)
for(const col of [2,4]){
 await cell(col);await p.tap('[data-page=frets]');await key('len4');await key('7')
 await p.tap('[data-page=dynamics]');await key('fadeOut')
 if(col===4)await key('fadeIn')
}
if(process.env.SHOTS)await p.screenshot({path:'build/fades.png'})
assert.equal(await p.locator('.fadeMark').count(),3)
const snap=await p.evaluate(()=>gpSnapshot())
const midi=await p.evaluate(()=>Array.from(exportMidi()))
assert.ok(midi.some((n,i)=>n===176&&midi[i+1]===11&&midi[i+2]===0))
await p.reload();await p.waitForSelector('.fadeMark')
assert.equal(await p.locator('.fadeMark').count(),3)
const levels=await p.evaluate(async()=>{
 const result=[]
 for(const fx of [{fadeIn:true},{fadeOut:true},{fadeIn:true,fadeOut:true}]){
  context=new OfflineAudioContext(1,32000,32000)
  const src=context.createConstantSource(),g=context.createGain()
  route({bus:context.destination,sources:new Set()},src,g,false,0,fx,1)
  src.start()
  const pcm=(await context.startRendering()).getChannelData(0)
  result.push([pcm[0],pcm[16000],pcm[31999]].map(x=>+x.toFixed(2)))
 }
 return result
})
assert.deepEqual(levels,[[0,.5,1],[1,.5,0],[0,1,0]])
assert.deepEqual(errors,[])
const alphaTab=require('../web/vendor/alphaTab.min.js'),self={}
const roundtrip=new Function('alphaTab','self','snap',fs.readFileSync('web/guitarpro.js','utf8')+'\n'+fs.readFileSync('web/gpwrite.js','utf8')+'\nreturn readGuitarPro(writeGP(snap))')
const notes=roundtrip(alphaTab,self,snap).parts[0].notes
console.log('Envelope levels',levels,'GP effects',notes.map(n=>n.fx))
assert.deepEqual(notes.map(n=>[!!n.fx?.fadeIn,!!n.fx?.fadeOut]),[[true,false],[false,true],[true,true]])
}finally{await b.close()}
})()
