import {chromium} from 'playwright-core'
import {readFileSync,readdirSync,mkdtempSync,copyFileSync,writeFileSync,rmSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {website} from '../bridge/serve.mjs'
import {readZip} from '../bridge/files.mjs'

const inbox=process.env.TEST_MAIL
if(inbox&&!/^\/tmp\/deploypop-test\.[A-Za-z0-9]+\/mail$/.test(inbox))throw Error('Use a disposable development mailbox')
const server=website({api:'http://127.0.0.1:8080',request:async(url,init)=>{
 assert.ok(url.startsWith('http://127.0.0.1:8080/'))
 const r=await fetch(url,init)
 if(init.method==='PUT')archives.push(await readZip(init.body))
 console.log(init.method,new URL(url).pathname.split('/').at(-1).replace(/[a-f0-9-]{36}/,'id'),r.status)
 return r
}})
const tmp=mkdtempSync(tmpdir()+'/pop-site-'),archives=[]
const local=path=>fileURLToPath(new URL(path,import.meta.url))
const output=local('../dist/regression/')
mkdirSync(output,{recursive:true})
const html='<!doctype html><meta http-equiv="refresh" content="0;url=https://outside.invalid/nav"><link rel="stylesheet" href="./theme.css"><img src="https://outside.invalid/pixel"><script>parent.alert(1);fetch("https://outside.invalid/script")</script><h1>港湾</h1><img id="local" src="art/test.png">'
const standalone={name:'一页.html',mimeType:'text/html',buffer:Buffer.from(html)}
mkdirSync(tmp+'/page/art',{recursive:true})
mkdirSync(output,{recursive:true})
writeFileSync(tmp+'/page/index.html',html)
copyFileSync(local('../web/art/picnic.png'),tmp+'/page/art/test.png')
writeFileSync(tmp+'/page/theme.css','h1{color:rgb(66, 44, 33)} body{background-image:url("https://outside.invalid/bg")}')
execFileSync('zip',['-qr','page.zip','page'],{cwd:tmp})
const browser=await chromium.launch({channel:'chrome'})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port
try{
 const page=await browser.newPage({viewport:{width:1440,height:920},reducedMotion:'reduce'})
 const errors=[],posts=[],external=[]
 await page.addInitScript(()=>{
  let value=''
  Object.defineProperty(navigator,'clipboard',{value:{async writeText(text){value=text},async readText(){return value}}})
 })
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('request',r=>{
  if(r.method()==='POST')posts.push(new URL(r.url()).pathname)
  if(/^https?:/.test(r.url())&&!r.url().startsWith(base+'/'))external.push(r.url())
 })
 page.on('response',async r=>{if(r.status()>=400)console.log('HTTP',r.url().split('/').pop(),r.status())})
 page.setDefaultTimeout(4500)
 const ui=s=>page.locator('#'+s)
 const click=s=>ui(s).click()
 const width=async(w,tag)=>{
  await page.setViewportSize({width:w,height:w>800?920:870})
  await page.evaluate(()=>document.fonts.ready)
  await page.waitForTimeout(120)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tag+w)
  if([1440,390].includes(w))await page.screenshot({path:output+tag+w+'.png'})
 }
 await page.goto(base)
 for(const w of [390,320,820,1024,1440])await width(w,'drop')
 for(const [name,pattern] of [['.env',/私密/],['package.json',/源码/],['broken.zip',/ZIP/],['style.css',/首页/]]){
  await ui('webFile').setInputFiles({...standalone,name})
  await page.waitForFunction(p=>new RegExp(p).test(document.querySelector('#fileError').textContent),pattern.source)
 }
 for(const [manifest,pattern] of [[{devDependencies:{vite:'*'}},/Vite/],[{scripts:{start:'node app.js'}},/Node\.js/]]){
  await ui('webFile').setInputFiles({...standalone,name:'package.json',buffer:Buffer.from(JSON.stringify(manifest))})
  await page.waitForFunction(p=>new RegExp(p).test(document.querySelector('#fileError').textContent),pattern.source)
  await click('copyProblem')
  await page.waitForFunction(()=>document.querySelector('#problemStatus').textContent==='已复制')
  assert.match(await page.evaluate(()=>navigator.clipboard.readText()),pattern)
 }
 await ui('webFile').setInputFiles(standalone)
 await ui('signIn').waitFor()
 await page.frameLocator('#review iframe').locator('h1').waitFor()
 assert.match(await ui('changes').textContent(),/一页.html/)
 assert.match(await ui('checkList').innerText(),/theme.css/)
 assert.match(await ui('checkList').innerText(),/test.png/)
 await width(1440,'diagnose')
 await click('changeFiles')
 await ui('webFolder').setInputFiles(tmp+'/page')
 await ui('signIn').waitFor()
 await page.frameLocator('#review iframe').locator('#local').waitFor()
 assert.ok(await page.frameLocator('#review iframe').locator('#local').evaluate(img=>img.decode().then(()=>img.naturalWidth>0)))
 assert.equal(await page.frameLocator('#review iframe').locator('h1').evaluate(h=>getComputedStyle(h).color),'rgb(66, 44, 33)')
 await click('changeFiles')
 // Exercise native directory entries rather than the fallback FileList.
 const cdp=await page.context().newCDPSession(page)
 await ui('drop').scrollIntoViewIfNeeded()
 const box=await ui('drop').boundingBox()
 for(const type of ['dragEnter','dragOver','drop']){
  await cdp.send('Input.dispatchDragEvent',{type,x:box.x+box.width/2,y:box.y+box.height/2,
   data:{items:[],files:[tmp+'/page'],dragOperationsMask:1}})
 }
 await ui('signIn').waitFor()
 assert.equal(await ui('fileList').locator('li').count(),3)
 await click('changeFiles')
 // Test a binary DataTransfer drop, including a compressed member.
 const bytes=readFileSync(tmp+'/page.zip').toString('base64')
 await page.evaluate(s=>{
  const dataTransfer=new DataTransfer()
  dataTransfer.items.add(new File([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],'海港.zip'))
  document.querySelector('#drop').dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer}))
 },bytes)
 await ui('signIn').waitFor()
 assert.equal(await ui('fileList').locator('li').count(),3)
 for(const w of [1440,390,320])await width(w,'review')
 await page.locator('header .language').click()
 assert.match(await ui('fileSummary').textContent(),/3 files/)
 for(const w of [320,390,1440])await width(w,'review-en')
 assert.deepEqual(external,[])
 assert.deepEqual(posts,[])
 if(inbox){
  const previous=readdirSync(inbox)
  await ui('creator').fill('demo@example.invalid')
  await ui('signIn').locator('button').click()
  await ui('verify').waitFor()
  const name=readdirSync(inbox).find(n=>!previous.includes(n))
  const code=readFileSync(inbox+'/'+name,'utf8').match(/Sign-in code: (\d{8})/)[1]
  await ui('otp').fill(code)
  await ui('verify').locator('button').first().click()
  await ui('consent').waitFor()
  assert.ok(await ui('publishNow').isDisabled())
  assert.deepEqual(posts,['/_publish/start','/_publish/login'])
  const recommended=await ui('firstChoice').locator('input').inputValue()
  assert.ok(recommended)
  await ui('firstChoice').locator('.checkName').click()
  await page.waitForSelector('#firstChoice .good')
  await ui('agree').check()
  assert.equal(archives.length,0)
  await click('publishNow')
  await page.waitForFunction(()=>document.querySelector('#flowMessage').dataset.code==='queued')
  await page.waitForTimeout(2100)
  assert.equal(await ui('flowMessage').getAttribute('data-code'),'queued')
  assert.equal(archives.length,1)
  assert.deepEqual(archives[0].map(f=>f.path),['art/test.png','index.html','theme.css'])
  for(const {path,data} of archives[0])assert.ok(readFileSync(tmp+'/page/'+path).equals(data))
  assert.ok(!await ui('shared').isVisible())
  console.log('Go API queued and polled. ZIP contents match original.')
  await page.goto(base)
  const before=readdirSync(inbox)
  await click('myApps')
  await ui('deskEmail').fill('demo@example.invalid')
  await ui('deskEmailForm').locator('button').click()
  await ui('deskCode').waitFor()
  const mail=readdirSync(inbox).find(n=>!before.includes(n))
  await ui('deskCode').fill(readFileSync(inbox+'/'+mail,'utf8').match(/Sign-in code: (\d{8})/)[1])
  await ui('deskCodeForm').locator('button').first().click()
  await page.locator('.appRowName').first().waitFor()
  await ui('deskFind').fill(recommended)
  assert.equal(await page.locator('.appRowName').count(),1)
  await page.locator('.appRowName').first().click()
  await ui('revisions').locator('b').first().waitFor()
  assert.equal(await ui('appLive').isVisible(),false)
  await click('appBack')
  await click('deskExit')
  assert.equal(await ui('deskRows').textContent(),'')
  await click('deskClose')
  console.log('Go API manager found the new subdomain, queued history and signed out.')
 }
 // Exercise the actual sample download and the share screen without using the public API.
 await page.goto(base)
 const download=page.waitForEvent('download')
 await page.locator('a[download="sunset-run.zip"]').click()
 await (await download).saveAs(tmp+'/sunset-run.zip')
 await ui('webFile').setInputFiles(tmp+'/sunset-run.zip')
 await ui('signIn').waitFor()
 const sample=page.frameLocator('#review iframe')
 assert.equal(await sample.locator('h1').innerText(),'日落跑道')
 await sample.locator('img').evaluate(img=>img.decode())
 assert.equal(await ui('fileList').locator('li').count(),4)
 await width(390,'sample')
 await width(1440,'sample')
 const liveURL='https://sunset-run.apps.deploypop.com'
 let uploadCount=0,checkCount=0,progressCount=0
 await page.route(base+'/_publish/*',async route=>{
  const request=route.request(), op=request.url().split('/').pop()
  if(op==='progress'&&++progressCount===1)return route.fulfill({status:502,json:{error:'unavailable'}})
  if(op==='upload'){
   if(request.headers()['x-pop-label']==='already-in-use')return route.fulfill({status:409,json:{error:'name_taken'}})
   assert.equal(request.headers()['x-pop-label'],'sunset-run')
   uploadCount++
   assert.equal(request.headers()['x-publish-public'],'yes')
   const zip=await readZip(request.postDataBuffer())
   assert.deepEqual(zip.map(e=>e.path),['index.html','pace.css','pace.js','track.svg'])
  }
  if(op==='inspect'){
   checkCount++
   const bad=checkCount===1
   const audit={status:bad?'issues':'pass',views:[{width:1440,status:'pass'},{width:390,status:bad?'issues':'pass'}],
    issues:bad?[{width:390,code:'overflow'}]:[]}
   return route.fulfill({json:{state:'inspected',url:liveURL,audit}})
  }
  const json={start:{session:'local'},login:{email:'test@example.invalid',quota:{static:0,static_limit:10}},
   upload:{state:'verifying'},progress:{state:'verified',url:liveURL},close:{state:'closed'}}[op]
  await route.fulfill({json})
 })
 await ui('creator').fill('test@example.invalid')
 await ui('signIn').locator('button').click()
 await ui('otp').fill('12345678')
 await ui('verify').locator('button').first().click()
 await ui('agree').check()
 const name=ui('firstChoice').locator('input')
 assert.ok(await name.inputValue())
 await name.fill('already-in-use')
 assert.ok(await ui('publishNow').isDisabled())
 await ui('agree').check()
 await click('publishNow')
 await page.waitForFunction(()=>document.querySelector('#flowMessage').dataset.code==='name_taken')
 assert.ok(!await ui('agree').isChecked())
 await name.fill('sunset-run')
 await ui('agree').check()
 assert.equal(uploadCount,0)
 await click('publishNow')
 await page.waitForFunction(()=>document.querySelector('#flowMessage').dataset.code==='reconnecting')
 assert.equal(await ui('retry').isVisible(),false)
 await ui('shared').waitFor()
 assert.equal(progressCount,2)
 assert.equal(await ui('checks').getAttribute('data-status'),'issues')
 assert.equal(await ui('copyURL').isVisible(),false)
 assert.equal(await ui('success').isVisible(),false)
 assert.equal(await ui('qr').isVisible(),false)
 assert.ok((await ui('checkList').innerText()).includes('390px'))
 await width(390,'issues')
 await width(1440,'issues')
 await click('copyRepair')
 await page.waitForFunction(()=>document.querySelector('#flowMessage').dataset.code==='repairCopied')
 assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/390px/)
 await click('recheck')
 await ui('copyURL').waitFor()
 assert.equal(checkCount,2)
 assert.equal(await ui('checks').getAttribute('data-status'),'pass')
 assert.equal(await ui('success').isVisible(),true)
 assert.equal(await ui('qr').isVisible(),true)
 await width(320,'passed')
 assert.ok(!await ui('navMenu').isVisible())
 await width(390,'passed')
 await width(1440,'passed')
 assert.equal(uploadCount,1)
 assert.equal(await ui('openURL').getAttribute('href'),liveURL)
 await click('copyURL')
 await page.waitForFunction(()=>document.querySelector('#flowMessage').dataset.code==='copied')
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),liveURL)
 await click('compose')
 await ui('note').fill('Try this page')
 await click('copyNote')
 await page.waitForFunction(()=>document.querySelector('#flowMessage').dataset.code==='noteCopied')
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'Try this page\n'+liveURL)
 await click('showReport')
 assert.equal(await ui('checks').isVisible(),true)
 await click('showReport')
 await click('publishAnother')
 assert.equal(await ui('drop').isVisible(),true)
 assert.equal(await ui('shareURL').getAttribute('href'),null)
 assert.equal(await ui('note').inputValue(),'')
 assert.equal(await ui('qr').getAttribute('width'),'0')
 console.log('Sample download, simulated link verification, sharing and reset passed')
 await page.context().setOffline(true)
 await page.goto(new URL('../dist/DeployPop-Website.html',import.meta.url).href)
 await ui('webFile').setInputFiles(standalone)
 await ui('offline').waitFor()
 assert.ok(!await ui('signIn').isVisible())
 await page.frameLocator('#review iframe').locator('h1').waitFor()
 assert.deepEqual(errors,[])
 assert.deepEqual(external,[])
 console.log('Browser tests OK')
}finally{await browser.close();server.close();rmSync(tmp,{recursive:true,force:true})}
