// Produce a separate, allowlisted web build. The offline copy stays self-contained.
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,readdirSync,renameSync,mkdtempSync,lstatSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'

const here=path=>new URL(path,import.meta.url)
// DEPLOYPOP_WEB_OUT builds a candidate elsewhere and leaves the deploy directory alone.
const out=process.env.DEPLOYPOP_WEB_OUT?pathToFileURL(resolve(process.env.DEPLOYPOP_WEB_OUT)+'/'):here('../dist/site/')
const fonts=['geist','manrope','jetbrains-mono','notosanssc','notoserifsc']
const assets=new Map([
 ['google-login.png','art/google-login.png'],['github.svg','art/github.svg'],['wechat.svg','art/wechat.svg'],
 ['logo.png','art/logo.png'],['picnic.png','art/picnic.png'],
 ['mountain-minute.jpg','art/samples/mountain-minute.jpg'],['sunset-pace.jpg','art/samples/sunset-pace.jpg'],['pour-notes.jpg','art/samples/pour-notes.jpg'],['harbour-colours.jpg','art/samples/harbour-colours.jpg'],...fonts.map(name=>[name+'.woff2','fonts/'+name+'.woff2'])
])
mkdirSync(out,{recursive:true})
if(!lstatSync(out).isDirectory())throw Error('Expected a real output directory')
const retired=new Set(['cover.jpg','picnic-live.mp4','codex-chat.mp4'])
const previous=readdirSync(out,{withFileTypes:true})
for(const entry of previous){
 if(!entry.isFile()||!(assets.has(entry.name)||retired.has(entry.name)||entry.name==='index.html'))throw Error('Unexpected entry in public directory: '+entry.name)
}
execFileSync(process.execPath,[fileURLToPath(here('build.mjs'))])
const used=new Map()
let html=readFileSync(here('../dist/DeployPop-Website.html'),'utf8')
for(const [name,source] of assets){
 const bytes=readFileSync(here(source))
 const type=({svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',mp4:'video/mp4',woff2:'font/woff2'})[name.split('.').pop()]
 const data='data:'+type+';base64,'+bytes.toString('base64')
 // The picnic illustration is optional on pages that use the running sample.
 if(!html.includes(data)){if(name==='picnic.png')continue;throw Error('Missing asset: '+name)}
 html=html.replaceAll(data,name)
 used.set(name,source)
}
// The CLI excludes ZIP files. Reuse the public illustration at download time.
// zip -0 leaves that PNG intact so the browser only needs to join three parts.

const download=html.match(/data:application\/zip;base64,([A-Za-z0-9+/=]+)/)
// Pages that ship the Sunset Run sample in their script have no picnic ZIP to split.
if(download){
const bundle=Buffer.from(download[1],'base64')
const png=readFileSync(here('art/picnic.png'))
const offset=bundle.indexOf(png)
if(offset<0)throw Error('Cannot locate illustration')
const head=bundle.subarray(0,offset),tail=bundle.subarray(offset+png.length)
html=html.replace(download[0],'picnic.png')
 .replaceAll('preload="metadata"', 'muted preload="none"')
 .replace(/src="(picnic-live|codex-chat)\.mp4"/g,'data-film="$1.mp4"')
 .replace('</head>','<meta name="description" content="用 DeployPop 把做好的网页发布成链接，发给朋友，点开就能看。Publish your page and share it with a link."></head>')
 .replace('</body>',()=>`<script>
const sampleLink=document.querySelector('a[download="picnic.zip"]')
// Shared by the download link and the "try the sample" button.
window.popSample=async()=>{
 const response=await fetch('picnic.png')
 const image=await response.blob()
 if(!response.ok||image.size!==${png.length})throw Error('Incomplete image')
 const decode=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0))
 return new Blob([decode('${head.toString('base64')}'),image,decode('${tail.toString('base64')}')],{type:'application/zip'})
}
sampleLink.addEventListener('click',async event=>{
 if(sampleLink.protocol==='blob:')return
 event.preventDefault()
 if(sampleLink.ariaBusy==='true')return
 sampleLink.ariaBusy='true'
 try{
  sampleLink.href=URL.createObjectURL(await window.popSample())
  sampleLink.click()
 }catch{
  sampleLink.textContent=document.documentElement.lang==='en'?'Retry download':'重新下载示例'
 }finally{sampleLink.ariaBusy='false'}
})
</script></body>`)
}
html=html.replaceAll('preload="metadata"', 'muted preload="none"')
 .replace(/src="(picnic-live|codex-chat)\.mp4"/g,'data-film="$1.mp4"')
if(!html.includes('<meta name="description"'))html=html.replace('</head>','<meta name="description" content="用 DeployPop 把做好的网页发布成链接，发给朋友，点开就能看。Publish your page and share it with a link."></head>')
if(/data:(video|image|font|application)|localhost:\d|\/Users\/|@(?:cover|film|native|download)\b/.test(html))throw Error('Check generated HTML before publishing')
// Preserve the previous build outside the app if it contains retired media.
if(previous.some(entry=>entry.name!=='index.html'&&!used.has(entry.name))){
 const backup=mkdtempSync(new URL('../.previous-website-',out))
 // DeployPop binds the directory inode. Never replace the directory itself.
 for(const {name} of previous){
  const file=new URL(name,out),dest=resolve(backup,name)
  if(name==='index.html'||used.has(name))copyFileSync(file,dest)
  else renameSync(file,dest)
 }
 console.log('Previous build preserved at',backup)
}
for(const [name,source] of used)copyFileSync(here(source),new URL(name,out))
writeFileSync(new URL('index.html',out),html)
console.log('Public HTML',Buffer.byteLength(html),'bytes')
