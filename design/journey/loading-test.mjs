import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const target=new URL('../../dist/DeployPop-Console.html#app/0/domains',import.meta.url).href
 for(const width of [1080,390]){
  const p=await b.newPage({viewport:{width,height:820},offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(2400)
  const nav=key=>p.locator('[data-nav='+key+']').click()
  const selected=p.locator('main:visible')
  const pending=()=>selected.getAttribute('aria-busy')
  const wait=()=>p.locator('main[aria-busy=true]').waitFor({state:'hidden'})
  const shape=()=>selected.evaluate(el=>[...el.querySelectorAll('.panel,.pageHead,.plot,.thumb,.revision,.block')].map(it=>{let r=it.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}))
  await p.goto(target)
  await p.evaluate(()=>document.fonts.ready)
  for(const key of ['domains','history','apps','traffic','settings','overview']){
   if(key!=='domains')await nav(key)
   assert.equal(await pending(),'true')
   assert(await selected.evaluate(el=>el.inert&&[...el.querySelectorAll('*')].some(k=>getComputedStyle(k,'::after').animationName==='skSweep')))
   assert(await p.locator('[data-nav='+key+'][aria-current=page]').isVisible())
   const positions=await shape()
   await p.waitForFunction(()=>!document.getAnimations().some(a=>a.animationName==='railTravel'))
   assert.equal(await pending(),'true')
   await p.screenshot({path:'screens/load-'+width+'-'+key+'.jpg',quality:91})
   await wait()
   assert.deepEqual(await shape(),positions,key+' layout changed')
   assert(!await selected.evaluate(el=>el.inert))
   console.log(width,key,'OK')
  }
  await nav('history')
  assert.equal(await pending(),null)
  const replay=p.locator('[data-cmd=refreshPage]')
  await replay.click()
  assert.equal(await pending(),'true')
  await nav('domains')
  assert.equal(await pending(),null)
  await p.reload()
  for(const k of ['settings','history','traffic','overview'])await nav(k)
  await wait()
  assert.equal(await selected.getAttribute('data-page'),'app/0/overview')
  assert.equal(await p.locator('main[inert]').count(),0)
  await p.emulateMedia({reducedMotion:'reduce'})
  await nav('settings')
  assert.equal(await pending(),'true')
  assert.equal(await p.locator('main:visible .block p').first().evaluate(el=>getComputedStyle(el,'::after').animationName),'none')
  await wait()
  assert.deepEqual(errors,[])
  await p.close()
 }
}finally{await b.close()}
