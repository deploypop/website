import {labelOK,publicHost} from './labels.mjs'
// One socket per release. The isolated runtime cannot reach any network.
// Recheck the origin here independently of the browser's request filter.
import {createConnection} from 'node:net'
import {incomplete} from './browser.mjs'
import {safeAsset} from './diagnostics.mjs'

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const statuses=new Set(['pass','issues','incomplete','changed'])
const codes=new Set(['resource','image','script','console','overflow','viewport','blank','changed','restricted','external','limited','timeout','unavailable'])
function report(data){
 if(!statuses.has(data?.status)||!Array.isArray(data.views)||!Array.isArray(data.issues))throw Error()
 if(data.status==='changed')return {status:'changed',issues:[{code:'changed'}],views:[]}
 if(data.status==='incomplete'&&!data.views.length)return incomplete()
 if(data.views.length!==2||data.issues.length>20)throw Error()
 const views=data.views.map(({width,status,requests},i)=>{
  if(width!==[1440,390][i]||!statuses.has(status)||!Number.isInteger(requests)||requests<0||status==='pass'&&!requests)throw Error()
  return {width,status,requests}
 })
 const issues=data.issues.map(({width,code,asset})=>{
  if(!codes.has(code)||![1440,390].includes(width))throw Error()
  return {code,width,asset:safeAsset(asset)}
 })
 if((data.status==='pass')!==(issues.length===0&&views.every(v=>v.status==='pass')))throw Error()
 return {status:data.status,views,issues}
}
export async function isolated(target,{path='/checks/audit.sock',get=fetch}={}){
 const {url,app_id,release_id,verified_release_id,image_digest}=target
 if(!uuid.test(app_id)||!uuid.test(release_id)||release_id!==verified_release_id||
    !/^sha256:[a-f0-9]{64}$/.test(image_digest)||(target.label&&!labelOK(target.label))||url!==publicHost(app_id,target.label))return incomplete()
 const socket=createConnection({path})
 const abort=new AbortController()
 let bytes=64*1024*1024,remaining=240,concurrent=0
 function end(){abort.abort();socket.destroy()}
 const timer=setTimeout(end,34000)
 const send=message=>socket.write(JSON.stringify(message)+'\n')
 async function resource({id,href}){
  if(!Number.isSafeInteger(id)||typeof href!=='string'||href.length>8192||--remaining<0)throw Error()
  const u=new URL(href)
  if(u.origin!==url||u.username||u.password||u.protocol!=='https:')throw Error()
  if(concurrent>=12){send({id,error:'limited'});return}
  concurrent++
  const signal=AbortSignal.any([abort.signal,AbortSignal.timeout(6000)])
  try{
   const response=await get(u.href,{method:'GET',credentials:'omit',redirect:'manual',cache:'no-store',signal})
   const headers={}
   for(const name of ['x-deploypop-release','x-deploypop-image','content-type','x-content-type-options','content-security-policy','referrer-policy']){
    const value=response.headers.get(name)
    if(value)headers[name]=value
   }
   if(response.ok&&response.body){
    for await(const chunk of response.body){
     if((bytes-=chunk.byteLength)<0){send({id,error:'limited'});return}
     for(let i=0;i<chunk.length;i+=49152){
      if(!send({id,part:Buffer.from(chunk.subarray(i,i+49152)).toString('base64')})){
       await new Promise((resolve,reject)=>{
        const done=()=>{signal.removeEventListener('abort',cancel);resolve()}
        const cancel=()=>{socket.off('drain',done);reject(Error())}
        socket.once('drain',done)
        if(signal.aborted)cancel()
        else signal.addEventListener('abort',cancel,{once:true})
       })
      }
     }
    }
   }else await response.body?.cancel()
   send({id,status:response.status,headers})
  }catch{if(!socket.destroyed)send({id,error:'resource'})}
  finally{concurrent--}
 }
 try{
  send({target:{url,app_id,release_id,verified_release_id,image_digest,...(target.label?{label:target.label}:{})}})
  socket.setEncoding('utf8')
  let pending=''
  for await(const chunk of socket){
   pending+=chunk
   if(pending.length>131072)throw Error()
   let pos
   while((pos=pending.indexOf('\n'))!==-1){
    const m=JSON.parse(pending.slice(0,pos))
    pending=pending.slice(pos+1)
    if(m.report)return report(m.report)
    void resource(m).catch(end)
   }
  }
 }catch{/* Report unavailability without disclosing socket or transport details. */}
 finally{clearTimeout(timer);end()}
 return incomplete()
}
