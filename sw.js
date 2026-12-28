// No service worker here: any previously installed worker (the swap-era
// redirect, later a pass-through) unregisters itself and stops.
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys();for(const k of keys)await caches.delete(k)
  await self.registration.unregister()
})()))
self.addEventListener('fetch',()=>{})
