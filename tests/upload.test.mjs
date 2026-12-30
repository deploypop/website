import assert from 'node:assert/strict'
import {once} from 'node:events'
import test from 'node:test'
import {randomUUID} from 'node:crypto'
import {prepare,readZip,pack,maxFiles,limit} from '../bridge/files.mjs'
import {website} from '../bridge/serve.mjs'

const item=(path,text='Hello')=>({path,data:new TextEncoder().encode(text)})
const page=item('index.html')
const archive=pack([page])
test('normalize exported pages, preserve paths and exclude OS metadata',async()=>{
 const source=[item('site/首页.htm'),item('site/img/x.png'),item('__MACOSX/foo'),item('site/.DS_Store')]
 const {files,omitted,renamed}=prepare(source)
 assert.equal(renamed,'首页.htm')
 assert.equal(omitted.length,2)
 assert.deepEqual(files.map(f=>f.path),['img/x.png','index.html'])
 assert.deepEqual(await readZip(pack(files)),files)
 assert.deepEqual(pack(prepare(source.reverse()).files),pack(files))
})
test('reject ambiguous, sensitive and oversized sites',()=>{
 for(const [pattern,entry] of [
  [/unsafe/,item('../a.html')],[/unsafe/,item('a\\b.html')],[/unsafe/,item('/index.html')],
  [/private/,item('.env')],[/private/,item('.git/test.txt')],[/private/,item('app.js','const password="sample-for-test"')],
  [/project/,item('src/foo.tsx')],[/project/,item('package.json')],[/duplicate/,item('INDEX.HTML')],
  [/large/,{path:'large.png',data:new Uint8Array(limit)}],[/type/,item('mail.zip')]
 ])assert.throws(()=>prepare([page,entry]),pattern)
 assert.throws(()=>prepare(Array.from({length:maxFiles+1},(_,i)=>item(i+'.html'))),/large/)
 assert.throws(()=>prepare([item('one.html'),item('other.html')]),/entry/)
 assert.throws(()=>prepare([item('index.html','')]),/empty/)
 assert.throws(()=>prepare([item('other.html'),item('index.html/asset.png')]),/duplicate/)
})
test('reject archive traversal, symlinks, truncated content, CRC and size mismatches',async()=>{
 await assert.rejects(readZip(pack([item('../index.html')])),/unsafe/)
 await assert.rejects(readZip(archive.slice(0,-2)),/zip/)
 const start=new DataView(archive.buffer).getUint32(archive.length-6,true)
 for(const [offset,value,pattern] of [[40,0,/zip/],[start+41,0xa0,/unsafe/],[start+27,2,/large/],[start+8,1,/zip/]]){
  const changed=archive.slice()
  changed[offset]=value
  await assert.rejects(readZip(changed),pattern)
 }
})

test('same-origin consent, retry, idempotency and live headers',async t=>{
 const app=randomUUID(),release=randomUUID(),hostname='https://'+app+'.apps.deploypop.com'
 const token=randomUUID()+'.'+'a'.repeat(64)
 let record,apps=0,uploads=0,proof,probes=0,revoked=false
 const request=async(url,{headers,body,method,redirect})=>{
  if(url===hostname+'/'){
   assert.equal(headers,undefined)
   assert.equal(redirect,'manual')
   probes++
   return new Response('',{headers:{'X-DeployPop-Release':release,'X-DeployPop-Image':probes===1?'wrong':record.image_digest}})
  }
  assert.ok(url.startsWith('https://api.deploypop.com/v1/'))
  const route=url.slice(url.indexOf('/v1/')+4)
  if(route==='auth/challenges')return Response.json({challenge_id:randomUUID()})
  if(route==='auth/sessions'){
   proof=JSON.parse(body).proof
   return Response.json({token,email:'test@example.invalid',app_quota:{static:0,static_limit:10}})
  }
  assert.equal(headers.Authorization,'Bearer '+token)
  if(route==='auth/sessions/current'){revoked=true;return new Response(null,{status:204})}
  if(route==='apps'){apps++;return Response.json({app_id:app})}
  if(route==='apps/'+app+'/releases'){
   record={...JSON.parse(body),release_id:release,app_id:app,status:'waiting_upload'}
   return Response.json(record)
  }
  if(method==='PUT'&&route==='releases/'+release+'/source'){
   uploads++
   assert.ok(body.equals(archive))
   record.status='queued'
   throw Error('simulated lost response')
  }
  assert.equal(route,'releases/'+release)
  return Response.json(record)
 }
 const audit={status:'pass',issues:[],views:[{width:1440,status:'pass'},{width:390,status:'pass'}]}
 let inspections=0
 const server=website({request,inspect:async target=>{
  inspections++
  assert.deepEqual(target,{app_id:app,release_id:release,verified_release_id:release,image_digest:record.image_digest,url:hostname})
  return audit
 }}).listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const headers={origin,'X-Pop-Client':'1'}
 async function action(op,data={},overrides={}){
  const binary=op==='upload'
  const res=await fetch(origin+'/_publish/'+op,{method:'POST',headers:{...headers,'Content-Type':binary?'application/zip':'application/json',...overrides},
   body:binary?data:JSON.stringify(data)})
  const out=await res.json()
  assert.ok(!JSON.stringify(out).includes(token))
  if(proof)assert.ok(!JSON.stringify(out).includes(proof))
  return out
 }
 assert.equal((await action('start',{}, {origin:'https://other.invalid'})).error,'denied')
 assert.equal((await action('upload',archive)).error,'expired')
 headers['X-Pop-Session']=(await action('start',{email:'test@example.invalid'})).session
 assert.equal((await action('login',{code:'12345678'})).email,'test@example.invalid')
 assert.equal((await action('progress')).error,'no_release')
 assert.equal((await action('upload',archive)).error,'invalid_input')
 headers['X-Publish-Public']='yes'
 assert.equal((await action('upload',pack([page,item('.env')]))).error,'invalid_source')
 assert.equal(apps,0)
 assert.equal((await action('upload',archive)).error,'unavailable')
 assert.deepEqual(await action('progress'),{state:'queued'})
 assert.equal((await action('upload',pack([item('index.html','changed')]))).error,'conflict')
 assert.deepEqual(await action('upload',archive),{state:'queued'})
 assert.equal(apps,1)
 assert.equal(uploads,1)
 Object.assign(record,{status:'verified',verified_release_id:release,url:'https://other.invalid',image_digest:'sha256:'+'a'.repeat(64)})
 assert.equal((await action('progress')).error,'mismatch')
 assert.equal(probes,0)
 record.url=hostname
 assert.deepEqual(await action('progress'),{state:'verifying'})
 assert.deepEqual(await action('progress'),{state:'verified',url:hostname})
 assert.deepEqual(await action('inspect',{url:'https://untrusted.invalid'}),{state:'inspected',url:hostname,audit})
 assert.equal((await action('inspect')).error,'busy')
 assert.equal(inspections,1)
 assert.equal(uploads,1)
 await action('close')
 assert.ok(revoked)
 assert.equal((await action('progress')).error,'expired')
})

test('throttle email requests before the upstream call',async t=>{
 let sent=0
 const server=website({request:async()=>{sent++;return Response.json({challenge_id:randomUUID()})}}).listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 for(let i=0;i<9;i++){
  const r=await fetch(origin+'/_publish/start',{method:'POST',headers:{origin,'X-Pop-Client':'1','Content-Type':'application/json'},body:'{"email":"tester@example.invalid"}'})
  assert.equal(r.status,i<8?200:429)
  await r.body.cancel()
 }
 assert.equal(sent,8)
})

test('named site waits for HTTPS, redacts failures and resumes without writing',async t=>{
 const app=randomUUID(),release=randomUUID(),token=randomUUID()+'.'+'a'.repeat(64)
 const image='sha256:'+'c'.repeat(64),label='test-camp',url='https://'+label+'.apps.deploypop.com'
 const logs=[]
 let uploads=0,created=0,record,mode='dns',reads=0
 const request=async(href,{body,method})=>{
  const route=href.split('/v1/')[1],json=x=>Response.json(x)
  if(route==='auth/challenges')return json({challenge_id:randomUUID()})
  if(route==='auth/sessions')return json({token})
  if(route==='auth/sessions/current')return new Response(null,{status:204})
  if(route==='apps'){created++;return json({app_id:app,subdomain:label})}
  if(route==='apps/'+app+'/releases'){
   record={...JSON.parse(body),app_id:app,release_id:release,status:'waiting_upload'}
   return json(record)
  }
  if(method==='PUT'){
   uploads++
   return json({...record,status:'queued'})
  }
  assert.equal(route,'releases/'+release)
  if(mode==='api')throw Object.assign(Error(token),{code:'ECONNRESET'})
  return json({...record,status:'verified',url:'https://'+app+'.apps.deploypop.com',verified_release_id:release,image_digest:image})
 }
 const probe=async(href,options)=>{
  reads++
  assert.equal(href,url+'/')
  assert.equal(options.headers,undefined)
  assert.equal(options.credentials,'omit')
  assert.equal(options.redirect,'manual')
  if(mode==='dns')throw Object.assign(Error(token),{cause:{code:'ENOTFOUND'}})
  if(mode==='deadline')throw new DOMException(token,'AbortError')
  if(mode==='ssl')throw Object.assign(Error(token),{code:'ERR_SSL_'+token})
  if(mode==='redirect')return Response.redirect('https://other.invalid/')
  return new Response('ok',{headers:{'X-DeployPop-Release':mode==='stale'?randomUUID():release,'X-DeployPop-Image':image}})
 }
 const server=website({request,probe,log:row=>logs.push(row)}).listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const headers={origin,'X-Pop-Client':'1'}
 async function post(op,data={}){
  const upload=op==='upload'
  const res=await fetch(origin+'/_publish/'+op,{method:'POST',headers:{...headers,
   'Content-Type':upload?'application/zip':'application/json','X-Publish-Public':'yes','X-Pop-Label':label},
   body:upload?archive:JSON.stringify(data)})
  return {http:res.status,...await res.json()}
 }
 headers['X-Pop-Session']=(await post('start',{email:'test@example.invalid'})).session
 await post('login',{code:'12345678'})
 assert.equal((await post('upload')).state,'queued')
 mode='api'
 assert.deepEqual(await post('progress'),{http:502,error:'unavailable'})
 for(mode of ['dns','deadline','ssl'])assert.deepEqual(await post('progress'),{http:200,state:'verifying',phase:'https'})
 mode='redirect'
 assert.deepEqual(await post('progress'),{http:409,error:'link_pending'})
 mode='ok'
 assert.deepEqual(await post('progress'),{http:200,state:'verified',url})
 mode='stale'
 assert.deepEqual(await post('progress'),{http:200,state:'verifying'})
 assert.deepEqual(await post('progress'),{http:409,error:'mismatch'})
 assert.deepEqual(logs.filter(l=>l.outcome!=='ready').map(l=>l.outcome),['ECONNRESET','ENOTFOUND','deadline','tls_error','http_302','version_mismatch','version_mismatch'])
 for(const sensitive of [token,app,release,label,'test@example.invalid'])assert.ok(!JSON.stringify(logs).includes(sensitive))
 assert.equal(uploads,1)
 assert.equal(created,1)
 assert.equal(reads,7)
 await post('close')
})
