const assert=require('node:assert/strict')
const fs=require('node:fs')
const code=fs.readFileSync(__dirname+'/../web/tabs.js','utf8')
const {parseTab,demo}=new Function(code+'\nreturn {parseTab,demo}')()
const example=demo()
for(const bar of example.bars){
 for(const row of bar) for(const f of row) assert(f===null||Number.isInteger(f))
}
const tab='e|---0---2---|--7--|\nB|---1---3---|-----|\nG|---0---2---|-----|\nD|-----------|-----|\nA|-----------|-----|\nE|-----------|--12-|'
const bars=parseTab(tab)
assert.equal(bars.length,2)
assert.equal(bars[0][1][0],1)
assert.equal(bars[0][1][4],3)
assert.equal(bars[1][5][0],12)
assert.equal(parseTab(tab+'\n\n'+tab).length,4)
assert.throws(()=>parseTab(tab.replace('12','25')))
assert.throws(()=>parseTab('-----'))
assert.throws(()=>parseTab(tab.replace('--7--','--7h9--')))
console.log('Tab parser and example passed')

const manyBars=n=>Array(6).fill('|0'.repeat(n)+'|').join('\n')
assert.equal(parseTab(manyBars(512)).length,512)
assert.throws(()=>parseTab(manyBars(513)),/512 bars/)
