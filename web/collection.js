// Local library organization never changes files in the connected folder.
// Always use the tab object as identity, even with repeated titles or filters.
const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'})
const catalog={view:'all',search:'',folder:'',sort:'recent'}
function shelfFolders(){
 return (library.folders??=[]).slice().sort(collator.compare)
}
function folderOptions(select,selected,all=false){
 select.add(new Option(all?'All folders':'Unfiled',''))
 if(all)select.add(new Option('Unfiled','-'))
 for(const folder of shelfFolders())select.add(new Option(folder,'/'+folder))
 select.value=selected
 if(select.selectedIndex<0)select.selectedIndex=0
}
function searchKey(value){
 return value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
}
function visibleTabs(filters=catalog){
 const entries=library.songs.slice().sort((a,b)=>(b.openedAt||0)-(a.openedAt||0))
 const visible=filters.view==='recent'?entries.filter(t=>t.openedAt).slice(0,10):entries
 const words=searchKey(filters.search).split(/\s+/).filter(Boolean)
 const results=visible.filter(t=>{
  if(filters.view==='stars'&&!t.favorite)return false
  if(filters.folder==='-'?t.shelf:filters.folder&&filters.folder!=='/'+t.shelf)return false
  const text=searchKey([t.name,t.artist,t.shelf].join(' '))
  return words.every(w=>text.includes(w))
 })
 if(filters.sort==='title')results.sort((a,b)=>collator.compare(a.name,b.name))
 if(filters.sort==='artist')results.sort((a,b)=>Number(!a.artist)-Number(!b.artist)||collator.compare(a.artist||'',b.artist||'')||collator.compare(a.name,b.name))
 return results
}
function favoriteButton(t,refresh){
 const star=document.createElement('button')
 star.className='starTab'
 star.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 2.8l2.9 6 6.7.9-4.8 4.7 1.1 6.7-5.9-3.2-5.9 3.2 1.1-6.7-4.8-4.7 6.7-.9Z"/></svg>'
 star.setAttribute('aria-label','Favorite '+t.name)
 star.setAttribute('aria-pressed',String(!!t.favorite))
 star.onclick=()=>{
  t.favorite=!t.favorite;save([t])
  if(refresh)refresh()
  else star.setAttribute('aria-pressed',String(t.favorite))
 }
 return star
}
function refreshTabs(){
 const list=$('#list'),items=visibleTabs()
 list.replaceChildren()
 for(const el of document.querySelectorAll('#views button'))el.setAttribute('aria-pressed',el.dataset.view===catalog.view)
 $('#resultCount').textContent=items.length+(items.length===1?' tab':' tabs')
 if(!items.length){
  const empty=document.createElement('p')
  empty.textContent=catalog.search||catalog.folder?'No matching tabs. Try a different search or folder.':catalog.view==='stars'?'Tap a star beside a tab to save it here.':'Open a tab to see it here.'
  list.append(empty)
 }
 const date=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric'})
 for(const t of items){
  const row=document.createElement('div')
  row.className='row item'
  row.innerHTML='<button class="openTab">'+icon('note')+'<span><b></b><small></small></span></button><button class="tabInfo" aria-label="Tab details">•••</button>'
  const open=row.firstElementChild,info=row.lastElementChild
  open.classList.toggle('current',song===t)
  open.querySelector('b').textContent=t.name
  const count=measures(t)
  open.querySelector('small').textContent=[t.artist,t.shelf,catalog.view==='recent'&&t.openedAt?date.format(t.openedAt):'',count+(count===1?' bar':' bars'),t.bpm+' BPM'].filter(Boolean).join(' · ')
  open.onclick=()=>selectSong(library.songs.indexOf(t))
  open.after(favoriteButton(t,catalog.view==='stars'?refreshTabs:null))
  info.setAttribute('aria-label','Tab details for '+t.name)
  info.onclick=()=>editTabDetails(t)
  list.append(row)
 }
}
function openCollection(){
 dialog('My tabs','<div id="catalog"><input id="findTab" type="search" aria-label="Search tabs" placeholder="Search title, artist or folder">'+
  '<div id="views"><button data-view="all">All</button><button data-view="stars">Favorites</button><button data-view="recent">Recent</button></div>'+
  '<div class="catalogRow"><select id="shelf" aria-label="Folder"></select><select id="sortTabs" aria-label="Sort tabs"><option value="recent">Last opened</option><option value="title">Title A–Z</option><option value="artist">Artist A–Z</option></select></div>'+
  '<div class="row"><small id="resultCount" aria-live="polite"></small><button id="manageShelves">'+icon('folder')+'Folders</button></div></div><div id="list"></div>')
 folderOptions($('#shelf'),catalog.folder,true)
 catalog.folder=$('#shelf').value
 $('#findTab').value=catalog.search
 $('#sortTabs').value=catalog.sort
 $('#findTab').oninput=e=>{catalog.search=e.target.value;refreshTabs()}
 $('#views').onclick=e=>{if(e.target.dataset.view){catalog.view=e.target.dataset.view;refreshTabs()}}
 $('#sortTabs').onchange=e=>{catalog.sort=e.target.value;refreshTabs()}
 $('#shelf').onchange=e=>{catalog.folder=e.target.value;refreshTabs()}
 $('#manageShelves').onclick=()=>manageShelves()
 refreshTabs()
 modal.scrollTop=0
}
function editTabDetails(t,fromSheet=false){
 dialog('Tab details','<form id="tabDetails"><label for="tabTitle">Title</label><input id="tabTitle" type="text" required maxlength="64">'+
  '<label for="tabArtist">Artist</label><input id="tabArtist" type="text" maxlength="96" placeholder="Optional">'+
  '<label for="tabShelf">Folder</label><select id="tabShelf"></select><input id="inlineFolder" type="text" maxlength="48" placeholder="New folder name" aria-label="New folder name" hidden>'+
  '<p id="err" role="alert"></p><div class="row"><button id="backToTabs" type="button">Back</button><button class="primary">Save changes</button></div></form><button id="deleteTab" class="wide">Delete tab</button>')
 $('#tabTitle').value=t.name;$('#tabArtist').value=t.artist||''
 const folders=$('#tabShelf')
 folderOptions(folders,t.shelf?'/'+t.shelf:'')
 folders.add(new Option('＋ New folder…','+'))
 folders.onchange=()=>{$('#inlineFolder').hidden=folders.value!=='+'}
 const back=fromSheet?()=>modal.close():openCollection
 $('#backToTabs').onclick=back
 $('#tabDetails').onsubmit=e=>{
  e.preventDefault()
  const name=$('#tabTitle').value.trim(),artist=$('#tabArtist').value.trim()
  if(!name){$('#err').textContent='Enter a title.';return}
  let folder=folders.value.slice(1)
  if(folders.value==='+'){
   folder=$('#inlineFolder').value.trim()
   if(!validShelf(folder))return
   library.folders.push(folder)
  }
  Object.assign(t,{name,artist,shelf:folder})
  save([t]);if(song===t)headline()
  back()
 }
 $('#deleteTab').onclick=()=>{
  dialog('Delete this tab?','<p id="confirm"></p><button id="remove" class="primary wide">Delete tab</button><button class="wide" id="cancel">Cancel</button>')
  $('#confirm').textContent='“'+t.name+'” will be removed from this device.'
  $('#cancel').onclick=()=>editTabDetails(t,fromSheet)
  $('#remove').onclick=()=>{
   library.songs.splice(library.songs.indexOf(t),1)
   if(t.positionKey)try{localStorage.removeItem(t.positionKey)}catch{}
   if(!library.songs.length)library.songs.push({name:'Untitled',bpm:96,bars:[blank()]})
   if(t===song){cursor=0;selectSong(0)}
   else{library.active=library.songs.indexOf(song);save();openCollection()}
  }
 }
}
function validShelf(name,previous){
 if(!name||shelfFolders().some(k=>k!==previous&&collator.compare(k,name)===0)){
  $('#err').textContent=name?'That folder already exists.':'Enter a folder name.'
  return false
 }
 return true
}
function manageShelves(previous){
 dialog('Folders','<p>Organize your saved tabs here. Files in connected folders stay where they are.</p>'+
  '<form id="folderForm" class="row"><input id="folderName" type="text" required maxlength="48" placeholder="Folder name" aria-label="Folder name"><button class="primary">'+(previous?'Rename':'Create')+'</button></form><p id="err" role="alert"></p><div id="shelfList"></div><button id="toLibrary" class="wide">Back to My tabs</button>')
 $('#toLibrary').onclick=openCollection
 $('#folderName').value=previous||''
 $('#folderForm').onsubmit=e=>{
  e.preventDefault()
  const name=$('#folderName').value.trim()
  if(!validShelf(name,previous))return
  if(previous)replaceShelf(previous,name)
  else library.folders.push(name)
  save(library.songs);manageShelves()
 }
 for(const folder of shelfFolders()){
  const row=document.createElement('div')
  row.className='shelfItem row'
  row.innerHTML='<button></button><button class="square" aria-label="Rename folder">'+icon('pen')+'</button><button class="square" aria-label="Remove folder">'+icon('trash')+'</button>'
  row.firstChild.textContent=folder
  row.firstChild.onclick=()=>{Object.assign(catalog,{folder:'/'+folder,view:'all',search:''});openCollection()}
  row.children[1].onclick=()=>manageShelves(folder)
  row.lastChild.onclick=()=>{
   dialog('Remove folder?','<p id="confirm"></p><button id="removeShelf" class="wide primary">Remove folder</button><button id="cancel" class="wide">Cancel</button>')
   $('#confirm').textContent='Tabs in “'+folder+'” will move to Unfiled. All tabs will be kept.'
   $('#cancel').onclick=()=>manageShelves()
   $('#removeShelf').onclick=()=>{replaceShelf(folder,'');save(library.songs);manageShelves()}
  }
  $('#shelfList').append(row)
 }
}
function replaceShelf(old,name){
 library.folders=library.folders.filter(k=>k!==old)
 if(name)library.folders.push(name)
 for(const t of library.songs)if(t.shelf===old)t.shelf=name
 if(catalog.folder==='/'+old)catalog.folder=name?'/'+name:''
}
