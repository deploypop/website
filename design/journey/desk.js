let projectKey='',cacheKey='',guestReturn=''
function shot(id){return '<a class="thumb" data-pic="'+id+'" href="'+route('preview',id)+'" aria-label="试用'+esc(projects[id].name)+'"><span class="zoom">'+icon('expand',15)+'</span></a>'}
const shortLabels={apps:'应用',overview:'概览',history:'发布',traffic:'统计',domains:'域名',settings:'设置'}
function syncRail(){
 const btn=appRoot.querySelector('[data-cmd=collapse]')
 const expanded=!document.body.classList.contains('compact')
 btn.setAttribute('aria-expanded',String(expanded))
 btn.setAttribute('aria-controls','sideNav')
 btn.title=expanded?'折叠侧栏':'展开侧栏'
 btn.setAttribute('aria-label',btn.title)
}
function item(k,t,i){
 return '<a class="nav-link" data-nav="'+k+'" data-short="'+shortLabels[k]+'" href="'+(k==='apps'?'#apps':route(k))+'" aria-label="'+t+'">'+icon(i,17)+'<span>'+t+'</span></a>'
}
function setupDesk(){
 if(appRoot.firstChild)return
 appRoot.innerHTML=`<aside class="aside" id="sideNav" aria-label="控制台导航"><div class="flex between">${brand()}</div>
 ${btn('find','查找… <kbd>F</kbd>','seek','btn search')}
 <nav>${item('apps','我的应用','box')}</nav><div id="appMenus"><span class="navTitle">应用管理</span><nav>${nav.map(n=>item(...n)).join('')}</nav></div>
 <div id="recents"></div>
 <div class="railfoot">${link('how',icon('book')+'使用指南','nav-link')+btn('signout','退出登录','logout','nav-link')}
 <div class="who"><span class="avatar"></span><div>个人工作区<small id="user"></small></div>${theme()}</div></div></aside>
 <div class="area"><header class="bar"><div class="crumb">${ib('collapse','切换侧栏','side','deskOnly')+link('apps','我的应用','extra')}<span class="slash extra">/</span><button id="switch" data-cmd="switch" aria-haspopup="dialog" aria-label="切换应用"></button><span id="sep" class="slash">/</span><span id="pageName"></span></div>
 <div class="tools"><small class="hideM">本地体验</small>${ib('keys','键盘快捷键 (?)','keyboard','hideM')+ib('refreshPage','重新加载当前页（模拟）','refresh')+btn('new','新建'+icon('down',13),'plus','btn','aria-haspopup="menu"')}</div></header><div id="views"></div></div>`
 for(const el of appRoot.querySelectorAll('.brand,.search,.railfoot .nav-link')){
  const name=el.classList.contains('search')?'查找应用或页面':el.textContent
  el.setAttribute('aria-label',name);el.title=name
 }
 syncRail()
}
function deskState(){
 setupDesk()
 const lookup=projects.map((p,i)=>href('overview',sym(p.src.kind)+'<span>'+esc(p.name)+'</span>'+(p.failed?'<i class="dot" style="background:var(--error)" title="最近更新失败"></i>':''),'appLink',i)).join('')
 if(cacheKey!==lookup){
  $('#recents').innerHTML=lookup?'<span class="navTitle">应用</span>'+lookup:''
  cacheKey=lookup
 }
 $('#user').textContent=account;$('#user').title=account
 $('#appMenus').hidden=!projects.length
 const scope=$('#appMenus .navTitle')
 scope.textContent=a?'管理 · '+a.name:'应用管理'
 scope.title=scope.textContent
 $('#switch').title=a?'切换应用 · '+a.name:'切换应用'
 moveSelection()
 for(const el of appRoot.querySelectorAll('[data-nav]')){
   const k=el.dataset.nav
   if(k!=='apps')el.setAttribute('href',route(k))
   if(k===tab)el.setAttribute('aria-current','page')
   else el.removeAttribute('aria-current')
 }
 for(const [i,el] of appRoot.querySelectorAll('.appLink').entries()){
   el.hash=route(tab==='apps'?'overview':tab,i)
   el.setAttribute('aria-label',el.textContent)
   if(tab!=='apps'&&i===idx)el.setAttribute('aria-current','true')
   else el.removeAttribute('aria-current')
 }
 const list=tab==='apps'
 $('#switch').hidden=$('#sep').hidden=list
 if(!list){
  const label=sym(a.src.kind)+'<span>'+esc(a.name)+'</span>'+icon('change',14)
  if(label!==projectKey){$('#switch').innerHTML=label;projectKey=label}
 }
 $('#pageName').textContent=list?'工作区':nav.find(n=>n[0]===tab)[1]
}
function address(p){
 return '<div class="address"><span class="mono">'+p.host+'</span>'+(p.offline?'':ib('copy','复制示例地址','copy','sm'))+'</div>'
}
function overview(){
 const tools=href('preview',icon('view')+'预览','btn')+(a.offline?btn('toggle','恢复上线','','btn primary'):btn('update','上传新版','upload','btn primary'))+more(idx)
 const fields=[['网页地址 · 本地示例',address(a)],[a.offline?'保留版本':'线上版本','<code>v'+a.ver+'</code>'],['文件数',a.src.files.length+' 个'],['发布方式','<span class="flex">'+icon('file',15)+'文件上传</span>'],['应用类型','静态网页']]
 return pageHead(esc(a.name),tools,badge(a))+'<section class="panel">'+cap(a.offline?'已保留的版本':'当前发布',href('domains','管理域名'+icon('next',14)))+
 '<div class="prod">'+shot(idx)+'<dl class="info">'+fields.map(([k,v],i)=>'<div class="'+(i?'':'full')+'"><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')+'</dl></div>'+
 (a.offline?'<div class="notice">访问已关闭，原网址和版本已保留。</div>':a.failed?'<div class="notice alert">'+icon('time')+'v'+a.history.length+' 更新失败，访客仍可使用 v'+a.ver+'。'+href('history/'+a.history.length,'查看原因','textLink')+'</div>':'<div class="notice">'+icon('check')+'当前版本已通过模拟检查'+btn('visit','访客视角 '+icon('open',14),'','textLink')+'</div>')+'</section>'+
 '<div class="duo">'+traffic(false)+versions()+'</div>'
}
