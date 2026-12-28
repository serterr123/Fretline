const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME||undefined})
 try{
  const page=await browser.newPage({viewport:{width:360,height:750},isMobile:true,hasTouch:true})
  const errors=[],requests=[]
  const origin='https://appassets.androidplatform.net'
  page.setDefaultTimeout(4000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.route('**/*',r=>{
   if(r.request().url()===origin+'/Fretline.html')
    return r.fulfill({path:path.resolve(process.argv[2],'assets/Fretline.html'),contentType:'text/html'})
   requests.push(r.request().url())
   return r.fulfill({status:204})
  })
  await page.addInitScript(()=>localStorage.setItem('fretline-tour-seen','1'))
  await page.goto(origin+'/Fretline.html')
  await page.waitForSelector('#homeUpdate')
  assert.deepEqual(requests,[])
  async function check(id,width,height){
   await page.setViewportSize({width,height})
   const button=page.locator(id)
   assert.equal(await button.innerText(),'Check for updates')
   const count=requests.length
   await Promise.all([page.waitForResponse(origin+'/updates'),button.tap()])
   assert.equal(requests.length,count+1)
   assert.equal(requests[count],origin+'/updates')
  }
  await check('#homeUpdate',360,750)
  await page.tap('#resumeTab')
  for(const [w,h] of [[360,750],[780,338],[320,640]]){
   await page.tap('#logo')
   await page.tap('#appTab')
   await check('#practiceUpdate',w,h)
   await page.waitForSelector('#menu',{state:'hidden'})
  }
  assert.deepEqual(errors,[])
  console.log('Home and pick menu update links passed')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
