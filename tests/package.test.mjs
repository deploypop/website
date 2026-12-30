import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync, readFileSync, readdirSync, rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import {fileURLToPath, pathToFileURL} from 'node:url'

test('isolated service contains only runtime files and serves the public guide', async t => {
  const tmp = mkdtempSync(join(tmpdir(), 'dp-service-'))
  t.after(() => rmSync(tmp, {recursive:true, force:true}))
  const service = join(tmp, 'service')
  execFileSync(process.execPath, [
    fileURLToPath(new URL('../scripts/package-service.mjs', import.meta.url)), service
  ], {cwd:tmp})
  assert.deepEqual(readdirSync(service).sort(), [
    'deploy-guide.mjs','files.mjs','health','manage.mjs','package-lock.json',
    'package.json','public','serve.mjs','signin.mjs','start.mjs'
  ])
  assert.deepEqual(readdirSync(join(service, 'health')).sort(), [
    'browser.mjs','diagnostics.mjs','isolated.mjs','labels.mjs'
  ])
  process.env.DEPLOYPOP_WEB_ASSETS = join(service,'public')
  const {website} = await import(pathToFileURL(join(service,'serve.mjs')))
  const server = website({request:async()=>{throw Error('Unexpected API request')}})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const base = 'http://127.0.0.1:'+server.address().port
  const home = await fetch(base+'/')
  assert.equal(home.status,200)
  assert.match(await home.text(), /id="copyAgent"/)
  const guide = await fetch(base+'/deploy')
  assert.match(guide.headers.get('content-type'), /^text\/markdown/)
  assert.equal(await guide.text(),readFileSync(new URL('../bridge/deploy.md',import.meta.url),'utf8'))
  for (const path of ['/deploy.md','/public/deploy.md','/package.json','/serve.mjs']) {
    assert.equal((await fetch(base+path)).status,404,path)
  }
})
