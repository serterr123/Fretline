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
  if(tabFiles)tabFiles.disconnect(++folderRequest)
  else {browserTabs=[];folderLabel();modal.close()}
 }
 $('#connect').onclick=chooseFolder
}
function chooseFolder(){
 if(tabFiles){
  folderParts=[]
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
function showFolder({name,rows,up}){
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
 body.append(filter,list)
 rows.sort((a,b)=>Number(!!b.dir)-Number(!!a.dir)||a.name.localeCompare(b.name,undefined,{numeric:true}))
 function drawFiles(){
  const found=rows.filter(row=>row.name.toLowerCase().includes(filter.value.trim().toLowerCase()))
  list.replaceChildren()
  if(!found.length)list.textContent=rows.length?'No matches.':'No MIDI or Guitar Pro files found.'
  for(const row of found){
   const button=document.createElement('button')
   button.innerHTML=icon(row.dir?'folder':'note')
   const text=document.createElement('span');text.textContent=row.name
   button.append(text)
   button.onclick=()=>tabFiles?browseFolder(row.index):readScoreFile(browserTabs[row.index])
   list.append(button)
  }
  list.scrollTop=0
 }
 filter.oninput=drawFiles;drawFiles()
}
window.folderReply=(request,result)=>{
 folderLabel()
 if(request!==folderRequest||!modal.open||!$('#folderBody'))return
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
