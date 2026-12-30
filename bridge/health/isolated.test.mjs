import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createInterface} from 'node:readline'
import {isolated} from './isolated.mjs'

const app_id=randomUUID(),release_id=randomUUID()
const url='https://'+app_id+'.apps.deploypop.com'
const target={app_id,url,release_id,verified_release_id:release_id,image_digest:'sha256:'+'a'.repeat(64)}
const pass={status:'pass',issues:[],views:[1440,390].map(width=>({width,status:'pass',requests:1}))}

async function channel(t,handle,get,expected=target){
 const dir=await mkdtemp(join(tmpdir(),'dp-'))
 const path=join(dir,'audit.sock')
 const server=createServer()
 t.after(async()=>{server.close();await rm(dir,{force:true,recursive:true})})
 server.listen(path)
 await once(server,'listening')
 const connection=once(server,'connection')
 const result=isolated({...expected,session:'not-for-chrome'},{path,get})
 const [socket]=await connection
 const reader=createInterface({input:socket})[Symbol.asyncIterator]()
 const read=async()=>JSON.parse((await reader.next()).value)
 const write=data=>socket.write(JSON.stringify(data)+'\n')
 try{
  assert.deepEqual(await read(),{target:expected})
  await handle({read,write})
  return await result
 }finally{socket.destroy()}
}

test('transport restricts headers and sends anonymous GET with redirects disabled',async t=>{
 const body=Buffer.alloc(99000,97)
 const result=await channel(t,async({read,write})=>{
  write({id:1,href:url+'/'})
  const chunks=[]
  for(;;){
   const m=await read()
   assert.equal(m.id,1)
   if(m.part){chunks.push(Buffer.from(m.part,'base64'));continue}
   assert.deepEqual(m,{id:1,status:200,headers:{'content-type':'text/html','x-deploypop-release':release_id}})
   break
  }
  assert.deepEqual(Buffer.concat(chunks),body)
  write({report:pass})
 },async(href,options)=>{
  assert.equal(href,url+'/')
  assert.equal(options.method,'GET')
  assert.equal(options.credentials,'omit')
  assert.equal(options.redirect,'manual')
  assert.equal(options.headers,undefined)
  return new Response(body,{headers:{'content-type':'text/html','x-deploypop-release':release_id,'set-cookie':'private=1'}})
 })
 assert.deepEqual(result,pass)
})

test('the broker independently rejects other origins, insecure URLs and credentials',async t=>{
 for(const href of ['https://other.invalid/',url.replace('https:','http:'),url.replace('://','://user@')]){
  let count=0
  const result=await channel(t,async({write,read})=>{
   write({id:1,href})
   await assert.rejects(read)
  },async()=>{count++;return new Response()})
  assert.equal(count,0)
  assert.equal(result.status,'incomplete')
 }
})

test('missing worker and incomplete or contradictory results cannot produce a pass',async t=>{
 assert.equal((await isolated(target,{path:join(tmpdir(),randomUUID())})).status,'incomplete')
 for(const report of [{...pass,views:pass.views.slice(0,1)},{...pass,issues:[{code:'script',width:390}]},{...pass,views:[pass.views[0],pass.views[0]]}]){
  assert.equal((await channel(t,({write})=>write({report}))).status,'incomplete')
 }
})

test('only the exact platform name selected by the bridge reaches the worker',async t=>{
 const named={...target,label:'sunset-pace',url:'https://sunset-pace.apps.deploypop.com'}
 assert.deepEqual(await channel(t,async({write})=>write({report:pass}),undefined,named),pass)
 for(const label of ['sunset-trail','admin','sunset-pace.evil',null])
  assert.equal((await isolated({...named,label})).status,'incomplete')
})
