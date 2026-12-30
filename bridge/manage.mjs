import {labelOK} from './health/labels.mjs'
import {randomUUID} from 'node:crypto'
// The authenticated API, never the browser, supplies application membership and routes.
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x)
const positive=n=>Number.isSafeInteger(n)&&n>0
const states=['unknown','unpublished','running','unhealthy','stopped','sleeping']
const modes=['online','pausing','offline','resuming','pause_failed','resume_failed']
const changing=mode=>mode==='pausing'||mode==='resuming'
const phases=['waiting_upload','uploading','queued','building','built','deploying','verifying','verified','failed','expired','cancelled']
const phase=x=>phases.includes(x)?x:'unknown'
const clean=x=>String(x??'').replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,100)
const publicURL=id=>'https://'+id+'.apps.deploypop.com'
const valid=(app,r)=>r&&r.app_id===app.app_id&&r.status==='verified'&&positive(r.ordinal)&&
 r.release_id===app.verified_release_id&&r.verified_release_id===r.release_id&&
 r.url===publicURL(app.app_id)&&/^sha256:[a-f0-9]{64}$/.test(r.image_digest)&&['static','vite','node','go'].includes(r.runtime)

// Web uploads have opaque names. Read only a bounded prefix of a verified static homepage.
async function title(request,r){
 let reader
 try{
  const res=await request(r.url+'/',{method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(3000)})
  reader=res.body?.getReader()
  if(!res.ok||!reader||!/^text\/html\b/i.test(res.headers.get('content-type'))||
    res.headers.get('x-deploypop-release')!==r.release_id||res.headers.get('x-deploypop-image')!==r.image_digest)return
  const buf=Buffer.alloc(32768)
  let n=0
  while(n<buf.length){
   const {value,done}=await reader.read()
   if(done)break
   const chunk=value.subarray(0,buf.length-n)
   buf.set(chunk,n);n+=chunk.length
   const text=buf.toString('utf8',0,n)
   const match=text.match(/<title\b[^>]*>([^<]{1,320})<\/title\s*>/i)
   if(match)return clean(match[1].replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'"))
   if(/<\/head>/i.test(text))break
  }
 }catch{/* An unavailable title never hides the app. */}
 finally{await reader?.cancel().catch(()=>{})}
}
const count=n=>Number.isSafeInteger(n)&&n>=0
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
function traffic({since,total,days}){
 if(!date(since)||!count(total)||!Array.isArray(days)||days.length!==7)return null
 const clean=[]
 let sum=0
 for(const {day,views,visitors,mobile,desktop,other} of days){
  if(!date(day)||clean.length&&Date.parse(day)-Date.parse(clean.at(-1).day)!==86400000||
     ![views,visitors,mobile,desktop,other].every(count)||visitors>views||mobile+desktop+other!==views||
     day<since&&views)return null
  sum+=views
  clean.push({day,views,visitors,mobile,desktop,other})
 }
 return total>=sum&&since<=clean.at(-1).day?{since,total,days:clean}:null
}
export function management({call,request,fail,inspectRelease,result}){
 const get=(s,path)=>call(path,'GET',null,s.token)
 async function lookup(s,id){
  if(!uuid(id))fail(400,'invalid_input')
  const app=await get(s,'apps/'+id)
  if(app.app_id!==id)fail(502,'mismatch')
  return app
 }
 async function current(s,app){
  if(!app.verified_release_id)return null
  if(!uuid(app.verified_release_id)||!uuid(app.app_id))fail(502,'mismatch')
  const r=await get(s,'releases/'+app.verified_release_id)
  if(!valid(app,r))fail(409,'mismatch')
  return r
 }
 async function analytics(s,{id}){
  if(!uuid(id))fail(400,'invalid_input')
  try{return {traffic:traffic(await get(s,'apps/'+id+'/analytics'))}}
  catch(e){
   if(e.status===401||e.status===403)throw e
   return {traffic:null}
  }
 }
 async function row(s,app,history=false){
  const id=app.app_id
  if(!uuid(id))fail(502,'mismatch')
  const name=clean(app.name)||id.slice(0,8)
  const availability=modes.includes(app.availability)?app.availability:null
  const base={id,name,availability,todayViews:count(app.today_views)?app.today_views:null,label:labelOK(app.subdomain)?app.subdomain:null,active:app.active_release_id?phase(app.active_status):null}
  try{
   const r=await current(s,app)
   const runtime=r?await get(s,'apps/'+id+'/runtime'):{state:'unpublished'}
   const state=states.includes(runtime.state)&&(!r||runtime.ordinal===r.ordinal)?runtime.state:'unknown'
   const closed=availability&&availability!=='online'
   const out={...base,state:closed?availability:state,observed:!closed&&state!=='unknown'&&typeof runtime.observed_at==='string'?runtime.observed_at:null}
   if(r){
    out.current={release:r.release_id,version:r.ordinal,url:r.url,type:r.runtime}
    if(!closed&&/^Web-[a-f0-9]{8}$/.test(name)&&r.runtime==='static')out.title=await title(request,r)
   }
   if(history||app.latest_release_id&&app.latest_release_id!==app.verified_release_id){
    const rows=await get(s,'apps/'+id+'/releases')
    const list=rows.slice(0,100).filter(v=>positive(v.ordinal)).map(v=>({
     version:v.ordinal,status:phase(v.status),current:v.current===true,from:positive(v.restored_from)?v.restored_from:null
    }))
    if(list.some(v=>v.current&&(v.version!==r?.ordinal||v.status!=='verified')))fail(409,'mismatch')
    out.latest=list[0]||null
    if(history)out.history=list
   }
   if(history&&r){
    out.traffic=(await analytics(s,{id})).traffic
    if(out.traffic)out.todayViews=out.traffic.days[6].views
   }
   return out
  }catch(e){
   if(history||e.status===401||e.status===403)throw e
   return {...base,state:'unknown',unavailable:true}
  }
 }
 async function list(s){
  const me=await get(s,'me'),apps=await get(s,'apps')
  const rows=[]
  // Free accounts have at most 11 apps. Limit parallel calls even at full quota.
  for(let i=0;i<apps.length;i+=4)rows.push(...await Promise.all(apps.slice(i,i+4).map(a=>row(s,a))))
  return {apps:rows,quota:me.app_quota}
 }
 async function match(s,id,previous){
  if(!uuid(previous))fail(400,'invalid_input')
  const app=await lookup(s,id)
  if(app.availability&&app.availability!=='online'||app.verified_release_id!==previous||app.active_release_id||app.migration_blocked)fail(409,'conflict')
  const r=await current(s,app)
  if(labelOK(app.subdomain))r.label=app.subdomain
  return r
 }
 async function review(s,{id,previous}){
  if(s.nextCheck>Date.now())fail(429,'busy')
  const r=await match(s,id,previous)
  s.nextCheck=Date.now()+3000
  return inspectRelease({app:id,label:r.label,release:previous,sha:r.source_sha256,runtime:r.runtime},()=>get(s,'releases/'+previous))
 }
 async function update(s,id,previous,sha){
  if(!uuid(id)||!uuid(previous))fail(400,'invalid_input')
  let job=s.jobs.get(id)
  if(job?.previous===previous){
   if(job.sha!==sha)fail(409,'conflict')
   return job
  }
  const r=await match(s,id,previous)
  if(r.runtime!=='static')fail(409,'conflict')
  job={app:id,label:r.label,previous,sha,releaseKey:randomUUID()}
  s.jobs.set(id,job)
  return job
 }
 async function track(s,{id,previous}){
  const job=s.jobs.get(id)
  if(!job?.release||job.previous!==previous)fail(409,'conflict')
  const state=await result(job,await get(s,'releases/'+job.release))
  if(state.state==='failed')s.jobs.delete(id)
  return {...state,release:job.release}
 }
 // The browser can only confirm the last reviewed snapshot of this session.
 async function domain(s,{id,action,hostname,challenge}){
  const hostOK=x=>typeof x==='string'&&x.length<=241&&/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(x)
  if(!uuid(id)||!['add','verify','remove','read'].includes(action))fail(400,'invalid_input')
  const path='apps/'+id+'/domain'
  let d
  if(action==='read')d=await get(s,path)
  else{
   if(!hostOK(hostname)||action!=='add'&&typeof challenge!=='string')fail(400,'invalid_input')
   d=await call(path,'POST',{action,hostname,challenge:action==='add'?undefined:challenge},s.token)
  }
  if(!d.hostname&&d.active===false)return {active:false}
  if(!hostOK(d.hostname)||d.target!==id+'.apps.deploypop.com'||!/^[0-9.]+$/.test(d.address)||
    !/^deploypop-[A-Za-z0-9]+$/.test(d.challenge)||typeof d.active!=='boolean')fail(502,'mismatch')
  return {hostname:d.hostname,active:d.active,challenge:d.challenge,address:d.address,target:d.target,
   problem:['txt','address','dns','expired'].includes(d.problem)?d.problem:''}
 }
 async function detail(s,{id}){
  delete s.deletion
  delete s.access
  const app=await lookup(s,id)
  const out=await row(s,app,true)
  if(out.current){
   try{out.domain=await domain(s,{id,action:'read'})}
   catch(e){if([401,403].includes(e.status))throw e;out.domain=null}
  }
  if(!app.active_release_id&&!changing(out.availability)){
   if(out.current&&out.availability&&positive(app.generation)){
    const action=['online','pause_failed'].includes(out.availability)?'pause':'resume'
    out.access={key:randomUUID(),action}
    s.access={...out.access,id,generation:app.generation,verified_release_id:app.verified_release_id}
   }
   const data=!!(app.has_data||app.sqlite_file||app.database_engine||app.attachment_dir||app.migration_blocked)
   out.deletion={key:randomUUID(),data}
   s.deletion={...out.deletion,id,latest:app.latest_release_id||'',verified:app.verified_release_id||'',label:app.subdomain||''}
  }
  return out
 }
 async function access(s,{id,key,action}){
  const a=s.access
  if(!a||id!==a.id||key!==a.key||action!==a.action)fail(409,'conflict')
  const app=await call('apps/'+id+'/availability','POST',{
   action,generation:a.generation,verified_release_id:a.verified_release_id
  },s.token)
  if(app.app_id!==id||!modes.includes(app.availability))fail(502,'mismatch')
  return {availability:app.availability}
 }
 async function accessStatus(s,{id}){
  return {availability:(await lookup(s,id)).availability}
 }
 async function remove(s,{id,key,data}){
  const d=s.deletion
  if(!d||d.id!==id||d.key!==key||d.data!==data)fail(409,'conflict')
  const result=await call('apps/'+id+'/delete','POST',{
   confirm_app_id:id,latest_release_id:d.latest,verified_release_id:d.verified,subdomain:d.label,delete_data:data
  },s.token)
  if(result.app_id!==id)fail(502,'mismatch')
  return {id,quota:result.app_quota}
 }
 return {list,analytics,detail,domain,access,accessStatus,remove,review,update,track}
}
