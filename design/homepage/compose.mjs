import {readFileSync} from 'node:fs'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')

// 只为独立评审稿装配首页。复用旧原型的选文件、验证、公开确认和控制台。
export function compose(bundle){
 const from=bundle.code.indexOf('function landing(){')
 const to=bundle.code.indexOf('function dropPage(){',from)
 if(from<0||to<0)throw Error('请核对 journey 中首页函数的边界')
 const adapt=(a,b)=>{
  if(!bundle.code.includes(a))throw Error('原型接口已变化 '+a)
  bundle.code=bundle.code.replace(a,()=>b)
 }
 bundle.code=bundle.code.slice(0,from)+read('home.js')+'\n'+bundle.code.slice(to)
 adapt("link('home','首页')+link('drop','发布网页')+","")
 adapt("if(k==='home'&&!page.querySelector('.demoPane iframe'))showDemo(0)","if(k==='home')mountRunner()")
 adapt("case 'show0':case 'show1':showDemo(Number(cmd.slice(-1)));break","")
 adapt("case 'launchDemo':start(source(Number(page.querySelector('.demoPane').dataset.index)));break","")
 adapt("+btn('openTrial',previewLease?'返回临时展示':'模拟临时展示 · 1 小时','time','btn wide')","")
 adapt("go(returnTo==='review'&&draft?'review':'apps',true)","go(returnTo==='review'&&draft?'review':projects.length?'apps':'drop',true)")
 adapt("通过邮箱创建个人工作区，开始第一次发布。","验证后直接选择网页文件。")
 adapt("if(current==='home')go('drop')","")
 adapt("if(!['drop','replace'].includes(current))return","if(!['home','drop','replace'].includes(current))return")
 adapt("if(k==='drop')page.querySelector('.msg').textContent=''","if(k==='drop'||k==='home')page.querySelector('.msg').textContent=''")
 bundle.css+='\n'+read('home.css')
}
