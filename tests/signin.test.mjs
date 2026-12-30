import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {website} from '../bridge/serve.mjs'

test('one browser, one provider, one callback, one exchange and revocable device',async t=>{
 const token=randomUUID()+'.'+'a'.repeat(64),email='test@example.invalid'
 let exchanges=0,revoked=0,origin
 const server=website({request:async(url,init)=>{
  const route=new URL(url).pathname
  if(route==='/v1/auth/providers')return Response.json({origin,clients:{github:'test'}})
  if(route==='/v1/auth/exchange'){
   exchanges++
   return Response.json({session:{email,token}})
  }
  assert.equal(init.headers.Authorization,'Bearer '+token)
  if(route==='/v1/me')return Response.json({email})
  if(route==='/v1/auth/sessions/current'){revoked++;return new Response(null,{status:204})}
  throw Error('unexpected upstream')
 }}).listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 origin='http://127.0.0.1:'+server.address().port
 const post=async(op,body={},cookie='',session='')=>{
  const r=await fetch(origin+'/_publish/'+op,{method:'POST',headers:{origin,cookie,'x-pop-client':'1','content-type':'application/json','x-pop-session':session},body:JSON.stringify(body)})
  const data=await r.json()
  assert.ok(!JSON.stringify(data).includes(token))
  return {...data,cookie:r.headers.getSetCookie().at(-1)?.split(';')[0]}
 }
 const callback=(provider,q,cookie='')=>fetch(origin+'/auth/callback/'+provider+'?'+q,{headers:{cookie}}).then(r=>r.status)
 assert.equal((await post('authorize',{provider:'google'})).error,'denied')
 const {flow,cookie,url}=await post('authorize',{provider:'github'})
 const q='code=test&state='+new URL(url).searchParams.get('state')
 assert.equal(await callback('google',q,cookie),400)
 assert.equal(await callback('github',q),400)
 assert.equal(await callback('github',q+'&state=x',cookie),400)
 assert.equal(await callback('github',q+'x',cookie),400)
 assert.equal((await post('finish',{flow})).error,'expired')
 assert.equal((await post('finish',{flow},cookie)).state,'waiting')
 assert.equal(exchanges,0)
 assert.equal(await callback('github',q,cookie),200)
 assert.equal(await callback('github',q,cookie),400)
 const a=await post('finish',{flow},cookie)
 assert.equal(a.email,email)
 assert.equal((await post('finish',{flow},cookie)).error,'expired')
 assert.equal(exchanges,1)
 assert.equal((await post('close',{},'',a.session)).error,'expired')
 await post('close',{},a.cookie,a.session)
 assert.equal(revoked,0)
 assert.equal((await post('resume',{},a.cookie)).email,email)
 await post('logout',{},a.cookie)
 assert.equal(revoked,1)
 assert.equal((await post('resume',{},a.cookie)).error,'expired')
})
