// Build a fresh, allowlisted service directory. Never package the checkout.
import {execFileSync} from 'node:child_process'
import {mkdirSync,copyFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'

if(process.argv.length!==3)throw Error('Usage: node package-service.mjs NEW_DIRECTORY')
const out=resolve(process.argv[2])
mkdirSync(out)
mkdirSync(join(out,'health'))
execFileSync(process.execPath,[fileURLToPath(new URL('../web/publish.mjs',import.meta.url))],{
 env:{...process.env,DEPLOYPOP_WEB_OUT:join(out,'public')},stdio:'inherit'
})
for(const file of ['start.mjs','serve.mjs','signin.mjs','deploy-guide.mjs','manage.mjs','files.mjs','health/labels.mjs','health/isolated.mjs','health/browser.mjs','health/diagnostics.mjs']){
 copyFileSync(new URL('../bridge/'+file,import.meta.url),join(out,file))
}
// The operator accepts documents only under public/. serve.mjs exposes this at /deploy only.
copyFileSync(new URL('../bridge/deploy.md',import.meta.url),join(out,'public','deploy.md'))
const pkg={name:'deploypop-website',version:'1.0.0',private:true,scripts:{start:'node start.mjs'}}
writeFileSync(join(out,'package.json'),JSON.stringify(pkg)+'\n')
writeFileSync(join(out,'package-lock.json'),JSON.stringify({name:pkg.name,version:pkg.version,lockfileVersion:3,requires:true,packages:{'':{name:pkg.name,version:pkg.version}}})+'\n')
