const $=s=>document.querySelector(s),modal=$('#modal'),shell=$('#shell')
const paths={
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 circle:'M12 3a9 9 0 1 1-9 9 9 9 0 0 1 9-9M12 3v9h9',
 layers:'m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5',
 graph:'M4 19V9m5 10V4m6 15v-7m5 7V7',
 globe:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
 sliders:'M3 7h7m4 0h7M3 17h11m4 0h3M10 4h4v6h-4zm4 10h4v6h-4z',
 seek:'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0M15.5 15.5 21 21',
 next:'m9 6 6 6-6 6', prev:'m15 6-6 6 6 6',down:'m6 9 6 6 6-6', change:'m8 9 4-4 4 4m-8 6 4 4 4-4',
 more:'M4 12h.5M12 12h.5M20 12h.5',copy:'M9 9h12v12H9zM5 15H3V3h12v2',
 open:'M9 5H4v15h15v-5M13 4h7v7M20 4 10 14',upload:'M12 16V3M7 8l5-5 5 5M4 15v5h16v-5',
 view:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 moon:'M21 14A9.5 9.5 0 0 1 10 3a9 9 0 1 0 11 11',
 book:'M3 5q4-2 9 1 5-3 9-1v14q-4-2-9 1-5-3-9-1zM12 6v14',
 check:'m4 12 5 5L20 6',x:'M6 6l12 12M6 18 18 6',plus:'M12 4v16M4 12h16',
 box:'m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 menu:'M4 6h16M4 12h16M4 18h16',expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
 phone:'M6 2h12v20H6zM11 19h2',desktop:'M2 4h20v13H2zM12 17v3M8 20h8',refresh:'M21 10a9 9 0 1 0-1 7M21 4v6h-6',
 run:'m2 18 7-12 4 7 3-5 6 10z',wave:'M2 8q2 3 5 0t5 0 5 0 5 0M2 15q2 3 5 0t5 0 5 0 5 0',
 arrow:'M4 12h16m-6-6 6 6-6 6',time:'M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9m0 4v5l3 2',file:'M5 2h9l5 5v15H5zM14 2v5h5M9 12h6m-6 4h5'
}
const icon=(key,n=16)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[key]+'"/></svg>'
const btn=(cmd,t,i='',cls='btn',extra='')=>'<button class="'+cls+'" data-cmd="'+cmd+'" '+extra+'>'+(i?icon(i):'')+t+'</button>'
const ib=(cmd,t,i,cls='')=>btn(cmd,'',i,'icon '+cls,'title="'+t+'" aria-label="'+t+'"')
const projects=[
 {name:'日落跑道',host:'sunset-run.apps.deploypop.example',views:[5,10,24,16,31,19,32],visits:[4,7,14,10,19,12,16],ver:3,history:['调整配速计算方式','更新跑道插图','首次发布'],offline:false},
 {name:'海岛周末',host:'island-weekend-split-bill.vercel.app',views:[8,12,5,14,9,20,18],visits:[6,8,3,7,5,13,12],ver:2,history:['更换账单模板','增加四人结算','首次发布'],offline:false,failed:true}
]
const nav=[['overview','应用概览','grid'],['history','发布记录','layers'],['traffic','访问统计','graph'],['domains','域名','globe'],['settings','应用设置','sliders']]
let idx=0,tab='overview',metric='views',a=projects[0],toastId,phone=false,lastPage='overview'
const route=(page,id=idx)=>'#'+id+'/'+page
const href=(page,t,cl='',id=idx)=>'<a class="'+cl+'" href="'+route(page,id)+'">'+t+'</a>'
const symbol=id=>'<span class="symbol '+(id?'b':'')+'">'+icon(id?'wave':'run',15)+'</span>'
const dot='<i class="dot"></i>'
const badge=p=>'<span class="pill '+(p.offline?'':'good')+'">'+dot+(p.offline?'已下线':'运行中')+'</span>'
const status=t=>'<span class="pill bad">'+t+'</span>'
const pageHead=(t,tools='',label='')=>'<div class="pageHead"><div class="flex"><h1>'+t+'</h1>'+label+'</div><div class="tools">'+tools+'</div></div>'
const cap=(t,right='')=>'<div class="cardTitle"><h2>'+t+'</h2>'+right+'</div>'
const navItem=([k,t,i])=>'<a href="'+route(k)+'" class="nav-link" '+(k===tab?'aria-current="page"':'')+'>'+icon(i,17)+t+'</a>'
function sidebar(){
 return '<button class="veil" aria-label="收起导航" data-cmd="hide"></button><aside class="aside"><div class="brand"><img src="'+logo+'" alt="">DeployPop'+ib('hide','关闭侧栏','x','mobile')+'</div>'+
 btn('find','查找… <kbd>⌘ K</kbd>','seek','btn search')+
 '<nav aria-label="工作区">'+navItem(['apps','我的应用','box'])+'</nav><span class="navTitle">应用管理</span><nav aria-label="当前应用">'+nav.map(navItem).join('')+'</nav>'+
 '<span class="navTitle">最近打开</span>'+projects.map((p,id)=>href('overview',symbol(id)+p.name+(p.failed?'<span class="dot" style="background:var(--error)" title="最近更新失败"></span>':''),'appLink',id)).join('')+
 '<div class="railfoot">'+btn('help','使用指南','book','nav-link')+'<div class="who"><span class="avatar"></span><div>个人工作区<small>本地示例</small></div>'+ib('theme',dark()?'切换浅色':'切换深色',dark()?'sun':'moon')+'</div></div></aside>'
}
function header(){
 const label=nav.find(v=>v[0]===tab)?.[1]
 return '<header class="bar"><div class="crumb">'+ib('menu','打开导航','menu','mobile')+href('apps','我的应用','extra')+(label?'<span class="slash extra">/</span>'+btn('switch',symbol(idx)+a.name+icon('change',14),'','flex')+'<span class="slash">/</span><span>'+label+'</span>':'<span class="mobile">我的应用</span>')+'</div><div class="tools">'+ib('find','查找应用或页面','seek','mobile')+ib('theme',dark()?'浅色模式':'深色模式',dark()?'sun':'moon','mobile')+'<span class="pill hide">本地示例</span></div></header>'
}
function shot(id){
 return '<a class="thumb" href="'+route('preview',id)+'" aria-label="预览'+projects[id].name+'"><iframe tabindex="-1" title="网页封面" data-pic="'+id+'" inert sandbox="allow-scripts"></iframe><span class="zoom">'+icon('expand',15)+'</span></a>'
}
function addr(){
 return '<div class="address"><span class="mono">'+a.host+'</span>'+(!a.offline?ib('copy',idx?'复制公开链接':'复制示例地址','copy','sm'):'')+'</div>'
}
function overview(){
 const tools=(idx&&!a.offline?'<a class="btn" target="_blank" rel="noreferrer" href="https://'+a.host+'/">打开网页 '+icon('open',14)+'</a>':'')+href('preview',icon('view')+'预览','btn')+(a.offline?btn('toggle','恢复上线','','btn primary'):btn('update','上传新版','upload','btn primary'))
 const fields=[['网页地址'+(idx?'':' · 示例'),addr()],[a.offline?'保留版本':'线上版本','<span class="mono">v'+a.ver+'</span>'],['最近发布',a.ver>3?'刚刚':'今天 10:24'],['发布方式','<span class="flex">'+icon('file',15)+'文件上传</span>'],['应用类型','静态网页']]
 return pageHead(a.name,tools,badge(a))+'<section class="panel">'+cap(a.offline?'已保留的版本':'当前发布',href('domains','管理域名'+icon('next',14)))+
 '<div class="prod">'+shot(idx)+'<dl class="info">'+fields.map(([k,v],i)=>'<div class="'+(i?'':'full')+'"><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl></div>'+
 (a.offline?'<div class="notice">已模拟关闭访问，原网址和版本均保留。</div>':a.failed?'<div class="notice alert">'+icon('time')+'v'+a.history.length+' 更新失败，访客仍可使用 v'+a.ver+'。'+btn('row0','查看原因','','textLink')+'</div>':'')+'</section>'+
 '<div class="duo">'+traffic(false)+history(false)+'</div>'
}
function history(big){
 return '<section class="panel">'+cap(big?'全部版本':'最近发布',big?'<small>'+a.history.length+' 次发布</small>':href('history','查看全部'+icon('next',14)))+
 a.history.slice(0,big?100:3).map((msg,i)=>{
 const v=a.history.length-i,fail=['更换账单模板','入口文件缺失'].includes(msg)
 return btn('row'+i,'<span class="revIcon">'+icon(fail?'x':'box',16)+'</span><span><span class="mono">v'+v+'</span>'+(fail?' <span style="color:var(--error)">失败</span>':v===a.ver?'<span class="current">'+(a.offline?'保留':'当前')+'</span>':'')+'<span class="sub">'+msg+'</span></span><time>'+(v>3?'刚刚':v===3?(idx?'今天 11:10':'今天 10:24'):v===2?(a.failed?'今天 10:24':'昨天 16:02'):'12 月 24 日')+'</time>'+icon('next',14),'','revision'+(fail?' failed':''))
 }).join('')+'</section>'
}
const sum=arr=>arr.reduce((v,n)=>v+n,0)
function traffic(big){
 const data=a[metric],max=Math.ceil(Math.max(...data)/10)*10
 const points=data.map((n,i)=>[i*66+2,108-102*n/max])
 const path='M'+points.map(([x,y])=>x+','+y).join(' L')
 const dates=['12/23','12/24','12/25','12/26','12/27','12/28','今天']
 return '<section class="panel '+(big?'big':'')+'">'+cap(big?'近 7 天':'访问统计',big?'<small>按香港时间统计</small>':href('traffic','近 7 天'+icon('next',14)))+
 '<div class="metrics">'+[['views','浏览量'],['visits','访客估算']].map(([k,t])=>btn(k,'<small>'+t+'</small><b>'+sum(a[k])+'</b>','','','aria-pressed="'+(metric===k)+'"')).join('')+'</div>'+
 '<div class="plot"><svg viewBox="0 0 400 114" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--blue)" stop-opacity=".23"/><stop offset="1" stop-color="var(--blue)" stop-opacity=".01"/></linearGradient></defs>'+
 [6,40,74,108].map(y=>'<path d="M0 '+y+'h400" stroke="var(--line)" stroke-dasharray="3 3"/>').join('')+
 '<path d="'+path+'V108H2Z" fill="url(#fill)"/><path d="'+path+'" stroke="var(--blue)" stroke-linejoin="round" vector-effect="non-scaling-stroke" stroke-width="2" fill="none"/>'+
 points.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" stroke="var(--surface)" stroke-width="1.5" fill="var(--blue)"/>').join('')+'</svg><div class="x">'+dates.map(d=>'<span>'+d+'</span>').join('')+'</div><div class="hits">'+data.map((n,i)=>btn('day'+i,'','','','aria-label="'+dates[i]+' · '+n+'"')).join('')+'</div></div></section>'
}
function apps(){
 return pageHead('我的应用','<span class="capacity">2 个应用</span>')+'<div class="filters"><input type="search" id="query" aria-label="搜索应用" placeholder="搜索名称或网址"><select id="filter" aria-label="应用状态"><option>全部状态</option><option>运行中</option><option>需关注</option><option>已下线</option></select></div><div class="projects">'+projects.map((p,i)=>'<section class="panel" data-app="'+i+'">'+shot(i)+'<div class="projectMeta"><div class="flex between">'+href('overview','<h2>'+p.name+'</h2>','',i)+badge(p)+'</div><code class="secondary">'+p.host+'</code></div><div class="notice">'+(p.failed?'最近更新失败':'今天浏览 '+p.views.at(-1)+' 次')+href('overview','管理'+icon('next',14),'textLink',i)+'</div></section>').join('')+'</div><p id="none" hidden>没有符合条件的应用。</p>'
}
function preview(){
 return '<div class="preview"><header class="bar"><div class="flex">'+href(lastPage,icon('prev')+'返回','btn')+'<strong class="hide">'+a.name+'</strong></div><div class="tools"><div class="switcher">'+ib('desktop','桌面预览','desktop')+ib('phone','手机预览','phone')+'</div>'+ib('reload','重载预览','refresh')+'</div><div class="tools"><span class="secondary">本地预览</span>'+(a.offline?'<small>已下线</small>':idx?'<a class="btn primary" target="_blank" rel="noopener noreferrer" href="https://'+a.host+'/">访问原站 '+icon('open',14)+'</a>':btn('update','上传新版','','btn primary'))+'</div></header><div class="stage"><iframe sandbox="allow-scripts allow-forms" title="本地交互预览"></iframe></div></div>'
}
function body(){
 if(tab==='overview')return overview()
 if(tab==='apps')return apps()
 if(tab==='history')return pageHead('发布记录',a.offline?'':btn('update','上传新版','upload','btn primary'))+history(true)
 if(tab==='traffic')return pageHead('访问统计')+'<div class="pageBody">'+traffic(true)+'<section class="panel block"><h2>访问设备</h2><div class="devices"><i style="width:78%"></i><i style="width:22%"></i></div><div class="flex between"><span>手机和平板 · 78%</span><span>电脑 · 22%</span></div></section></div>'
 if(tab==='domains')return pageHead('域名')+'<section class="panel"><div class="block"><h2>'+(idx?'Vercel 正式网址':'默认网址 · 本地示例')+'</h2>'+addr()+'<p>'+(idx?'来自上次实际发布的分账工具。此控制台不会改变原站。':'这是保留的演示域名，仅用于展示。点预览可以直接试用计算器。')+'</p>'+href('preview','预览网页'+icon('open',14),'btn')+'</div><div class="block"><h2>独立域名</h2><p>尚未绑定。绑定后需要检查域名解析，原网址仍可保留。</p>'+btn('domain','了解绑定步骤')+'</div></section>'
 return pageHead('应用设置')+'<section class="panel"><div class="block"><h2>基本信息</h2><p>'+a.name+' · 静态网页 · v'+a.ver+'</p>'+href('history','查看发布记录','btn')+'</div><div class="block"><h2>公开访问</h2><p>在本地模拟下线和恢复。刷新后重置，不影响线上网址。</p>'+btn('toggle',a.offline?'恢复上线':'暂时下线','','btn '+(a.offline?'primary':'danger'))+'</div></section>'
}
const dark=()=>document.documentElement.dataset.theme==='dark'
const resize=new ResizeObserver(entries=>{for(const {target,contentRect} of entries){const f=target.firstElementChild; f.style.transform='scale('+contentRect.width/(f.dataset.pic==='0'?480:900)+')'}})
function draw(){
 resize.disconnect()
 document.body.classList.remove('showNav')
 if(modal.open)modal.close()
 const [id,k]=location.hash.slice(1).split('/')
 idx=id==='1'?1:0;a=projects[idx]
 tab=[...nav.map(n=>n[0]),'apps','preview'].includes(k)?k:'overview'
 if(tab!=='preview')lastPage=tab
 document.title=(tab==='apps'?'我的应用':a.name)+' · DeployPop'
 shell.innerHTML=tab==='preview'?preview():sidebar()+'<div class="area">'+header()+'<main>'+body()+'<div class="demo">本地交互原型 · 访问统计和版本记录为模拟数据</div></main></div>'
 if(tab==='preview'){$('.stage iframe').srcdoc=examples[idx];sizeFrame(phone)}
 document.querySelectorAll('[data-pic]').forEach(f=>{
   const id=Number(f.dataset.pic)
   if(!id)f.style.width='480px'
   f.srcdoc=examples[id].replace('</head>','<style>'+(id?'main{padding:20px 30px!important}':'body{display:block;padding:0}main{width:100%;max-width:none;border-radius:0}header{padding-block:12px}')+'</style></head>')
   resize.observe(f.parentElement)
 })
}
function sizeFrame(m){
 phone=m;$('.stage').classList.toggle('phone',m)
 for(const key of ['desktop','phone'])$('[data-cmd='+key+']').setAttribute('aria-pressed',String(key===(m?'phone':'desktop')))
}
function popup(t,body,actions=''){
 modal.innerHTML='<div class="subheader"><h2 id="dialogTitle">'+t+'</h2>'+ib('close','关闭','x')+'</div><div class="block">'+body+'</div>'+(actions?'<div class="dialogBtns">'+btn('close','取消')+actions+'</div>':'')
 if(!modal.open)modal.showModal()
 const focus=$('#find')||$('#modal button')
 focus?.focus()
}
function toast(t){
 const el=$('#toast');el.hidden=false;el.textContent=t;clearTimeout(toastId);toastId=setTimeout(()=>el.hidden=true,2400)
}
function search(switchOnly){
 popup(switchOnly?'切换应用':'查找应用或页面','<input type="search" placeholder="输入名称查找" id="find" aria-label="查找">'+projects.map((p,i)=>href('overview',symbol(i)+p.name+'<small>应用</small>','choice',i)).join('')+(switchOnly?'':nav.map(([k,t,i])=>href(k,icon(i)+t+'<small>'+a.name+'</small>','choice')).join(''))+'<p id="noMatch" hidden>未找到匹配项</p>')
 $('#find').oninput=e=>{
   const options=[...modal.querySelectorAll('.choice')]
   options.forEach(el=>el.hidden=!el.textContent.includes(e.target.value.trim()))
   $('#noMatch').hidden=options.some(el=>!el.hidden)
 }
 $('#find').onkeydown=e=>{if(e.key==='Enter')modal.querySelector('.choice:not([hidden])')?.click()}
}
document.addEventListener('click',async e=>{
 const link=e.target.closest('a')
 if(link){modal.close();document.body.classList.remove('showNav');if(link.hash===location.hash)draw();return}
 const b=e.target.closest('[data-cmd]');if(!b)return
 const action=b.dataset.cmd
 if(action==='theme'){
  document.documentElement.dataset.theme=dark()?'light':'dark'
  document.querySelectorAll('[data-cmd=theme]').forEach(el=>{el.innerHTML=icon(dark()?'sun':'moon');el.title=dark()?'切换浅色':'切换深色';el.setAttribute('aria-label',el.title)})
 }
 if(action==='menu'){document.body.classList.add('showNav');$('.brand .icon').focus()}
 if(action==='hide')document.body.classList.remove('showNav')
 if(action==='find'||action==='switch')search(action==='switch')
 if(action==='phone'||action==='desktop')sizeFrame(action==='phone')
 if(action==='reload')$('.stage iframe').srcdoc=examples[idx]
 if(action==='close')modal.close()
 if(action==='views'||action==='visits'){metric=action;b.closest('.panel').outerHTML=traffic(tab==='traffic');$('[data-cmd='+action+']').focus({preventScroll:true})}
 if(action==='copy'){
   const url='https://'+a.host+'/'
   try{await navigator.clipboard.writeText(url);toast(idx?'已复制公开链接':'已复制示例地址，无法公开访问')}
   catch{popup('手动复制'+(idx?'公开链接':'示例地址'),'<code class="addressInput">'+url+'</code>')}
 }
 if(action==='help')popup('使用指南','<p>从「我的应用」选择作品，进入概览后点预览。手机图标可以切换到窄屏。按 ⌘ K 或 Ctrl K 查找页面。</p><p>日落跑道使用虚构地址。海岛周末可以通过「访问原站」打开真实的分账网页。其余操作仅更改本页示例，刷新后恢复。</p>')
 if(action==='domain')popup('怎样绑定独立域名？','<p>先填写自己拥有的域名，再到域名服务商设置控制台给出的解析记录。验证通过后检查新网址，确认可打开后再分享。</p><p>此原型不会创建解析记录或变更域名。</p>')
 if(action==='toggle')popup(a.offline?'模拟恢复上线':'模拟暂时下线','<p>'+a.name+' 的地址和版本会保留。操作只影响本地演示状态。</p>',btn('apply',a.offline?'确认恢复':'确认下线','','btn '+(a.offline?'primary':'danger')))
 if(action==='apply'){a.offline=!a.offline;modal.close();location.hash=route('overview');draw();toast(a.offline?'已模拟下线':'已模拟上线')}
 if(action==='update'){
   if(a.offline){popup('当前已下线','<p>先在应用设置中恢复访问。</p>');return}
   popup('上传新版 · '+a.name,'<p>线上版本 v'+a.ver+'。使用内置文件演练一次更新，检查通过后切换版本。不会上传任何文件或替换真实网页。</p><div class="addressInput flex">'+icon('file')+' index.html <small>内置示例</small></div><p>模拟检查结果</p><select id="outcome" aria-label="检查结果"><option>检查通过</option><option>入口文件缺失</option></select>',btn('simulate','模拟更新','','btn primary'))
 }
 if(action==='simulate'){
   a.failed=!!$('#outcome').selectedIndex
   a.history.unshift(a.failed?'入口文件缺失':'更新网页文件')
   if(!a.failed)a.ver=a.history.length
   location.hash=route('overview');draw()
   toast(a.failed?'更新失败，线上版本保持不变':'已模拟切换到 v'+a.ver)
 }
 if(action.startsWith('row')){
   const i=Number(action.slice(3)),v=a.history.length-i,bad=(a.history[i]==='入口文件缺失'||a.history[i]==='更换账单模板')
   popup('发布详情 · v'+v,'<h3>'+a.history[i]+'</h3><p>'+(bad?'没有找到 index.html。请检查网页入口是否放在文件夹第一层。':a.ver===v?'此版本已通过检查。'+(a.offline?'当前公开访问已关闭。':'访客正在使用这一版。'):'此版本曾通过检查，已被后续版本替代。')+'</p><code>'+a.host+'</code>',bad&&!a.offline?btn('update','重新上传','','btn primary'):'')
 }
 if(action.startsWith('day')){
   const i=Number(action.slice(3));popup('12 月 '+(23+i)+' 日','<p>浏览量 '+a.views[i]+' 次　·　访客估算 '+a.visits[i]+' 人</p>')
 }
})
function filter(){
 const q=$('#query').value.trim().toLowerCase(),mode=$('#filter').selectedIndex
 const cards=[...document.querySelectorAll('[data-app]')]
 cards.forEach((v,i)=>{const p=projects[i];v.hidden=!(p.name+p.host).toLowerCase().includes(q)||![true,!p.offline,!!p.failed,p.offline][mode]})
 $('#none').hidden=cards.some(c=>!c.hidden)
}
document.oninput=e=>{if(['query','filter'].includes(e.target.id))filter()}
document.onkeydown=e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search(false)}
 if(e.key==='Escape'&&!modal.open)document.body.classList.remove('showNav')
}
window.onhashchange=()=>{draw();window.scrollTo(0,0)}
draw()
