// Browser credentials and provider grants never enter an application or the static bundle.
import {createHash,randomBytes,randomUUID} from 'node:crypto'

const random=()=>randomBytes(32).toString('hex')
const names=['google','github','wechat']
const day=86400000
const valid=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
const tokenOK=value=>typeof value==='string'&&/^[0-9a-f-]{36}\.[0-9a-f]{64}$/.test(value)
function authorize(provider,id,origin,state,verifier){
 const params=new URLSearchParams({redirect_uri:origin+'/auth/callback/'+provider,response_type:'code',state})
 if(provider==='wechat'){
  params.set('appid',id)
  params.set('scope','snsapi_login')
  return 'https://open.weixin.qq.com/connect/qrconnect?'+params+'#wechat_redirect'
 }
 params.set('client_id',id)
 params.set('code_challenge_method','S256')
 params.set('code_challenge',createHash('sha256').update(verifier).digest('base64url'))
 params.set('scope',provider==='github'?'user:email':'openid email')
 return (provider==='github'?'https://github.com/login/oauth/authorize?':'https://accounts.google.com/o/oauth2/v2/auth?')+params
}

export function signIn({call,fail,sessions,secure}){
 const devices=new Map(),flows=new Map(),links=new Map()
 const prefix=secure?'__Host-dp-':'dp-local-'
 function read(req,name){
  const key=prefix+name+'='
  const values=(req.headers.cookie||'').split(/;\s*/).filter(x=>x.startsWith(key))
  if(values.length===1&&valid(values[0].slice(key.length)))return values[0].slice(key.length)
 }
 function cookie(res,name,value,age){
  res.appendHeader('Set-Cookie',prefix+name+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(secure?'; Secure':''))
 }
 function device(req){
  const key=read(req,'device'),d=devices.get(key)
  if(d&&d.host===req.headers.host&&d.until>Date.now()&&d.last+7*day>Date.now())return key
 }
 function sweep(){
  for(const [k,s] of sessions)if(s.device&&!s.busy&&!devices.has(s.device))sessions.delete(k)
  for(const map of [flows,links,devices])for(const [k,v] of map){
   if(v.until<=Date.now()||v.last&&v.last+7*day<=Date.now())map.delete(k)
  }
 }
 async function providers(origin){
  const data=await call('auth/providers','GET')
  return data.origin===origin?data.clients||{}:{}
 }
 async function identity(req,origin){
  const clients=await providers(origin).catch(()=>({}))
  const providersList=names.filter(k=>clients[k])
  const k=device(req)
  if(!k)return {providers:providersList}
  const d=devices.get(k)
  try{
   const me=await call('me','GET',null,d.token)
   d.last=Date.now()
   return {providers:providersList,email:me.email}
  }catch(e){
   if(e.status===401)devices.delete(k)
   return {providers:providersList}
  }
 }
 function forget(k){
  const d=devices.get(k)
  if(!d)return
  devices.delete(k)
  for(const [id,s] of sessions)if(s.device===k)sessions.delete(id)
  return call('auth/sessions/current','DELETE',null,d.token)
 }
 function attach(s,a){
  if(!tokenOK(a.token))fail(502,'mismatch')
  Object.assign(s,{token:a.token,until:Date.now()+30*day,createKey:randomUUID(),releaseKey:randomUUID(),quota:a.app_quota})
  if(s.manager)s.jobs=new Map()
  return {email:a.email,quota:a.app_quota}
 }
 function remember(req,res,s,a){
  if(devices.size>=10000)fail(429,'rate_limited')
  const result=attach(s,a)
  const old=device(req)
  if(old)forget(old)?.catch(()=>{})
  s.device=random()
  devices.set(s.device,{host:s.host,token:a.token,until:s.until,last:Date.now()})
  s.until=Date.now()+7*day
  cookie(res,'device',s.device,30*86400)
  return result
 }
 function check(req,s){
  if(!s.device)return
  if(s.device!==device(req))fail(401,'expired')
  devices.get(s.device).last=Date.now()
  s.until=Date.now()+7*day
 }
 function link(req,id,email){
  if(!id)return
  const l=links.get(id)
  if(!l||l.host!==req.headers.host||l.until<=Date.now()||l.device!==device(req)||l.email&&l.email!==email)fail(401,'expired')
  return l.ticket
 }
 async function action(op,req,res,origin,data){
  const host=req.headers.host,k=device(req),manager=data.purpose==='manage'
  if(op==='logout'){
   cookie(res,'device','',0)
   cookie(res,'flow','',0)
   if(k)await forget(k)?.catch(e=>{if(e.status!==401)throw e})
   return {state:'closed'}
  }
  if(op==='resume'&&sessions.size>=500||op==='authorize'&&flows.size>=500)fail(429,'rate_limited')
  if(op==='resume'){
   if(!k)fail(401,'expired')
   if([...sessions.values()].filter(s=>s.device===k).length>=16)fail(429,'rate_limited')
   const d=devices.get(k)
   const a=await call('me','GET',null,d.token)
   if(device(req)!==k)fail(401,'expired')
   const session=random(),s={host,manager,device:k}
   const result=attach(s,{...a,token:d.token})
   s.until=Date.now()+7*day
   d.last=Date.now()
   sessions.set(session,s)
   return {session,...result}
  }
  if(op==='authorize'){
   const provider=data.provider
   if(!names.includes(provider))fail(400,'invalid_input')
   const clients=await providers(origin)
   if(!clients[provider])fail(403,'denied')
   const state=random(),flow=random(),verifier=random(),proof=random()
   const email=data.link&&k?(await call('me','GET',null,devices.get(k).token)).email:undefined
   if(data.link&&!email)fail(401,'expired')
   flows.set(flow,{host,manager,state,verifier,provider,proof,device:k,email,until:Date.now()+300000})
   cookie(res,'flow',proof,300)
   return {flow,url:authorize(provider,clients[provider],origin,state,verifier)}
  }
  const f=flows.get(data.flow)
  if(!f||f.host!==host||f.until<=Date.now()||f.proof!==read(req,'flow')||f.device!==k)fail(401,'expired')
  if(op==='cancel'){
   flows.delete(data.flow)
   cookie(res,'flow','',0)
   return {state:'closed'}
  }
  if(!f.done)return {state:'waiting'}
  if(sessions.size>=500||links.size>=500)fail(429,'rate_limited')
  flows.delete(data.flow)
  cookie(res,'flow','',0)
  if(!f.code)fail(401,'cancelled')
  const a=await call('auth/exchange','POST',{provider:f.provider,code:f.code,verifier:f.verifier,link:!!f.email})
  if(f.device&&device(req)!==f.device)fail(401,'expired')
  if(valid(a.link_ticket)){
   const link=random()
   links.set(link,{host,ticket:a.link_ticket,device:k,email:f.email,until:Date.now()+600000})
   return {link,email:f.email}
  }
  if(f.email||!a.session)fail(502,'mismatch')
  const session=random(),s={host,manager:f.manager}
  const result=remember(req,res,s,a.session)
  sessions.set(session,s)
  return {session,...result}
 }
 function callback(req,res,provider){
  const q=new URL(req.url,'https://callback.invalid').searchParams
  const proof=read(req,'flow')
  const f=[...flows.values()].find(v=>v.proof===proof&&v.provider===provider&&v.host===req.headers.host&&v.state===q.get('state'))
  if(!f||f.done||f.until<=Date.now()||q.getAll('state').length!==1)fail(400,'invalid_input')
  f.done=true
  if(!q.has('error')&&q.getAll('code').length===1&&q.get('code').length<=1500)f.code=q.get('code')
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end('<!doctype html><meta name="viewport" content="width=device-width"><title>DeployPop</title><p>请返回原窗口继续。Return to the original tab to continue.</p><script>history.replaceState(null,"","/");window.close()</script>')
 }
 return {action,callback,identity,remember,check,sweep,link}
}
