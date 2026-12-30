import {assetFeatures,assetScore} from './repair-model.mjs'
import {scanSite,safeAsset} from '../bridge/health/diagnostics.mjs'
import {prepare,pack} from '../bridge/files.mjs'

// Work only on canonical, preflighted files. The model selects from existing
// paths, never emits markup, scripts, remote URLs or shell commands.
export function repairSite(files){
 const original=scanSite(files)
 if(original.some(i=>i.code==='limited'))return null
 const known=new Set(files.map(f=>f.path))
 const byType=new Map(),memo=new Map()
 const ext=s=>s.split('.').pop().toLowerCase()
 for(const path of known){
  const type=ext(path)
  if(!byType.has(type))byType.set(type,[])
  if(safeAsset(path)===path)byType.get(type).push(path)
 }
 let budget=24000
 function match(path){
  if(memo.has(path))return memo.get(path)
  const candidates=byType.get(ext(path))||[]
  if((budget-=candidates.length)<0)return
  const ranked=[]
  for(const name of candidates){
   const f=assetFeatures(path,name)
   if(!f[6]||(!f[1]&&!f[2]))continue
   const exact=path.toLowerCase()===name.toLowerCase()
   if(exact)return name
   if(/\.m?js$/i.test(name))continue
   if(f[2]&&(!f[3]||!f[5]||!/\.(?:png|jpg|jpeg|webp|gif|avif)$/i.test(name)))continue
   ranked.push({name,score:assetScore(f),same:f[1]})
  }
  // Never choose between two copies of a file or two plausible spellings.
  const exactNames=ranked.filter(v=>v.same)
  const pool=exactNames.length?exactNames:ranked
  const result=pool.length===1&&pool[0].score>=.90?pool[0].name:null
  memo.set(path,result)
  return result
 }
 const changes=[]
 const updated=[]
 const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true})
 const encoder=new TextEncoder()
 let refs=0
 for(const file of files){
  const {path,data}=file
  if(!/\.(?:html?|css)$/i.test(path)||safeAsset(path)!==path){updated.push(file);continue}
  let text
  try{text=decoder.decode(data)}catch{updated.push(file);continue}
  const edits=[]
  function fix(offset,raw,allowed){
   if(++refs>5000||raw.length>512)return
   const part=raw.split(/[?#]/)[0]
   if(!part||part.includes('&')||/^(?:[a-z][\w+.-]*:|\/\/)/i.test(part)||/[\\{}$]/.test(part))return
   let missing
   try{
    const u=new URL(part,'https://site.invalid/'+path)
    if(u.origin!=='https://site.invalid')return
    missing=decodeURIComponent(u.pathname.slice(1))
   }catch{return}
   if(!missing||known.has(missing)||safeAsset(missing)!==missing||!allowed.test(missing))return
   const replacement=match(missing)
   if(!replacement)return
   const dirs=path.split('/').slice(0,-1),parts=replacement.split('/')
   while(dirs.length&&dirs[0]===parts[0]){dirs.shift();parts.shift()}
   const value='../'.repeat(dirs.length)+parts.map(encodeURIComponent).join('/')
   // A leading slash always resolves relative to the app, including SPA routes.
   edits.push({start:offset,end:offset+part.length,value:part.startsWith('/')?'/'+replacement.split('/').map(encodeURIComponent).join('/'):value,from:missing,to:replacement})
  }
  const media=/\.(?:png|jpe?g|webp|gif|svg|avif|ico|mp4|webm|mp3|ogg|wav|woff2?|ttf|otf)$/i
  const css=(s,offset)=>{
   // Treat strings and comments as opaque, including CSS content examples.
   const token=/\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*(?:"|$)|'(?:\\[\s\S]|[^'\\])*(?:'|$)|\burl\(\s*(["']?)([^"'()\\\s]{1,512})\1\s*\)/gi
   for(const m of s.matchAll(token)){
    if(m[2])fix(offset+m.index+m[0].indexOf(m[2],4),m[2],media)
    if(edits.length>80||refs>5000)break
   }
  }
  if(/\.css$/i.test(path))css(text,0)
  else{
   // Keep offsets in the original source. Skip base URLs, malformed markup,
   // foreign content and raw-text elements instead of serializing the DOM.
   if(/<base\b|<plaintext\b|<xmp\b|<noscript\b|<template\b|<math\b|<svg\b[^>]*\bonload\b/i.test(text)){
    updated.push(file);continue
   }
   const tag=/<(?:!--[\s\S]*?(?:-->|$)|!doctype\s+[^>]*>|\/?[a-z][\w:-]*(?:[^<>"']|"[^"]*"|'[^']*')*>)/gi
   let m,head=-1,unsupported=false,last=0
   while((m=tag.exec(text))){
    if(text.slice(last,m.index).includes('<')){unsupported=true;break}
    const name=/^<([a-z][\w:-]*)/i.exec(m[0])?.[1].toLowerCase()
    last=tag.lastIndex
    if(!name)continue
    if(m[0].length>8192){unsupported=true;break}
    if(name==='head')head=last
    const attrs=new Map()
    const attr=/\s+([^\s"'=<>/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+))/gd
    for(const a of m[0].matchAll(attr)){
     const i=a[2]!==undefined?2:a[3]!==undefined?3:4
     if(!attrs.has(a[1].toLowerCase()))attrs.set(a[1].toLowerCase(),[m.index+a.indices[i][0],a[i]])
    }
    const ref=(key,allowed)=>{if(attrs.has(key))fix(...attrs.get(key),allowed)}
    if(/^(img|source|audio|video)$/.test(name))ref('src',media)
    if(name==='video')ref('poster',media)
    if(name==='script')ref('src',/\.m?js$/i)
    if(name==='link'&&!attrs.has('integrity')){
     const rel=attrs.get('rel')?.[1].toLowerCase()
     if(rel==='stylesheet')ref('href',/\.css$/i)
     if(rel==='icon')ref('href',media)
    }
    if(/^(script|style|textarea|title|iframe|noembed|noframes|svg)$/.test(name)){
     const close=new RegExp('</'+name+'\\s*>','ig')
     close.lastIndex=last
     const end=close.exec(text)
     if(!end){unsupported=true;break}
     if(name==='style')css(text.slice(last,end.index),last)
     last=tag.lastIndex=close.lastIndex
    }
    if(edits.length>80||refs>5000)break
   }
   if(unsupported){updated.push(file);continue}
   if(path==='index.html'&&head>=0&&!/viewport/i.test(text)&&/<\/head\s*>/i.test(text)){
    edits.push({start:head,end:head,value:'<meta name="viewport" content="width=device-width, initial-scale=1">',mobile:true})
   }
  }
  if(!edits.length){updated.push(file);continue}
  if(changes.length+edits.length>80||refs>5000)return null
  const pieces=[]
  let cursor=0
  for(const edit of edits.sort((a,b)=>a.start-b.start)){
   if(edit.start<cursor)return null
   pieces.push(text.slice(cursor,edit.start),edit.value)
   cursor=edit.end
   changes.push({path,from:edit.from,to:edit.to,mobile:edit.mobile})
  }
  pieces.push(text.slice(cursor))
  updated.push({path,data:encoder.encode(pieces.join(''))})
 }
 if(!changes.length)return null
 try{
  const result=prepare(updated)
  const diagnostics=scanSite(result.files)
  if(diagnostics.some(d=>!original.some(o=>o.code===d.code&&o.file===d.file&&o.asset===d.asset)))return null
  if(changes.some(c=>!c.mobile)&&diagnostics.length>=original.length)return null
  pack(result.files)
  return {...result,diagnostics,changes}
 }catch{return null}
}
