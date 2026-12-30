import { chromium } from 'playwright-core'
import { mkdtemp, writeFile, rm, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const dir=await mkdtemp(join(tmpdir(),'deploypop-ui-'))
const browser=await chromium.launch({channel:'chrome'})
try {
  const p=await browser.newPage({offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  for(const name of ['deploypop-ui.css','deploypop-ui.js']){
    await copyFile(new URL(name,import.meta.url),join(dir,name))
  }
  const target=join(dir,'index.html')
  await writeFile(target,'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="deploypop-ui.css"><div class="dp-ui" data-theme="light"><div id="first"></div><div id="second"></div></div><script src="deploypop-ui.js"></script>')
  await p.goto(pathToFileURL(target).href)
  const n=await p.evaluate(async()=>{
    const {catalog,mount}=DeployPopUI
    const a=document.querySelector('#first'),b=document.querySelector('#second')
    for(const item of catalog){
      const instance=mount(a,item.key)
      if(!a.querySelector('.dx'))throw Error(item.key)
      if(a.querySelector('iframe'))await new Promise(resolve=>a.querySelector('iframe').addEventListener('load',resolve,{once:true}))
      instance.destroy()
      if(a.childNodes.length)throw Error(item.key)
    }
    const events=[]
    mount(a,'input',{value:'Alpha <label>',onAction:(key,value)=>events.push([key,value])})
    mount(b,'button',{label:'Save',size:'form',run:async()=>{events.push(['save'])}})
    const node=a.querySelector('input')
    if(node.value!=='Alpha <label>')throw Error('literal string')
    node.value='Changed'
    node.dispatchEvent(new Event('input'))
    b.querySelector('button').click()
    await new Promise(resolve=>setTimeout(resolve,30))
    return [events,getComputedStyle(b.querySelector('button')).height,catalog.length]
  })
  assert.deepEqual(errors,[])
  assert.equal(n[0][0][1],'Changed')
  assert.equal(n[0][1][0],'save')
  assert.equal(n[1],'42px')
  assert.equal(n[2],79)
  for(const item of ['phone','browser']){
    for(let i=0;i<5;i++){
      await p.evaluate(k=>DeployPopUI.mount(document.querySelector('#first'),k)&&true,item)
      await p.waitForSelector('.screen[aria-busy=false]')
      const frame=p.frameLocator('#first iframe')
      await frame.locator('[data-km="10"]').click()
      await frame.getByText('03:00').waitFor({timeout:2000})
    }
  }
  assert.deepEqual(errors,[])
  console.log('Standalone bundle, 79 mounts, two simultaneous instances and 10 iframe interactions OK')
} finally {
  await browser.close()
  await rm(dir,{recursive:true,force:true})
}
