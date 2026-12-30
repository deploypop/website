// Run with node train-repair.mjs. No customer inputs or network access.
import {assetFeatures} from './repair-model.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
const samples=[]
function add(a,b,y){samples.push([assetFeatures(a+'.png',b+'.png'),y])}
for(const dir of ['images','assets/icons','photos','首页']){
 for(const name of ['logo','hero','横幅','map','banner','background','mountain','sunset','profile','gallery','picture','landing','station']){
  const target=dir+'/'+name
  for(const src of [name,'static/'+name,target.toUpperCase(),'old/'+target])add(src,target,1)
  for(const typo of [name.slice(1),name+'x',name[1]+name[0]+name.slice(2)]){
   add(dir+'/'+typo,target,Number(name.length>=6))
   add('other/'+typo,target,0)
  }
  for(const other of ['large','sample','preview','cover',name+'2',name+'-old']){
   add(dir+'/'+other,target,0)
   add('other/'+other,target,0)
  }
  add(target+'1',target+'2',0)
 }
}
// Fit regularized binary logistic regression by full-batch gradient descent.
const w=Array(7).fill(0)
for(let epoch=0;epoch<5000;epoch++){
 const gradient=w.map((v,i)=>i ? 0.02*v : 0)
 for(const [x,y] of samples){
  const err=1/(1+Math.exp(-x.reduce((s,v,i)=>s+v*w[i],0)))-y
  for(let i=0;i<w.length;i++)gradient[i]+=err*x[i]
 }
 for(let i=0;i<w.length;i++)w[i]-=1.6*gradient[i]/samples.length
}
const file=new URL('repair-model.mjs',import.meta.url)
const text=readFileSync(file,'utf8').replace(/^const repairWeights=.*/m,'const repairWeights='+JSON.stringify(w.map(v=>+v.toFixed(6))))
if(process.argv.includes('--check')){
 if(text!==readFileSync(file,'utf8'))throw Error('Model out of date')
}else writeFileSync(file,text)
console.log(samples.length,'synthetic examples',w)
