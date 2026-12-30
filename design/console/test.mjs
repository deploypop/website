import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const dir=new URL('./screens/',import.meta.url).pathname
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',offline:true})
 const errors=[]
 p.on('pageerror',e=>{console.log(e);errors.push(e.message)})
 p.setDefaultTimeout(3500)
 const go=async hash=>{await p.goto(new URL('../../dist/DeployPop-Console-v0.2.html#'+hash,import.meta.url).href);await p.waitForFunction(hash=>location.hash==='#'+hash,hash);await p.locator(hash.endsWith('preview')?'.stage':'main').waitFor();await p.evaluate(()=>document.fonts.ready)}
 const click=async cmd=>p.locator('[data-cmd="'+cmd+'"]:visible').first().click()
 const snap=async n=>{await p.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res))));await p.screenshot({path:dir+n+'.jpg',quality:94,fullPage:true})}
 await go('0/overview')
 await p.frameLocator('.thumb iframe').locator('#pace').waitFor({state:'attached'})
 await snap('overview')
 await click('theme');await snap('light');await click('theme')
 await p.setViewportSize({width:390,height:844});await snap('mobile')
 if(process.env.SHORT)process.exitCode=0
 else {
 for(const width of [390,320,740,1024,1280,1440]){
   await p.setViewportSize({width,height:width>1000?800:844})
   for(const key of ['overview','history','traffic','settings','domains','apps','preview']){
     await go('0/'+key);await p.waitForFunction(key=>key==='preview'?document.querySelector('.stage'):document.querySelector('main h1')?.textContent===({overview:'日落跑道',history:'发布记录',traffic:'访问统计',domains:'域名',settings:'应用设置',apps:'我的应用'})[key],key)
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),key+width)
   }
   await click('phone')
   const f=p.frameLocator('.stage iframe')
   await f.locator('[data-km="10"]').click()
   assert.equal(await f.locator('#pace').textContent(),'03:00')
   if(width===1280)await snap('preview')
   await go('0/overview');await click('visits');await click('row0');await click('close')
   if(width<1001){await click('menu');await p.locator('.nav-link[href="#0/history"]').click();await p.locator('h1',{hasText:'发布记录'}).waitFor()}
   console.log(width,'OK')
 }
 await go('0/overview')
 await click('update');await p.selectOption('#outcome',{index:1});await click('simulate')
 await p.locator('.alert').waitFor()
 await click('row0');await p.locator('dialog [data-cmd=update]').click();await click('simulate')
 await p.getByText('v5',{exact:true}).first().waitFor()
 await go('0/settings');await click('toggle');await click('apply');await p.locator('.pageHead .pill').getByText('已下线').waitFor()
 await click('toggle');await click('apply');await click('switch');await p.locator('.choice[href="#1/overview"]').click()
 await p.getByText('海岛周末',{exact:true}).last().waitFor()
 await p.locator('.alert').waitFor()
 await p.keyboard.press('Control+k');await p.fill('#find','统计');await p.press('#find','Enter');await p.locator('.big').waitFor()
 await go('1/apps');await p.locator('#query').waitFor();await p.fill('#query','海岛');assert.equal(await p.locator('.projects section:visible').count(),1)
 assert(!errors.length)
 console.log('actions OK')
 }
}finally{await browser.close()}
