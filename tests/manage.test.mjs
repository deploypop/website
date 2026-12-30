import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {pack} from '../bridge/files.mjs'
import {website} from '../bridge/serve.mjs'
import {labelOK,publicHost} from '../bridge/health/labels.mjs'

test('names exclude platform endpoints and arbitrary hosts',()=>{
 for(const label of ['hello','admin','bad.example','two--words','1st','a-','a'.repeat(33),'deploypop-test','a_b','a/b',[]])
  assert.equal(labelOK(label),false)
 for(const label of ['abc','b-2','a'.repeat(32)])assert.ok(labelOK(label))
})

test('authenticated management, named verification, stale updates and retry at full quota',async t=>{
 const id=randomUUID(),previous=randomUUID(),next=randomUUID(),token=randomUUID()+'.'+'b'.repeat(64)
 const label='sunset-pace',url=publicHost(id),email='test@example.invalid'
 const quota={static:10,static_limit:10}
 let stats={since:'2026-10-01',total:80,internal:'hidden',days:Array.from({length:7},(_,i)=>({
  day:'2026-12-2'+i,views:i,visitors:i,mobile:i,desktop:0,other:0,slot:123
 }))}
 const app={app_id:id,today_views:6,name:'Web-12345678',verified_release_id:previous,latest_release_id:randomUUID()}
 const current={app_id:id,ordinal:2,status:'verified',runtime:'static',url,release_id:previous,
  verified_release_id:previous,source_sha256:'a'.repeat(64),image_digest:'sha256:'+'b'.repeat(64)}
 const data=pack([{path:'index.html',data:Buffer.from('site')}])
 let job,registrations=0,revoked=0,inspected=0,probe=current
 const request=async(href,{method,body,headers,redirect})=>{
  if(href===url+'/'||href===publicHost(id,label)+'/'){
   assert.equal(headers,undefined)
   assert.equal(redirect,'manual')
   return new Response('<title>Sunset Pace</title>',{headers:{'content-type':'text/html','x-deploypop-release':probe.release_id,'x-deploypop-image':probe.image_digest}})
  }
  const path=href.split('/v1/')[1],json=x=>Response.json(x)
  if(path==='auth/challenges')return json({challenge_id:randomUUID()})
  if(path==='auth/sessions')return json({email,token,app_quota:quota})
  assert.equal(headers.Authorization,'Bearer '+token)
  if(path==='auth/sessions/current'){revoked++;return new Response(null,{status:204})}
  if(path==='me')return json({app_quota:quota})
  if(path==='apps'&&method==='GET')return json([app])
  if(path==='apps/'+id+'/domain'){
   if(method==='GET')return json({active:false})
   assert.deepEqual(JSON.parse(body),{action:'add',hostname:'shop.example.org'})
   return json({active:false,hostname:'shop.example.org',challenge:'deploypop-proof',address:'192.0.2.1',target:id+'.apps.deploypop.com',internal:'hidden'})
  }
  if(path==='apps/'+id+'/availability'){
   assert.equal(method,'POST')
   assert.deepEqual(JSON.parse(body),{action:app.availability==='online'?'pause':'resume',generation:app.generation,verified_release_id:previous})
   app.generation++
   app.availability=app.availability==='online'?'pausing':'resuming'
   return json(app)
  }
  if(path==='apps/'+id+'/delete'){
   assert.equal(method,'POST')
   assert.deepEqual(JSON.parse(body),{confirm_app_id:id,delete_data:true,latest_release_id:app.latest_release_id,verified_release_id:previous,subdomain:''})
   return json({app_id:id,app_quota:{...quota,static:9}})
  }
  if(path==='apps/'+id)return json(app)
  if(path==='apps/'+id+'/analytics'&&stats)return json(stats)
  if(path==='apps/'+id+'/runtime')return json({state:'running',ordinal:2})
  if(path==='apps/'+id+'/subdomain'){
   app.subdomain=JSON.parse(body).label
   return json(app)
  }
  if(path==='releases/'+previous)return json(current)
  if(path==='apps/'+id+'/releases'){
   if(method==='GET')return json([{ordinal:3,status:'failed'},{ordinal:2,status:'verified',current:true}])
   registrations++
   job={...current,...JSON.parse(body),ordinal:4,release_id:next,status:'waiting_upload'}
   return json(job)
  }
  if(path==='releases/'+next+'/source'){
   assert.ok(body.equals(data))
   job.status='queued'
   return json(job)
  }
  if(path==='releases/'+next)return json(job)
  return Response.json({status:'not_found'},{status:404})
 }
 const server=website({request,inspect:async target=>{
  assert.equal(target.url,publicHost(id,label))
  assert.equal(target.label,label)
  assert.ok(!JSON.stringify(target).includes(token))
  inspected++
  return {status:'pass',views:[],issues:[]}
 }}).listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 let session=''
 async function post(op,body={},extra={}){
  const binary=op==='update'||op==='upload'
  const res=await fetch(origin+'/_publish/'+op,{method:'POST',headers:{origin,'X-Pop-Client':'1','X-Pop-Session':session,
   'Content-Type':binary?'application/zip':'application/json',...extra},body:binary?body:JSON.stringify(body)})
  const out=await res.json()
  assert.ok(!JSON.stringify(out).includes(token))
  return out
 }
 for(const purpose of ['upload','manage']){
  session=(await post('start',{email,purpose})).session
  assert.equal((await post('apps')).error,'expired')
  assert.equal((await post('login',{code:'12345678'})).email,email)
  if(purpose==='upload'){
   assert.equal((await post('apps')).error,'denied')
   assert.equal((await post('domain',{id,action:'add',hostname:'shop.example.org'},{'X-Pop-Domain':'confirm'})).error,'denied')
   assert.equal((await post('access',{id},{'X-Pop-Access':'confirm'})).error,'denied')
   assert.equal((await post('accessStatus',{id})).error,'denied')
   assert.equal((await post('analytics',{id})).error,'denied')
   assert.equal((await post('remove',{id},{'X-Pop-Delete':'confirm'})).error,'denied')
   await post('close')
  }
 }
 assert.equal((await post('upload',data)).error,'denied')
 const list=await post('apps')
 assert.equal(list.apps[0].title,'Sunset Pace')
 assert.equal(list.apps[0].state,'running')
 assert.equal(list.apps[0].latest.status,'failed')
 assert.equal(list.apps[0].todayViews,6)
 const detail=await post('detail',{id})
 assert.deepEqual(detail.domain,{active:false})
 const add={id,action:'add',hostname:'shop.example.org'}
 assert.equal((await post('domain',add)).error,'denied')
 const domain=await post('domain',add,{'X-Pop-Domain':'confirm'})
 assert.equal(domain.challenge,'deploypop-proof')
 assert.ok(!('internal' in domain))
 assert.equal(detail.history[1].current,true)
 assert.equal(detail.traffic.total,80)
 assert.equal(detail.traffic.days[6].visitors,6)
 assert.ok(!('internal' in detail.traffic||'slot' in detail.traffic.days[0]))
 assert.deepEqual((await post('analytics',{id})).traffic,detail.traffic)
 assert.equal((await post('analytics',{id:'../me'})).error,'invalid_input')
 stats.days[1].day=stats.days[0].day
 assert.equal((await post('analytics',{id})).traffic,null)
 stats.days[1].day='2026-12-21'
 stats.days[1].mobile=-1
 assert.equal((await post('analytics',{id})).traffic,null)
 stats=null
 Object.assign(app,{availability:'online',generation:4})
 const access={'X-Pop-Access':'confirm'}
 const pause={id,...(await post('detail',{id})).access}
 assert.equal(pause.action,'pause')
 assert.equal((await post('access',pause)).error,'denied')
 assert.equal((await post('access',{...pause,action:'resume'},access)).error,'conflict')
 assert.equal((await post('access',pause,access)).availability,'pausing')
 const busy=await post('detail',{id})
 assert.ok(!busy.access&&!busy.deletion)
 app.availability='offline'
 assert.equal((await post('accessStatus',{id})).availability,'offline')
 assert.equal((await post('review',{id,previous})).error,'conflict')
 const paused=await post('detail',{id})
 assert.equal(paused.state,'offline')
 assert.equal(paused.access.action,'resume')
 assert.equal((await post('access',pause,access)).error,'conflict')
 assert.equal((await post('access',{id,...paused.access},access)).availability,'resuming')
 app.availability='online'
 const del={'X-Pop-Delete':'confirm'}
 app.active_release_id=randomUUID()
 assert.equal((await post('detail',{id})).deletion,undefined)
 assert.equal((await post('remove',{id,...detail.deletion},del)).error,'conflict')
 delete app.active_release_id
 app.has_data=true
 const unavailable=await post('detail',{id})
 const reviewed={id,...unavailable.deletion}
 assert.equal(reviewed.data,true)
 assert.equal((await post('remove',reviewed)).error,'denied')
 assert.equal((await post('remove',{...reviewed,id:randomUUID()},del)).error,'conflict')
 assert.equal((await post('remove',{...reviewed,data:false},del)).error,'conflict')
 assert.equal((await post('remove',reviewed,del)).quota.static,9)
 delete app.has_data
 assert.equal(unavailable.traffic,null)
 assert.equal(unavailable.current.version,2)
 assert.equal((await post('claim',{id,label})).error,'invalid_label')
 assert.equal((await post('claim',{id,label},{'X-Pop-Bind':'yes'})).label,label)
 assert.equal((await post('review',{id,previous:randomUUID()})).error,'conflict')
 assert.equal((await post('review',{id,previous})).url,publicHost(id,label))
 assert.equal(inspected,1)
 const extra={'X-Pop-App':id,'X-Pop-Current':previous,'X-Publish-Public':'yes'}
 assert.equal((await post('update',data)).error,'invalid_input')
 current.runtime='go'
 assert.equal((await post('apps')).apps[0].current.type,'go')
 assert.equal((await post('update',data,extra)).error,'conflict')
 current.runtime='static'
 assert.equal((await post('update',data,{...extra,'X-Pop-Current':randomUUID()})).error,'conflict')
 for(let i=0;i<2;i++)assert.equal((await post('update',data,extra)).state,'queued')
 assert.equal(registrations,1)
 job.status='verified';job.verified_release_id=next
 assert.equal((await post('track',{id,previous})).state,'verifying')
 probe=job
 assert.deepEqual(await post('track',{id,previous}),{release:next,state:'verified',url:publicHost(id,label)})
 await post('close')
 assert.equal(revoked,2)
 assert.equal((await post('apps')).error,'expired')
})
