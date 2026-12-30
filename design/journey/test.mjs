import {pack} from '../../bridge/files.mjs'
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const out=new URL('./screens/',import.meta.url).pathname;mkdirSync(out,{recursive:true})
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:1440,height:900},offline:true})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,120))})
p.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())})
p.setDefaultTimeout(3200)
const target=new URL('../../dist/DeployPop-Experience.html',import.meta.url).href
const click=cmd=>p.locator('[data-cmd="'+cmd+'"]:visible').first().click()
const check=async(name)=>{
 await p.locator('[data-page="'+name+'"]:visible').waitFor()
 await p.locator('main[aria-busy=true]:visible').waitFor({state:'hidden'})
 await p.evaluate(()=>document.fonts.ready)
 const extra=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)
 assert(extra<=0,name+' extra '+extra)
}
const snap=async n=>{await p.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res))));await p.screenshot({path:out+n+'.jpg',quality:91})}
const route=async name=>{await p.locator('a[href="#'+name+'"]:visible').first().click();await check(name)}
const testFrame=()=>p.frameLocator('.page:visible .stage iframe')
await p.goto(target);await check('home');await snap('home')
await p.locator('nav a[href="#faq"]').click()
await p.waitForFunction(()=>scrollY>50)
assert.equal(await p.locator('nav a[aria-current]').getAttribute('href'),'#faq')
await p.locator('nav a[href="#home"]').click()
await p.waitForFunction(()=>scrollY===0)
await route('drop');await snap('drop');await click('sample0');await check('review');await testFrame().locator('[data-km="10"]').click();await snap('confirm')
await p.fill('#slug','www');assert(await p.locator('[data-cmd=continueLogin]').isDisabled())
await p.fill('#slug','weekend-run')
await click('continueLogin');await check('signup');await snap('signup')
await p.locator('#authForm button[type=submit]').click();await check('verify');await snap('code')
await p.fill('#otp','00000000');await p.locator('#authForm button[type=submit]').click()
assert(await p.locator('#authError').isVisible())
await click('fill');await p.locator('#authForm button[type=submit]').click();await check('review')
assert.equal(await p.inputValue('#slug'),'weekend-run')
assert.equal(await testFrame().locator('#pace').textContent(),'03:00')
await p.check('#agree');await click('publish');await check('publishing');await snap('progress');await check('success');await snap('success')
await click('visit');await check('app/0/visitor');await click('guestBack')
await route('app/0/overview');await snap('desk')
console.log('publish ok')
await p.evaluate(()=>{
 window.rail=document.querySelector('.aside')
 window.toolbar=document.querySelector('.area .bar')
 window.cover=document.querySelector('.thumb iframe')
 window.originTop=document.querySelector('.nav-link[data-nav=overview]').getBoundingClientRect().y
 window.failFrames=0
 window.watch=true
 function sample(){
 if(!window.watch)return
 if(!rail.isConnected||!toolbar.isConnected||!cover.isConnected||!document.querySelector('main:not([hidden])')||document.querySelector('.nav-link[data-nav=overview]').getBoundingClientRect().y!==originTop)window.failFrames++
 requestAnimationFrame(sample)
 }
 sample()
})
const nav=async name=>{await p.locator('[data-nav='+name+']').click();await check(name==='apps'?'apps':'app/0/'+name)}
for(let round=0;round<3;round++)for(const t of ['history','traffic','domains','settings','overview','overview','apps']){
 await nav(t)
 assert(await p.evaluate(key=>document.activeElement.dataset.nav===key&&document.activeElement.getAttribute('aria-current')==='page',t),t)
}
await p.fill('#query','run');await nav('history');await p.goBack();await check('apps')
assert.equal(await p.inputValue('#query'),'run')
await nav('overview')
assert.equal(await p.evaluate(()=>{window.watch=false;return failFrames}),0)
console.log('nav and frames OK')
await route('app/0/preview');await testFrame().locator('[data-km="3"]').click();await click('phone');await click('fromPreview')
await nav('traffic');await nav('overview');await route('app/0/preview')
assert.equal(await testFrame().locator('#pace').textContent(),'10:00')
await click('fromPreview')
await click('update');await click('sample1');await p.selectOption('#outcome',{index:1});await p.check('#agree');await click('publish');await check('failed')
await route('review');assert.equal(await p.locator('#outcome').inputValue(),'通过检查')
await p.check('#agree');await click('publish');await check('success');await route('app/0/overview')
assert.equal(await p.locator('main:visible .address .mono').innerText(),'weekend-run.apps.deploypop.example')
await nav('history');assert.equal(await p.locator('main:visible .revision').count(),3)
await nav('settings');await click('toggle');await click('apply');await check('app/0/overview')
await click('toggle');await click('apply');await check('app/0/overview')
await click('signout');await route('login');await p.locator('#authForm button[type=submit]').click();await click('fill');await p.locator('#authForm button[type=submit]').click();await check('apps')
assert.equal(await p.locator('[data-app]').count(),2)
console.log('update, logout, login ok')
await click('new');await click('startDrop')
await p.setInputFiles('#pick',{name:'demo.html',mimeType:'text/html',buffer:Buffer.from('<title>自带网页</title><h1>小岛</h1><script>document.body.textContent="bad"</script>')})
await check('review');await testFrame().getByText('小岛').waitFor()
await click('backFromDraft');await p.setInputFiles('#pick',{name:'oops.zip',mimeType:'application/zip',buffer:Buffer.from('broken')})
await p.locator('.dropzone .msg:not(:empty)').waitFor()
const zip=pack([{path:'index.html',data:Buffer.from('<h1>打包示例</h1>')}])
await p.setInputFiles('#pick',{name:'site.zip',mimeType:'application/zip',buffer:Buffer.from(zip)})
await check('review');await testFrame().getByText('打包示例').waitFor()
await click('backFromDraft')
await p.setInputFiles('#folder',new URL('../../web/sample-run/',import.meta.url).pathname)
await check('review');assert.match(await p.locator('.fileBox:visible').innerText(),/4 个文件/)
console.log('files ok')
for(const width of [390,320,740,820,1024,1280]){
 await p.setViewportSize({width,height:width===1280?720:844})
 await p.goto(target);await p.reload();await check('home')
 if(width===390)await snap('mobile')
 await click('show1');await click('launchDemo');await check('review')
 if(width<=760)await click('panel')
 await click('continueLogin');await check('signup')
 await p.locator('#authForm button[type=submit]').click();await check('verify');await click('fill');await p.locator('#authForm button[type=submit]').click();await check('review')
 await p.check('#agree');await click('publish');await check('success');await route('app/0/overview')
 for(const key of ['history','traffic','domains','settings','overview']){
  await nav(key)
  assert(await p.locator('[data-nav='+key+'][aria-current=page]').isVisible())
 }
 console.log(width,'OK')
}
await p.goto(new URL('../../dist/DeployPop-Console.html',import.meta.url).href)
await check('app/0/overview');await click('collapse');await nav('history');await nav('overview');await click('collapse')
await p.keyboard.press('Control+k');await p.locator('#find').waitFor();await p.keyboard.press('Escape')
await click('theme');await snap('light')
assert.deepEqual(errors,[])
}finally{await b.close()}
