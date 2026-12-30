import {mkdirSync} from 'node:fs'
mkdirSync(new URL('../../dist/',import.meta.url),{recursive:true})
import {readFileSync,writeFileSync} from 'node:fs'
const path=name=>new URL(name,import.meta.url)
const read=name=>readFileSync(path(name),'utf8')
const data=(name,type)=>'data:'+type+';base64,'+readFileSync(path(name)).toString('base64')
const fonts=['geist','jetbrains-mono']
const dir='../../web/fonts/'
const parts={
  logo:data('../../web/art/logo.png','image/png'),
  css:fonts.map(f=>'@font-face{font-family:'+f+';font-weight:100 '+(f==='geist'?900:800)+';src:url('+data(dir+f+'.woff2','font/woff2')+')}').join('\n')+
    ['tokens.css','components.css','guide.css'].map(read).join('\n'),
  js:read('../../bridge/health/labels.mjs').replace(/^export /gm,'')+'\n'+read('guide.js'),
  notices:fonts.map(f=>read(dir+f+'.txt')).join('\n').replaceAll('--','–')
}
const html=read('guide.html').replace(/@@(\w+)@@/g,(_,k)=>{if(!parts[k])throw Error(k);return parts[k]})
writeFileSync(path('../../dist/DeployPop-Design-System-v0.2.html'),html)
