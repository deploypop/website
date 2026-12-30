import {signIn} from './signin.mjs'
import {publicHost,labelOK} from './health/labels.mjs'
// The website's same-origin bridge. No general proxy, browser API token or arbitrary target URLs.
import {serveGuide} from './deploy-guide.mjs'
import {management} from './manage.mjs'
import {isolated} from './health/isolated.mjs'
import {auditSite,incomplete} from './health/browser.mjs'
import {createServer} from 'node:http'
import {get as httpsGet} from 'node:https'
import {createReadStream,statSync,readFileSync} from 'node:fs'
import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {readZip,prepare,pack,archiveLimit} from './files.mjs'

// DEPLOYPOP_WEB_ASSETS serves a candidate build for local review.
const assets=process.env.DEPLOYPOP_WEB_ASSETS?pathToFileURL(resolve(process.env.DEPLOYPOP_WEB_ASSETS)+'/'):new URL('../dist/site/',import.meta.url)
const types={svg:'image/svg+xml',html:'text/html; charset=utf-8',woff2:'font/woff2',jpg:'image/jpeg',png:'image/png',mp4:'video/mp4'}
const allowed=new Set(['index.html','google-login.png','github.svg','wechat.svg','logo.png','picnic.png','cover.jpg','picnic-live.mp4','codex-chat.mp4','mountain-minute.jpg','sunset-pace.jpg','pour-notes.jpg','harbour-colours.jpg','geist.woff2','manrope.woff2','jetbrains-mono.woff2','notosanssc.woff2','notoserifsc.woff2'])
const id=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const fail=(status,reason)=>{throw Object.assign(Error(reason),{status})}
const secret=()=>randomBytes(32).toString('hex')
const upstreamErrors=['name_taken','static_app_limit','app_limit','rate_limited','invalid_source','invalid_input','too_large','conflict','expired']
async function read(req,limit){
 const parts=[]
 let size=0
 for await(const chunk of req){
  size+=chunk.length
  if(size>limit)fail(413,'too_large')
  parts.push(chunk)
 }
 return Buffer.concat(parts)
}
function serveAsset(req,res,path){
 const name=path==='/'?'index.html':path.slice(1)
 if(!allowed.has(name))return res.writeHead(404).end()
 const file=new URL(name,assets)
 if(name==='index.html'){
  const html=readFileSync(file,'utf8').replace('<head>','<head><meta name="deploypop-web" content="enabled">')
  res.writeHead(200,{'Content-Type':types.html,'Content-Length':Buffer.byteLength(html)})
  return res.end(req.method==='HEAD'?undefined:html)
 }
 const {size}=statSync(file)
 const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range)
 const start=range?Number(range[1]):0,end=range?.[2]?Math.min(size-1,Number(range[2])):size-1
 if(start>end)return res.writeHead(416).end()
 if(range)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
 res.writeHead(range?206:200,{'Content-Type':types[name.split('.').pop()],'Accept-Ranges':'bytes','Content-Length':end-start+1})
 if(req.method==='HEAD')return res.end()
 createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res)
}

// fetch has a separate connect deadline, even with a longer AbortSignal.
// Read only headers on a new TLS connection. Never forward auth or follow redirects.
export function publicHeaders(url,{signal,timing}){
 return new Promise((resolve,reject)=>{
  const started=performance.now()
  const req=httpsGet(url,{agent:false,signal,headers:{'Cache-Control':'no-cache'}},res=>{
   const status=res.statusCode
   resolve({ok:status>=200&&status<300,status,headers:{get:key=>res.headers[key]}})
   res.destroy()
  })
  req.once('error',reject)
  req.once('socket',socket=>{
   socket.once('connect',()=>{timing.tcpMs=Math.round(performance.now()-started)})
   socket.once('secureConnect',()=>{timing.secureMs=Math.round(performance.now()-started)})
  })
 })
}
const allowedCodes=new Set(['ENOTFOUND','EAI_AGAIN','ETIMEDOUT','ECONNRESET','ECONNREFUSED','EHOSTUNREACH',
 'UND_ERR_CONNECT_TIMEOUT','CERT_HAS_EXPIRED','ERR_TLS_CERT_ALTNAME_INVALID','UNABLE_TO_VERIFY_LEAF_SIGNATURE'])
function reason(err){
 const code=err.cause?.code||err.code
 if(allowedCodes.has(code))return code
 if(['AbortError','TimeoutError'].includes(err.name))return 'deadline'
 if(typeof code==='string'&&/^ERR_(SSL|TLS)_/.test(code))return 'tls_error'
 return 'request_error'
}
export function website({origin,api='https://api.deploypop.com',request=fetch,inspect=origin?isolated:auditSite,
 probe=request===fetch?publicHeaders:request,log=entry=>console.info(JSON.stringify(entry))}={}){
 const sessions=new Map(),attempts=new Map()
 let sending=0
 // Only the production reverse proxy supplies this header. No IP or email logs.
 function throttle(req,op){
  const now=Date.now()
  const bucket=op==='login'?'login':'send'
  const who=bucket+':'+digest(site?req.headers['x-real-ip']||req.socket.remoteAddress:req.socket.remoteAddress)
  let entry=attempts.get(who)
  if(!entry||now>=entry.until){
   if(attempts.size>=10000)fail(429,'rate_limited')
   entry={until:now+60000,count:0}
   attempts.set(who,entry)
  }
  if(++entry.count>(bucket==='login'?24:8))fail(429,'rate_limited')
 }
 const site=origin&&new URL(origin)
 if(site&&(site.origin!==origin||site.protocol!=='https:'))throw Error('Expected an HTTPS origin.')
 if(api!=='https://api.deploypop.com'&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(api))throw Error('Invalid API origin')
 async function call(route,method,data,token,key){
  const headers={}
  if(token)headers.Authorization='Bearer '+token
  if(key)headers['Idempotency-Key']=key
  const binary=Buffer.isBuffer(data)
  if(data)headers['Content-Type']=binary?'application/zip':'application/json'
  const start=performance.now()
  try{
   const r=await request(api+'/v1/'+route,{method,headers,body:binary?data:data?JSON.stringify(data):undefined,
     redirect:'error',signal:AbortSignal.timeout(binary?300000:route.endsWith('/analytics')?2500:20000)})
   if(r.status===204)return {}
   const obj=await r.json()
   if(!r.ok)fail(r.status,upstreamErrors.includes(obj.status)?obj.status:r.status===401?'unauthorized':'unavailable')
   return obj
  }catch(e){
   if(method==='GET'&&route.startsWith('releases/'))
    log({event:'release_status',outcome:e.status?'http_'+e.status:reason(e),ms:Math.round(performance.now()-start)})
   throw e
  }
 }
 async function close(key){
  const s=sessions.get(key)
  sessions.delete(key)
  if(s?.token&&!s.device)await call('auth/sessions/current','DELETE',null,s.token).catch(()=>{})
 }
 const auth=signIn({call,fail,sessions,secure:!!site})
 const timer=setInterval(()=>{
  auth.sweep()
  for(const [key,r] of attempts)if(r.until<=Date.now())attempts.delete(key)
  for(const [key,s] of sessions)if(s.until<Date.now()&&!s.busy)void close(key)
 },30000)
 timer.unref()
 function check(s,r){
  if(!id.test(r.release_id)||r.app_id!==s.app||r.source_sha256!==s.sha||r.runtime!==(s.runtime||'static')||
     (s.release&&r.release_id!==s.release))fail(502,'mismatch')
  s.release=r.release_id
 }
 async function result(s,r){
  check(s,r)
  if(['failed','expired','cancelled'].includes(r.status))return {state:'failed'}
  if(r.status!=='verified'){
   if(!['uploading','waiting_upload','queued','building','built','deploying','verifying'].includes(r.status))fail(502,'mismatch')
   return {state:r.status}
  }
  const url=publicHost(s.app,s.label)
  if(r.verified_release_id!==s.release||r.url!==publicHost(s.app)||!r.image_digest)fail(502,'mismatch')
  // Never follow a redirect, send the API credentials or probe a client-supplied URL.
  const start=performance.now(),timing={}
  const record=outcome=>{
   const ms=Math.round(performance.now()-start)
   if(outcome!=='ready'||ms>=1000||s.probeFailures)
    log({event:'public_check',target:s.label?'named':'random',outcome,ms,...timing})
  }
  function pending(outcome){
   record(outcome)
   s.probeFailures=(s.probeFailures||0)+1
   // Bound automatic waiting. A manual progress request rechecks this release only.
   if(s.probeFailures>=4){s.probeFailures=0;fail(409,'link_pending')}
   return {state:'verifying',phase:'https'}
  }
  let live
  try{
   live=await probe(url+'/',{redirect:'manual',cache:'no-store',credentials:'omit',timing,signal:AbortSignal.timeout(18000)})
   await live.body?.cancel()
  }catch(e){
   return pending(reason(e))
  }
  if(!live.ok)return pending('http_'+live.status)
  if(live.headers.get('x-deploypop-release')!==s.release||live.headers.get('x-deploypop-image')!==r.image_digest){
   record('version_mismatch')
   // Allow a short route changeover, never pass a previous version to Chrome.
   if((s.stale=(s.stale||0)+1)>=2)fail(409,'mismatch')
   return {state:'verifying'}
  }
  record('ready')
  s.probeFailures=s.stale=0
  return {state:'verified',url}
 }
 // Only server-verified identities reach Chrome. Do not forward the session token.
 let inspections=0
 async function inspectRelease(s,status){
  if(!s.release)fail(409,'invalid_input')
  if(inspections>=2||s.nextCheck>Date.now())fail(429,'busy')
  inspections++
  s.nextCheck=Date.now()+3000
  try{
   const release=await status()
   const live=await result(s,release)
   if(live.state!=='verified')fail(409,live.phase==='https'?'link_pending':'mismatch')
   const target={...(s.label?{label:s.label}:{}),app_id:s.app,release_id:s.release,verified_release_id:s.release,url:live.url,image_digest:release.image_digest}
   const audit=await inspect(target).catch(()=>incomplete())
   if(audit.status==='changed')fail(409,'mismatch')
   // A new release may have replaced this one during the check.
   const current=await status()
   if(current.image_digest!==target.image_digest)fail(409,'mismatch')
   const confirmed=await result(s,current)
   if(confirmed.state!=='verified')fail(409,confirmed.phase==='https'?'link_pending':'mismatch')
   return {state:'inspected',url:live.url,audit}
  }finally{inspections--}
 }
 const desk=management({call,request,fail,inspectRelease,result})
 let uploads=0
 async function action(op,req,res,origin){
  const binary=op==='upload'||op==='update'
  if(req.headers['content-type']!==(binary?'application/zip':'application/json')||req.headers['content-encoding'])fail(415,'invalid_input')
  if(['authorize','finish','cancel','resume','logout'].includes(op))return auth.action(op,req,res,origin,await json(req))
  const key=req.headers['x-pop-session']
  if(op==='start'){
   if(sessions.size>=500)fail(429,'rate_limited')
   const {email,purpose,link}=await json(req)
   auth.link(req,link,email)
   if(typeof email!=='string'||email.length>254)fail(400,'invalid_input')
   const proof=secret()
   const c=await call('auth/challenges','POST',{email,request_hash:digest(Buffer.from(proof,'hex'))})
   if(!id.test(c.challenge_id))fail(502,'mismatch')
   const session=secret()
   sessions.set(session,{host:req.headers.host,manager:purpose==='manage',link,email,proof,challenge:c.challenge_id,until:Date.now()+300000})
   return {session}
  }
  const s=sessions.get(key)
  if(!s||s.host!==req.headers.host||s.until<Date.now())fail(401,'expired')
  auth.check(req,s)
  if(op==='close'){
   if(s.busy)s.closing=true
   else await close(key)
   return {state:'closed'}
  }
  if(s.busy||s.closing)fail(409,'busy')
  s.busy=true
  try{
   if(op==='resend'&&!s.token){
    await call('auth/challenges/'+s.challenge+'/resend','POST',{proof:s.proof})
    s.until=Date.now()+300000
    return {state:'sent'}
   }
   if(op==='login'&&!s.token){
    const {code,remember}=await json(req)
    if(typeof code!=='string'||!/^\d{8}$/.test(code))fail(400,'invalid_input')
    const a=await call('auth/sessions','POST',{challenge_id:s.challenge,code,proof:s.proof,device_name:'DeployPop Web',link_ticket:auth.link(req,s.link,s.email)})
    if(!/^[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(a.token))fail(502,'mismatch')
    delete s.proof
    delete s.link
    delete s.email
    if(remember===true)return auth.remember(req,res,s,a)
    Object.assign(s,{token:a.token,until:Date.now()+30*60000,createKey:randomUUID(),releaseKey:randomUUID(),quota:a.app_quota})
    if(s.manager)s.jobs=new Map()
    return {email:a.email,quota:a.app_quota}
   }
   if(!s.token)fail(401,'expired')
   if(op==='availability'){
    const {label}=await json(req)
    if(!labelOK(label))fail(400,'invalid_label')
    const answer=await call('subdomains/check','POST',{label},s.token)
    return {available:answer.available===true}
   }
   if(s.manager){
    if(op==='claim'){
     const {id:app,label}=await json(req)
     if(typeof app!=='string'||!id.test(app)||!labelOK(label)||req.headers['x-pop-bind']!=='yes')fail(400,'invalid_label')
     const a=await call('apps/'+app+'/subdomain','POST',{label},s.token)
     if(a.app_id!==app||a.subdomain!==label)fail(502,'mismatch')
     return {label}
    }
    if(op==='domain'){
     if(req.headers['x-pop-domain']!=='confirm')fail(403,'denied')
     return await desk.domain(s,await json(req))
    }
    if(op==='access'){
     if(req.headers['x-pop-access']!=='confirm')fail(403,'denied')
     return await desk.access(s,await json(req))
    }
    if(op==='accessStatus')return await desk.accessStatus(s,await json(req))
    if(op==='remove'){
     if(req.headers['x-pop-delete']!=='confirm')fail(403,'denied')
     return await desk.remove(s,await json(req))
    }
    if(op==='apps')return await desk.list(s)
    if(['detail','analytics','review','track'].includes(op))return await desk[op](s,await json(req))
    if(op!=='update')fail(403,'denied')
   }else if(['apps','domain','access','accessStatus','remove','detail','analytics','review','track','update'].includes(op))fail(403,'denied')
   // A failed homepage audit can unlock one correction for this upload.
   // Keep the approved digest and release identity only, never the user's files.
   const repair=req.headers['x-pop-repair']
   if(repair!==undefined&&(!repair||repair!==s.repairKey||s.manager||!s.plan||!s.app||!s.release))fail(403,'denied')
   if(s.correction&&!repair)fail(409,'conflict')
   const target=repair?s.correction:s
   const status=async()=>call('releases/'+target.release,'GET',null,s.token)
   if(op==='inspect'||op==='progress'){
    if(!target?.release)fail(409,'no_release')
    if(op==='progress')return await result(target,await status())
    if(!repair)delete s.repairKey
    const checked=await inspectRelease(target,status)
    if(!repair&&s.plan&&checked.audit.issues?.some(i=>['resource','image','viewport','missing','casing'].includes(i.code))){
     s.repairKey=secret()
     checked.repairKey=s.repairKey
    }
    return checked
   }
   if(!binary||req.headers['x-publish-public']!=='yes')fail(400,'invalid_input')
   if(!s.manager&&!repair&&s.quota&&s.quota.static>=s.quota.static_limit)fail(429,'static_app_limit')
   if(!s.manager&&!s.app&&s.quota&&s.quota.apps>=s.quota.app_limit)fail(429,'app_limit')
   if(uploads>=2)fail(429,'busy')
   uploads++
   try{
    const body=await read(req,archiveLimit)
    try{
     // Only the canonical stored archive reviewed by the browser can be submitted.
     const items=await readZip(body,true)
     if(!body.equals(pack(prepare(items).files)))fail(422,'invalid_source')
    }catch{fail(422,'invalid_source')}
    const sha=digest(body)
    let job=s
    if(repair){
     if(sha!==s.plan||req.headers['x-pop-label']!==undefined||sha===s.sha)fail(409,'conflict')
     if(!s.correction){
      s.jobs=new Map()
      const next=await desk.update(s,s.app,s.release,sha)
      if(next.label!==s.label)fail(409,'conflict')
      s.correction=next
     }
     job=s.correction
    }else if(s.manager)job=await desk.update(s,req.headers['x-pop-app'],req.headers['x-pop-current'],sha)
    else if(!s.sha&&/^[a-f0-9]{64}$/.test(req.headers['x-pop-plan']||''))s.plan=req.headers['x-pop-plan']
    if(job.sha&&job.sha!==sha)fail(409,'conflict')
    job.sha=sha
    if(!job.app){
     if(s.manager)fail(409,'conflict')
     const label=req.headers['x-pop-label']
     if(label!==undefined&&!labelOK(label))fail(400,'invalid_label')
     const a=await call('apps','POST',{runtime:'static',name:'Web-'+s.createKey.slice(0,8),...(label?{subdomain:label}:{})},s.token,s.createKey)
     if(label&&a.subdomain!==label)fail(502,'mismatch')
     if(label)job.label=label
     if(!id.test(a.app_id))fail(502,'mismatch')
     job.app=a.app_id
    }
    let r=job.release?await call('releases/'+job.release,'GET',null,s.token):await call('apps/'+job.app+'/releases','POST',{
     source_sha256:sha,size_bytes:body.length,runtime:'static'
    },s.token,job.releaseKey)
    check(job,r)
    if(r.status==='waiting_upload')r=await call('releases/'+job.release+'/source','PUT',body,s.token)
    const outcome=await result(job,r)
    if(s.manager&&outcome.state==='failed')s.jobs.delete(job.app)
    return s.manager?{...outcome,release:job.release}:outcome
   }finally{uploads--}
  }finally{s.busy=false;if(s.closing)await close(key)}
 }
 async function json(req){
  const body=await read(req,2048)
  try{const data=JSON.parse(body);if(data&&typeof data==='object')return data}catch{}
  fail(400,'invalid_input')
 }
 const server=createServer({requestTimeout:300000,headersTimeout:10000},async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'")
  res.setHeader('Cache-Control','no-store')
  // The managed homepage and apex are two independent browser origins.
  const apex=origin==='https://hello.apps.deploypop.com'&&req.headers.host==='deploypop.com'
  const host=apex?'deploypop.com':site?.host||'127.0.0.1:'+server.address().port
  const expected=apex?'https://deploypop.com':origin||'http://'+host
  try{
   if(req.headers.host!==host)fail(403,'denied')
   const path=req.url.split('?')[0]
   if(serveGuide(req,res,path))return
   const callback=/^\/auth\/callback\/(google|github|wechat)$/.exec(path)
   if(callback&&req.method==='GET')return auth.callback(req,res,callback[1])
   if(req.method==='GET'&&req.url==='/_publish/identity'&&req.headers['x-pop-client']==='1'){
    const result=await auth.identity(req,expected)
    return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(result))
   }
   if(['HEAD','GET'].includes(req.method))return serveAsset(req,res,path)
   if(req.method!=='POST'||req.headers.origin!==expected||req.headers['x-pop-client']!=='1')fail(403,'denied')
   const op=/^\/_publish\/(authorize|cancel|finish|resume|logout|start|resend|login|upload|progress|inspect|availability|claim|apps|domain|access|accessStatus|remove|detail|analytics|review|update|track|close)$/.exec(req.url)?.[1]
   if(!op)fail(404,'invalid_input')
   if(!['upload','update'].includes(op)&&Number(req.headers['content-length'])>2048)fail(413,'too_large')
   if(['start','resend','login','authorize'].includes(op))throttle(req,op)
   const mail=op==='start'||op==='resend'
   if(mail&&sending>=10)fail(429,'rate_limited')
   if(mail)sending++
   let data
   try{data=await action(op,req,res,expected)}finally{if(mail)sending--}
   res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(data))
  }catch(e){
   if(res.headersSent)return res.destroy()
   res.writeHead(e.status||502,{'Content-Type':'application/json'}).end(JSON.stringify({error:e.status?e.message:'unavailable'}))
  }
 })
 server.maxConnections=192
 server.on('close',()=>{clearInterval(timer);for(const k of sessions.keys())void close(k)})
 return server
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const origin=process.env.DEPLOYPOP_WEB_ORIGIN
 const server=website({origin})
 const bind=origin&&process.env.DEPLOYPOP_WEB_CONTAINER==='1'?'0.0.0.0':'127.0.0.1'
 process.once('SIGTERM',()=>server.close())
 server.listen(Number(process.env.PORT||4176),bind,()=>console.log(origin||'http://127.0.0.1:'+server.address().port))
}
