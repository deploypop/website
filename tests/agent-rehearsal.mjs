// Network access is limited to installing the official pinned npm CLI.
// All identity, API, storage and public responses below are isolated test fixtures.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {createHash,randomUUID} from 'node:crypto'
import {mkdtempSync,rmSync,cpSync,writeFileSync,readFileSync,readdirSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {website} from '../bridge/serve.mjs'

const work=mkdtempSync(join(tmpdir(),'dp-prompt-'))
const target=join(work,'sunset run'),tools=join(work,'tools')
const web=website({request:()=>{throw Error('No upstream')}})
let browser
try{
 web.listen(0,'127.0.0.1')
 await once(web,'listening')
 const guide=await (await fetch('http://127.0.0.1:'+web.address().port+'/deploy')).text()
 // Never execute arbitrary commands returned by a server. Check the expected arguments first.
 const blocks=Array.from(guide.matchAll(/```sh\n([^\n]+)\n```/g),m=>m[1])
 const args=['install','--prefix','.','--global=false','--no-save','--no-package-lock','--ignore-scripts','--no-audit','--no-fund','--registry=https://registry.npmjs.org/','deploypop@0.5.1']
 assert.deepEqual(blocks,['npm '+args.join(' '),'node "$RUN" preview "$PROJECT" --json','node "$RUN" agent "$PROJECT"'])
 mkdirSync(tools)
 cpSync(new URL('../web/sample-run/',import.meta.url),target,{recursive:true})
 const environment={PATH:process.env.PATH,HOME:work,npm_config_cache:join(work,'cache'),npm_config_fetch_retries:'1'}
 const options={env:environment,cwd:tools,encoding:'utf8',timeout:120000}
 execFileSync('npm',args,options)
 const pkg=join(tools,'node_modules','deploypop')
 const run=(...params)=>execFileSync(process.execPath,[join(pkg,'bin','deploypop.js'),...params],options)
 assert.equal(run('--version').trim(),'0.5.1')
 const preview=JSON.parse(run('preview',target,'--json'))
 assert.deepEqual(preview.files,['index.html','pace.css','pace.js','track.svg'])
 assert.deepEqual(preview.warnings,[])
 assert.equal(preview.data.status,'none')
 assert.deepEqual(readdirSync(target).sort(),preview.files)
 const {runAgent}=await import(pathToFileURL(join(pkg,'src','agent.js')))
 console.log('Guide install command, published CLI version, local preview and untouched project OK')
 browser=await chromium.launch({channel:'chrome'})
 const page=await browser.newPage({viewport:{width:960,height:760}})
 page.setDefaultTimeout(6000)
 const outside=[]
 await page.route('**/*',route=>{
  if(new URL(route.request().url()).hostname==='127.0.0.1')return route.continue()
  outside.push(route.request().url())
  return route.abort()
 })
 const me={user_id:randomUUID(),workspace_id:randomUUID(),email:'demo@example.invalid'}
 const app_id=randomUUID()
 const sample=join(target,'pace.css'),source=readFileSync(sample)
 let saved,release,uploads=0,created=0,allow=false,scenario=''
 const io={
  dir:join(work,'bindings'),
  vault:{getPassword:()=>saved,setPassword:value=>{saved=value}},
  send:async (_,method,path,data)=>{
   if(path==='auth/challenges')return {challenge_id:randomUUID()}
   if(path==='auth/sessions')return {...me,token:randomUUID()+'.'+'a'.repeat(64)}
   if(path==='me')return me
   if(path==='apps/'+app_id)return {app_id,verified_release_id:release.release_id,name:'sunset run'}
   assert.ok(allow,'No app or release may be created before browser approval')
   if(path==='apps'){created++;return {app_id}}
   if(path==='apps/'+app_id+'/releases'){
    release={app_id,release_id:randomUUID(),ordinal:uploads+1,publisher_enabled:true,source_sha256:data.source_sha256}
    return {...release,status:'waiting_upload'}
   }
   if(path==='releases/'+release.release_id+'/source'){
    assert.equal(method,'PUT')
    assert.equal(createHash('sha256').update(data).digest('hex'),release.source_sha256)
    uploads++
    return {...release,status:'verified',verified_release_id:release.release_id,image_digest:'image',url:'https://'+app_id+'.apps.deploypop.com'}
   }
   assert.fail(path)
  },
  getPublic:async()=>new Response('',{headers:{'x-deploypop-release':release.release_id,'x-deploypop-image':'image'}}),
  auditSite:async()=>({status:scenario==='needs_review'?'incomplete':'pass',views:[{width:1440},{width:390}],issues:[]})
 }
 for(scenario of ['cancelled','changed','verified','cancel-update','needs_review','expired']){
  const before=uploads,createdBefore=created
  allow=false
  let ready
  const opened=new Promise(resolve=>{ready=resolve})
  const operation=runAgent([target],{...io,timeout:scenario==='expired'?1800:10000,open:async url=>{await page.goto(url);ready()}})
  await Promise.race([opened,operation.then(r=>{throw Error(r.status+': '+r.message)})])
  if(!saved){
   await page.fill('input',me.email)
   await page.click('#next')
   await page.fill('input[type=password]','12345678')
   await page.click('#next')
  }
  await page.waitForSelector('#summary:visible')
  assert.match(await page.innerText('#summary'),/static/)
  assert.equal(uploads,before)
  assert.equal(created,createdBefore)
  if(scenario.startsWith('cancel'))await page.click('#cancel')
  else if(scenario!=='expired'){
   if(scenario==='changed')writeFileSync(sample,'body{color:green}')
   else allow=true
   await page.click('#next')
  }
  const result=await operation
  assert.equal(result.status,({'cancel-update':'cancelled',changed:'failed'})[scenario]||scenario,JSON.stringify(result))
  if(scenario==='changed'){
   assert.match(result.message,/文件发生变化/)
   writeFileSync(sample,source)
  }
  if(scenario==='verified'){
   assert.equal(result.audit.status,'pass')
   assert.equal(result.version,1)
   assert.equal(result.url,'https://'+app_id+'.apps.deploypop.com')
  }else assert.equal(result.url,undefined)
  assert.equal(uploads,before+Number(allow))
  assert.equal(created,scenario==='verified'?1:createdBefore)
  console.log(scenario,'OK, simulated uploads:',uploads-before)
 }
 assert.deepEqual(outside,[])
}finally{
 await browser?.close()
 web.close()
 rmSync(work,{recursive:true,force:true})
}
