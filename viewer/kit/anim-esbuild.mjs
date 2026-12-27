// The animation viewer's fallback build: esbuild instead of vite (the vite
// config loader resolves 'vite' outside the game's node_modules). Same
// defines injected into the bundle, so the game's own pack loader runs
// unmodified. Static files are copied after the bundle.
//   node scripts/anim-esbuild.mjs
import {execFileSync} from 'node:child_process'
import {cpSync,mkdirSync,readdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

const HERE=dirname(fileURLToPath(import.meta.url))
const SITE=join(HERE,'..','anim-viewer-site')
const GAME=join(HERE,'..','earthtojake')
const DIST=join(SITE,'dist')
const hash=b=>createHash('sha256').update(b).digest('hex')

const step=4*1024*1024
function split(pack){
  const slug=hash(pack).slice(0,16),parts=[]
  for(let o=0;o<pack.length;o+=step)
    parts.push({url:'./scene/'+slug+'-'+parts.length,offset:o,length:Math.min(step,pack.length-o)})
  return parts
}
const parts=split(readFileSync(join(GAME,'out','pack.bin')))
const people=Object.fromEntries((existsSync(join(GAME,'out','people'))?
  readdirSync(join(GAME,'out','people')):[]).filter(f=>f.endsWith('.bin')).sort()
  .map(f=>[f.slice(0,-4),split(readFileSync(join(GAME,'out','people',f)))]))

mkdirSync(join(DIST,'assets'),{recursive:true})
mkdirSync(join(DIST,'scene'),{recursive:true})
mkdirSync(join(DIST,'data'),{recursive:true})
execFileSync(join(GAME,'node_modules','esbuild','bin','esbuild'),
  [join(SITE,'src','app.js'),'--bundle','--format=esm',
  '--outfile='+join(DIST,'assets','app.js'),
  '--define:__SCENE_PARTS__='+JSON.stringify(parts),
  '--define:__PEOPLE__='+JSON.stringify(people),
  '--define:__CAPTURE__=false',
  '--define:__EDGE__=false',
  '--define:__SITE__='+JSON.stringify({origin:'',title:'swingverse animations'}),
],{stdio:'inherit',env:{...process.env,NODE_PATH:join(GAME,'node_modules')}})
cpSync(join(SITE,'src','style.css'),join(DIST,'assets','style.css'))
let html=readFileSync(join(SITE,'index.html'),'utf8')
html=html.replace('/src/style.css','./assets/style.css')
  .replace('/src/app.js','./assets/app.js')
writeFileSync(join(DIST,'index.html'),html)
if(existsSync(join(GAME,'out','capture','scene')))
  cpSync(join(GAME,'out','capture','scene'),join(DIST,'scene'),{recursive:true})
if(existsSync(join(SITE,'data')))
  cpSync(join(SITE,'data'),join(DIST,'data'),{recursive:true})
console.log('dist ready:',
  readdirSync(join(DIST,'scene')).length,'scene blocks,',
  readdirSync(join(DIST,'data')).filter(f=>f.endsWith('.json')).length,'data files')
