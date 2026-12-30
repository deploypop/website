// Public read-only smoke test. Capture clipboard writes without changing the user's clipboard.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const origin=process.argv[2]
assert.ok(['https://hello.apps.deploypop.com','https://deploypop.com'].includes(origin))
const output=fileURLToPath(new URL('../dist/live/'+new URL(origin).host+'/',import.meta.url))
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({locale:'zh-CN',reducedMotion:'reduce'})
 page.setDefaultTimeout(12000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)errors.push(new URL(r.url()).pathname)})
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'clipboard',{value:{async writeText(value){window.copied=value}}})
 })
 const response=await page.goto(origin+'/')
 assert.equal(response.status(),200)
 assert.equal(page.url(),origin+'/')
 assert.equal(await page.locator('meta[name="deploypop-web"]').getAttribute('content'),'enabled')
 for(const lang of ['zh','en']){
  if(lang==='en')await page.locator('header.siteNav .language').click()
  for(const width of [1280,390]){
   await page.setViewportSize({width,height:width===390?844:800})
   await page.evaluate(async()=>{await document.fonts.ready;window.copied=null;window.scrollTo(0,0)})
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
   await page.screenshot({path:output+lang+'-'+width+'.png'})
   await page.locator('#copyAgent').click()
   await page.waitForFunction(()=>window.copied)
   const text=await page.evaluate(()=>window.copied)
   assert.equal(text,await page.locator('#agentPrompt').textContent())
   assert.ok(text.includes(origin+'/deploy '))
   assert.equal(await page.locator('#guideLink').getAttribute('href'),origin+'/deploy')
   console.log(lang,width,text)
  }
 }
 const guide=await page.goto(origin+'/deploy')
 assert.equal(guide.status(),200)
 assert.equal(guide.url(),origin+'/deploy')
 assert.match(guide.headers()['content-type'],/^text\/markdown/)
 assert.deepEqual(await guide.body(),readFileSync(new URL('../bridge/deploy.md',import.meta.url)))
 assert.deepEqual(errors,[])
 console.log('Public guide matches ../bridge/deploy.md')
}finally{await browser.close()}
