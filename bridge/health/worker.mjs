// One stdin/stdout job in a disposable, networkless Chrome container.
import {createInterface} from 'node:readline'
import {auditSite,incomplete} from './browser.mjs'
const lines=createInterface({input:process.stdin,crlfDelay:Infinity})
const pending=new Map()
let sequence=0,started=false
function get(href,{signal}){
 return new Promise((resolve,reject)=>{
  const id=++sequence
  const cancel=()=>{pending.delete(id);reject(Error('timeout'))}
  if(signal.aborted)return cancel()
  signal.addEventListener('abort',cancel,{once:true})
  pending.set(id,{resolve,reject,chunks:[],clear:()=>signal.removeEventListener('abort',cancel)})
  process.stdout.write(JSON.stringify({id,href})+'\n')
 })
}
function finish(report){
 process.stdout.write(JSON.stringify({report})+'\n',()=>process.exit(0))
}
lines.on('line',line=>{
 if(line.length>131072)process.exit(2)
 const msg=JSON.parse(line)
 if(!started){
  started=true
  auditSite(msg.target,{get}).then(finish,()=>finish(incomplete()))
  return
 }
 const entry=pending.get(msg.id)
 if(!entry)return
 if(msg.part){entry.chunks.push(Buffer.from(msg.part,'base64'));return}
 pending.delete(msg.id)
 entry.clear()
 if(msg.error)return entry.reject(Error(msg.error))
 entry.resolve(new Response(entry.chunks.length?Buffer.concat(entry.chunks):null,{status:msg.status,headers:msg.headers}))
})
lines.on('close',()=>process.exit(0))
