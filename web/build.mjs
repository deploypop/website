import {mkdirSync,utimesSync,chmodSync} from 'node:fs'
mkdirSync(new URL('../dist/',import.meta.url),{recursive:true})
import {readFileSync,writeFileSync} from 'node:fs'
const path=n=>new URL(n,import.meta.url)
const read=n=>readFileSync(path(n),'utf8').trim()
const icons={
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 find:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
 send:'<path d="m12 16V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2"/>',
 note:'<path d="M4 4h16v13H9l-5 4zM8 9h8m-8 4h5"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
 globe:'<circle cx="12" cy="12" r="9.3"/><ellipse cx="12" cy="12" rx="4.2" ry="9.3"/><path d="M3 12h18"/>',
 arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
 external:'<path d="M5 19 19 5M6 5h13v13"/>',
 menu:'<path d="M3 7h18M3 17h18"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5v-.5A1.5 1.5 0 0 0 13.5 3h-9A1.5 1.5 0 0 0 3 4.5v10A1.5 1.5 0 0 0 4.5 16H5"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 heart:'<path d="M12 21 3.8 13C-2 6.6 6 0 12 6.4 18 0 26 6.6 20.2 13Z"/>',
 refresh:'<path d="M20 10a8.25 8.25 0 1 0 0 4M20 4v6h-6"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 plus:'<path d="M4 12h16M12 4v16"/>',
 book:'<path d="M12 6C10 4 6 4 2 4v14q7 0 10 2 3-2 10-2V4c-4 0-8 0-10 2v14"/>',
 up:'<path d="M12 20V4m-7 7 7-7 7 7"/>',
 git:'<path stroke="none" fill="currentColor" d="M12 .7a11.6 11.6 0 0 0-3.7 22.6c.6.1.8-.2.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.5-1.3-1.3-1.7-1.3-1.7-1.1-.8.1-.8.1-.8 1.2.1 1.8 1.2 1.8 1.2 1.1 1.9 2.8 1.4 3.5 1 .1-.7.4-1.2.8-1.5-2.6-.3-5.4-1.3-5.4-5.8 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11 11 0 0 1 5.9 0C17.4 4.8 18.4 5 18.4 5c.6 1.7.2 2.9.1 3.2.7.8 1.2 1.9 1.2 3.2 0 4.5-2.8 5.5-5.5 5.8.5.4.9 1.1.9 2.2v3.3c0 .4.2.7.8.6A11.6 11.6 0 0 0 12 .7"/>'
}
const logo='data:image/png;base64,'+readFileSync(path('art/logo.png')).toString('base64')
Object.assign(icons,{
chevron:'<path d="m9 6 6 6-6 6"/>',
play:'<path fill="currentColor" d="m6 4 13 8-13 8Z"/>',
pause:'<path stroke-width="4" d="M7 5v14M17 5v14"/>',
close:'<path d="M5 5l14 14M5 19 19 5"/>',
expand:'<path d="M4 9V4h5M4 15v5h5M20 9V4h-5M20 15v5h-5"/>',
shrink:'<path d="M9 4v5H4m5 11v-5H4M15 4v5h5M15 20v-5h5"/>',
chart:'<path d="M3 21h18M6 21v-8m6 8V5m6 16v-11"/>',
power:'<path d="M12 3v9M6.3 7a8 8 0 1 0 11.4 0"/>',
terminal:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m7 10 3 2.5L7 15m6 0h4"/>',
folder:'<path d="M2 6a1 1 0 0 1 1-1h6l2 2h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z"/>'
})
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,copyFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const fonts=['geist','manrope','jetbrains-mono','notosanssc','notoserifsc']
const faces=fonts.map(f=>'@font-face{font-family:'+f+';font-weight:100 900;src:url(data:font/woff2;base64,'+readFileSync(path('fonts/'+f+'.woff2')).toString('base64')+') format("woff2");font-display:swap}').join('\n')
const notices=fonts.map(f=>read('fonts/'+f+'.txt')).join('\n\n').replaceAll('--','–')
const art='data:image/png;base64,'+readFileSync(path('art/picnic.png')).toString('base64')
// Preserve the published sample's ZIP metadata across checkouts and time zones.
function sampleZip(entries){
 const tmp=mkdtempSync(join(tmpdir(),'pop-'))
 try{
  const stamp=new Date('2026-12-28T16:29:52Z')
  for(const [name,source] of entries){
   const dest=join(tmp,name)
   copyFileSync(path(source),dest)
   chmodSync(dest,0o644)
   utimesSync(dest,stamp,stamp)
  }
  return execFileSync('zip',['-0Xq','-',...entries.map(([name])=>name)],{
   cwd:tmp,maxBuffer:12e6,env:{...process.env,TZ:'UTC'}
  }).toString('base64')
 }finally{rmSync(tmp,{recursive:true,force:true})}
}
const zip=sampleZip([['index.html','sample.html'],['picnic.png','art/picnic.png']])
const format=s=>s.replace(/\{\{([^|{}]+)\|([^{}]+)\}\}/g,'<span class="zh">$1</span><span class="en">$2</span>').replace(/@icon\((\w+)\)/g,(_,name)=>{
 if(!icons[name])throw Error(name)
 return '<svg aria-hidden="true" class="icon '+name+'" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">'+icons[name]+'</svg>'
})
// Sunset Run is the sample people can try and download. It is small enough to ship inside the page script.
const runFiles=['index.html','pace.css','pace.js','track.svg']
const runZip=sampleZip(runFiles.map(name=>[name,'sample-run/'+name]))
const runPage={css:read('sample-run/pace.css'),body:read('sample-run/index.html').split('<body>')[1].split('</body>')[0],svg:read('sample-run/track.svg')}
const runScript='const runZip='+JSON.stringify(runZip)+';\nconst runPage='+JSON.stringify(runPage).replaceAll('<','\\u003c')+';\nfunction runPace(document,popLang){\n'+read('sample-run/pace.js')+'\n}\n'
const source=read('sample.html')
const template='<style>'+source.split('<style>')[1].split('</style>')[0].replace('body{',':host{display:block;height:100%;overflow:auto;overscroll-behavior:contain;').replace('button:first-of-type{position','button:first-of-type{display:none;position')+'</style>'+source.split('<body>')[1].split('<script>')[0]
const picnic=source.split('<script>')[1].split('picnic(document,')[0]
// Inline uqr with its MIT notice so QR generation also works offline.
const qrSource='const makeQR=(()=>{\n/* '+read('vendor/uqr-LICENSE')+' */\n'+read('vendor/uqr-0.1.2.mjs').replace(/^export .*$/m,'return encode')+'\n})();\n'
const repairs=['repair-model.mjs','repair.mjs','agent-report.mjs','repair-ui.js'].map(name=>read(name).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const upload=';(()=>{\n'+read('../bridge/files.mjs').replace(/^export /gm,'')+'\n'+read('../bridge/health/diagnostics.mjs').replace(/^export /gm,'')+'\n'+repairs+'\n'+read('upload.js')+'\n'+read('signin.js')+'\n'+read('checks.js')+'\n'+qrSource+read('share.js')+'\n'+read('../bridge/health/labels.mjs').replace(/^export /gm,'')+'\n'+read('manage.js')+'\n})();'
const ribbons=Array.from({length:24},(_,i)=>
 '<path d="M380 '+(490+i*3)+' C710 '+(490-i*6)+' 890 '+(-90+i*24)+' 1200 '+(128+i*7)+'"/>').join('')
const html=format(read('index.html').replace('@ribbons',ribbons).replace('@manage',read('manage.html')).replace('@review',read('upload.html').replace('@success',read('share.html')))).replace(/@shot\(([\w-]+)\)/g,(_,name)=>'data:image/jpeg;base64,'+readFileSync(path('art/samples/'+name+'.jpg')).toString('base64')).replaceAll('@logo',logo).replace('@picnic',art).replace('@download',zip)
 .replace('/*css*/',()=>faces+'\n'+read('style.css')+'\n'+read('upload.css')+'\n'+read('share.css')+'\n'+read('manage.css')+'\n'+read('repair.css')+'\n'+read('../design/spec/tokens.css')+'\n'+read('../design/spec/components.css')+'\n'+read('home.css').replace(/@provider\(([a-z.-]+)\)/g,(_,name)=>
   'data:image/'+(name.endsWith('.png')?'png':'svg+xml')+';base64,'+readFileSync(path('art/'+name)).toString('base64')))
 .replace('/*js*/',()=> runScript+'const sample='+JSON.stringify(template).replaceAll('<','\\u003c')+';\n'+picnic+format(read('app.js'))+'\n'+format(read('agent.js')).replace('/*guide*/',()=>JSON.stringify(read('../bridge/deploy.md')).replaceAll('<','\\u003c'))+upload)
writeFileSync(path('../dist/DeployPop-Website.html'),html+'\n<!-- Font licenses\n'+notices+'\n-->\n')
console.log('DeployPop-Website.html', (html.length/1e6).toFixed(2),'MB')
