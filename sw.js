// The swap-era worker that redirected the root to the game is gone. This
// build shows the attached TASM2 model only. An empty fetch handler with no
// respondWith is pure pass-through; install/activate take over from any
// previously installed worker immediately.
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',()=>{})
