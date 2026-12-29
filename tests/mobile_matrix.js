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
  await p.addInitScript(()=>{window.FretlineFiles={connected:()=>false,orientation:()=>'auto',setOrientation(){}}})
  await p.goto('https://appassets.androidplatform.net/Fretline.html')
  const tap=id=>p.tap('#'+id)
  const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:'build/'+n+'.png'})}

  const issues=[]
  const inspect=async name=>{
   const info=await p.evaluate(()=>{
    const box=q=>document.querySelector(q).getBoundingClientRect()
    const area=box('#mixer').top-box('.player').bottom
    const root=document.querySelector('dialog[open]')||document.querySelector('#pad:not([hidden])')||document.body
    const controls=root.querySelectorAll('button,select,input,[role=slider]')
    const clipped=[]
    for(const el of controls){
     if(el.closest('#score,#sectionMap,#home,#edgeHandle,#playback:not([open])'))continue
     const r=el.getBoundingClientRect()
     if(r.width<2||!r.height)continue
     if(r.left< -1||r.right>innerWidth+1)clipped.push(el.id||el.className||el.textContent.slice(0,12))
    }
    return {area:Math.round(area),overflow:document.documentElement.scrollWidth-innerWidth,clipped}
   })
   if(info.overflow>1||info.clipped.length)issues.push([name,info])
   if(name.startsWith('score')||name.startsWith('viewer'))console.log(name,info.area)
   await shot(name)
  }
  await p.waitForSelector('#resumeTab')
  await shot('homeAudit')
  await tap('resumeTab')
  const cdp=await p.context().newCDPSession(p)
  await p.evaluate(()=>{
   window.redrawCount=0
   const original=draw
   draw=(...args)=>{redrawCount++;return original(...args)}
  })
  for(const d of [100,90,75,60,55,0]){
   await cdp.send('Input.dispatchTouchEvent',{type:d===100?'touchStart':d?'touchMove':'touchEnd',
    touchPoints:d?[{x:180-d,y:238,id:0},{x:180+d,y:238,id:1}]:[]})
   await p.waitForTimeout(45)
  }
  assert(await p.evaluate(()=>sheetZoom===55&&redrawCount===1&&!score.style.transform))
  await p.evaluate(()=>setSheetZoom(100))

  for(const [w,h] of [[320,568],[360,740],[393,852],[412,915],[480,800],[768,1024],[568,320],[740,360],[915,412],[1024,768]]){
   await p.setViewportSize({width:w,height:h})
   await p.waitForTimeout(220)
   await p.evaluate(()=>{window.scrollTo(0,0);setTheme(innerWidth===393||innerWidth===915)})
   await inspect('score'+w)
   await tap('inkHandle');await p.waitForTimeout(260);await tap('editMode');await p.waitForFunction('!playback.open')
   await inspect('edit'+w)
   await p.evaluate(()=>{window.scrollTo(0,0);openPad(0,5,0)})
   await inspect('note'+w)
   const exposed=await p.evaluate(()=>{
    const r=document.querySelector('.chosen').getBoundingClientRect()
    const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
    return !!hit?.closest('.chosen')
   })
   if(!exposed)issues.push([w,'selected fret covered'])
   await p.evaluate(()=>{choosePage('hands')})
   await inspect('hands'+w)
   await p.evaluate(()=>closePad())
   await tap('viewMode')
   await tap('logo')
   await inspect('menu'+w)
   await tap('layoutTab')
   await inspect('layout'+w)
   await tap('appTab')
   await inspect('app'+w)
   await tap('closeMenu')
   await tap('edgeHandle')
   await p.waitForTimeout(310)
   for(const name of ['song','sound','loop','practice']){
    await p.tap('[data-drawer='+name+'Tools]')
    await inspect(name+w)
   }
   await tap('showInstrument')
   await tap('done');await p.waitForFunction('!playback.open')
   await p.evaluate(()=>window.scrollTo(0,0))
   await inspect('viewer'+w)
   const visible=await p.evaluate(()=>{
    const grid=document.querySelector('.grid').getBoundingClientRect()
    return grid.top>=document.querySelector('.player').getBoundingClientRect().bottom-1&&
     grid.bottom<=document.querySelector('#mixer').getBoundingClientRect().top
   })
   if(!visible)issues.push([w,'first staff partly covered'])

   await tap('closeInstrument')
   await p.evaluate(()=>window.scrollTo(0,0))
  }
  console.log('Issues',JSON.stringify(issues))
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
