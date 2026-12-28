// Included only in the public browser version.
function browserInstall(){
 const panel=document.createElement('div')
 panel.id='installPanel'
 panel.innerHTML='<button id="installApp">Install Fretline</button><small id="offlineState" role="status"></small>'
 $('#appPanel').append(panel)
 const state=$('#offlineState'),button=$('#installApp')
 let promptInstall
 function standalone(){return matchMedia('(display-mode: standalone)').matches||navigator.standalone}
 button.hidden=standalone()
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptInstall=e})
 window.addEventListener('appinstalled',()=>{button.hidden=true})
 button.onclick=async()=>{
  if(promptInstall){
   const ask=promptInstall
   promptInstall=null
   await ask.prompt()
  }else{
   menu.close()
   dialog('Install Fretline','<p>In Chrome, open the browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>. On iPhone, use Safari’s Share menu and choose <b>Add to Home Screen</b>.</p><p>Wait for “Ready offline” in the pick menu before disconnecting. Saved tabs live on this device. Export important work before clearing browser data.</p>')
  }
 }
 if(!('serviceWorker' in navigator)){
  state.textContent='Offline mode unavailable in this browser.'
  return
 }
 const ready=()=>{state.textContent='Ready offline · All instruments'}
 const failed=()=>{state.textContent='Offline setup incomplete. Reopen online to retry.'}
 state.textContent='Saving app and sounds for offline use · 13 MB'
 navigator.serviceWorker.addEventListener('controllerchange',ready)
 navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
  if(reg.active)ready()
  const watch=()=>{
   const worker=reg.installing
   worker?.addEventListener('statechange',()=>{
    if(worker.state==='redundant'&&!reg.active)failed()
    if(worker.state==='activated')ready()
   })
  }
  reg.onupdatefound=watch
  watch()
  navigator.serviceWorker.ready.then(ready)
 }).catch(failed)
}
browserInstall()
