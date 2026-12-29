// Serve consecutive packaged pages on the same origin, like an Android update.
// Pass extracted assets/Fretline.html paths in upgrade order.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function run(){
 const pages=process.argv.slice(2)
 assert(pages.length>=2)
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined})
 try{
  const p=await browser.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(7500)
  const url='https://appassets.androidplatform.net/Fretline.html'
  let path=pages[0]
  await p.route('**/*',r=>r.request().url()===url?r.fulfill({path,contentType:'text/html'}):r.abort())
  await p.addInitScript(()=>localStorage.setItem('fretline-tour-seen','1'))
  await p.goto(url)
  await p.tap('#resumeTab')
  await p.evaluate(()=>{
   Object.assign(song,{name:'Upgrade test',favorite:true,selected:1,shelf:'Studio'})
   library.folders=['Studio']
   tracks()[0].bars[1][2][0]=17
   Object.assign(tracks()[1],{volume:42,solo:true,eq:[1,2,-3]})
   tracks()[2].mute=true
   practice.drawerPin='eq';practice.drawerStart='soundTools'
   storePractice();save();jump(13);rememberPosition()
  })
  const snapshot=()=>p.evaluate(()=>JSON.stringify([song.name,song.favorite,song.selected,song.shelf,library.folders,tracks(),song.sections,cursor]))
  const expected=await snapshot()
  for(path of pages.slice(1)){
   await p.reload()
   await p.tap('#resumeTab')
   assert(await snapshot()===expected,'State changed during upgrade to '+path)
   await p.tap('#edgeHandle')
   if(await p.locator('#soundTools').count())await p.waitForSelector('#pinnedTool #eqBands input')
   else{
    assert(await p.isVisible('#songTools'))
    assert(await p.evaluate(()=>practice.drawerPin===''&&practice.drawerStart==='songTools'))
   }
   await p.tap('#done')
   await p.waitForFunction('!playback.open')
   console.log('Library, notes, mixer, EQ and cursor preserved in',path)
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
