const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined})
 try{
  for(const [width,height,skip] of [[360,750,false],[780,338,true],[320,610,false]]){
   const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.setDefaultTimeout(4500)
   const url='https://appassets.androidplatform.net/Fretline.html'
   await p.route('**/*',r=>r.request().url()===url?r.fulfill({path:process.argv[2]||'build/Android.html',contentType:'text/html'}):r.abort())
   await p.goto(url)
   assert(await p.isVisible('#tour')&&await p.isHidden('#home'))
   assert(await p.evaluate(()=>tourIndex===0&&song.starter==='sunset'&&!playing))
   if(skip)await p.tap('#tourSkip')
   else for(let i=0;i<6;i++){
    assert.equal(await p.evaluate(()=>tourIndex),i)
    assert(await p.evaluate(()=>{
     const r=document.querySelector('#tourNext').getBoundingClientRect()
     return r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth
    }))
    await p.tap('#tourNext')
   }
   assert(await p.isHidden('#tour'))
   await p.reload()
   assert(await p.isVisible('#home')&&await p.isHidden('#tour'))
   await p.tap('#resumeTab')
   assert(await p.isHidden('#tour'))
   await p.tap('#logo');await p.tap('#appTab');await p.tap('#replayTour')
   assert(await p.isVisible('#tour'))
   assert.deepEqual(errors,[])
   console.log(width,height,skip?'Skip':'Done','fresh start, dismissal, relaunch and replay passed')
   await p.close()
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
