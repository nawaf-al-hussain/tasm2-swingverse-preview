// Preview service worker — plays the game worker's scene role entirely in
// the browser, so the full game runs on static hosting.
//
// The Manhattan world is delivered through an encrypted handshake
// (worker/index.js scene(), shared crypto in src/delivery.js): the client
// POSTs /scene/<hex>-<n> with a fresh 65-byte ephemeral P-256 public key;
// the server derives an ECDH key, AES-GCM-encrypts the at-rest plaintext
// block with additionalData = the URL pathname, and answers
// [serverPub(65) | iv(12) | ciphertext]. The client derives the same key
// from its own private key and decrypts in memory. This worker does the
// server side here — fresh keypair per request, plaintext read from the
// same-origin static file.
//
// Everything else passes straight through to the static host.
const curve={name:'ECDH',namedCurve:'P-256'}
const aes={name:'AES-GCM',length:256}
const enc=new TextEncoder()
const scenePath=/\/scene\/[0-9a-f]{16}-\d+$/

self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))

async function scene(request,url){
  const peer=await request.arrayBuffer()
  const pair=await crypto.subtle.generateKey(curve,false,['deriveKey'])
  const pub=await crypto.subtle.exportKey('raw',pair.publicKey)
  const peerKey=await crypto.subtle.importKey('raw',peer,curve,false,[])
  const key=await crypto.subtle.deriveKey({name:'ECDH',public:peerKey},
    pair.privateKey,aes,false,['encrypt'])
  const block=await fetch(new URL(url.pathname,self.registration.scope),{cache:'no-store'})
  if(!block.ok)return new Response(null,{status:404})
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const body=await crypto.subtle.encrypt(
    {name:'AES-GCM',iv,additionalData:enc.encode(url.pathname)},key,
    await block.arrayBuffer())
  const out=new Uint8Array(77+body.byteLength)
  out.set(new Uint8Array(pub),0);out.set(iv,65);out.set(new Uint8Array(body),77)
  return new Response(out,{headers:{'Content-Type':'application/octet-stream',
    'Cache-Control':'no-store'}})
}

self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url)
  if(url.origin!==self.location.origin)return
  // The game boots with the TASM2 swap on: bare navigations get the params.
  const scope=new URL(self.registration.scope)
  if(event.request.mode==='navigate'&&url.pathname===scope.pathname&&
     !url.searchParams.has('rig')){
    event.respondWith(Response.redirect(scope.href+'?who=spider&mode=classic&rig=asm2&spiderprobe=1',302))
    return
  }
  if(event.request.method==='POST'&&scenePath.test(url.pathname)){
    event.respondWith(scene(event.request,url))
    return
  }
  // This host serves the game under a repo path, but the code asks for a
  // few assets with origin-rooted absolute paths (the swap's model, the
  // spidey glbs). Re-root those under the scope — the same files the real
  // deployment serves at the root.
  if(event.request.method==='GET'&&!url.pathname.startsWith(scope.pathname)){
    event.respondWith(fetch(new URL(url.pathname.slice(1),scope.href)))
  }
})
