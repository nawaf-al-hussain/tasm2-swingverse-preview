// The swingverse animation capture: boots each character in the offline
// capture build, pauses the motor, and drives the player's own update()
// with synthetic actions for every state the engine knows — recording the
// rig's bone tracks per tick. The output (data/<id>.json) is the raw
// material for the animation viewer site; re-running this after new
// animations land (procedural states or baked pack clips) regenerates it.
//
//   node scripts/anim-capture.mjs [who ...]     default: all characters
import {chromium} from '/home/z/my-project/earthtojake/node_modules/playwright-core/index.mjs'
import {spawn} from 'node:child_process'
import {mkdirSync,writeFileSync,existsSync,accessSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const HERE=dirname(fileURLToPath(import.meta.url))            // /home/z/my-project/scripts
const SITE=join(HERE,'..','anim-viewer-site')                 // deliverable, outside earthtojake
const DATA=join(SITE,'data')
const GAME='/home/z/my-project/earthtojake'
const BASE='http://localhost:8123'
const FPS=30

// The catalog: every animation the engine draws, by the action that draws
// it. name -> {ticks, speed, action(tick) fields}. Ground states walk the
// same rig; the swing family hangs off a synthetic anchor above the body.
const SEGMENTS=[
  {name:'idle',        ticks:75, speed:0,    act:t=>({mode:'ground'})},
  {name:'walk',        ticks:90, speed:2.55, act:t=>({mode:'ground',vel:[0,0,2.55]})},
  {name:'run',         ticks:90, speed:7.6,  act:t=>({mode:'ground',vel:[0,0,7.6]})},
  {name:'sprint',      ticks:75, speed:17.4, act:t=>({mode:'ground',vel:[0,0,17.4]})},
  {name:'skid',        ticks:48, speed:11,   act:t=>({mode:'ground',vel:[0,0,11],move:'skid'})},
  {name:'perch',       ticks:45, speed:0,    act:t=>({mode:'ground',move:'perch'})},
  {name:'jump',        ticks:45, speed:3,    act:t=>({mode:'jump',vel:[0,6.4,3]})},
  {name:'fall',        ticks:60, speed:2,    act:t=>({mode:'air',vel:[0,-9.4,2]})},
  {name:'dive',        ticks:60, speed:0,    act:t=>({mode:'air',dive:true,vel:[0,-13.5,0]})},
  {name:'wallrun',     ticks:60, speed:8,    act:t=>({mode:'air',vel:[0,2.2,7.4],runWall:[1,0,0]})},
  {name:'land-step',   ticks:36, speed:2,    act:t=>({mode:'land',impact:5,vel:[0,0,2]})},
  {name:'land-crouch', ticks:48, speed:1,    act:t=>({mode:'land',impact:15,vel:[0,0,1]})},
  {name:'land-roll',   ticks:54, speed:8,    act:t=>({mode:'land',impact:30,vel:[0,0,8]})},
  {name:'land-three',  ticks:48, speed:2,    act:t=>({mode:'land',impact:40,vel:[0,0,2]})},
  {name:'swing-point', ticks:120,speed:9,    act:t=>({mode:'swing',vel:[0,0,9],anchor:[0,4.2,-2],hand:1,tension:1})},
  {name:'swing-corner',ticks:120,speed:9,    act:t=>({mode:'swing',vel:[0,0,9],anchor:[0.8,4.2,-2],hand:1,tension:1,move:'corner',cornerLeft:[-1,0,0]})},
  {name:'zip',         ticks:48, speed:12,   act:t=>({mode:'swing',vel:[0,4.5,10],anchor:[0,3.6,-3],hand:1,move:'zip'})},
  {name:'swim',        ticks:90, speed:2.2,  act:t=>({mode:'swim',vel:[0,0,2.2]})},
]
const DANCES=[['moonwalk',9],['sway',5],['gun',3.4],['wave',3.2],['heart',3.8],['box',3.6]]
const CHARS=['spider','gwen','miles','miles-fn','tam','nia']

// In-page recorder: pauses the motor, then replays ticks through the
// player's own update and reads the rig. Vectors are cloned from the
// player's own live Vector3s so the solvers see real three objects.
const RECORDER=()=>{window.__anim={
  ready(){return typeof rook!=='undefined'&&rook&&rook.bones&&rook.bones.length},
  names(){return rook.bones.map(b=>b.name)},
  rest(){rook.root.updateMatrixWorld(true)
    return rook.bones.map(b=>[b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w,
      +b.position.x.toFixed(5),+b.position.y.toFixed(5),+b.position.z.toFixed(5)])},
  animations(){return (rook.animations||[]).map(c=>({name:c.name,duration:c.duration}))},
  V(a){const v=rook.feet[0].clone().setScalar(0);if(a)v.set(a[0],a[1],a[2]);return v},
  // One tick: build the action, call the engine, read the rig.
  tick(c){const a=c.a||{};const action={mode:a.mode||'ground',age:c.t-(a.age0||0),
    velocity:this.V(a.vel),hand:a.hand||0,
    anchor:a.anchor?this.V(a.anchor):null,wall:null,support:null,grade:null,sample:null,
    impact:a.impact||0,tension:a.tension||0,dive:!!a.dive,touchdown:Infinity,rise:0,crest:0,
    boundary:false,ascent:null,hoist:null,holdDist:0,releaseRise:0,
    move:a.move||null,moveAge:a.move!=null?c.t-(a.age0||0):0,flow:0,
    releaseQuality:0,releaseAge:Infinity,hang:a.hang||0,speed:c.s,swivel:0,
    cornerLeft:a.cornerLeft?this.V(a.cornerLeft):null,cornerRight:null,runWall:a.runWall?this.V(a.runWall):null}
    rook.update(c.t,c.dt,c.s,c.r,action)
    rook.root.updateMatrixWorld(true)
    const out=new Float32Array(rook.bones.length*7)
    for(let i=0;i<rook.bones.length;i++){const b=rook.bones[i]
      out[i*7]=b.quaternion.x;out[i*7+1]=b.quaternion.y;out[i*7+2]=b.quaternion.z;out[i*7+3]=b.quaternion.w
      out[i*7+4]=b.position.x;out[i*7+5]=b.position.y;out[i*7+6]=b.position.z}
    return {root:[+rook.root.position.x.toFixed(4),+rook.root.position.y.toFixed(4),
      +rook.root.position.z.toFixed(4),+rook.root.quaternion.x.toFixed(4),
      +rook.root.quaternion.y.toFixed(4),+rook.root.quaternion.z.toFixed(4),+rook.root.quaternion.w.toFixed(4)],
      bones:Array.from(out).map(v=>+v.toFixed(4))}},
  // A whole segment in one round trip: N ticks of the same action family.
  segment(name,ticks,speed,actFnSrc,age0=0){
    const actFn=eval(actFnSrc);const frames=[];const dt=1/30
    for(let k=0;k<ticks;k++){const t=k*dt
      frames.push(this.tick({t,dt,s:speed,r:k===0,a:{...actFn(t),age0}}))}
    return frames},
}}

function serve(){ // out/capture static server, unless already up
  return new Promise(res=>{
    fetch(BASE+'/').then(r=>res(r.ok)).catch(()=>{
      const p=spawn('node',[join(GAME,'scripts/serve-capture.mjs')],{cwd:GAME,detached:true,stdio:'ignore'})
      p.unref();setTimeout(()=>res(true),800)})})
}

async function boot(page,who){ // capture build -> title -> play -> rook
  await page.goto(`${BASE}/?who=${who}&spiderprobe=1&t=${Date.now()}`,
    {waitUntil:'commit',timeout:60000})
  for(let i=0;i<45;i++){
    await page.waitForTimeout(1500)
    if(await page.evaluate(()=>window.__anim&&window.__anim.ready()))return true
    if(i===2||i===6)await page.keyboard.press('Escape').catch(()=>{})
    if(i===10)await page.keyboard.press('Enter').catch(()=>{})
    if(i===14){await page.mouse.click(640,400).catch(()=>{});await page.keyboard.press('Escape').catch(()=>{})}
  }
  return false
}

// One character: boot, then record every segment + dances. The motor keeps
// running underneath, but each reading happens inside the same JS task as
// the synthetic update that produced it, so the capture always reads its
// own pose. A WebGL context loss reloads the page mid-run — every job is
// retried against a fresh boot, and segments are state-independent (each
// starts with reset=true), so a reload costs one retry, not the capture.
async function capture(page,who){
  if(!await boot(page,who))return {who,error:'boot failed'}
  const names=await page.evaluate(()=>window.__anim.names())
  const rest=await page.evaluate(()=>window.__anim.rest())
  const baked=await page.evaluate(()=>window.__anim.animations())
  const clips={}
  // The job list: procedural segments, then the six dances. Each job is
  // one evaluate round trip (the whole segment ticks inside the page).
  const jobs=SEGMENTS.map(seg=>({name:seg.name,ticks:seg.ticks,speed:seg.speed,
    srcFn:`(t)=>({${Object.entries(seg.act(0)).map(([k,v])=>`${k}:${JSON.stringify(v)}`).join(',')}})`}))
  jobs.push(...DANCES.map(([dance,secs])=>({name:'dance-'+dance,ticks:Math.round(secs*FPS),
    speed:0,dance})))
  for(const job of jobs){
    for(let attempt=0;attempt<3;attempt++){
      try{
        let frames
        if(job.dance){
          // The groove kills itself on the reset tick, so reset first, then
          // start the dance, then record with no resets in the loop.
          await page.evaluate(()=>window.__anim.tick({t:0,dt:1/30,s:0,r:true,a:{mode:'ground'}}))
          await page.evaluate(d=>{rook.playDance?rook.playDance(d):rook.toggleDance()},job.dance)
          frames=await page.evaluate(([ticks])=>{
            const dt=1/30,frames=[]
            for(let k=0;k<ticks;k++)frames.push(window.__anim.tick({t:(k+1)*dt,dt,s:0,r:false,a:{mode:'ground'}}))
            return frames},[job.ticks])
          // A step in the air hands the figure back: one airborne tick stops the dance.
          await page.evaluate(()=>window.__anim.tick({t:0,dt:1/30,s:0,r:false,a:{mode:'air',vel:[0,-1,0]}}))
        }else{
          frames=await page.evaluate(([fn,ticks,speed])=>
            window.__anim.segment(null,ticks,speed,fn),[job.srcFn,job.ticks,job.speed])
        }
        clips[job.name]={fps:FPS,duration:+(job.ticks/FPS).toFixed(3),frames}
        console.log(`  ${job.name}: ${job.ticks} ticks`)
        break
      }catch(e){
        console.log(`  ${job.name} attempt ${attempt+1} failed: ${String(e).slice(0,80)}`)
        if(!await boot(page,who))throw Error('re-boot failed')
      }
    }
    if(!clips[job.name])throw Error('segment failed after retries: '+job.name)
  }
  const out={who,names,rest,baked,clips}
  mkdirSync(DATA,{recursive:true})
  writeFileSync(join(DATA,`${who}.json`),JSON.stringify(out))
  const MB=(JSON.stringify(out).length/1048576).toFixed(1)
  console.log(`= ${who}: ${Object.keys(clips).length} clips, ${names.length} bones, ${MB} MB`)
  return {who,clips:Object.keys(clips).length}
}

async function main(){
  const whos=process.argv.slice(2).length?process.argv.slice(2):CHARS
  mkdirSync(DATA,{recursive:true})
  await serve()
  const browser=await chromium.connectOverCDP('http://localhost:9222')
  const ctx=browser.contexts()[0]||await browser.newContext()
  // A long-lived page under swiftshader eventually crashes; each character
  // gets a fresh page and up to three whole-capture attempts.
  for(const p of ctx.pages().slice(1))await p.close().catch(()=>{})
  const results=[]
  for(const who of whos){
    console.log('capturing',who)
    let result=null
    for(let attempt=0;attempt<3&&!result;attempt++){
      const page=await ctx.newPage()
      await page.addInitScript(RECORDER)
      try{result=await capture(page,who)}
      catch(e){console.log('ERROR',who,'attempt',attempt+1,String(e).slice(0,120))}
      await page.close().catch(()=>{})
    }
    results.push(result||{who,error:'all attempts failed'})
  }
  writeFileSync(join(SITE,'capture-report.json'),JSON.stringify(results,null,1))
  console.log('done:',JSON.stringify(results))
}
main().catch(e=>{console.error(e);process.exit(1)})
