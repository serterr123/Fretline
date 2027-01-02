// Keep small libraries compatible with the original synchronous format. Once
// they outgrow it, commit the entire collection before replacing the old value
// with a pointer. From then on an edit writes only the changed song and index.
const key='fretline-v1',dbMarker='{"storage":"fretline-tabs-v2"}'
let library,song,libraryDB,openingDB,largeLibrary=false
const songIds=new WeakMap(),dirtySongs=new WeakMap()
let nextSongId=1,migrations=0
function openLibraryDB(){
 if(!openingDB)openingDB=new Promise((resolve,reject)=>{
  const request=indexedDB.open('fretline-tabs-v2',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('tabs')
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>{
   libraryDB=request.result
   const connection=libraryDB
   connection.onversionchange=()=>connection.close()
   connection.onclose=()=>{libraryDB=null;openingDB=null}
   resolve(libraryDB)
  }
 }).catch(error=>{openingDB=null;throw error})
 return openingDB
}
function readLibraryDB(db){
 return new Promise((resolve,reject)=>{
  const store=db.transaction('tabs').objectStore('tabs')
  const index=store.get(0)
  index.onerror=()=>reject(index.error)
  index.onsuccess=()=>{
   const saved=index.result
   if(!saved?.songs?.length||!saved.songs[saved.active])return reject(Error('Missing library index'))
   const reads=saved.songs.map(id=>new Promise((done,fail)=>{
    const read=store.get(id)
    read.onerror=()=>fail(read.error)
    read.onsuccess=()=>{
     try{
      const tab=JSON.parse(read.result)
      songIds.set(tab,id)
      nextSongId=Math.max(nextSongId,id+1)
      done(tab)
     }catch(error){fail(error)}
    }
   }))
   Promise.all(reads).then(songs=>resolve({...saved,songs}),reject)
  }
 })
}
async function persistLibrary(next,changed){
 if(largeLibrary)return writeLibraryDB(next,changed)
 if(!migrations){
  if(localStorage.getItem(key)===dbMarker)throw Error('Library moved in another window')
  const json=JSON.stringify(next)
  try{
   if(json.length<3*1024*1024||!window.indexedDB){
    localStorage.setItem(key,json)
    return
   }
  }catch(error){
   if(error.name!=='QuotaExceededError')throw error
  }
 }
 // Keep using the original storage if migration fails. A concurrent edit
 // during migration must follow the first transaction into the database.
 migrations++
 try{
  await writeLibraryDB(next,next.songs)
  if(!largeLibrary)localStorage.setItem(key,dbMarker)
  largeLibrary=true
 }finally{migrations--}
}
async function writeLibraryDB(next,changed){
 // A failed or pending write must be included in the next snapshot, even
 // when the user has switched songs. Only clear a matching revision.
 for(const tab of changed)dirtySongs.set(tab,{})
 const writes=[]
 const ids=next.songs.map(tab=>{
  if(!songIds.has(tab)){
   songIds.set(tab,nextSongId++)
   dirtySongs.set(tab,{})
  }
  const id=songIds.get(tab)
  if(dirtySongs.has(tab))writes.push([id,JSON.stringify(tab),tab,dirtySongs.get(tab)])
  return id
 })
 const index={...next,songs:ids,folders:next.folders?.slice()}
 const db=libraryDB||await openLibraryDB()
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('tabs','readwrite'),store=tx.objectStore('tabs')
  tx.onabort=()=>reject(tx.error||Error('Library transaction cancelled'))
  tx.oncomplete=resolve
  try{
   store.put(index,0)
   for(const [id,json] of writes)store.put(json,id)
   const keep=new Set([0,...ids]),keys=store.getAllKeys()
   keys.onsuccess=()=>{for(const id of keys.result)if(!keep.has(id))store.delete(id)}
  }catch(error){tx.abort();reject(error)}
 })
 for(const [,,tab,revision] of writes)if(dirtySongs.get(tab)===revision)dirtySongs.delete(tab)
}
function storageError(error){
 return error.name==='QuotaExceededError'?
  'Couldn’t save. Free some device storage and try again. Keep Fretline’s data.':
  'Couldn’t save to this device. Check that site storage is enabled and try again.'
}
// Keep full score serialization out of rapid control taps. Commit a burst
// together, with a bounded delay during continuous use and a flush on stop.
let controlTimer=0,controlStart=0,pendingControl=null
function saveControls(selectionOnly=false){
 // Rapid track changes only need the final selected part. stop(), page
 // hide and any immediate song edit also commit the pending selection.
 if(!playing&&!selectionOnly)return save()
 if(pendingControl&&pendingControl!==song)flushControls()
 if(!pendingControl)controlStart=performance.now()
 pendingControl=song
 clearTimeout(controlTimer)
 controlTimer=setTimeout(flushControls,Math.min(playing?800:180,Math.max(0,controlStart+(length()>8192?8000:4000)-performance.now())))
}
function flushControls(){
 if(!pendingControl)return
 const tab=pendingControl
 pendingControl=null
 clearTimeout(controlTimer)
 bufferPlayback()
 if(library.songs.includes(tab))return save([tab])
}
function save(changed=[song]){
 if(!song||importSaving)return
 if(pendingControl&&Array.isArray(changed)&&changed.includes(pendingControl)){
  clearTimeout(controlTimer)
  pendingControl=null
 }
 return persistLibrary(library,changed).catch(error=>message(storageError(error)))
}
let importSaving=false
const pendingFiles=[]
function deliverFiles(){
 while(pendingFiles.length)window.folderReply(...pendingFiles.shift())
}
async function startLibrary(){
 const loading=document.createElement('dialog')
 try{
  let saved
  try{saved=localStorage.getItem(key)}catch{}
  if(saved===dbMarker){
   largeLibrary=true
   loading.textContent='Opening your tabs…'
   loading.oncancel=e=>e.preventDefault()
   document.body.append(loading)
   loading.showModal()
   library=await readLibraryDB(await openLibraryDB())
  }else library=saved?JSON.parse(saved):{songs:[bandDemo()],active:0}
  if(!library.songs?.[library.active])throw Error('Missing active tab')
 }catch{
  // Never save a demo over a library that failed to open.
  loading.innerHTML='<p>Couldn’t open your saved tabs. Keep the app installed and check available storage.</p><button class="primary wide">Try again</button>'
  loading.querySelector('button').onclick=()=>location.reload()
  loading.oncancel=e=>e.preventDefault()
  if(!loading.open){document.body.append(loading);loading.showModal()}
  return
 }
 loading.remove()
 song=library.songs[library.active]
 startEditor()
 initHome()
 deliverFiles()
}
