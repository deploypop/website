// Loopback-only rehearsal. Real Caddy, website service and Chrome, simulated app gateway and API.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {randomUUID} from 'node:crypto'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer,request} from 'node:https'
import {createServer as reserve} from 'node:net'
import {mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync,statSync,copyFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import {prepare,pack,readZip} from '../bridge/files.mjs'
const {chromium}=createRequire(new URL('../package.json',import.meta.url))('playwright-core')
const here=name=>fileURLToPath(new URL(name,import.meta.url))
const caddy=process.env.CADDY||'caddy'
const host='hello.apps.deploypop.com',origin='https://'+host,app=randomUUID(),release=randomUUID()
const loop='127.0.0.1',tmp=mkdtempSync(join(tmpdir(),'dp-web-'))
const site=join(tmp,'site'),config=join(tmp,'Caddyfile'),ca=join(tmp,'cert.pem'),key=join(tmp,'key.pem')
const read=name=>readFileSync(join(site,name))
async function listen(server){
 server.listen(0,loop)
 await once(server,'listening')
 return server.address().port
}
let edge,browser,gateway,bridge
try{
 mkdirSync(site)
 copyFileSync(here('../edge/deploy.caddy'),join(tmp,'deploy.caddy'))
 const inode=statSync(site).ino
 writeFileSync(join(site,'cover.jpg'),'retired fixture')
 const build=()=>execFileSync(process.execPath,[here('../web/publish.mjs')],{env:{...process.env,DEPLOYPOP_WEB_OUT:site}})
 build()
 build()
 assert.equal(statSync(site).ino,inode)
 const names=readdirSync(site)
 assert.equal(names.length,11)
 assert(!names.includes('cover.jpg'))
 const files=prepare(names.map(path=>({path,data:read(path)}))).files
 const archive=pack(files)
 assert.equal((await readZip(archive,true)).length,names.length)
 console.log('Build, in-place rebuild, retired media and browser ZIP round trip passed')
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',key,'-out',ca,
  '-subj','/CN=gateway.internal','-addext','subjectAltName=DNS:gateway.internal,DNS:deploypop.com,DNS:'+host],{stdio:'ignore'})
 const cert=readFileSync(ca)
 const seen=[],calls=[]
 let staticHandler
 if(process.env.DEPLOYPOP_SERVER_SOURCE){
  const cwd=resolve(process.env.DEPLOYPOP_SERVER_SOURCE),overlay=join(tmp,'overlay.json')
  const root=join(tmp,'runtime'),store=join(tmp,'store'),tar=join(tmp,'app.tar')
  mkdirSync(root)
  mkdirSync(store)
  writeFileSync(overlay,JSON.stringify({Replace:{[join(cwd,'internal/agent/website_static_test.go')]:here('static-build_test.go')}}))
  execFileSync('go',['test','-overlay',overlay,'-run','^TestWebsiteStaticBuild$','-count=1','./internal/agent'],
   {cwd,env:{...process.env,GOPROXY:'off',TEST_WEBSITE_PATH:site,TEST_WEBSITE_ARCHIVE:tar},stdio:'inherit'})
  execFileSync('tar',['-xf',tar,'-C',root])
  staticHandler=createRequire(import.meta.url)(join(root,'serve.cjs')).handler(root,store,[release])
  console.log('DeployPop static build and version store ready')
 }
 let available=true
 gateway=createServer({key:readFileSync(key),cert},(req,res)=>{
  seen.push(req.headers)
  const path=req.url.split('?')[0].slice(1)||'index.html'
  if(!available||req.headers.host!==app+'.apps.deploypop.com'||!names.includes(path))return res.writeHead(404).end()
  res.setHeader('X-Deploypop-Release',release)
  res.setHeader('X-Deploypop-Image','sha256:'+'a'.repeat(64))
  res.setHeader('Set-Cookie','unexpected=1')
  if(staticHandler)return staticHandler(req,res)
  res.writeHead(200,{'Content-Type':({html:'text/html; charset=utf-8',woff2:'font/woff2',png:'image/png',jpg:'image/jpeg'})[path.split('.').at(-1)]})
  res.end(read(path))
 })
 const gatewayPort=await listen(gateway)
 const quota={apps:0,app_limit:11,static:0,static_limit:10,backend:0,backend_limit:1}
 const email='test@example.invalid'
 let job,received=0
 process.env.DEPLOYPOP_WEB_ASSETS=site
 const {website}=await import('../bridge/serve.mjs')
 bridge=website({origin,request:async(url,{method,body})=>{
  const path=new URL(url).pathname.slice(4)
  calls.push(path)
  const json=Response.json
  if(path==='auth/challenges')return json({challenge_id:randomUUID()})
  if(path==='auth/sessions')return json({email,token:randomUUID()+'.'+'b'.repeat(64),app_quota:quota})
  if(path==='auth/sessions/current')return new Response(null,{status:204})
  if(path==='me')return json({app_quota:quota})
  if(path==='apps')return json(method==='GET'?[]:{app_id:app})
  if(path==='subdomains/check')return json({available:true})
  if(path==='apps/'+app+'/releases'){
   job={...JSON.parse(body),app_id:app,release_id:release,status:'waiting_upload'}
   return json(job)
  }
  if(path==='releases/'+release+'/source'&&method==='PUT'){
   assert(body.equals(archive))
   received++
   return json({...job,status:'queued'})
  }
  return json({status:'not_found'},{status:404})
 }})
 const bridgePort=await listen(bridge)
 const portHolder=reserve(),port=await listen(portHolder)
 await new Promise(done=>portHolder.close(done))
 const env={...process.env,DEPLOYPOP_WEB_PORT:bridgePort,DEPLOYPOP_WEB_APP_ID:app,DEPLOYPOP_GATEWAY_PORT:gatewayPort,
  DEPLOYPOP_GATEWAY_CA:ca,XDG_CONFIG_HOME:tmp,XDG_DATA_HOME:tmp,HOME:tmp}
 function configure(split){
  const globalOptions=`{
 admin off
 auto_https off
 servers {
  protocols h1 h2
  strict_sni_host
 }
}
`
  const routes=split?`https://${host}:${port} {
 bind 127.0.0.1
 tls ${ca} ${key}
 ${readFileSync(here('../edge/website.caddy'),'utf8')}
}
${readFileSync(here('../edge/apex.caddy'),'utf8').replace(/https:\/\/deploypop\.com \{[^]*?request_body \{/,
  'https://deploypop.com:'+port+' {\n bind 127.0.0.1\n tls '+ca+' '+key+'\n request_body {')}`:
   // Both managed hosts share a process. Keep Host intact.
   `https://${host}:${port}, https://deploypop.com:${port} {
 bind 127.0.0.1
 tls ${ca} ${key}
 request_body {
  max_size 26214400
 }
 reverse_proxy 127.0.0.1:${bridgePort} {
  header_up Host {host}
  header_up X-Real-IP {remote_host}
  header_up -Cookie
  header_up -Authorization
  header_up -X-Deploypop-Probe
 }
}`
  writeFileSync(config,globalOptions+routes)
  execFileSync(caddy,['validate','--config',config],{env,stdio:['ignore','pipe','pipe']})
  if(edge)edge.kill('SIGUSR1')
  else edge=spawn(caddy,['run','--config',config],{env,stdio:['ignore','ignore','pipe']})
 }
 const get=(path='/',method='GET',headers={},name=host)=>new Promise((resolve,reject)=>{
  const req=request({hostname:loop,port,servername:name,ca:cert,path,method,headers:{host:name,...headers},agent:false},res=>{
   const chunks=[]
   res.on('data',c=>chunks.push(c))
   res.on('end',()=>resolve({code:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}))
  })
  req.on('error',reject)
  req.setTimeout(3000,()=>req.destroy(Error('Timeout')))
  req.end()
 })
 async function switchTo(split){
  configure(split)
  for(let n=0;n<60;n++){
   const r=await get().catch(()=>null)
   if(r?.code===200&&(split?r.headers['x-deploypop-release']===release:r.body.includes('name="deploypop-web"')))return r
   await wait(80)
  }
  throw Error('Route did not converge: '+(split?'static':'bridge'))
 }
 const old=await switchTo(false)
 await switchTo(true)
 const sensitive={cookie:'ignored=1',authorization:'ignored','x-pop-session':'ignored','x-publish-public':'yes','x-deploypop-probe':'ignored'}
 for(const name of [host,'deploypop.com']){
  const response=await get('/deploy','GET',sensitive,name)
  assert.equal(response.code,200)
  assert.match(response.headers['content-type'],/^text\/markdown/)
  assert.deepEqual(response.body,readFileSync(here('../bridge/deploy.md')))
  assert.equal((await get('/deploy','HEAD',{},name)).body.length,0)
  assert.equal((await get('/deploy','POST',{},name)).code,405)
 }
 assert.equal((await get('/_publish/start','POST',{},'deploypop.com')).code,403)
 assert.equal((await get('/_publish/apps','POST',{origin,'x-pop-client':'1'},'deploypop.com')).code,403)
 assert.equal((await get('/_publish/apps','POST',{origin:'https://deploypop.com','content-type':'application/json','x-pop-client':'1'},'deploypop.com')).code,401)
 assert.deepEqual((await get('/','GET',{},'deploypop.com')).body,old.body)
 console.log('Both HTTPS hosts serve the same read-only agent guide')
 for(const name of names){
  const res=await get('/'+name+'?lang=en','GET',sensitive)
  assert.equal(res.code,200)
  assert.equal(res.headers['x-deploypop-release'],release)
  assert.equal(res.headers['x-deploypop-image'],'sha256:'+'a'.repeat(64))
  assert.equal(res.headers['set-cookie'],undefined)
  assert.equal(res.headers['cache-control'],'no-store')
  assert.equal(res.headers['content-security-policy'],old.headers['content-security-policy'])
  for(const k of Object.keys(sensitive))assert.equal(seen.at(-1)[k],undefined,k)
  if(staticHandler&&name==='index.html'){
   assert.equal(res.headers['x-deploypop-assets'],'1')
   const html=res.body.toString()
   assert(html.includes('logo.png?v='))
   assert.equal(html.replace(/\?v=[a-f0-9]{64}/g,''),read(name).toString())
   for(const [,asset,hash] of html.matchAll(/([a-z0-9-]+\.(?:png|jpg))\?v=([a-f0-9]{64})/g)){
    assert((await get('/'+asset+'?v='+hash)).body.equals(read(asset)))
   }
  }else assert(res.body.equals(read(name)))
 }
 assert.equal((await get('/','HEAD')).code,200)
 const before=seen.length
 const post={origin,'x-pop-client':'1','content-type':'application/json'}
 assert.equal((await get('/_publish/apps','POST',post)).code,401)
 assert.equal((await get('/_publish/apps','POST',{...post,origin:'https://example.invalid'})).code,403)
 for(const [path,method] of [['/_publish/apps','GET'],['/_publish/a.png','GET'],['/','POST'],['/serve.mjs','GET']])
  assert.equal((await get(path,method)).code,404)
 assert.equal(seen.length,before)
 available=false
 assert.equal((await get()).code,404)
 assert.equal((await get('/_publish/apps','POST',post)).code,401)
 available=true
 console.log('Static routing, version headers, 11 files, request isolation, anonymous and cross-origin checks passed')
 browser=await chromium.launch({channel:'chrome',args:['--no-proxy-server','--host-resolver-rules=MAP '+host+' 127.0.0.1:'+port+', MAP deploypop.com 127.0.0.1:'+port+', MAP * ~NOTFOUND']})
 const errors=[]
 for(const width of [1440,390]){
  const page=await browser.newPage({ignoreHTTPSErrors:true,viewport:{width,height:880},reducedMotion:'reduce',serviceWorkers:'block'})
  page.setDefaultTimeout(5500)
  await page.route('**/*',route=>{
   const u=new URL(route.request().url())
   return u.origin===origin||u.protocol==='file:'?route.continue():route.abort()
  })
  page.on('pageerror',err=>errors.push(err.message))
  const response=await page.goto(origin+(width===390?'/?lang=en':'/'))
  assert.equal(response.headers()['x-deploypop-release'],release)
  await page.evaluate(()=>document.fonts.ready)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.equal(await page.locator('html').getAttribute('lang'),width===390?'en':'zh-CN')
  await page.click('#myApps')
  await page.fill('#deskEmail',email)
  await page.click('#deskEmailForm button')
  await page.fill('#deskCode','12345678')
  if(width===1440){
   await switchTo(false)
   await switchTo(true)
  }
  await page.click('#deskCodeForm button.dp-button')
  await page.waitForSelector('#deskList')
  await page.click('#deskClose')
  if(width===1440){
   await page.setInputFiles('#webFolder',site)
   await page.waitForSelector('#signIn')
   assert.equal(await page.locator('#fileList li').count(),11)
   await page.fill('#creator',email)
   await page.click('#signIn button')
   await page.fill('#otp','12345678')
   await page.click('#verify button.dp-button')
   await page.check('#useRandom')
   assert.equal(received,0)
   assert(await page.isDisabled('#publishNow'))
   await page.check('#agree')
   const uploaded=page.waitForResponse(r=>r.url()===origin+'/_publish/upload')
   await page.click('#publishNow')
   const receipt=await uploaded
   assert.equal(receipt.status(),200)
   assert.equal((await receipt.json()).state,'queued')
   assert.equal(received,1)
  }else{
   await page.click('#trySample')
   await page.waitForSelector('#signIn')
   assert.equal(await page.locator('#fileList li').count(),4)
  }
  await page.close()
 }
 assert(calls.includes('apps'))
 const local=await browser.newPage()
 local.on('pageerror',err=>errors.push(err.message))
 await local.goto(new URL('../dist/DeployPop-Website.html',import.meta.url).href)
 await local.click('#trySample')
 await local.waitForSelector('#offline',{timeout:4000})
 await local.close()
 assert.deepEqual(errors,[])
 console.log('Chrome desktop + mobile, simulated sign-in, My apps, self-upload to mock queue, sample and offline mode passed')
 const restored=await switchTo(false)
 assert(restored.body.equals(old.body))
 assert(!restored.headers['x-deploypop-release'])
 console.log('Previous website response restored byte for byte')
 for(const name of [host,'deploypop.com']){
  const base='https://'+name
  const page=await browser.newPage({ignoreHTTPSErrors:true,locale:'zh-CN',serviceWorkers:'block'})
  page.setDefaultTimeout(5500)
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{async writeText(value){window.copied=value}}}))
  await page.goto(base+'/')
  await page.locator('#copyAgent').click()
  const copied=await page.evaluate(()=>window.copied)
  assert.ok(copied.includes(base+'/deploy '),copied)
  assert.equal(await page.locator('#guideLink').getAttribute('href'),base+'/deploy')
  const response=await page.goto(base+'/deploy')
  assert.equal(response.status(),200)
  assert.deepEqual(await response.body(),readFileSync(here('../bridge/deploy.md')))
  await page.close()
  const other=name===host?'https://deploypop.com':origin
  assert.equal((await get('/_publish/apps','POST',{origin:other,'x-pop-client':'1'},name)).code,403)
  assert.equal((await get('/_publish/apps','POST',{origin:base,'content-type':'application/json','x-pop-client':'1'},name)).code,401)
 }
 console.log('Managed dual-host HTTPS, copied links and origin isolation passed')
}finally{
 await browser?.close()
 if(edge){
  if(edge.exitCode===null&&!edge.signalCode){edge.kill('SIGTERM');await once(edge,'exit')}
  if(edge.exitCode!==0)console.error(edge.stderr.read()?.toString().slice(-1200))
 }
 for(const server of [bridge,gateway]){server?.close();server?.closeAllConnections()}
 rmSync(tmp,{recursive:true,force:true})
}
