// Build the animation viewer site: vite bundle + the pack blocks and the
// captured data copied in as static files, ready for GitHub Pages.
//   node scripts/anim-site-build.mjs
import {execSync} from 'node:child_process'
import {cpSync,mkdirSync,readdirSync,existsSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const HERE=dirname(fileURLToPath(import.meta.url))
const SITE=join(HERE,'..','anim-viewer-site')
const DIST=join(SITE,'dist')
const GAME=join(HERE,'..','earthtojake')

execSync('node '+join(GAME,'node_modules','vite','bin','vite.js')+' build',{cwd:SITE,stdio:'inherit'})
mkdirSync(join(DIST,'scene'),{recursive:true})
mkdirSync(join(DIST,'data'),{recursive:true})
if(existsSync(join(GAME,'out','capture','scene')))
  cpSync(join(GAME,'out','capture','scene'),join(DIST,'scene'),{recursive:true})
if(existsSync(join(SITE,'data')))
  cpSync(join(SITE,'data'),join(DIST,'data'),{recursive:true})
console.log('dist ready:',
  readdirSync(join(DIST,'scene')).length,'scene blocks,',
  readdirSync(join(DIST,'data')).filter(f=>f.endsWith('.json')).length,'data files')
