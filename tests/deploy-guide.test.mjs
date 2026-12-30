import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {website} from '../bridge/serve.mjs'

test('public deploy guide has no session, state changes, or upstream dependency',async t=>{
 let calls=0
 const service=website({request:()=>{calls++;throw Error('Unexpected upstream call')}})
 service.listen(0,'127.0.0.1')
 await once(service,'listening')
 t.after(()=>service.close())
 const base='http://127.0.0.1:'+service.address().port
 const guide=readFileSync(new URL('../bridge/deploy.md',import.meta.url),'utf8')
 for(const path of ['/deploy','/deploy/','/deploy?lang=en']){
  const res=await fetch(base+path)
  assert.equal(res.status,200)
  assert.equal(res.headers.get('content-type'),'text/markdown; charset=utf-8')
  assert.equal(res.headers.get('x-content-type-options'),'nosniff')
  assert.equal(res.headers.get('set-cookie'),null)
  assert.equal(await res.text(),guide)
  const head=await fetch(base+path,{method:'HEAD'})
  assert.equal(head.status,200)
  assert.equal(Number(head.headers.get('content-length')),Buffer.byteLength(guide))
  assert.equal(await head.text(),'')
 }
 for(const method of ['POST','PUT','DELETE']){
  const response=await fetch(base+'/deploy',{method})
  assert.equal(response.status,405)
  assert.equal(response.headers.get('allow'),'GET, HEAD')
 }
 for(const path of ['/deploy.md','/public/deploy.md','/deploy/other','/deploy.js']){
  assert.equal((await fetch(base+path)).status,404)
 }
 assert.equal(calls,0)
})
