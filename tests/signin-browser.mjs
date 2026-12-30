// Only the external identity pages and the upstream API are simulated.
import {chromium} from 'playwright-core'
import {randomUUID,createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {website} from '../bridge/serve.mjs'

const email='test@example.invalid',token=randomUUID()+'.'+'b'.repeat(64),ticket='f'.repeat(64)
const clients={google:'g',github:'h',wechat:'w'}
const calls=[],errors=[],challenges=new Map()
let result='allow',origin
const server=website({request:async(url,init)=>{
 const path=new URL(url).pathname.slice(4),json=Response.json
 calls.push(path)
 if(path==='auth/providers')return json({origin,clients})
 if(path==='auth/exchange'){
  const body=JSON.parse(init.body)
  if(body.provider!=='wechat')assert.equal(createHash('sha256').update(body.verifier).digest('base64url'),challenges.get(body.provider))
  assert.equal(body.code,'code-'+body.provider)
  if(body.provider==='wechat'||body.link)return json({link_ticket:ticket})
  return json({session:{token,email}})
 }
 if(path==='auth/challenges')return json({challenge_id:randomUUID()})
 if(path==='auth/sessions'){
  assert.equal(JSON.parse(init.body).link_ticket,ticket)
  return json({token,email})
 }
 assert.equal(init.headers.Authorization,'Bearer '+token)
 if(path==='me')return json({email})
 if(path==='apps')return json([])
 if(path==='auth/sessions/current')return new Response(null,{status:204})
 errors.push(path)
 throw Error('unexpected action')
}}).listen(0,'127.0.0.1')
await once(server,'listening')
origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'chrome'})
try{
 const context=await browser.newContext({reducedMotion:'reduce'})
 await context.route('**/*',async route=>{
  const url=new URL(route.request().url())
  if(url.origin===origin)return route.continue()
  const provider={'accounts.google.com':'google','github.com':'github','open.weixin.qq.com':'wechat'}[url.hostname]
  if(!provider){errors.push(url.hostname);return route.abort()}
  const q=url.searchParams
  assert.equal(q.get(provider==='wechat'?'appid':'client_id'),clients[provider])
  assert.equal(q.get('redirect_uri'),origin+'/auth/callback/'+provider)
  assert.equal(q.get('scope'),{google:'openid email',github:'user:email',wechat:'snsapi_login'}[provider])
  if(provider!=='wechat'){
   assert.equal(q.get('code_challenge_method'),'S256')
   challenges.set(provider,q.get('code_challenge'))
  }
  const dest=new URL(q.get('redirect_uri'))
  dest.searchParams.set('state',q.get('state'))
  if(result==='allow')dest.searchParams.set('code','code-'+provider)
  else dest.searchParams.set('error','access_denied')
  await route.fulfill({contentType:'text/html',body:'<script>location.replace('+JSON.stringify(dest.href)+')</script>'})
 })
 const page=await context.newPage()
 page.setDefaultTimeout(8500)
 page.on('pageerror',e=>errors.push(e.message))
 const ui=id=>page.locator('#'+id),click=id=>ui(id).click()
 await page.goto(origin)
 await click('myApps')
 await page.waitForSelector('#deskProviders [data-provider=wechat]')
 for(const [width,height] of [[320,720],[390,844],[759,844],[760,844],[761,844],[1280,720],[1600,950]]){
  await page.setViewportSize({width,height})
  for(const theme of ['light','dark']){
   await page.locator('html').evaluate((n,theme)=>n.dataset.theme=theme,theme)
   for(const lang of ['en','zh-CN']){
    await page.locator('#desk .language').click()
    assert.equal(await page.locator('html').getAttribute('lang'),lang)
    assert.equal(await page.locator('#deskProviders button').first().getAttribute('data-provider'),lang==='en'?'google':'wechat')
    assert.ok(await ui('desk').evaluate(el=>el.scrollWidth<=el.clientWidth))
    if(width===390&&theme==='dark'&&lang==='zh-CN'||width===1280&&theme==='light'&&lang==='en')await page.screenshot({path:'dist/regression/signin-'+width+'.png'})
   }
  }
 }
 result='cancel'
 await page.click('#deskProviders [data-provider=google]')
 await page.waitForFunction(()=>document.querySelector('#deskMessage').textContent.includes('取消'))
 assert.ok(!calls.includes('auth/exchange'))
 result='allow'
 await page.click('#deskProviders [data-provider=github]')
 await ui('deskList').waitFor()
 // Hold the real bridge responses across multiple animation frames. The
 // login form must never be painted while restoring an existing device.
 await page.keyboard.press('Escape')
 const gates=new Map()
 await page.route(origin+'/_publish/*',async route=>{
  const op=new URL(route.request().url()).pathname.split('/').pop()
  const gate=gates.get(op)
  if(!gate)return route.fallback()
  gates.delete(op)
  const response=await route.fetch()
  gate.hit()
  await gate.wait
  await route.fulfill({response})
 })
 function hold(op){
  const gate={}
  const hit=new Promise(resolve=>{gate.hit=resolve})
  gate.wait=new Promise(resolve=>{gate.release=resolve})
  gates.set(op,gate)
  return {hit,release:gate.release}
 }
 const checkOpening=async()=>{
  await ui('deskLoading').waitFor()
  assert.equal(await ui('deskAuth').isVisible(),false)
  assert.equal(await ui('deskList').isVisible(),false)
  assert.equal(await ui('desk').getAttribute('aria-busy'),'true')
  assert.ok(await ui('desk').evaluate(d=>d.scrollWidth<=d.clientWidth))
 }
 const identity=hold('identity')
 await page.reload()
 await identity.hit
 await page.evaluate(()=>{
  window.loginFrames=0
  const sample=()=>{
   if(document.getElementById('desk').open&&document.getElementById('deskAuth').getClientRects().length)window.loginFrames++
   requestAnimationFrame(sample)
  }
  sample()
 })
 const slow=hold('resume')
 await click('myApps')
 await slow.hit
 await checkOpening()
 await page.keyboard.press('Escape')
 assert.ok(await ui('myApps').evaluate(b=>b===document.activeElement))
 const releaseOld=page.waitForResponse(origin+'/_publish/close')
 await page.locator('header.siteNav .language').click()
 const next=hold('resume')
 await click('myApps')
 await next.hit
 slow.release()
 await releaseOld
 assert.match(await ui('deskLoading').innerText(),/Opening My apps/)
 await checkOpening()
 for(const width of [320,390,759,760,761,1280,1600]){
  await page.setViewportSize({width,height:width===1280?720:844})
  for(const theme of ['light','dark']){
   await page.locator('html').evaluate((n,v)=>n.dataset.theme=v,theme)
   await checkOpening()
   if(width===390&&theme==='dark'||width===1280&&theme==='light')await page.screenshot({path:'dist/regression/opening-'+width+'.png'})
  }
 }
 next.release()
 await ui('deskList').waitFor()
 identity.release()
 assert.equal(await ui('deskIdentity').innerText(),email)
 await click('deskClose')
 await page.route(origin+'/_publish/resume',r=>r.fulfill({status:503,json:{error:'unavailable'}}),{times:1})
 await click('myApps')
 await ui('deskRetry').waitFor()
 assert.equal(await ui('deskAuth').isVisible(),false)
 assert.match(await ui('deskRetry').innerText(),/Retry/)
 await click('deskRetry')
 await ui('deskList').waitFor()
 assert.equal(await ui('deskIdentity').innerText(),email)
 assert.equal(await page.evaluate(()=>window.loginFrames),0)
 await page.locator('#desk .language').click()
 console.log('No sign-in flash during delayed identity, close/reopen, stale restore or retry')
 await page.click('#linkOptions summary')
 await page.click('#linkProviders [data-provider=google]')
 await ui('deskLink').waitFor()
 assert.equal(await ui('deskEmail').inputValue(),email)
 assert.ok(await ui('deskEmail').evaluate(el=>el.readOnly))
 await page.click('#deskEmailForm button')
 await ui('deskCode').fill('01234567')
 await page.click('#deskCodeForm button.dp-button')
 await ui('deskList').waitFor()
 await click('deskNew')
 await click('trySample')
 await ui('consent').waitFor()
 assert.ok(await ui('publishNow').isDisabled())
 await click('otherEmail')
 await page.click('#fileProviders [data-provider=wechat]')
 await ui('fileLink').waitFor()
 assert.equal(await ui('fileList').locator('li').count(),4)
 await ui('creator').fill(email)
 await page.click('#signIn button')
 await ui('otp').fill('01234567')
 await page.click('#verify button')
 await ui('consent').waitFor()
 await click('changeFiles')
 await click('myApps')
 await click('deskExit')
 await ui('deskEmail').waitFor()
 await click('deskClose')
 await click('trySample')
 await page.click('#fileProviders [data-provider=google]')
 await ui('consent').waitFor()
 assert.ok(await ui('publishNow').isDisabled())
 assert.equal(await ui('fileList').locator('li').count(),4)
 assert.ok(!calls.includes('releases'))
 assert.ok((await context.cookies()).every(c=>c.httpOnly&&!c.value.includes(token)))
 assert.deepEqual(errors,[])
 console.log('Three providers, cancellation, reload, email linking, sign-out and draft retention passed')
}finally{
 await browser.close()
 server.close()
}
