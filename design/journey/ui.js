const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const templates=[['日落跑道','sunset-run'],['海岛周末','island-weekend']]
const route=(key,id=idx)=>'#app/'+id+'/'+key
const href=(key,text,cls='',id=idx)=>'<a class="'+cls+'" href="'+route(key,id)+'">'+text+'</a>'
const link=(to,t,cls='quiet')=>'<a href="#'+to+'" class="'+cls+'">'+t+'</a>'
const brand=()=>link('home','<img src="'+logo+'" alt="">DeployPop','brand')
const dark=()=>document.documentElement.dataset.theme==='dark'
const theme=()=>ib('theme',dark()?'切换浅色':'切换深色',dark()?'sun':'moon')
const sym=id=>'<span class="symbol '+(id===1?'b':'')+'">'+icon(id===1?'wave':id===0?'run':'file',15)+'</span>'
let idx=0,a,tab,toastId,metric='views',current='',page,account='',draft,loginKind='signup',returnTo='apps',mail='',otp='',busy=false,timer=0,lastDesk='',projects=[],successId=0,updateTarget=null
const accounts=new Map(), views=new Map(), positions=new Map(), narrow=matchMedia('(max-width:760px)')
const appRoot=document.createElement('section'),site=document.createElement('div'),head=document.createElement('div'),pages=document.createElement('div')
head.className='topShell';appRoot.hidden=true;site.append(head,pages);shell.append(site,appRoot)
const demoAccount='creator@example.com'
function source(i){
 const html=examples[i]
 return {html,file:'index.html',files:['index.html'],size:new TextEncoder().encode(html).length,kind:i,title:templates[i][0]}
}
function seed(){
 return templates.map(([name,slug],i)=>({name,slug,host:slug+'.apps.deploypop.example',src:source(i),ver:i?2:3,offline:false,
 history:i?['入口文件缺失','增加四人结算','首次发布']:['调整配速计算方式','更新跑道插图','首次发布'],
 failed:!!i,views:i?[8,12,5,14,9,20,18]:[5,10,24,16,31,19,32],visits:i?[6,8,3,7,5,13,12]:[4,7,14,10,19,12,16]}))
}
accounts.set(demoAccount,seed())
function openFiles(){
 return '<input type="file" id="pick" hidden accept=".html,.htm,.zip"><input type="file" id="folder" hidden webkitdirectory multiple>'
}
function chooseBox(update=false){
 return `<div class="dropzone">${artwork()}<h2>把网页文件拖到这里</h2><div class="tools">${btn('pick','选择文件','upload','btn primary lg')+btn('folder','选择文件夹','folder','btn lg')}</div>
 <small>HTML、ZIP 或静态网站文件夹 · 最多 500 个文件，解压后 24 MB 以内</small>
 <div class="msg" role="alert"></div><div class="readState"><span class="spinner"></span>正在准备文件… ${btn('stopRead','取消','','quiet')}</div></div><div class="examples"><p>${update?'用内置示例替换内容':'没有文件？试试示例'}</p>${templates.map(([name],i)=>btn('sample'+i,sym(i)+name+icon('open',13),'','sample')).join('')}</div>
 <div class="note">${icon('lock',13)}本地体验版 · 文件留在本机，不会公开上线</div>`
}
document.body.insertAdjacentHTML('beforeend',openFiles())
function nextSlug(base){
 let slug=base
 for(let n=2;projects.some(p=>p.slug===slug);n++)slug=base+'-'+n
 return slug
}
function start(src){
 stopLease()
 const target=updateTarget===null?null:projects[updateTarget]
 draft={src,name:target?.name||src.title?.slice(0,48)||'我的网页',slug:target?.slug||nextSlug(templates[src.kind]?.[1]||'my-page'),agree:false,target:updateTarget,phone:false,fail:false}
 draft.from=current==='home'?'home':target?'replace':'drop'
 draft.original={name:src.title?.slice(0,48)||'我的网页',slug:nextSlug(templates[src.kind]?.[1]||'my-page')}
 destroy('review');destroy('failed');returnTo='review';go('review')
}
let reading=0
async function readFiles(roots){
 if(!roots.length)return
 if(current==='home')go('drop')
 if(!['drop','replace'].includes(current))return
 const ticket=++reading,zone=page.querySelector('.dropzone'),message=zone.querySelector('.msg')
 message.textContent='';zone.setAttribute('aria-busy','true')
 zone.dataset.ticket=String(ticket)
 try{
  const src=await readLocal(roots)
  if(ticket!==reading||!zone.isConnected||page.hidden||!page.contains(zone))return
  start({...src,kind:-1,file:roots[0].name})
 }catch(e){
  const rules={private:'可能包含密钥或私有文件。移除敏感内容后再选择。',large:'文件过多或过大。请只选择网页成品。',entry:'没有找到首页。请确认第一层有 index.html。',project:'请先构建工程，再选择输出目录。',duplicate:'存在同名文件，请重命名后重试。',empty:'文件为空，请选择有内容的网页。',unsafe:'文件路径不受支持，请检查文件名。',zip:'无法解压该 ZIP，请选择解压后的文件夹。',type:'文件格式不支持，请选择 HTML、ZIP 或静态网页文件夹。'}
  if(ticket===reading)message.textContent=rules[e.message]||'读取失败。请改选完整的静态网页文件夹。'
 }finally{if(zone.dataset.ticket===String(ticket))zone.removeAttribute('aria-busy')}
}
function frame(src,title,thumb=false){
 const f=document.createElement('iframe')
 f.title=title;f.setAttribute('sandbox',src.kind<0?'':'allow-scripts allow-forms')
 if(thumb){f.inert=true;f.tabIndex=-1}
 f.srcdoc=src.html
 return f
}
function displayControls(){
 return '<div class="tools"><div class="switcher" aria-label="预览宽度">'+ib('desktop','桌面预览','desktop')+ib('phone','手机预览','phone')+'</div>'+ib('reload','重新加载预览','refresh')+'</div>'
}
function setSize(root,phone){
 root.querySelector('.stage').classList.toggle('phone',phone)
 for(const k of ['desktop','phone'])root.querySelector('[data-cmd="'+k+'"]').setAttribute('aria-pressed',String((k==='phone')===phone))
}
function progress(){
 return '<div class="centered"><section class="result"><div class="tick">'+icon('upload',22)+'</div><h1>正在模拟发布</h1><p>'+esc(draft.name)+' · 请保持此页打开</p><ol class="progress panel" aria-live="polite">'+['读取网页文件','准备发布版本','检查访问结果'].map(t=>'<li><i></i>'+t+'</li>').join('')+'</ol>'+btn('cancelPublish','取消发布','','quiet')+'</section></div>'
}
function runPublish(){
 if(busy||!draft||!account||!draft.agree||!validateSlug())return
 busy=true;go('publishing',true)
 const rows=[...page.querySelectorAll('li')]
 const step=n=>{
  rows.forEach((row,i)=>{row.classList.toggle('done',i<n);row.firstChild.innerHTML=i<n?icon('check'):i===n?'<div class="spinner"></div>':icon('time')})
  if(n===2&&draft.fail){timer=setTimeout(finish,540);return}
  if(n!==3)timer=setTimeout(()=>step(n+1),540)
  else timer=setTimeout(finish,240)
 }
 step(0)
}
function cancelPublish(){
 clearTimeout(timer);busy=false
 if(draft){draft.agree=false;draft.postLogin=true}
}
function finish(){
 busy=false
 const d=draft,isNew=d.target===null
 if(isNew&&d.fail){
  d.fail=false;d.agree=false;d.postLogin=true;go('review',true)
  $('#publishError').textContent='模拟检查失败，尚未创建应用。请核对文件后重试。';$('#publishError').scrollIntoView({block:'nearest'});return
 }
 const p=isNew?{name:d.name.trim(),slug:d.slug,host:d.slug+'.apps.deploypop.example',ver:0,offline:false,history:[],views:Array(7).fill(0),visits:Array(7).fill(0)}:projects[d.target]
 if(isNew)projects.push(p)
 successId=idx=isNew?projects.length-1:d.target
 rememberCurrent(p)
 p.history.unshift(d.fail?'检查未通过':isNew?'首次发布':'更新网页文件')
 p.failed=d.fail;p.updated=Date.now()
 if(!d.fail){p.ver=p.history.length;p.src=d.src;rememberCurrent(p)}
 invalidate(idx)
 destroy('success');destroy('failed')
 if(d.fail){d.postLogin=true;d.fail=d.agree=false;destroy('review');go('failed',true)}
 else{draft=null;updateTarget=null;go('success',true);destroy('review')}
}
function guest(){
 return '<div class="visitor"><div class="bar">'+btn('guestBack','返回','prev')+'<code>'+a.host+'</code><small style="flex:none">模拟访客</small></div></div>'
}
function stagePage(){
 return '<div class="studio"><header class="bar"><div class="flex">'+btn('fromPreview','返回','prev')+'<strong class="hideM">'+esc(a.name)+'</strong></div>'+displayControls()+'<div class="tools">'+(a.offline?'<small>已下线</small>':btn('update','上传新版','','btn primary'))+'</div></header><div class="stage"></div></div>'
}
const thumbs=new ResizeObserver(items=>{
 for(const item of items){
  if(!item.contentRect.width)continue
  for(const f of item.target.querySelectorAll('iframe'))f.style.transform='scale('+(item.contentRect.width/parseInt(f.style.width))+')'
 }
})
function coverFrame(src){
 const f=frame(src,'网页封面',true)
  f.style.width=(src.kind===0?480:900)+'px'
  if(src.kind===0)f.srcdoc=src.html.replace('</head>','<style>body{display:block;padding:0}main{width:100%;max-width:none;border-radius:0}header{padding-block:12px}</style></head>')
 return f
}
function hydrateThumbs(root){
 for(const el of root.querySelectorAll('[data-pic]')){
  const src=projects[+el.dataset.pic].src
  const f=coverFrame(src)
  el.prepend(f);thumbs.observe(el)
 }
}
function release(root){
 for(const el of root.querySelectorAll('[data-pic],.trialThumb,.demoPane'))thumbs.unobserve(el)
 root.remove()
}
function destroy(k){
 const root=views.get(k)
 if(root){release(root);views.delete(k)}
 positions.delete(k)
}
function invalidate(id){
 for(const k of [...views.keys()])if(k==='apps'||k.startsWith('app/'+id+'/'))destroy(k)
}
