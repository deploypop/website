import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({offline:true})
 p.setDefaultTimeout(2200)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 const snap=async name=>p.screenshot({path:'screens/'+name+'.jpg',quality:92})
 await p.goto(new URL('../../dist/DeployPop-Console.html#app/0/settings',import.meta.url).href)
 await p.evaluate(()=>document.fonts.ready)
 assert.equal(new URL(p.url()).hash,'#app/0/settings')
 const nav=async key=>{
  await p.locator('[data-nav='+key+']').click()
  assert(await p.locator('[data-nav='+key+'][aria-current=page]').isVisible())
  assert(await p.locator('main[data-page="'+(key==='apps'?'apps':'app/0/'+key)+'"]').isVisible())
 }
 for(const width of [820,390,600,320,560,559,720,740,960,961,980,1000,1001,1280,1440]){
  await p.setViewportSize({width,height:818})
  const rail=p.locator('.aside')
  const before=await rail.boundingBox()
  for(const key of ['settings','history','traffic','domains','overview','apps','settings']){
   await nav(key)
   assert.deepEqual(await rail.boundingBox(),before)
   await p.locator('main[aria-busy=true]').waitFor({state:'hidden'})
   const issue=await p.evaluate(()=>{
    const sidebar=document.querySelector('.aside').getBoundingClientRect()
    const target=document.querySelector('main:not([hidden])')
    const bad=[]
    if(target.getBoundingClientRect().left!==sidebar.right||sidebar.x!==0)bad.push('rail')
    for(const link of document.querySelectorAll('[data-nav]')){
     const box=link.getBoundingClientRect()
     if(box.width<40||!link.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)))bad.push(link.dataset.nav)
    }
    if(document.documentElement.scrollWidth>innerWidth)bad.push('overflow')
    for(const el of document.querySelectorAll('.aside, .area .bar,main:not([hidden]) :is(.panel,.revision,.metrics,.block,.notice,.cardTitle,.info,.prod,.pageHead,.address,.projectMeta)')){
     if(el.scrollWidth>el.clientWidth+1)bad.push(el.className+':'+(el.scrollWidth-el.clientWidth))
    }
    return bad
   })
   if(issue.length)errors.push([width,key,issue])
   if([820,390,320,600].includes(width)&&['settings','overview'].includes(key))await snap(key+'-'+width)
  }
  await p.goBack()
  await p.locator('[data-nav=apps][aria-current]').waitFor()
  await p.goForward()
  await p.locator('[data-nav=settings][aria-current]').waitFor()
  if(width>=560){
   const collapse=p.locator('[data-cmd=collapse]')
   await collapse.click()
   await nav('history');await nav('settings')
   assert.equal((await rail.boundingBox()).width,60)
   await collapse.click()
   assert.deepEqual(await rail.boundingBox(),before)
  }
  console.log(width,before.width,'px',errors.length)
 }
 await p.locator('.appLink').nth(1).click()
 assert.equal(new URL(p.url()).hash,'#app/1/settings')
 await p.locator('#switch').click()
 await p.locator('dialog .choice').first().click()
 assert.equal(new URL(p.url()).hash,'#app/0/settings')
 assert.deepEqual(errors,[])
}finally{await b.close()}
