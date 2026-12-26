// Shared by paste, editing, and both file importers. A full 4/4 bar
// at 32nd-note resolution needs 32 steps, even on a single track.
const MAX_BARS=512,MAX_STEPS=MAX_BARS*32
const scoreLimit=MAX_BARS+' bars and '+MAX_STEPS.toLocaleString('en-US')+' steps'
const strings=['e','B','G','D','A','E']
const blank=(count=8,rows=6)=>Array.from({length:rows},()=>Array(count).fill(null))
function demo(){
 const chords=['022000','320003','x32010','xx0232','022000','320033','x32010','022000']
 const picking=['01234543','01234532','12345432','23454343','01234543','01234543','12345432','01234---']
 const bars=picking.map((pattern,b)=>{
  const bar=blank()
  ;[...pattern].forEach((n,j)=>{if(n!=='-')bar[5-n][j]=Number(chords[b][n])})
  return bar
 })
 bars[0][0][5]=3
 bars[1][0][5]=2
 bars[2][0][4]=3
 bars[3][0][3]=2
 bars[3][0][5]=0
 bars[3][2][5]=null
 bars[4][0][5]=7
 bars[4][1][4]=5
 bars[4][1][6]=5
 bars[5][0][5]=5
 for(let s=0;s<6;s++)bars[7][s][6]=Number(chords[7][5-s])
 return {name:'Sunset Drive',bpm:96,bars,rests:{7:[[2.5,3],[3.5,4]]},sections:{0:'Intro',2:'Verse',4:'Chorus',6:'Outro'}}
}
// Six lines form a staff. Whitespace between staves and line labels are optional.
function parseTab(text){
 const raw=text.replace(/\r/g,'').replace(/[–—−]/g,'-').split('\n').map(l=>l.trim()).filter(Boolean)
 if(!raw.length||raw.length%6)throw Error('Use six lines per staff, with the thin e string on top.')
 const bars=[]
 for(let i=0;i<raw.length;i+=6){
  const rows=raw.slice(i,i+6).map((line,s)=>{
   const m=line.match(/^([eEbgadBGAD])?\s*(?:\|+)?\s*([0-9| \t-]+)$/)
   if(!m)throw Error('Use fret numbers, dashes and bar lines only. Remove chord labels and playing techniques.')
   if(m[1]&&m[1].toLowerCase()!==strings[s].toLowerCase())throw Error('Use standard tuning in this order – e B G D A E.')
   return m[2].replace(/\|+$/,'').split(/\|+/)
  })
  if(rows.some(r=>r.length!==rows[0].length))throw Error('Each string needs the same number of bars.')
  for(let b=0;b<rows[0].length;b++){
   const cols=new Map()
   rows.forEach((parts,s)=>{
    for(const found of parts[b].matchAll(/[0-9]+/g)){
     const fret=Number(found[0])
     if(fret>24||found[0].length>2)throw Error('Use frets 0–24, separated by dashes.')
     if(!cols.has(found.index))cols.set(found.index,[])
     cols.get(found.index).push([s,fret])
    }
   })
   const positions=[...cols.keys()].sort((a,b)=>a-b)
   const n=Math.max(1,Math.ceil(positions.length/8))
   if(bars.length+n>MAX_BARS)throw Error('Please paste up to '+MAX_BARS+' bars at a time.')
   const group=Array.from({length:n},()=>blank())
   positions.forEach((pos,j)=>{
    const place=Math.floor(j*n*8/positions.length)
    for(const [s,f] of cols.get(pos))group[Math.floor(place/8)][s][place%8]=f
   })
   bars.push(...group)
  }
 }
 if(!bars.some(bar=>bar.some(row=>row.some(v=>v!==null))))throw Error('No frets found. Leave the field blank for an empty tab.')
 return bars
}

// Give new players a complete arrangement to try without a file.
function bandDemo(){
 const {name,bpm,bars,rests,sections}=demo()
 const bass=[],events={}
 for(const [b,[string,fret]] of [[3,0],[3,3],[2,3],[2,5],[3,0],[3,3],[2,3],[3,0]].entries()){
  const line=blank(8,4)
  for(let i=0;i<8;i++){
   if(i%2===0)line[string][i]=fret
   events[b*8+i]=[[42,.45,i%2?47:63]]
   if(i%2===0)events[b*8+i].push([i%4?38:36,.8,78])
  }
  bass.push(line)
 }
 return {name,bpm,sections,starter:"sunset",div:2,columns:8,blocks:bars.length,groups:1,selected:0,mixOpen:true,tracks:[
  {name:'Guitar',program:25,bars,rests,volume:95},
  {name:'Bass',program:33,tuning:[43,38,33,28],bars:bass,volume:60},
  {name:'Drums',percussion:true,events,volume:55}
 ]}
}
