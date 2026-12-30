import {mkdirSync} from 'node:fs'
mkdirSync(new URL('../../dist/',import.meta.url),{recursive:true})
import {readFileSync,writeFileSync} from 'node:fs'
const path=f=>new URL(f,import.meta.url),file=f=>readFileSync(path(f)),read=f=>file(f).toString(),data=(f,type)=>'data:'+type+';base64,'+file(f).toString('base64')
const src='../../web/',run=src+'sample-run/'
const fonts=['geist','jetbrains-mono']
const sunset=read(run+'index.html').replace('<link rel="stylesheet" href="pace.css"><script src="pace.js" defer></script>','<style>'+read(run+'pace.css')+'</style>').replace('track.svg',data(run+'track.svg','image/svg+xml')).replace('</body>',()=>'<script>'+read(run+'pace.js')+'</script></body>')
const consoleJS=read('../console/ui.js'), flow=read(src+'upload.js')
function section(s,from,to){
 const start=s.indexOf(from),end=s.indexOf(to,start+1)
 if(start<0||end<0)throw Error(from)
 return s.slice(start,end)
}
const helpers=section(consoleJS,'const $=','const projects=')+section(consoleJS,'const nav=','let idx=')+section(consoleJS,'function popup','function search(')+section(consoleJS,'const dot=','const navItem=')+section(consoleJS,'const sum=','function apps(').replace('Math.ceil(Math.max(...data)/10)*10','Math.max(10,Math.ceil(Math.max(...data)/10)*10)')
const charts=helpers.replace('function traffic(big){','function traffic(big,days=7){').replace('data=a[metric],max=', 'data=a[metric].slice(-days),max=').replace('i*66+2','i*396/(days-1)+2').replace("'今天']", "'今天'].slice(-days)").replace("sum(a[k])","sum(a[k].slice(-days))").replace("'day'+i,","'day'+(i+7-days),")
const reader=`const readLocal=(()=>{
`+read('../../bridge/files.mjs').replace(/^export /gm,'')+
 '\n'+section(flow,'function preview(files)','let chosen,').replace("$('#review iframe').srcdoc=", "let html=").replace('return name.slice(0,72)', 'return {html,title:name.slice(0,72)').replace("?'…':'')","?'…':'')}")+
 '\n'+section(flow,'async function collect(roots)','async function select(roots)').replace("Object.hasOwn(messages,e.message)?e.message:'zip'", "['private','large','unsafe'].includes(e.message)?e.message:'zip'")+
 '\nreturn async roots=>{const r=prepare(await collect(roots));return {...preview(r.files),files:r.files.map(f=>f.path),size:r.size}}})()\n'
const contents={
css:fonts.map(f=>'@font-face{font-family:'+f+';font-weight:100 '+(f==='geist'?900:800)+';src:url('+data(src+'fonts/'+f+'.woff2','font/woff2')+') format("woff2");font-display:swap}').join('\n')+read('../console/ui.css')+read('ui.css')+read('work.css')+read('front.css'),
notices:fonts.map(f=>read(src+'fonts/'+f+'.txt')).join('\n').replaceAll('--','–'),
logo:data('../../web/art/logo.png','image/png'),
examples:JSON.stringify([sunset,read('../fixtures/trip.html')]).replaceAll('<','\\u003c'),
code:charts+'\n'+reader+read('../../bridge/health/labels.mjs').replace(/^export /gm,'')+'\n'+read('visual.js')+'\n'+read('ui.js')+'\n'+read('desk.js')+'\n'+read('loading.js')+'\n'+read('work.js')+'\n'+read('front.js')+'\n'+read('events.js')
}
const proposal=process.argv.includes('--homepage-proposal')
if(proposal){
 const {compose}=await import('../homepage/compose.mjs')
 compose(contents)
}
const html=read('ui.html').replace(/@@(\w+)@@/g,(_,key)=>{if(!contents[key])throw Error(key);return contents[key]})
if(proposal){
 writeFileSync(path('../../dist/DeployPop-Homepage-Proposal.html'),html)
}else{
 writeFileSync(path('../../dist/DeployPop-Experience.html'),html)
 const dashboard=html.replace('<html lang="zh-CN"', '<html lang="zh-CN" data-start="desk"')
 writeFileSync(path('../../dist/DeployPop-Console.html'),dashboard)
 writeFileSync(path('../../dist/DeployPop-Experience-v0.7.html'),html)
 writeFileSync(path('../../dist/DeployPop-Console-v0.7.html'),dashboard.replace('data-start="desk"', 'data-start="desk" data-entry="apps"'))
}
