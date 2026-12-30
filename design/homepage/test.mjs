import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const url=new URL('../../dist/DeployPop-Homepage-Proposal.html',import.meta.url).href
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({offline:true})
 const errors=[]
 p.setDefaultTimeout(4000)
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 const snap=name=>p.screenshot({path:new URL('./screens/'+name+'.jpg',import.meta.url).pathname,quality:94})
 const action=key=>p.locator('[data-cmd="'+key+'"]:visible').first()
 const click=key=>action(key).click()
 const check=k=>p.locator('[data-page="'+k+'"]:visible').waitFor()
 const runner=p.frameLocator('.miniRun iframe')

 for(const [width,height] of [[1280,720],[390,844],[320,640],[375,812],[740,800],[820,818],[1024,768],[1366,768],[1440,900]]){
  await p.setViewportSize({width,height});await p.goto(url);await check('home')
  await runner.locator('#pace').waitFor()
  await p.evaluate(()=>document.fonts.ready)
  const box=await action('pick').boundingBox()
  const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
  const extra=await runner.locator('main').evaluate(el=>el.offsetHeight-innerHeight)
  console.log(width,Math.round(box.y),Math.round(box.y+box.height),o,extra)
  assert(extra<=0)
  assert(box.y+box.height<height&&o<=0)
  if([1280,390,1440,820,320].includes(width))await snap('home-'+width)
  await runner.locator('[data-km="10"]').click()
  assert.equal(await runner.locator('#pace').innerText(),'03:00')
  await click('theme')
  if(width===1280)await snap('light')
  if(width<=760)await click('webMenu');else await click('webExamples')
  await p.keyboard.press('Escape')
  assert.equal(await action(width<=760?'webMenu':'webExamples').getAttribute('aria-expanded'),'false')
 }
 const verify=async()=>{
  const submit=()=>p.locator('#authForm button[type=submit]').click()
  await submit();await check('verify');await click('fill');await submit()
 }
 const home=async width=>{
  await p.setViewportSize({width,height:width<760?844:720})
  await p.goto(url);await p.reload();await check('home')
 }
 for(const width of [1280,390]){
  await home(width)
  await click('sample0');await check('review')
  const sample=p.frameLocator('.stage iframe')
  await sample.locator('[data-km="10"]').click()
  if(width===390)await click('panel')
  await p.fill('#slug','runners-club')
  await click('continueLogin');await check('signup');await verify();await check('review')
  assert.equal(await p.inputValue('#slug'),'runners-club')
  assert.equal(await sample.locator('#pace').textContent(),'03:00')
  assert(await action('publish').isDisabled())
  await p.check('#agree');await p.fill('#slug','club-sunday');assert(!await p.isChecked('#agree'))
  if(width===1280){
   await p.selectOption('#outcome',{index:1})
   await p.check('#agree');await click('publish');await check('publishing');await check('review')
   assert.match(await p.locator('#publishError').innerText(),/失败/)
  }
  await p.check('#agree');await click('publish');await check('success')
  await click('visit');await check('app/0/visitor')
  assert.equal(await p.frameLocator('.visitor iframe').locator('#pace').innerText(),'06:00')
  await click('guestBack');await check('success')
  await p.locator('a[href="#app/0/overview"]:visible').first().click();await check('app/0/overview')
  await home(width)
  await p.locator('a[href="#signup"]:visible').first().click();await verify();await check('drop')
  await click('sample1');await check('review')
  if(width===390)await click('panel')
  assert(await p.locator('#agree').isVisible())
  console.log('sample-first, signup-first',width)
 }
 await home(1280)
 const choose=async(key,input)=>{
  const [f]=await Promise.all([p.waitForEvent('filechooser'),click(key)])
  await f.setFiles(input)
 }
 await choose('pick',{name:'bad.zip',mimeType:'application/zip',buffer:Buffer.from('bad')})
 await p.locator('.quickPick .msg:not(:empty)').waitFor()
 await choose('pick',{name:'demo.html',mimeType:'text/html',buffer:Buffer.from('<title>Test</title><p>LOCAL TEST</p>')})
 await check('review');await p.frameLocator('.stage iframe').getByText('LOCAL TEST').waitFor()
 await click('backFromDraft');await check('home')
 await choose('folder',new URL('../../web/sample-run/',import.meta.url).pathname)
 await check('review');assert.match(await p.locator('.fileBox:visible').innerText(),/4 个文件/)
 await click('backFromDraft')
 await p.locator('nav a[href="#faq"]').click()
 await p.locator('details summary').first().click()
 assert(await p.locator('details[open] p').first().isVisible())
 assert.deepEqual(errors,[])
 console.log('local HTML, folder, ZIP error, FAQ, no network')
}finally{await browser.close()}
