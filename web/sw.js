// Version each shell independently from the much larger sound bank.
// Only public assets on this exact origin are eligible. No user files enter Cache Storage.
const shell='fretline-shell-__SHELL__',bank='fretline-audio-__BANK__'
const root=self.registration.scope
const assets=['','manifest.webmanifest','pick192.png','pick512.png']
async function downloadBank(){
 const cache=await caches.open(bank)
 if(await cache.match(root+'sounds/ready'))return
 // One transfer for all presets. Store separate responses for low-memory playback.
 const res=await fetch(root+'instruments.bin')
 if(!res.ok)throw Error('Missing instruments')
 const raw=new Uint8Array(await res.arrayBuffer())
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',raw))
 if(Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')!=='__BANK__')throw Error('Incomplete instruments')
 const start=raw.indexOf(10)+1
 const index=JSON.parse(new TextDecoder().decode(raw.subarray(0,start)))
 for(const [i,[at,size]] of index.entries()){
  const data=raw.subarray(start+at,start+at+size)
  await cache.put(root+'sounds/'+i+'.ogg',new Response(data,{headers:{'Content-Type':'audio/ogg'}}))
 }
 await cache.put(root+'sounds/ready',new Response('ok'))
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(shell)
 await cache.addAll(assets.map(path=>new Request(root+path,{cache:'reload'})))
 await downloadBank()
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(/^fretline-(shell|audio)-/.test(key)&&key!==shell&&key!==bank)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(root))return
 const path=req.url.slice(root.length).split('?')[0]
 const sound=/^sounds\/\d+\.ogg$/.test(path)
 if(!sound&&!assets.includes(path)&&path!=='index.html')return
 const key=path==='index.html'?'':path
 event.respondWith(caches.match(root+key,{cacheName:sound?bank:shell}).then(hit=>hit||fetch(req)))
})
