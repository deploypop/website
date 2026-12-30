// Build first with DEPLOYPOP_WEB_OUT set to an isolated candidate directory.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
const output = new URL('../dist/', import.meta.url)
process.env.DEPLOYPOP_WEB_ASSETS = fileURLToPath(new URL('site/', output))
const { website } = await import('../bridge/serve.mjs')
const requests = [], errors = []
const server = website({request:async()=>{throw Error('Unexpected upstream request')}})
const browser = await chromium.launch({channel:'chrome'})
const capture = async (page,name) => {
  await page.evaluate(()=>document.fonts.ready)
  await page.screenshot({path:fileURLToPath(new URL('screens/'+name+'.jpg',output)),quality:90})
}
try {
  mkdirSync(new URL('screens/',output),{recursive:true})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port
  const offline=new URL('../dist/DeployPop-Website.html',import.meta.url).href
  for (const url of [offline,base]) {
    const page=await browser.newPage({viewport:{width:1280,height:720}, reducedMotion:'reduce'})
    page.setDefaultTimeout(4000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
    page.on('request',r=>{
      if(r.method()!=='GET'||(r.url().startsWith('http')&&!r.url().startsWith(base+'/')))requests.push(r.url())
    })
    // Keep the system clipboard untouched. Test success, rejection, and a delayed result.
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'clipboard',{value:{async writeText(text){
        if(window.clipState==='deny')throw Error('Clipboard disabled')
        if(window.clipState==='delay')await new Promise(resolve=>window.finishClip=resolve)
        window.copied=text
      }}})
    })
    await page.goto(url)
    const ui=s=>page.locator(s)
    const click=s=>ui(s).click()
    const label=s=>ui(s).textContent()
    const resize=async(width,height=width>1000?720:844)=>{
      await page.setViewportSize({width,height})
      await page.evaluate(()=>document.fonts.ready)
    }
    const overflow=async()=>{
      const bad=await page.evaluate(()=>[...document.querySelectorAll('body,.launch *:not(svg *),.siteNav>*,.walkthrough li,.stepCode,.rows,.gallery,.start,.after,.tour,.footLinks')].filter(el=>{
        const r=el.getBoundingClientRect()
        return r.width&&(r.left< -1||r.right>innerWidth+1||el.scrollWidth>el.clientWidth+2&&el.clientWidth>0&&!(el instanceof SVGElement))
      }).map(el=>el.id||el.className||el.tagName))
      assert.deepEqual(bad,[],JSON.stringify({width:page.viewportSize().width,bad}))
    }
    if(url===offline){
      for(const lang of ['zh','en']){
        if(lang==='en')await click('header.siteNav .language')
        for(const theme of ['dark','light']){
          if(await ui('html').getAttribute('data-theme')!==theme)await click('#theme')
          for(const w of [320,365,366,390,570,571,760,761,880,881,1050,1051,1280,1536]){
            await resize(w)
            await overflow()
            const {y,height}=await ui('#copyAgent').boundingBox()
            if([390,1280,1536].includes(w))assert.ok(y+height<=page.viewportSize().height,'Copy button below fold '+[lang,w,y+height])
            if([390,1280].includes(w)&&((lang==='zh'&&theme==='dark')||(lang==='en'&&theme==='light')))await capture(page,'home-'+lang+'-'+w)
          }
        }
      }
      await click('.siteNav .language')
      await click('#theme')
      await resize(390)
      await click('#navMenu')
      assert.ok(await ui('#siteLinks').isVisible())
      await page.keyboard.press('Escape')
      assert.ok(await ui('#navMenu').evaluate(b=>b===document.activeElement))
      assert.ok(!await ui('#siteLinks').isVisible())
      await click('#navMenu')
      await click('#siteLinks a[href="#install"]')
      assert.ok(page.url().endsWith('#install'))
      await resize(1280,800)
      await page.evaluate(()=>document.getElementById('install').scrollIntoView())
      await capture(page,'guide-zh')
      await click('a[href="#cli"]')
      assert.ok(await ui('#cli[open]').count())
      await click('#cli summary')
      await click('[data-guide="0"]')
      await ui('#modal').waitFor()
      await page.keyboard.press('Escape')
      await click('#faq summary >> nth=0')
      await click('.tourSteps button >> nth=2')
      await click('.tourToggle')
      await click('.tourToggle')
      await click('#myApps')
      await ui('#desk').waitFor()
      assert.match(await label('#desk'),/离线版不能登录/)
      await page.keyboard.press('Escape')
    }
    const endpoint=url===base?base+'/deploy':'https://deploypop.com/deploy'
    const original=await label('#agentPrompt')
    assert.ok(original.includes(endpoint))
    assert.match(original,/确认公开后才上传/)
    assert.equal(original.split('。').length,2)
    await click('#copyAgent')
    assert.equal(await page.evaluate(()=>window.copied),original)
    await ui('[data-task=publish]').press('ArrowRight')
    assert.match(await label('#agentPrompt'),/不要修改、登录、上传或发布/)
    await click('#fallbackGuide')
    assert.ok(await ui('#offlineGuide[open]').count())
    await click('#copyGuide')
    assert.match(await page.evaluate(()=>window.copied),/^请按下方手册.*不要修改、登录、上传或发布。.*End of DeployPop guide v1\.$/s)
    await click('[data-task=publish]')
    await page.evaluate(()=>window.clipState='deny')
    await click('#copyGuide')
    assert.ok(await ui('#guideText').isVisible())
    assert.match(await ui('#guideText').inputValue(),/npm install --prefix/)
    await page.evaluate(()=>window.clipState='deny')
    await click('#copyAgent')
    assert.equal(await page.evaluate(()=>getSelection().toString()),await label('#agentPrompt'))
    assert.match(await label('#copyResult'),/手动/)
    await page.evaluate(()=>window.clipState='delay')
    await click('#copyAgent')
    await click('.siteNav .language')
    await page.evaluate(()=>window.finishClip())
    assert.match(await label('#agentPrompt'),/approval/)
    assert.doesNotMatch(await label('#copyResult'),/Copied|已复制/)
    await page.evaluate(()=>window.clipState='')
    await click('[data-task=publish]')
    await click('#copyAgent')
    assert.match(await label('#copyResult'),/Copied|已复制/)
    await click('.siteNav .language')
    await ui('#webFile').setInputFiles({name:'broken.zip',mimeType:'application/zip',buffer:Buffer.from('broken')})
    await ui('#fileError:not(:empty)').waitFor()
    await click('#trySample')
    const stage=url===base?'#signIn':'#offline'
    await ui(stage).waitFor()
    assert.match(await label('#fileList'),/track.svg/)
    if(url===base)await capture(page,'sample-review')
    await click('a#firstPrompt')
    await ui('#install #agent').waitFor()
    await click('#copyAgent')
    assert.match(await label('#copyResult'),/Copied|已复制/)
    assert.match(await label('#fileList'),/track.svg/)
    assert.ok(await ui('#review iframe').getAttribute('srcdoc'))
    await click('#changeFiles')
    await ui('.launch #agent').waitFor()
    await page.evaluate(()=>{
      const dataTransfer=new DataTransfer()
      dataTransfer.items.add(new File(['<title>Local</title><h1>Drop</h1>'],'index.html',{type:'text/html'}))
      for(const name of ['dragover','drop'])document.querySelector('#drop').dispatchEvent(new DragEvent(name,{bubbles:true,cancelable:true,dataTransfer}))
    })
    await ui(stage).waitFor()
    assert.match(await ui('#review iframe').getAttribute('srcdoc'),/Drop/)
    await click('#changeFiles')
    assert.equal(await label('#agentPrompt'),original)
    await ui('#webFolder').setInputFiles(fileURLToPath(new URL('../web/sample-run/',import.meta.url)))
    await ui(stage).waitFor()
    await resize(390)
    await click('#changeFiles')
    await click('#made h2')
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('.gallery img')).every(img=>img.naturalWidth))
    await page.close()
    console.log(url===base?'Local web build OK':'Offline build and 56 layout combinations OK')
  }
  assert.deepEqual(requests,[])
  assert.deepEqual(errors,[])
  console.log('No page errors, uploads, sign-in requests or external requests')
}finally{
  await browser.close()
  server.close()
}
