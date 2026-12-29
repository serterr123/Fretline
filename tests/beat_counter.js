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
const wait=async()=>p.waitForTimeout(300)
const toggle=async id=>{
 await p.tap('#inkHandle');await wait()
 await p.tap('#'+id);await p.waitForFunction('!playback.open')
}
await p.evaluate(()=>{
 library.songs.unshift({name:'Measure check',bpm:108,bars:[blank(),blank()],sections:{0:'Verse',1:'Chorus'}})
 selectSong(0)
})
await toggle('editMode')
const check=async (expected,bar=0)=>{
 const head=p.locator('.measure').nth(bar)
 const count=head.locator('.beatCounter')
 assert.equal((await count.innerText()).replace(' \u00b7 ',' '),expected)
 assert.equal(await head.evaluate(e=>e.classList.contains('incomplete')),expected.includes(' '))
}
const cell=(col,string=5)=>p.tap('[data-bar="0"] [data-string="'+string+'"][data-col="'+col+'"]')
const key=k=>p.tap('#pad [data-key="'+k+'"]')
const shot=async n=>{if(process.env.SHOTS)await p.screenshot({path:'build/count'+n+'.png'})}
await check('0/4 4 left')
await cell(0);await key('len1');await key(7);await check('4/4')
await check('0/4 4 left',1)
await key('len2');await check('2/4 2 left')
await cell(0,4);await key('len2');await key(9);await check('2/4 2 left')
await cell(4);await key('len2');await key(5);await check('4/4')
await shot('full')
await cell(6);await key('len4');await key(3);await check('5/4 1 over')
await shot('over')
await p.locator('.beatCounter').first().tap();await check('5/4 1 over')
await p.tap('#undo');await check('4/4')
await p.tap('#redo');await check('5/4 1 over')
await cell(6);await key('erase');await check('4/4')
await cell(4);await key('len4');await check('3/4 1 left')
await key('dotted');await check('3\u00bd/4 \u00bd left')
await p.locator('.beatCounter').first().tap();await check('4/4')
await p.tap('#undo');await check('3\u00bd/4 \u00bd left')
await p.tap('#viewMode');assert.equal(await p.locator('.beatCounter').count(),0)
await p.evaluate(()=>{
 library.songs.unshift({name:'Seven',signature:'7/8',width:7,columns:7,div:2,bpm:120,bars:[blank(7)],rests:{}})
 selectSong(0)
})
await toggle('editMode')
await check('0/7 7 left')
await cell(0);await key('len4');await key(3);await check('2/7 5 left')
await key('len1');await check('8/7 1 over')
await p.evaluate(()=>{
 library.songs.unshift({name:'Triplets',bpm:120,bars:[blank()],grids:{0:3},rests:{}})
 selectSong(0);setEditing(true)
 for(const slot of beatSlots(song,0).filter(s=>s.step===0))song.bars[0][5][slot.c]=4
 draw()
})
await check('1/4 3 left')
await p.evaluate(()=>{
 song.bars=[blank()];song.grids={};song.bars[0][5][0]=5;song.bars[0][5][1]=5
 song.fx={[noteId(0,0,5)]:{len:2},[noteId(0,1,5)]:{len:2}}
 draw()
})
await check('4/4')
await p.evaluate(()=>{song.fx[noteId(0,1,5)].len=4;draw()})
await check('3/4 1 left');await p.locator('.beatCounter').first().tap();await check('4/4')
await p.evaluate(()=>{
 library.songs.unshift({name:'Sustain',bpm:110,bars:[blank(),blank()],div:2,rests:{},dynamics:{}})
 selectSong(0);setEditing(true)
 song.bars[0][5][0]=4;song.bars[0][4][2]=6
 song.dynamics[noteId(0,0,5)]=[10,90,0]
 song.dynamics[noteId(0,2,4)]=[2,90,0]
 draw()
})
await check('4/4');await check('1/4 3 left',1)
await p.evaluate(()=>{
 song.dynamics={};song.bars=[blank(),blank()]
 song.bars[0][5][0]=3;song.bars[1][5][0]=3
 song.fx={[noteId(0,0,5)]:{len:1},[noteId(1,0,5)]:{len:2,tied:true}}
 draw()
})
await check('4/4');await check('2/4 2 left',1)
assert.deepEqual(errors,[])
console.log('Beat counts, chord, dotted, rest fill, undo/redo, odd meter, triplets and overlap passed')
}finally{await b.close()}
})()
