// Home shares the saved library with the editor and stays under the import
// and collection dialogs until a tab is actually selected.
const home=document.createElement('dialog')
home.id='home'
home.setAttribute('aria-label','Fretline home')
document.body.append(home)
let homeFromSheet=false,homeScope='recent'
const starters=[
 ['sunset','Sunset Drive','Full band · 96 BPM'],
 ['pulse','Low Voltage','Palm muting · 100 BPM'],
 ['steps','On the Rise','String crossing · 80 BPM']
]
function createStarter([id,name]){
 const t=bandDemo()
 if(id==='sunset')return t
 const guitar=t.tracks[0],bass=t.tracks[1],heavy=id==='pulse'
 Object.assign(t,{starter:id,name,bpm:heavy?100:80,sections:{0:'Warm-up',4:'Variation'}})
 delete guitar.rests
 guitar.program=heavy?30:25
 for(let b=0;b<8;b++){
  const bar=blank(),low=blank(8,4),root=[0,3,5,3,0,3,5,0][b]
  for(let c=0;c<8;c++){
   if(heavy){
    bar[5][c]=root
    if(c===0||c===(b<4?4:3)||c===6)bar[4][c]=root+2
    else setPalm(guitar,(b*8+c)*6+5,true)
   }else{
    const j=b<4?c:7-c
    bar[5-Math.floor(j/2)][c]=root+2*(j%2)
   }
   if(c%2===0)low[3][c]=root
  }
  guitar.bars[b]=bar;bass.bars[b]=low
 }
 return t
}
function leaveHome(tourAllowed=true){
 home.close()
 if(!song.openedAt){song.openedAt=Date.now();save()}
 if(tourAllowed)offerTour()
}
function resumeTab(play){
 if(editing)setEditing(false)
 leaveHome(!play)
 if(play)start()
}
function showHome(fromSheet){
 if(inkMode)setInk(false)
 stop();closePad();clearSelection();cancelRange()
 homeFromSheet=fromSheet
 $('#homeFind').value=''
 homeScope='recent'
 refreshHome()
 home.showModal()
 home.scrollTop=0
}
function refreshHome(){
 const first=song.starter==='sunset'&&!song.openedAt
 const b=measureAt(cursor),section=song.sections?.[sectionAt(b)]
 for(const item of home.querySelectorAll('.riff'))item.hidden=item.dataset.starter===song.starter
 $('#resumeTab small').textContent=first?'Full band demo':'Continue practicing'
 $('#resumeTab strong').textContent=song.name
 $('#resumeTab span').textContent=first?'Guitar · Bass · Drums':[trackName(activeTrack()),section,'Bar '+(b+1)+' of '+measures(song),song.bpm+' BPM'].filter(Boolean).join(' · ')
 $('#resumePlay').setAttribute('aria-label','Play '+song.name)
 $('#homeProgress').hidden=!cursor
 $('#homeProgress div').style.width=100*cursor/length()+'%'
 $('#homeFolder span').textContent=$('#folder span').textContent
 $('#homeAll').textContent='View all ('+library.songs.length+')'
 homeResults()
}
function homeResults(){
 const search=$('#homeFind').value.trim()
 const scope=search&&homeScope==='recent'?'all':homeScope
 for(const el of home.querySelectorAll('[data-scope]'))el.setAttribute('aria-pressed',el.dataset.scope===homeScope)
 $('[data-scope="recent"]').textContent=search?'All tabs':'Recent'
 const results=visibleTabs({view:scope,search,sort:'recent'})
 const list=$('#homeSongs')
 list.replaceChildren()
 if(!results.length){
  const empty=document.createElement('p')
  empty.textContent=search?'No matching tabs.':scope==='stars'?'Star a tab to keep it here.':'Tabs you open will appear here.'
  list.append(empty)
 }
 for(const t of results.slice(0,5)){
  const row=document.createElement('div')
  row.className='row homeSong'
  row.innerHTML='<button class="homeOpen"><i>'+icon('note')+'</i><span><b></b><small></small></span></button>'
  const open=row.firstChild
  open.querySelector('b').textContent=t.name
  const n=t.tracks?.length||1
  open.querySelector('small').textContent=[t.artist||t.shelf,n+(n===1?' track':' tracks'),t.bpm+' BPM'].filter(Boolean).join(' · ')
  open.onclick=()=>t===song?resumeTab(false):selectSong(library.songs.indexOf(t))
  row.append(favoriteButton(t,scope==='stars'?homeResults:null))
  list.append(row)
 }
 if(results.length>5){
  const more=document.createElement('button')
  more.id='moreHome';more.textContent='Show all '+results.length
  more.onclick=()=>homeCollection(scope)
  list.append(more)
 }
}
function homeCollection(view){
 Object.assign(catalog,{view,search:$('#homeFind').value,folder:'',sort:'recent'})
 openCollection()
}
function initHome(){
 home.innerHTML=`<div class="homeWrap">
 <div class="row homeTop"><h1 tabindex="-1" autofocus>Fretline</h1><button id="homeTheme" aria-label="Dark mode">${icon('moon')}</button><button id="homeNew">${icon('plus')}New tab</button></div>
 <div class="homeGrid"><div>
 <div id="featured">
 <svg class="horizon" viewBox="0 0 360 172" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
 <defs>
 <linearGradient id="sky" x2="0.9" y2="0.6"><stop stop-color="#15191e"/><stop offset=".65" stop-color="#704730"/><stop offset="1" stop-color="#efae50"/></linearGradient>
 <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#fff5ad"/><stop offset="1" stop-color="#ff8678"/></linearGradient>
 </defs>
 <path fill="url(#sky)" d="M0 0H360V172H0Z"/><circle cx="293" cy="82" r="52" fill="url(#sun)"/>
 <path fill="#a0623c" d="M0 84L163 91L222 52L262 88L274 82L316 107L360 58V172H0Z"/>
 <path fill="#54352a" d="M0 107L136 73L192 104L226 82L289 122L344 86L360 92V172H0Z"/>
 <path fill="#231f21" d="M0 120L158 98L229 133L273 126L325 106L360 100V172H0Z"/>
 <path d="M163 164Q223 131 360 128M165 165Q238 134 360 136M168 166Q249 136 360 144M170 168Q262 138 360 152M174 169Q272 140 360 160M177 171Q286 144 360 168" stroke="#d9994e" fill="none" stroke-width="1.25"/>
 </svg>
 <button id="resumeTab"><small></small><strong></strong><span></span></button><button id="resumePlay">${icon('play')}</button><div id="homeProgress"><div></div></div></div>
 <div class="homeActions"><button id="homeImport" class="primary">${icon('import')}Open file</button><button id="homeFolder">${icon('folder')}<span></span></button></div></div>
 <div><div class="row"><h2>My library</h2><button id="homeAll"></button></div>
 <input id="homeFind" type="search" aria-label="Find a saved tab" placeholder="Search title, artist or folder">
 <div id="homeViews"><button data-scope="recent">Recent</button><button data-scope="stars">Favorites</button></div>
 <div id="homeSongs"></div></div></div>
 <details id="examples" class="homeLessons"><summary>Practice examples</summary><div id="riffs"></div></details></div>`
 $('.homeTop h1').prepend($('#logo svg').cloneNode(true))
 $('#goHome').onclick=()=>showHome(true)
 $('#homeTheme').onclick=()=>$('#theme').click()
 $('#homeNew').onclick=()=>writeTitle()
 $('#homeImport').onclick=chooseScore
 $('#homeFolder').onclick=()=>$('#folder').click()
 $('#homeAll').onclick=()=>homeCollection('all')
 $('#homeFind').oninput=homeResults
 $('#homeViews').onclick=e=>{
  if(e.target.dataset.scope){homeScope=e.target.dataset.scope;homeResults()}
 }
 $('#resumeTab').onclick=()=>resumeTab(false)
 $('#resumePlay').onclick=()=>resumeTab(true)
 $('#examples').open=!library.songs.some(t=>!t.starter)
 for(const item of starters){
  const [id,name,label]=item
  const button=document.createElement('button')
  button.className='riff';button.dataset.starter=id
  button.innerHTML='<i>'+icon('note')+'</i><span><b>'+name+'</b><small>'+label+'</small></span>'
  button.onclick=()=>{
   let index=library.songs.findIndex(t=>t.starter===id)
   if(index===-1){library.songs.unshift(createStarter(item));index=0}
   selectSong(index)
  }
  $('#riffs').append(button)
 }
 modal.addEventListener('close',()=>{if(home.open)refreshHome()})
 home.oncancel=e=>{e.preventDefault();resumeTab(false)}
 const toggle=$('#launchHome')
 let first=true
 try{first=localStorage.getItem('fretline-launch')!=='sheet'}catch{}
 toggle.setAttribute('aria-checked',first)
 toggle.onclick=()=>{
  first=!first
  toggle.setAttribute('aria-checked',first)
  try{localStorage.setItem('fretline-launch',first?'home':'sheet')}catch{}
 }
 // On a fresh Android install the demo is already on the sheet.
 // Do not open Home over its tour or reset an existing player's preferences.
 let newInstall=false
 if(location.origin==='https://appassets.androidplatform.net'){
  try{newInstall=localStorage.getItem(key)===null&&localStorage.getItem(tourKey)===null}catch{}
 }
 if(first&&!newInstall)showHome(false)
 else offerTour()
}
startLibrary()
