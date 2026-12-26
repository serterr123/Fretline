// Android retains the tree permission. Browsers can use a directory selection
// for this session without uploading the user's files.
const tabFiles=window.FretlineFiles
let folderRequest=0,folderParts=[],browserTabs=[]
function folderLabel(){
 $('#folder span').textContent=(tabFiles?.connected()||browserTabs.length)?'Tab folder':'Connect folder'
}
function folderFrame(){
 dialog('Tab folder','<div class="folderHeader"></div><div id="folderBody"></div><div class="sectionActions"><button id="detach">Disconnect</button><button class="primary" id="connect">Choose folder</button></div>')
 $('#detach').hidden=!tabFiles?.connected()&&!browserTabs.length
 $('#detach').onclick=()=>{
  if(tabFiles){tabFiles.cancelScan?.();tabFiles.disconnect(++folderRequest)}
  else {browserTabs=[];folderLabel();modal.close()}
 }
 $('#connect').onclick=chooseFolder
}
function chooseFolder(){
 if(tabFiles){
  folderParts=[]
  tabFiles.cancelScan?.()
  tabFiles.chooseFolder(++folderRequest)
 }else{
  const input=document.createElement('input')
  input.type='file';input.multiple=true;input.webkitdirectory=true
  input.onchange=()=>{
   browserTabs=Array.from(input.files).filter(f=>/\.(midi?|gp[3-8x]?)$/i.test(f.name))
   showBrowserTabs()
  }
  input.click()
 }
}
function browseFolder(index){
 folderParts=[]
 $('#folderBody').textContent='Opening…'
 tabFiles.browse(++folderRequest,index)
}
function showBrowserTabs(){
 folderLabel()
 showFolder({name:'Selected tabs',rows:browserTabs.map((f,index)=>({index,name:f.webkitRelativePath||f.name}))})
}
let folderQuery=''
function scanFolder(query){
 folderQuery=query
 $('#folderBody').innerHTML='<p role="status">Finding tabs in subfolders…</p><button id="stopScan">Cancel</button>'
 $('#stopScan').onclick=()=>{tabFiles.cancelScan();browseFolder(-1)}
 tabFiles.subfolders(++folderRequest)
}
modal.addEventListener('close',()=>{
 if(!modal.open){tabFiles?.cancelScan?.();folderParts=[]}
})
function showFolder({name,rows,up,recursive=false,partial=false}){
 folderFrame()
 const head=$('.folderHeader')
 if(up){
  const back=document.createElement('button')
  back.textContent='↑ Up';back.onclick=()=>browseFolder(-2);head.append(back)
 }
 const title=document.createElement('strong')
 title.textContent=name;head.append(title)
 const body=$('#folderBody')
 const filter=document.createElement('input')
 filter.type='search';filter.placeholder='Find a tab or folder'
 filter.setAttribute('aria-label',filter.placeholder)
 const list=document.createElement('div')
 list.className='folderList'
 body.append(filter)
 if(tabFiles?.subfolders){
  const tools=document.createElement('div')
  tools.className='row folderTools'
  tools.innerHTML='<button id="deepSearch"></button><button id="refreshFolder">Refresh</button>'
  tools.firstChild.textContent=recursive?'This folder only':'Include subfolders'
  tools.firstChild.onclick=()=>recursive?browseFolder(-1):scanFolder(filter.value)
  tools.lastChild.onclick=()=>recursive?scanFolder(filter.value):browseFolder(-1)
  body.append(tools)
  if(recursive)filter.value=folderQuery
 }
 if(partial){
  const warning=document.createElement('p')
  warning.textContent='Some folders were unavailable or too large. Open a smaller folder for more results.'
  body.append(warning)
 }
 body.append(list)
 rows.sort((a,b)=>Number(!!b.dir)-Number(!!a.dir)||collator.compare(a.name,b.name))
 function drawFiles(){
  const terms=searchKey(filter.value).split(/\s+/).filter(Boolean)
  const found=rows.filter(row=>terms.every(word=>searchKey(row.name).includes(word)))
  list.replaceChildren()
  if(!found.length)list.textContent=rows.length?'No matches.':'No MIDI or Guitar Pro files found.'
  let offset=0
  function page(){
   for(const row of found.slice(offset,offset+80)){
   const button=document.createElement('button')
   button.innerHTML=icon(row.dir?'folder':'note')
   const text=document.createElement('span');text.textContent=row.name
   button.append(text)
   button.onclick=()=>tabFiles?browseFolder(row.index):readScoreFile(browserTabs[row.index])
   list.append(button)
   }
   offset+=80
   if(offset<found.length){
    const more=document.createElement('button')
    more.textContent='Show more · '+(found.length-offset)+' remaining'
    more.onclick=()=>{more.remove();page()}
    list.append(more)
   }
  }
  page()
  list.scrollTop=0
 }
 filter.oninput=drawFiles;drawFiles()
}
let sharedRequest=0
window.folderReply=(request,result)=>{
 if(!song||importSaving){pendingFiles.push([request,result]);return}
 if(request<0&&result.incoming){
  importJob++
  sharedRequest=request
  folderParts=[]
  if(tour.open)tour.close()
  if(menu.open)menu.close()
  if(playback.open)playback.close()
  if(fullSheet)setFull(false)
  dialog('Opening shared tab','<p id="incomingFile">Reading the attachment…</p>')
  return
 }
 folderLabel()
 if(!modal.open)return
 if(request<0){
  if(request!==sharedRequest||!$('#incomingFile'))return
  if(result.error){
   folderParts=[]
   $('#incomingFile').textContent=result.error
   return
  }
 }else if(request!==folderRequest||!$('#folderBody'))return
 if(result.detached){modal.close();return}
 if(result.cancelled)return
 if(result.chunk!=null){
  const binary=atob(result.chunk)
  folderParts.push(Uint8Array.from(binary,c=>c.charCodeAt(0)))
  return
 }
 if(result.file){
  const file=new File(folderParts,result.file)
  folderParts=[]
  readScoreFile(file)
 }else if(result.error){
  folderParts=[]
  $('#folderBody').textContent=result.error
  $('#detach').hidden=!tabFiles.connected()
 }else showFolder(result)
}
$('#folder').onclick=()=>{
 folderFrame()
 if(tabFiles?.connected())browseFolder(-1)
 else if(browserTabs.length)showBrowserTabs()
 else{
  $('#folderBody').textContent='Pick a folder of Guitar Pro or MIDI files. Open a file to import a copy. Edits stay in Fretline. '+(tabFiles?'Android remembers your folder until you disconnect.':'In a browser, access lasts until you reload.')
 }
}
folderLabel()
