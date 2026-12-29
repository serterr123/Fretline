const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||undefined})
 try{
 for(const android of [true,false]){
  const p=await b.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.setDefaultTimeout(4000)
  const url=android?'https://appassets.androidplatform.net/Fretline.html':'https://example.test/Fretline.html'
  await p.route('**/*',r=>r.request().url()===url?r.fulfill({path:android?(process.argv[2]||'build/Android.html'):'build/Fretline.html',contentType:'text/html'}):r.abort())
  await p.goto(url)
  const tap=id=>p.tap('#'+id)
  if(!android)await tap('resumeTab')
  await p.waitForSelector('#tour[open]')
  const state=()=>p.evaluate(()=>JSON.stringify([song,cursor,editing,inkMode]))
  const start=await state()
  const issues=[]
  for(let i=0;i<12;i++){
   assert.ok((await p.innerText('#tourCount')).endsWith((i+1)+' of 12'))
   for(const [width,height] of [[568,320],[320,568],[780,360],[360,740]]){
    await p.setViewportSize({width,height});await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
    const result=await p.evaluate(()=>{
     const box=q=>document.querySelector(q).getBoundingClientRect()
     const r=box('#tourTarget'),c=box('#tourCard'),t=box(tourStops()[tourIndex][0]),card=document.querySelector('#tourCard')
     return [t.width>0,r.left<=t.left+2&&r.right>=t.right-2&&r.top<=t.top+2&&r.bottom>=t.bottom-2,
      c.left>=0&&c.right<=innerWidth&&c.top>=0&&c.bottom<=innerHeight,
      c.top>=r.bottom||c.bottom<=r.top||c.left>=r.right||c.right<=r.left,
      card.scrollWidth<=card.clientWidth,card.scrollHeight-card.clientHeight]
    })
    if(result.includes(false)||result[5]>1)issues.push([i,width,result])
    if(process.env.SHOTS&&android&&[7,9,10].includes(i))await p.screenshot({path:'build/guide'+i+'-'+width+'.png'})
   }
   if(i===1){await tap('tourBack');assert.ok(await p.isHidden('#tourBack'));await tap('tourNext')}
   if(i===7){
    const c=await p.locator('#tourExample canvas').boundingBox()
    await p.mouse.move(c.x+12,c.y+10);await p.mouse.down();await p.mouse.move(c.x+100,c.y+40,{steps:10});await p.mouse.up()
    const drawn=()=>p.evaluate(()=>document.querySelector('#tourExample canvas').getContext('2d').getImageData(0,0,720,160).data.some(Boolean))
    assert.ok(await drawn());await p.tap('#tourExample button');assert.ok(!await drawn())
   }
   if(i===9){await p.tap('.tourKeys button:first-child');assert.equal(await p.innerText('.tourStaff strong'),'5')}
   await tap('tourNext')
  }
  assert.equal(await state(),start)
  assert.ok(await p.isHidden('#tour'))
  await p.reload();await tap('resumeTab');assert.ok(await p.isHidden('#tour'))
  for(const exit of ['skip','escape']){
   await tap('logo');await tap('appTab');await tap('replayTour');await tap('tourNext')
   if(exit==='skip')await tap('tourSkip');else await p.keyboard.press('Escape')
   assert.ok(await p.isHidden('#tour'))
  }
  console.log(android?'Android':'PC',JSON.stringify(issues))
  assert.deepEqual(errors,[]);assert.deepEqual(issues,[])
  await p.close()
 }
 }finally{await b.close()}
})()
