import test from 'node:test'
import assert from 'node:assert/strict'
import {prepare,pack,readZip} from '../bridge/files.mjs'
import {repairSite} from '../web/repair.mjs'
import {agentReport,agentPrompt} from '../web/agent-report.mjs'

const entry=(path,value='sample')=>({path,data:Buffer.from(value)})
const site=(page,...extras)=>prepare([entry('index.html',page),...extras.map(e=>typeof e==='string'?entry(e):e)]).files
const source=(plan,path='index.html')=>Buffer.from(plan.files.find(f=>f.path===path).data).toString()
test('repair an exported site without touching originals or losing URLs, BOMs or metadata',async()=>{
 const page='\uFEFF<html><head><link href="STYLE.css?v=7#top" rel="stylesheet"></head><body><img src="/missing/pier.png?x=1&amp;y=2"><script src="./SITE.js"></script></body></html>'
 const original=site(page,entry('css/Style.css','p{background:url("../PIER.png")}'),'img/Pier.png','site.js')
 const plan=repairSite(original)
 assert.equal(source({files:original}),page)
 assert.equal(plan.changes.length,5)
 assert.deepEqual(plan.diagnostics,[])
 assert.ok(source(plan).startsWith('\uFEFF'))
 assert.match(source(plan),/css\/Style.css\?v=7#top/)
 assert.match(source(plan),/\/img\/Pier.png\?x=1&amp;y=2/)
 assert.match(source(plan,'css/Style.css'),/\.\.\/img\/Pier.png/)
 assert.equal(repairSite(plan.files),null)
 assert.equal(source({files:await readZip(pack(plan.files),true)}),source(plan))
})
test('model generalizes to unseen names but abstains on ties, sequence numbers, ambiguous scripts and different types',()=>{
 assert.match(source(repairSite(site('<img src="waterflal.jpg">','waterfall.jpg'))),/waterfall.jpg/)
 for(const [raw,...paths] of [['skyline.png','a/skyline.png','b/skyline.png'],['mark.jpg','mark.png'],['river1.png','river2.png'],['bright.png','brights.png','brighte.png'],['map.png','mop.png'],['app.js','src/app.js'],['folder/app.js','app.js'],['cloud.png','unrelated.png'],['https://outside.invalid/test.png','test.png'],['file:///tmp/test.png','test.png'],['//example.invalid/test.png','test.png']]){
  const tag=raw.endsWith('.js')?'<script src="'+raw+'"></script>':'<img src="'+raw+'">'
  assert.equal(repairSite(site(tag,...paths)),null,raw)
 }
})
test('preserve unrelated diagnostics and inert content, never rewrite third-party URLs or JS text',()=>{
 const sample='<!-- <img src="wrong.png"> --><textarea><img src="wrong.png"></textarea><script>const s=\'<img src="wrong.png">\'</script>'
 const plan=repairSite(site(sample+'<img src="missing.png"><img src="a.png">','test/a.png','test/wrong.png'))
 assert.ok(source(plan).startsWith(sample))
 assert.deepEqual(plan.diagnostics.map(x=>x.asset),['missing.png'])
 for(const html of ['<base href="/x/"><img src="a.png">','<img src="a.png">','<script>fetch("http://localhost:8080")</script>']){
  assert.equal(repairSite(site(html,'a.png')),null)
 }
 assert.equal(repairSite(site('<html><head><meta name="viewport" content="width=680"></head></html>')),null)
})
test('agent exports contain scrubbed findings, never raw diagnostic text, query strings, credentials, or local paths',()=>{
 const report=agentReport([{code:'resource',width:390,file:'index.html',asset:'pic.jpg?code=hidden',internal:'not-for-export'},
  {code:'script',file:'/Users/author/app.js',asset:'token.json'},{code:'timeout',asset:'hidden'},{code:'missing',asset:'../outside.txt'}],true)
 assert.equal(report.findings.length,3)
 const text=agentPrompt(report)
 assert.match(text,/390px/)
 assert.match(text,/不上传、不发布/)
 assert.doesNotMatch(text,/hidden|not-for-export|Users|token|outside/)
 assert.equal(agentReport([{code:'changed'},{code:'unavailable'}],false),null)
})

import {createHash,randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {website} from '../bridge/serve.mjs'
test('correction requires matching audit key, planned digest and live version, cannot create a second app',async t=>{
 const original=site('<img src="logo.png">','img/logo.png')
 const archive=pack(original),fixed=pack(repairSite(original).files)
 const app=randomUUID(),url='https://'+app+'.apps.deploypop.com'
 let creates=0,uploads=0,record,stale=false,offline=false
 const request=async(href,{method,body})=>{
  const path=href.split('/v1/')[1],json=x=>Response.json(x)
  if(path==='auth/challenges')return json({challenge_id:randomUUID()})
  if(path==='auth/sessions')return json({token:randomUUID()+'.'+'a'.repeat(64)})
  if(path==='auth/sessions/current')return new Response(null,{status:204})
  if(path==='apps'){creates++;return json({app_id:app})}
  if(path==='apps/'+app)return json({app_id:app,availability:offline?'offline':'online',verified_release_id:stale?randomUUID():record.release_id})
  if(path==='apps/'+app+'/releases'){
   record={...JSON.parse(body),app_id:app,release_id:randomUUID(),status:'waiting_upload',ordinal:uploads+1}
   return json(record)
  }
  if(method==='PUT'){
   uploads++
   Object.assign(record,{status:'verified',url,image_digest:'sha256:'+'a'.repeat(64),verified_release_id:record.release_id})
   return json({...record,status:'queued'})
  }
  if(path==='releases/'+record.release_id)return json(record)
  throw Error('unexpected API request')
 }
 const probe=async()=>new Response('ok',{headers:{'X-DeployPop-Release':record.release_id,'X-DeployPop-Image':record.image_digest}})
 const inspect=async()=>({status:'issues',issues:[{code:'resource'}],views:[]})
 const server=website({request,probe,inspect}).listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const origin='http://127.0.0.1:'+server.address().port
 const headers={origin,'X-Pop-Client':'1','X-Publish-Public':'yes'}
 const post=async(op,data={})=>{
  const binary=op==='upload'
  const res=await fetch(origin+'/_publish/'+op,{method:'POST',headers:{...headers,'Content-Type':binary?'application/zip':'application/json'},body:binary?data:JSON.stringify(data)})
  return res.json()
 }
 headers['X-Pop-Session']=(await post('start',{email:'test@example.invalid'})).session
 await post('login',{code:'12345678'})
 headers['X-Pop-Plan']=createHash('sha256').update(fixed).digest('hex')
 assert.equal((await post('upload',archive)).state,'queued')
 delete headers['X-Pop-Plan']
 headers['X-Pop-Repair']='unverified'
 assert.equal((await post('upload',fixed)).error,'denied')
 delete headers['X-Pop-Repair']
 headers['X-Pop-Repair']=(await post('inspect')).repairKey
 assert.equal((await post('upload',archive)).error,'conflict')
 stale=true
 assert.equal((await post('upload',fixed)).error,'conflict')
 stale=false;offline=true
 assert.equal((await post('upload',fixed)).error,'conflict')
 offline=false
 assert.equal((await post('upload',fixed)).state,'queued')
 assert.equal((await post('upload',fixed)).state,'verified')
 assert.equal((await post('progress')).url,url)
 assert.equal((await post('inspect')).repairKey,undefined)
 assert.equal(uploads,2)
 assert.equal(creates,1)
})
