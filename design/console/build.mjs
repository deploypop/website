import {mkdirSync} from 'node:fs'
mkdirSync(new URL('../../dist/',import.meta.url),{recursive:true})
import {readFileSync,writeFileSync} from 'node:fs'
const path=f=>new URL(f,import.meta.url),file=f=>readFileSync(path(f)),read=f=>file(f).toString(),data=(f,type)=>'data:'+type+';base64,'+file(f).toString('base64')
const src='../../web/',run=src+'sample-run/'
const fonts=['geist','jetbrains-mono']
const sunset=read(run+'index.html').replace('<link rel="stylesheet" href="pace.css"><script src="pace.js" defer></script>','<style>'+read(run+'pace.css')+'</style>').replace('track.svg',data(run+'track.svg','image/svg+xml')).replace('</body>',()=>'<script>'+read(run+'pace.js')+'</script></body>')
const contents={
css:fonts.map(f=>'@font-face{font-family:'+f+';font-weight:100 '+(f==='geist'?900:800)+';src:url('+data(src+'fonts/'+f+'.woff2','font/woff2')+') format("woff2");font-display:swap}').join('\n')+read('ui.css'),
notices:fonts.map(f=>read(src+'fonts/'+f+'.txt')).join('\n').replaceAll('--','–'),
logo:data('../../web/art/logo.png','image/png'),
examples:JSON.stringify([sunset,read('../fixtures/trip.html')]).replaceAll('<','\\u003c'),
code:read('ui.js')
}
const html=read('ui.html').replace(/@@(\w+)@@/g,(_,key)=>{if(!contents[key])throw Error(key);return contents[key]})
writeFileSync(path('../../dist/DeployPop-Console-v0.2.html'),html)
