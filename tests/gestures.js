const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined})
 try{
  const p=await browser.newPage({viewport:{width:360,height:750},hasTouch:true,isMobile:true})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.setDefaultTimeout(4500)
  await p.route('https://appassets.androidplatform.net/Fretline.html',r=>r.fulfill({path:process.argv[2]||'build/Fretline.html',contentType:'text/html'}))
  await p.route('**/sounds/*.ogg',r=>r.fulfill({path:'build/sounds/'+r.request().url().split('/').pop(),contentType:'audio/ogg'}))
  await p.addInitScript(()=>localStorage.setItem('fretline-tour-seen','1'))
  await p.goto('https://appassets.androidplatform.net/Fretline.html')
  const tap=id=>p.tap('#'+id)
  const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:'build/'+n+'.png'})}
  await tap('resumeTab')

  const rect=await p.locator('#seek').boundingBox()
  assert(rect.width>235 && await p.isVisible('#total'))
  const x=rect.x+rect.width*.3,y=rect.y+rect.height/2
  await p.mouse.move(x,y);await p.mouse.down()
  async function fraction(){
   await p.waitForTimeout(70)
   return p.evaluate(()=>elapsedStep/playLength())
  }
  const a=await fraction()
  await p.mouse.move(x+55,y)
  const b=await fraction()
  await p.mouse.move(x+110,y+60)
  const c=await fraction()
  await p.mouse.up()
  assert(Math.abs(a-.3)<.04 && b-a>.15 && Math.abs((c-b)/(b-a)-.25)<.12,[a,b,c])
  await shot('seek17')
  assert.deepEqual(errors,[])
  console.log('Full width seek and precision drag passed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
