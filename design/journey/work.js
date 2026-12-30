// 控制台的项目数据和临时界面状态分开保存，离开标签页即清空。
Object.assign(paths,{
 keyboard:'M3 5h18v14H3zM6 9h.5m3 0h.5m3 0h.5m3 0h.5M6 12h.5m3 0h.5m3 0h.5m3 0h.5M9 15h6',
 star:'m12 3 2.8 5.8 6.4.9-4.6 4.6 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.6 6.4-.9z',
 list:'M4 5h16M4 12h16M4 19h16',filter:'M3 6h18M6 12h12M9 18h6',
 sort:'M8 4v16m-4-4 4 4 4-4M16 20V4m-4 4 4-4 4 4',clock:'M12 7v5l3 2M3 12a9 9 0 1 0 2-6L3 8m0-5v5h5'
})
const by=(sel,root=page)=>root.querySelector(sel)
const many=(sel,root=page)=>[...root.querySelectorAll(sel)]
const failedMessage=m=>['检查未通过','入口文件缺失'].includes(m)
const more=id=>btn('moreApp','', 'more','icon','data-id="'+id+'" aria-label="应用操作" aria-haspopup="menu"')
const inputSearch=(id,ph)=>'<label class="searchBox">'+icon('seek')+'<input type="search" id="'+id+'" placeholder="'+ph+'" aria-label="'+ph+'"></label>'
const nothing=label=>'<div class="noResult" hidden role="status"><h3>没有匹配的'+label+'</h3><p>试试其他关键词，或清除当前筛选条件。</p>'+btn('resetFilters','清除筛选')+'</div>'
const localNote='<small class="muted">仅在此标签页模拟，刷新后重置。</small>'
const menu=document.createElement('div')
menu.className='actions';menu.setAttribute('role','menu');menu.hidden=true
document.body.append(menu)
let anchor
function closeActions(focus=false){
 if(!anchor)return
 anchor.setAttribute('aria-expanded','false')
 if(focus)anchor.focus({preventScroll:true})
 menu.hidden=true;anchor=null;menu.replaceChildren()
}
function openActions(el,html){
 const same=anchor===el
 closeActions()
 if(same)return
 anchor=el
 menu.innerHTML=html
 menu.hidden=false
 const r=el.getBoundingClientRect(),w=menu.offsetWidth,h=menu.offsetHeight
 menu.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px'
 menu.style.top=Math.max(8,r.bottom+h+12>innerHeight?r.top-h-5:r.bottom+5)+'px'
 el.setAttribute('aria-expanded','true')
 for(const opt of many('button,a',menu))opt.setAttribute('role','menuitem')
 by('[role=menuitem]',menu)?.focus({preventScroll:true})
}
document.addEventListener('pointerdown',e=>{
 if(anchor&&!menu.contains(e.target)&&!anchor.contains(e.target))closeActions()
})
window.addEventListener('resize',()=>closeActions())
window.addEventListener('scroll',()=>closeActions(),{passive:true})
function newMenu(b){
 openActions(b,btn('startDrop','上传网页','upload')+'<hr>'+btn('tryRun','日落跑道','run')+btn('tryTrip','海岛周末','wave'))
}
function startNew(){updateTarget=null;go('drop');scrollTo(0,0)}
function appMenu(b){
 const id=Number(b.dataset.id),p=projects[id]
 openActions(b,btn('favorite:'+id,p.favorite?'取消收藏':'收藏应用','star')+
 href('overview',icon('grid')+'应用概览','',id)+href('history',icon('layers')+'发布记录','',id)+
 href('domains',icon('globe')+'管理域名','',id)+href('settings',icon('sliders')+'应用设置','',id)+
 '<hr>'+btn('copyApp:'+id,'复制示例网址','copy')+(p.offline?'':btn('visitApp:'+id,'访客视角','open')))
}
async function copyText(value,note='已复制'){
 try{await navigator.clipboard.writeText(value);toast(note)}
 catch{popup('手动复制','<code class="addressInput">'+esc(value)+'</code>')}
}
function commandMenu(only){
 const apps=projects.map((p,i)=>href(only&&tab!=='apps'?tab:'overview',sym(p.src.kind)+'<span>'+esc(p.name)+'<small>'+esc(p.host)+'</small></span>'+(idx===i&&tab!=='apps'?icon('check'):''),'choice',i)).join('')
 const records=!only&&a?a.history.slice(0,10).map((message,i)=>href('history/'+(a.history.length-i),icon('layers')+'v'+(a.history.length-i)+' · '+esc(message)+'<small>发布记录</small>','choice')).join(''):''
 const pages=only?'':link('apps',icon('box')+'我的应用','choice')+(a?nav.map(([k,t,i])=>href(k,icon(i)+t+'<small>'+esc(a.name)+'</small>','choice')).join(''):'')
 modal.className='palette'
 popup(only?'切换应用':'查找应用或页面',inputSearch('find',only?'搜索应用…':'搜索应用、网址、栏目…')+'<div class="options">'+apps+pages+records+link('drop',icon('plus')+'发布网页','choice')+'<p hidden id="noMatch">没有匹配项，试试名称或网址。</p></div><footer><kbd>↑</kbd><kbd>↓</kbd> 选择　<kbd>↵</kbd> 打开　<kbd>Esc</kbd> 关闭</footer>')
 const q=$('#find'),items=many('.choice',modal)
 let match=items,pos=0
 function highlight(n){
  pos=match.length?(n+match.length)%match.length:0
  for(const el of items){el.classList.toggle('picked',match[pos]===el);el.setAttribute('aria-selected',String(el===match[pos]))}
  if(match[pos]){
   match[pos].id='option-'+items.indexOf(match[pos])
   q.setAttribute('aria-activedescendant',match[pos].id)
   match[pos].scrollIntoView({block:'nearest'})
  }else q.removeAttribute('aria-activedescendant')
 }
 const group=by('.options',modal)
 group.id='choices';group.setAttribute('role','listbox');group.setAttribute('aria-label',only?'应用':'搜索结果')
 q.setAttribute('role','combobox');q.setAttribute('aria-controls','choices');q.setAttribute('aria-expanded','true')
 items.forEach(el=>{el.setAttribute('role','option');el.tabIndex=-1})
 q.oninput=()=>{
  match=items.filter(el=>!(el.hidden=!el.textContent.toLowerCase().includes(q.value.trim().toLowerCase())))
  $('#noMatch').hidden=!!match.length;highlight(0)
 }
 highlight(0)
 modal.onkeydown=e=>{
  if(e.isComposing||e.target!==q)return
  if(e.key==='Enter'){e.preventDefault();match[pos]?.click()}
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();highlight(pos+(e.key==='ArrowDown'?1:-1))}
  if(e.key==='Escape'&&q.value){e.preventDefault();q.value='';q.oninput()}
 }
}
function workKey(e){
 if(e.isComposing||appRoot.hidden||modal.open)return false
 if(anchor){
  const rows=many('[role=menuitem]',menu),i=rows.indexOf(document.activeElement)
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
   e.preventDefault()
   rows[e.key==='Home'?0:e.key==='End'?rows.length-1:(i+(e.key==='ArrowUp'?-1:1)+rows.length)%rows.length].focus();return true
  }
  if(e.key==='Escape'||e.key==='Tab'){closeActions(true);return true}
 }
 if(e.metaKey||e.ctrlKey||e.altKey||e.target.closest('input,select,textarea,[contenteditable]'))return false
 if(e.key==='f'||e.key==='/'){e.preventDefault();closeActions(true);commandMenu(false);return true}
 if(e.key==='?'){e.preventDefault();shortcuts();return true}
 return false
}
function apps(){
 if(!projects.length)return pageHead('我的应用')+'<div class="panel blank"><h2>发布第一个网页</h2><p>选择电脑里的文件，或打开内置作品体验一次发布。</p>'+btn('new','开始发布','upload','btn primary lg')+'</div>'
 return pageHead('我的应用','<small id="count"></small>')+
 '<div class="filters">'+inputSearch('query','搜索名称或网址')+
 '<select id="filter" aria-label="应用状态"><option>全部状态</option><option>运行中</option><option>需关注</option><option>已下线</option><option>已收藏</option></select>'+
 btn('sortApps','最近更新','sort','btn','aria-haspopup="menu"')+
 '<div class="switcher" aria-label="展示方式">'+ib('grid','卡片视图','grid')+ib('list','列表视图','list')+'</div></div>'+
 '<div class="projects">'+projects.map((p,i)=>'<section class="panel" data-app="'+i+'">'+shot(i)+
 '<div class="projectMeta"><div class="flex between">'+href('overview',sym(p.src.kind)+'<h2>'+esc(p.name)+'</h2>','',i)+
 btn('favorite:'+i,'','star','icon sm','aria-label="收藏应用" aria-pressed="'+!!p.favorite+'"')+more(i)+'</div>'+
 '<code class="secondary">'+p.host+'</code></div><div class="notice">'+badge(p)+
 href(p.failed?'history/'+p.history.length:'history',p.failed?'上次发布失败':'v'+p.ver+' · 发布记录','textLink'+(p.failed?' errorText':''),i)+'</div></section>').join('')+'</div>'+nothing('应用')
}
function filterApps(){
 const q=by('#query')
 if(!q)return
 const f=by('#filter'),holder=by('.projects'),list=projects.view==='list',items=many('[data-app]')
 holder.classList.toggle('asList',list)
 for(const opt of ['grid','list'])by('[data-cmd='+opt+']').setAttribute('aria-pressed',String((opt==='list')===list))
 projects.query=q.value;projects.statusFilter=f.selectedIndex
 const byName=projects.order==='name'
 by('[data-cmd=sortApps]').innerHTML=icon('sort')+(byName?'按名称':'最近更新')
 const rank=items.map(el=>projects[+el.dataset.app]).sort((x,y)=>Number(!!y.favorite)-Number(!!x.favorite)||(byName?x.name.localeCompare(y.name,'zh'):(y.updated||0)-(x.updated||0)))
 for(const el of items){
  const p=projects[+el.dataset.app]
  el.style.order=rank.indexOf(p)
  el.hidden=!(p.name+p.host).toLowerCase().includes(q.value.trim().toLowerCase())||![true,!p.offline,p.failed,p.offline,p.favorite][f.selectedIndex]
  by('[data-cmd^="favorite"]',el).setAttribute('aria-pressed',String(!!p.favorite))
 }
 const n=items.filter(el=>!el.hidden).length
 by('.noResult').hidden=n>0
 by('#count').textContent=n+' / '+items.length+' 个应用'
}
function rememberCurrent(p){
 p.snapshots??=new Map()
 if(p.ver)p.snapshots.set(p.ver,p.src)
}
function versions(big=false){
 return '<section class="panel records">'+cap(big?'全部版本':'最近发布',big?'<small>'+a.history.length+' 次发布</small>':href('history','查看全部'+icon('next',14)))+
 a.history.slice(0,big?undefined:3).map((msg,i)=>{
 const v=a.history.length-i,fail=failedMessage(msg)
 return '<div class="record" data-version="'+v+'" data-state="'+(fail?'失败':v===a.ver?'当前':'历史')+'">'+href('history/'+v,'<span class="revIcon">'+icon(fail?'x':'box',16)+'</span><span><span class="mono">v'+v+'</span>'+(fail?' <span class="errorText">失败</span>':v===a.ver?'<span class="current">'+(a.offline?'保留':'当前')+'</span>':'')+'<span class="sub">'+esc(msg)+'</span></span><time>'+(i===0?'最近一次':'此前')+'</time>'+icon('next',14),'revision'+(fail?' failed':''))+(big?btn('revisionMenu:'+v,'','more','icon sm','aria-label="版本 v'+v+' 操作" aria-haspopup="menu"'):'')+'</div>'
 }).join('')+'</section>'
}
function historyPage(){
 return pageHead('发布记录',a.offline?'':btn('update','上传新版','upload','btn primary'))+
 '<div class="filters">'+inputSearch('searchVersions','搜索版本或发布说明')+'<select id="versionState" aria-label="发布状态"><option value="">全部状态</option><option>当前</option><option>失败</option><option>历史</option></select></div>'+versions(true)+nothing('版本')
}
function filterHistory(){
 const q=by('#searchVersions').value.trim().toLowerCase(),state=by('#versionState').value
 const rows=many('.record')
 for(const el of rows)el.hidden=(!!state&&el.dataset.state!==state)||!el.textContent.toLowerCase().includes(q)
 const n=rows.filter(el=>!el.hidden).length
 by('.records').hidden=!n;by('.noResult').hidden=!!n
 by('.cardTitle small').textContent=n+' / '+rows.length+' 次发布'
}
function canRestore(v){return !a.offline&&v!==a.ver&&a.snapshots?.has(v)}
function releaseDetail(v){
 const msg=a.history[a.history.length-v],failed=failedMessage(msg),live=v===a.ver
 const src=live?a.src:a.snapshots?.get(v)
 const label=failed?'检查失败':live?(a.offline?'已下线':'当前版本'):'历史版本'
 const next=failed&&!a.offline?btn('update','重新上传','upload','btn primary'):canRestore(v)?btn('rollback:'+v,'恢复此版本','clock','btn primary'):live?href('preview','预览网页','btn'):''
 const lines=['读取网页文件',failed?'检查未通过 · '+msg:'检查通过',failed?'保留上线版本':'发布已完成']
 return href('history',icon('prev')+' 所有发布记录','textLink return')+pageHead('发布详情 · v'+v,next)+
 '<section class="panel">'+cap('版本信息', '<span class="pill '+(failed?'bad':live&&!a.offline?'good':'')+'">'+label+'</span>')+
 '<div class="block"><h2>'+esc(msg)+'</h2><p>'+esc(a.name)+' · '+(failed?'本次未替换正式网页':'静态网页')+'</p>'+
 (failed?'<p class="errorText">请检查入口文件是否位于第一层，确认首页能打开后重新上传。</p>':live?address(a):'<p>'+(src?'恢复会生成一个新版本，保留发布历史。':'该示例的早期版本仅保留记录，没有可恢复文件。')+'</p>')+'</div></section>'+
 '<div class="panel logs"><details open><summary>发布日志 <small>模拟</small></summary>'+lines.map((s,i)=>'<div class="logLine">'+icon(failed&&i===1?'x':'check')+'<code>0'+(i+1)+'</code> '+esc(s)+'</div>').join('')+'</details>'+
 (src?'<details><summary>发布文件 <small>'+src.files.length+' 个</small></summary><pre>'+esc(src.files.join('\n'))+'</pre></details>':'')+'</div>'
}
function trafficPage(){
 return pageHead('访问统计','<select id="period" aria-label="统计时间"><option value="7">近 7 天</option><option value="3">近 3 天</option></select>')+
 '<div class="pageBody"><div id="chart">'+traffic(true)+'</div><section class="panel">'+cap('每日明细','<small>示例数据 · 香港时间</small>')+
 '<div id="daily">'+daily(7)+'</div></section></div>'
}
function daily(days){
 return '<div class="daily"><small>日期</small><small>浏览量</small><small>访客估算</small></div>'+a.views.map((n,i)=>i>=7-days?btn('day'+i,'<span>'+(i===6?'今天':'12 月 '+(23+i)+' 日')+'</span><span>'+n+'</span><span>'+a.visits[i]+'</span>','','daily'):'').reverse().join('')
}
function selectMetric(cmd,b){
 metric=cmd
 const big=tab==='traffic',period=big?Number(by('#period').value):7
 const chart=by('.metrics').closest('section'),holder=document.createElement('div')
 holder.innerHTML=traffic(big,period)
 chart.querySelector('.plot').replaceWith(holder.querySelector('.plot'))
 chart.querySelectorAll('.metrics button').forEach(el=>{
   el.setAttribute('aria-pressed',String(el.dataset.cmd===metric))
   by('b',el).textContent=sum(a[el.dataset.cmd].slice(-period))
 })
 if(big){by('.cardTitle h2',chart).textContent='近 '+period+' 天';by('#daily').innerHTML=daily(period)}
}
function domains(){
 const custom=a.custom
 return pageHead('域名',!custom?btn('addDomain','添加域名','plus','btn primary'):'')+
 '<section class="panel">'+cap('默认网址','<small>本地示例</small>')+'<div class="block">'+address(a)+'<p>示例地址仅供演练，无法从公网打开。</p>'+href('preview','预览网页','btn')+'</div></section>'+
 '<section class="panel logs">'+cap('独立域名',custom?'<span class="pill '+(custom.ready?'good':'')+'">'+(custom.ready?'模拟已验证':'待验证')+'</span>':'<small>未添加</small>')+
 '<div class="block">'+(!custom?'<p>练习添加自己的域名，查看解析记录与验证步骤。不会发起 DNS 请求。</p>'+btn('addDomain','体验绑定流程','globe'):
 '<div class="address"><code>'+esc(custom.name)+'</code>'+ib('copyCustom','复制独立域名','copy')+'</div><p>模拟指向当前应用 · 不会修改真实域名。</p>'+
 '<details '+(custom.ready?'':'open')+'><summary>查看模拟 DNS 记录</summary><p>CNAME　<code>'+esc(custom.name)+'</code></p><div class="address"><code>alias.deploypop.example</code>'+ib('copyTarget','复制模拟目标','copy')+'</div></details>'+
 (!custom.ready?'<label class="agree"><input type="checkbox" id="dns">按已添加记录的情况模拟</label><div role="alert" class="msg" id="dnsError"></div>':'')+
 '<div class="tools wrap">'+(!custom.ready?btn('verifyDomain','模拟验证','check','btn primary'):'')+btn('removeDomain','移除域名')+'</div>')+'</div></section>'
}
function settings(){
 return pageHead('应用设置')+'<div class="pageBody"><section class="panel">'+cap('应用名称','')+
 '<div class="block"><label class="field">显示在应用列表和导航中<input id="rename" value="'+esc(a.name)+'" maxlength="48" autocomplete="off"></label><div role="alert" class="msg" id="renameError"></div><p>修改名称后原网址仍然保留。</p></div><div class="notice">'+btn('discardName','撤销修改','','textLink','hidden')+btn('saveName','保存','','btn primary','disabled')+'</div></section>'+
 '<section class="panel">'+cap('应用信息',href('history','查看发布记录'+icon('next',14)))+'<div class="block"><small>应用标识</small><div class="address"><code>'+esc(a.slug)+'</code>'+ib('copySlug','复制应用标识','copy')+'</div></div></section>'+
 '<section class="panel caution">'+cap('公开访问',badge(a))+'<div class="block"><p>'+(a.offline?'恢复后访客可以再次打开应用。':'下线后访客将无法使用应用。网址、版本和统计记录会保留。')+'</p>'+btn('toggle',a.offline?'恢复上线':'暂时下线','','btn '+(a.offline?'primary':'danger'))+'</div></section></div>'
}
function deskBody(){
 return ({apps,overview,history:historyPage,traffic:trafficPage,domains,settings})[tab]()
}
function setupActions(root){
 if(tab==='apps'&&by('#query',root)&&!root.dataset.initialized){
   root.dataset.initialized='1'
   by('#query',root).value=projects.query||''
   by('#filter',root).selectedIndex=projects.statusFilter||0
 }
 for(const el of many('[aria-haspopup=menu]',root))el.setAttribute('aria-expanded','false')
}
function handleFields(el){
 if(['query','filter'].includes(el.id))filterApps()
 if(['searchVersions','versionState'].includes(el.id))filterHistory()
 if(el.id==='dns')by('#dnsError').textContent=''
 if(el.id==='period')selectMetric(metric)
 if(el.id==='rename'){
  const name=el.value.trim(),error=!name?'请输入应用名称。':projects.some(p=>p!==a&&p.name===name)?'已有同名应用，请换一个名称。':''
  el.setAttribute('aria-invalid',String(!!error));by('#renameError').textContent=error
  by('[data-cmd=saveName]').disabled=!!error||name===a.name
  by('[data-cmd=discardName]').hidden=el.value===a.name
 }
 if(el.id==='domainInput'){
  const name=el.value.trim().toLowerCase()
  const valid=name.length<=253&&/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(name)
  const error=!valid?'填写完整域名，如 demo.example.com，不含协议和路径。':projects.some(p=>p.custom?.name===name||p.host===name)?'此域名已关联其他应用。':''
  $('#domainError').textContent=name?error:''
  el.setAttribute('aria-invalid',String(!!name&&!!error))
  $('#modal [data-cmd=attachDomain]').disabled=!!error
 }
}
function repaint(message){
 const pos=scrollY
 destroy(current);go(current,true);scrollTo(0,pos);toast(message)
}
function workAction(command,b){
 const [cmd,number]=command.split(':'),i=Number(number)
 switch(cmd){
 case 'keys':shortcuts();break
 case 'startDrop':startNew();break
 case 'tryRun':case 'tryTrip':updateTarget=null;start(source(cmd==='tryRun'?0:1));break
 case 'grid':case 'list':projects.view=cmd;filterApps();break
 case 'sortApps':openActions(b,btn('orderRecent','最近更新',projects.order!=='name'?'check':'clock')+btn('orderName','按名称',projects.order==='name'?'check':'sort'));break
 case 'orderRecent':case 'orderName':projects.order=cmd==='orderName'?'name':'recent';filterApps();break
 case 'resetFilters':{
  const field=by('input[type=search]')
  field.value='';by('select').selectedIndex=0;handleFields(field);field.focus();break
 }
 case 'moreApp':appMenu(b);break
 case 'favorite':{
  const p=projects[i]
  p.favorite=!p.favorite
  if(tab==='apps')filterApps()
  toast(p.favorite?'已收藏，应用在列表中置顶':'已取消收藏')
  break
 }
 case 'copyApp':copyText('https://'+projects[i].host+'/','已复制示例网址');break
 case 'visitApp':guestReturn=current;go('app/'+i+'/visitor');break
 case 'copySlug':copyText(a.slug);break
 case 'copyCustom':copyText(a.custom.name);break
 case 'copyTarget':copyText('alias.deploypop.example');break
 case 'revisionMenu':openActions(b,href('history/'+i,icon('layers')+'查看详情')+(canRestore(i)?btn('rollback:'+i,'恢复此版本','clock'):'')+(i===a.ver&&!a.offline?btn('visit','访客视角','open')+btn('copy','复制示例网址','copy'):''));break
 case 'rollback':
  if(canRestore(i))popup('恢复 v'+i+'？','<p>将在相同网址发布 v'+i+' 的网页内容。当前 v'+a.ver+' 会保留在发布记录中。</p>'+localNote,btn('restore:'+i,'确认恢复','','btn primary'))
  break
 case 'restore':{
  if(!canRestore(i))break
  rememberCurrent(a)
  a.src=a.snapshots.get(i);a.history.unshift('从 v'+i+' 恢复');a.ver=a.history.length;a.failed=false;a.updated=Date.now()
  rememberCurrent(a);invalidate(idx);destroy('success');destroy('failed')
  go('app/'+idx+'/history/'+a.ver,true);toast('已恢复至 v'+i+' 的内容，生成 v'+a.ver)
  break
 }
 case 'saveName':{
  if(b.disabled)break
  a.name=by('#rename').value.trim()
  if(draft?.target===idx){draft.name=a.name;destroy('review')}
  invalidate(idx);destroy('success');destroy('failed');go(current,true);toast('应用名称已保存');break
 }
 case 'discardName':by('#rename').value=a.name;handleFields(by('#rename'));by('#rename').focus();break
 case 'addDomain':
  popup('添加独立域名','<label class="field">域名<input id="domainInput" placeholder="demo.example.com" autocomplete="off" maxlength="253" aria-describedby="domainError"></label><div class="msg" id="domainError" role="alert"></div><p>关联到 '+esc(a.name)+' 的当前版本。</p>'+localNote,btn('attachDomain','添加域名','','btn primary','disabled'))
  $('#domainInput').focus();break
 case 'attachDomain':
  if(b.disabled)break
  a.custom={name:$('#domainInput').value.trim().toLowerCase(),ready:false}
  repaint('已添加，请验证模拟记录');break
 case 'verifyDomain':
  if(!by('#dns').checked){by('#dnsError').textContent='未找到模拟记录。勾选上方选项，模拟解析生效后重试。';by('#dns').focus();break}
  a.custom.ready=true;repaint('模拟验证通过');break
 case 'removeDomain':
  popup('移除独立域名？','<p>'+esc(a.custom.name)+' 将解除关联。默认网址保持不变。</p>'+localNote,btn('detachDomain','移除','','btn danger'));break
 case 'detachDomain':delete a.custom;repaint('已移除模拟域名');break
 default:return false
 }
 return true
}
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.key!=='Enter')return
 if(e.target.id==='domainInput')$('#modal [data-cmd=attachDomain]').click()
 if(e.target.id==='rename')by('[data-cmd=saveName]').click()
})
modal.addEventListener('click',e=>{
 if(e.target!==modal)return
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
})

function shortcuts(){popup('键盘快捷键','<p>F 或 ⌘ / Ctrl + K　查找应用和栏目</p><p>↑ ↓　选择结果　　Enter　打开</p><p>Esc　清空关键词或关闭弹窗</p><p>Tab　移动焦点　　?　查看快捷键</p>')}
// 折叠侧栏、图标按钮和快捷键使用同一层提示，不遮挡点击。
const tip=document.createElement('div')
tip.className='hoverTip';tip.setAttribute('role','tooltip');tip.hidden=true
document.body.append(tip)
let tipTimer,tipTarget
function hideTip(){
 clearTimeout(tipTimer)
 tip.hidden=true;tipTarget=null
}
function queueTip(e){
 const el=e.target.closest('.area .icon,.aside .icon,.compact .aside [aria-label],.aside .appLink')
 if(!el||el===tipTarget||e.pointerType==='touch')return
 const label=el.getAttribute('aria-label')
 if(!label)return
 if(el.classList.contains('appLink')&&!document.body.classList.contains('compact')&&el.scrollWidth===el.clientWidth)return
 hideTip()
 if(el.title)el.removeAttribute('title')
 tipTarget=el
 tipTimer=setTimeout(()=>{
  if(el!==tipTarget||!el.isConnected||!el.getClientRects().length)return
  const r=el.getBoundingClientRect(),left=!!el.closest('.aside')
  tip.textContent=label;tip.hidden=false
  tip.style.left=Math.max(7,Math.min(innerWidth-tip.offsetWidth-7,left?r.right+10:r.left+(r.width-tip.offsetWidth)/2))+'px'
  tip.style.top=Math.min(innerHeight-tip.offsetHeight-7,left?r.top+(r.height-tip.offsetHeight)/2:r.bottom+7)+'px'
 },e.type==='focusin'?150:420)
}
document.addEventListener('pointerover',queueTip)
document.addEventListener('focusin',queueTip)
document.addEventListener('pointerout',e=>{if(tipTarget&&!tipTarget.contains(e.relatedTarget))hideTip()})
for(const key of ['focusout','pointerdown','keydown','scroll'])document.addEventListener(key,hideTip,true)
