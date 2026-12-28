// The viewer's character catalog: one entry per successfully captured
// character, Spider-Man first. Run after anim-capture.mjs.
//   node scripts/anim-catalog.mjs
import {readdirSync,writeFileSync,existsSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const DATA=join(dirname(fileURLToPath(import.meta.url)),'..','anim-viewer-site','data')
const ids=(existsSync(DATA)?readdirSync(DATA):[])
  .filter(f=>f.endsWith('.json')&&f!=='catalog.json')
  .map(f=>f.replace(/\.json$/,''))
  .sort((a,b)=>(a==='spider'?-1:b==='spider'?1:a<b?-1:1))
writeFileSync(join(DATA,'catalog.json'),JSON.stringify(ids))
console.log('catalog:',ids.join(', '))
