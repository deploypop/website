// Name selection is local until an authenticated availability check or an explicit submit.
function nameField(id,session,onEdit){
 const host=el(id)
 host.append(el('domainTemplate').content.cloneNode(true))
 const input=host.querySelector('input'),note=host.querySelector('small')
 const value=()=>input.value.trim().toLowerCase()
 let serial=0,base=''
 const rand=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n
 function suggest(first){
  const words=['maple','cloud','jade','coral','mint','blue','lemon','amber','river','olive']
  const places=['bay','path','cove','hill','park','lake','trail','studio','field','port']
  const root=base||words[rand(words.length)]+'-'+places[rand(places.length)]
  const next=first&&base?base:root+'-'+(10+rand(90))
  input.value=next===input.value?root+'-'+(100+rand(900)):next
  changed()
 }
 function changed(){
  serial++
  note.className='nameResult'
  note.textContent=''
  onEdit?.()
 }
 function valid(){
  if(labelOK(value()))return true
  note.className='nameResult bad'
  note.textContent=t(...messages.invalid_label)
  input.focus()
  return false
 }
 input.oninput=changed
 input.onblur=()=>{input.value=value()}
 host.querySelector('.suggest').onclick=()=>suggest(false)
 host.querySelector('.checkName').onclick=async()=>{
  if(!valid())return
  const seq=++serial
  note.textContent=t('正在检查…','Checking…')
  try{
   const r=await post('availability',{label:value()},session())
   if(seq!==serial)return
   note.className='nameResult '+(r.available?'good':'bad')
   note.textContent=r.available?t('目前可用，提交时确认归属。','Available now. Reserved only on submit.'):t(...messages.name_taken)
  }catch(e){if(seq===serial)note.textContent=t(...(messages[e.message]||messages.unavailable))}
 }
 return {value,valid,focus:()=>input.focus(),reset(title){
  input.setAttribute('aria-label',t('子域名','Subdomain'))
  const words=(title||'').replace(/\S+@\S+|https?:\/\/\S+/gi,' ').toLowerCase().match(/[a-z][a-z0-9]*/g)||[]
  base=words.slice(0,3).join('-').slice(0,24).replace(/-$/,'')
  if(!labelOK(base))base=''
  suggest(true)
 },clear(){serial++;input.value=note.textContent=base=''}}
}
const firstName=nameField('firstChoice',()=>key,()=>{el('agree').checked=false;el('publishNow').disabled=true})
el('useRandom').onchange=()=>{
 visible('firstChoice',!el('useRandom').checked)
 el('agree').checked=false
 lock(false)
}
;(()=>{
 const desk=el('desk'),detail=el('appDetail')
 let deskSession='',email='',list=null,tab='all',item=null,archive=null,link='',epoch=0,deskLink='',tracking
 let pending=false
 const names=nameField('deskChoice',()=>deskSession)
 const ui=(tag,text,cls)=>{
  const e=document.createElement(tag)
  if(text!=null)e.textContent=text
  if(cls)e.className=cls
  return e
 }
 const statusLabels={
  offline:['已下线','Offline'],pausing:['正在下线','Taking offline'],resuming:['正在恢复','Resuming'],
  pause_failed:['下线未完成','Pause incomplete'],resume_failed:['恢复失败','Resume failed'],
  running:['运行中','Running'],unpublished:['未上线','Not live'],unknown:['待核对','Unknown'],
  stopped:['已停止','Stopped'],sleeping:['休眠中','Sleeping'],unhealthy:['运行异常','Unhealthy'],
  verified:['已验收','Verified'],expired:['已过期','Expired'],cancelled:['已取消','Cancelled'],
  failed:['发布失败','Failed'],waiting_upload:['待上传','Awaiting upload']
 }
 const label=code=>t(...(statusLabels[code]||messages[code]||statusLabels.unknown))
 const title=a=>a.title||a.name
 const address=a=>a.label?publicHost(a.id,a.label):a.current?.url
 const short=a=>a.label?a.label+'.apps.deploypop.com':a.current?a.id.slice(0,8)+'…'+a.id.slice(-4)+'.apps.deploypop.com':t('等待首次上线','Awaiting first release')
 const closed=a=>a.availability&&a.availability!=='online'
 const changing=mode=>mode==='pausing'||mode==='resuming'
 const problem=a=>['pause_failed','resume_failed'].includes(a.state)||a.unavailable||['failed','expired','cancelled'].includes(a.latest?.status)||['unhealthy','stopped','unknown'].includes(a.state)
 const mainText=(text,bad=false)=>{
  const line=el(detail.open?'appMessage':'deskMessage')
  line.textContent=text
  line.className=bad?'bad':''
  if(text&&detail.open)line.scrollIntoView({block:'nearest'})
 }
 const call=(op,body,extra)=>post(op,body,deskSession,extra)
 function hideShare(){
  agentControls('liveAgent')
  link=''
  el('appManual').value=''
  visible('appManual',false)
  visible('appShare',false)
  el('appQR').width=0
 }
 function clearItem(){
  clearTimeout(tracking)
  resetDelete()
  visible('deleteArea',false)
  hideShare()
  names.clear()
  item=archive=null
  el('customHost').value=''
  el('domainVisit').removeAttribute('href')
  for(const id of ['domainName','domainStatus','dnsRecords'])el(id).replaceChildren()
  agentControls('editAgent')
  renderRepair('editRepair',null)
  delete el('appTraffic').dataset.metric
  delete el('appTraffic').dataset.day
  for(const id of ['appName','appMeta','heldAddress','accessHint','trafficData','trafficStatus','revisions','boundDomain','editSummary','editFiles','editWarnings','updateTarget','appMessage'])el(id).replaceChildren()
  el('appOpen').removeAttribute('href')
  el('appOpen').querySelector('span').textContent=''
  el('editAgree').checked=false
  for(const id of ['editFile','editDir'])el(id).value=''
  for(const id of ['editReview','appUpdate','resumeUpdate','appLive','appHistory'])visible(id,false)
 }
 function clearDesk(showAuth=true){
  epoch++
  deskLink=''
  el('deskEmail').readOnly=false
  el('linkOptions').open=false
  visible('deskLink',false)
  visible('deskProviders',hasPublishService)
  if(detail.open)detail.close()
  clearItem()
  if(deskSession)call('close',{}).catch(()=>{})
  deskSession=email=''
  list=null
  tab='all'
  for(const id of ['deskIdentity','deskRows','deskQuota','deskFoot','deskMessage'])el(id).replaceChildren()
  for(const id of ['deskEmail','deskCode','deskFind'])el(id).value=''
  for(const id of ['deskList','deskExit','deskCodeForm'])visible(id,false)
  visible('deskOpening',false)
  visible('deskAuth',showAuth)
  visible('deskEmailForm',true)
  wait(false)
 }
 function wait(value){
  pending=value
  for(const b of desk.querySelectorAll('button,input'))if(!b.matches('#deskClose,#deskExit,#deskHome'))b.disabled=value
  for(const b of detail.querySelectorAll('button,input'))b.disabled=value
  syncDelete()
  el('editSubmit').disabled=value||!archive||!el('editAgree').checked
  desk.setAttribute('aria-busy',String(value))
 }
 function alertError(e){
  if(['unauthorized','expired'].includes(e.message)&&email){
   signedIn('')
   clearDesk()
   mainText(t(...messages.expired),true)
   return
  }
  if(e.message==='expired')clearDesk()
  mainText(e.message==='conflict'?t('应用状态已变化或正在发布，请刷新后再试。','The app changed or a publish is in progress. Refresh and try again.'):
   t(...(Object.hasOwn(messages,e.message)?messages[e.message]:messages.unavailable)),true)
 }
 async function run(task){
  if(pending)return
  const n=epoch
  wait(true)
  mainText('')
  try{await task(()=>n===epoch)}
  catch(e){if(n===epoch)alertError(e)}
  finally{if(n===epoch)wait(false)}
 }
 function closeDesk(){clearDesk(false);desk.close()}
 el('deskClose').onclick=el('deskHome').onclick=closeDesk
 desk.oncancel=e=>{e.preventDefault();closeDesk()}
 detail.oncancel=e=>{e.preventDefault();if(!pending)back()}
 window.addEventListener('pagehide',closeDesk)
 el('deskChange').onclick=el('deskLink').querySelector('button').onclick=()=>{
  clearDesk()
  el('deskEmail').focus()
 }
 el('deskExit').onclick=()=>{
  if(pending)return
  clearDesk()
  if(account&&!submitted){forget();stage('signIn')}
  run(async alive=>{
   await logout()
   if(alive())setTimeout(()=>{if(alive())el('deskEmail').focus()},0)
  })
 }
 async function openAccount(r,alive){
  if(!alive())return
  if(r.session)deskSession=r.session
  email=r.email
  signedIn(email)
  deskLink=''
  visible('deskLink',false)
  visible('deskExit',true)
  visible('deskAuth',false)
  visible('deskList',true)
  el('deskIdentity').textContent=email
  await refresh(alive)
 }
 function social(name,box,button){
  run(async alive=>{
   const a=await authorize(name,box,button,alive)
   if(!alive())return
   if(!a.link)return openAccount(a,alive)
   clearDesk()
   deskLink=a.link
   el('deskEmail').value=a.email||''
   el('deskEmail').readOnly=!!a.email
   visible('deskProviders',false)
   visible('deskLink',true)
   el('deskLink').querySelector('span').textContent=linkPrompt(name)
   el('deskEmail').focus()
  })
 }
 providerButtons('deskProviders',social)
 providerButtons('linkProviders',social)
 function restoreDesk(){
  run(async alive=>{
   visible('deskUnavailable',false)
   visible('deskLoading',true)
   let restored
   try{restored=await resume('manage',alive)}
   catch{
    if(!alive())return
    visible('deskLoading',false)
    visible('deskUnavailable',true)
    setTimeout(()=>{if(alive()&&!pending)el('deskRetry').focus()},0)
    return
   }
   if(!alive())return
   visible('deskOpening',false)
   if(restored)return openAccount(restored,alive)
   visible('deskAuth',true)
   setTimeout(()=>{if(alive()&&!pending)el('deskEmail').focus()},0)
  })
 }
 el('deskRetry').onclick=restoreDesk
 el('myApps').onclick=()=>{
  if(desk.open||busy||submitted&&phase!=='shared')return
  visible('deskAuth',!hasPublishService)
  visible('deskOpening',hasPublishService)
  if(hasPublishService)restoreDesk()
  else{
   visible('deskEmailForm',false)
   mainText(t('离线版不能登录，请打开正式官网。','Sign-in requires the live website.'))
  }
  desk.showModal()
  desk.scrollTop=0
 }
 el('deskEmailForm').onsubmit=e=>{
  e.preventDefault()
  run(async alive=>{
   const r=await call('start',{email:el('deskEmail').value.trim(),purpose:'manage',link:deskLink})
   if(!alive()){post('close',{},r.session).catch(()=>{});return}
   deskSession=r.session
   visible('deskEmailForm',false)
   visible('deskProviders',false)
   visible('deskCodeForm',true)
   setTimeout(()=>{if(alive())el('deskCode').focus()},0)
  })
 }
 el('deskResend').onclick=()=>run(async alive=>{
  await call('resend',{})
  if(alive())mainText(t(...messages.sent))
 })
 el('deskCodeForm').onsubmit=e=>{
  e.preventDefault()
  run(async alive=>{
   const code=el('deskCode').value
   el('deskCode').value=''
   const r=await call('login',{code,remember:true})
   await openAccount(r,alive)
  })
 }
 el('deskNew').onclick=()=>{
  closeDesk()
  if(chosen)reset()
  el('drop').scrollIntoView({block:'center'})
  el('pickFile').focus({preventScroll:true})
 }
 async function refresh(alive){
  mainText(t('正在核对应用和版本…','Checking apps and versions…'))
  const data=await call('apps',{})
  if(!alive())return
  list=data
  draw()
  mainText('')
 }
 el('deskReload').onclick=()=>run(refresh)
 el('deskFind').oninput=draw
 for(const b of el('deskTabs').children)b.onclick=()=>{tab=b.dataset.tab;draw()}
 function badge(a){
  const code=!a.current&&a.latest?.status==='failed'?'failed':a.state
  const mark=ui('span',a.active?t('发布中','Publishing'):label(code),'stateTag')
  mark.dataset.kind=a.active?'working':code
  return mark
 }
 function draw(){
  el('deskFind').placeholder=t('搜索应用或地址','Find an app or URL')
  if(!list)return
  const q=list.quota,quota=el('deskQuota')
  quota.replaceChildren()
  if(q)for(const [name,used,limit] of [[t('应用','Apps'),q.apps,q.app_limit],[t('静态网页','Static sites'),q.static,q.static_limit],[t('后端应用','Backends'),q.backend,q.backend_limit]]){
   const stat=ui('div',name)
   stat.append(ui('b',used+' / '+limit))
   const meter=ui('meter')
   meter.max=limit;meter.value=used
   meter.setAttribute('aria-label',name)
   stat.append(meter);quota.append(stat)
  }
  const query=el('deskFind').value.trim().toLowerCase()
  const rows=el('deskRows')
  rows.replaceChildren()
  for(const b of el('deskTabs').children)b.setAttribute('aria-pressed',String(tab===b.dataset.tab))
  const matches=list.apps.filter(a=>(tab==='all'||(tab==='online'?a.state==='running':problem(a)))&&
   [a.name,a.title,a.id,address(a)].some(x=>x?.toLowerCase().includes(query)))
  for(const a of matches){
   const row=ui('div',null,'appRow')
   const name=ui('button',null,'appRowName')
   const tile=ui('i',Array.from(title(a))[0].toUpperCase())
   tile.dataset.color=parseInt(a.id.slice(0,4),16)%5
   const text=ui('span')
   text.append(ui('b',title(a)),ui('small',short(a)))
   name.append(tile,text)
   name.onclick=()=>openItem(a)
   const state=ui('div',null,'rowState')
   state.append(badge(a))
   if(a.current&&a.todayViews!=null)state.append(ui('small',t('今日浏览 '+number(a.todayViews),number(a.todayViews)+(a.todayViews===1?' view today':' views today'))))
   if(a.current&&a.latest?.status==='failed')state.append(ui('small',t('最近更新失败','Update failed'),'bad'))
   const v=ui('span',a.current?'v'+a.current.version:'—','rowVersion')
   const actions=ui('div',null,'rowButtons')
   if(a.current&&!closed(a)){
    const open=ui('a',t('打开 ↗','Open ↗'))
    open.target='_blank';open.rel='noopener noreferrer';open.href=a.current.url
    actions.append(open)
   }
   const manage=ui('button',t('管理','Manage'))
   manage.onclick=name.onclick
   actions.append(manage)
   row.append(name,state,v,actions)
   rows.append(row)
  }
  if(!matches.length)rows.append(ui('p',list.apps.length?t('没有匹配的应用。','No matching apps.'):t('还没有应用。发布第一个网页后，可以在这里找回链接。','Publish your first site to see it here.'),'emptyRows'))
  el('deskFoot').textContent=t('显示 '+matches.length+' 个应用 · 状态取自最近一次运行检查。',matches.length+' shown · Status reflects the last runtime check.')
 }
 document.addEventListener('poplocale',draw)
 function back(){
  if(pending)return
  detail.close()
  clearItem()
  draw()
 }
 el('appBack').onclick=el('appClose').onclick=back
 function openItem(a){
  clearItem()
  detail.showModal()
  detail.scrollTop=0
  el('appName').textContent=title(a)
  run(alive=>loadItem(a.id,alive))
 }
 async function loadItem(id,alive){
  const data=await call('detail',{id})
  if(!alive())return
  item=data
  const index=list.apps.findIndex(x=>x.id===id)
  if(index!==-1)list.apps[index]=data
  draw()
  renderItem()
 }
 const number=n=>n.toLocaleString(en?'en':'zh-CN')
 function renderTraffic(data){
  const panel=el('trafficData')
  panel.replaceChildren()
  el('trafficStatus').textContent=''
  if(!data){
   panel.append(ui('p',t('暂时读不到访问数据，请稍后刷新。','Traffic data is unavailable. Try refreshing later.')))
   return
  }
  const {days,total,since}=data,today=days[6]
  const metrics=ui('div',null,'trafficMetrics')
  for(const [key,n] of [[t('今日浏览','Views today'),today.views],[t('今日访客（估算）','Est. visitors today'),today.visitors],[t('累计浏览','Total views'),total]]){
   const cell=ui('div')
   cell.append(ui('small',key),ui('strong',number(n)))
   metrics.append(cell)
  }
  const heading=ui('div',null,'trafficLine')
  const toggle=ui('div',null,'trafficToggle')
  const chart=ui('div',null,'trafficChart')
  heading.append(ui('b',t('近 7 天','Last 7 days')),toggle)
  const devices=ui('div',null,'trafficDevices')
  const selection=el('appTraffic').dataset
  const hint=ui('small',t('点选日期查看当天数据','Select a day for details'),'trafficHint')
  devices.setAttribute('aria-live','polite')
  function breakdown(){
   const selected=days.find(d=>d.day===selection.day&&d.day>=since)
   if(!selected)delete selection.day
   for(const b of chart.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.day===selection.day))
   devices.replaceChildren()
   const scope=selected?[selected]:days
   const views=scope.reduce((sum,d)=>sum+d.views,0)
   if(selected){
    const line=ui('div',null,'trafficLine')
    const reset=ui('button',t('查看近 7 天','Show all 7 days'),'trafficReset')
    reset.onclick=()=>{
     const prev=chart.querySelector('[aria-pressed=true]')
     delete selection.day
     breakdown()
     prev?.focus({preventScroll:true})
    }
    line.append(ui('b',selected.day),reset)
    devices.append(line,ui('div',t('浏览 '+number(views)+' 次 · 估算访客 '+number(selected.visitors)+' 人',
     'Views '+number(views)+' · Est. visitors '+number(selected.visitors)),'trafficSummary'))
   }else if(views)devices.append(ui('b',t('近 7 天浏览设备','Views by device · last 7 days')))
   if(!views){
    if(!selected)devices.append(ui('p',t('近 7 天还没有浏览记录。分享网页后，可以回来刷新查看。','No views in the last 7 days. Share your site and check back here.')))
    return
   }
   const strip=ui('div',null,'trafficStrip'),legend=ui('div',null,'trafficLegend')
   for(const [key,name] of [['mobile',t('手机和平板','Mobile & tablet')],['desktop',t('电脑','Desktop')],['other',t('其他','Other')]]){
    const n=scope.reduce((v,d)=>v+d[key],0)
    const segment=ui('i',null,key)
    segment.style.flexGrow=String(n)
    strip.append(segment)
    const label=ui('span')
    label.append(ui('i',null,key),name+' '+number(n))
    legend.append(label)
   }
   devices.append(strip,legend)
  }
  function trend(key){
   for(const b of toggle.children)b.setAttribute('aria-pressed',String(b.dataset.key===key))
   chart.replaceChildren()
   const max=Math.max(1,...days.map(d=>d[key]))
   for(const d of days){
    const value=d.day<since?'—':number(d[key])
    const column=ui(d.day<since?'div':'button')
    if(d.day>=since){
     column.dataset.day=d.day
     column.setAttribute('aria-label',d.day+' · '+(key==='views'?t('浏览量','Views'):t('访客估算','Est. visitors'))+' '+value)
     column.onclick=()=>{
      if(selection.day===d.day)delete selection.day
      else selection.day=d.day
      breakdown()
     }
    }
    const bar=ui('i')
    bar.style.height=(d[key]?Math.max(3,Math.round(d[key]/max*74)):0)+'px'
    column.append(ui('b',value),bar,ui('small',d===today?t('今天','Today'):d.day.slice(5).replace('-','/')))
    column.title=d.day+' · '+value
    chart.append(column)
   }
   breakdown()
  }
  for(const [key,name] of [['views',t('浏览量','Views')],['visitors',t('访客估算','Est. visitors')]]){
   const b=ui('button',name)
   b.dataset.key=key
   b.onclick=()=>{el('appTraffic').dataset.metric=key;trend(key)}
   toggle.append(b)
  }
  trend(el('appTraffic').dataset.metric||'views')
  panel.append(metrics,heading,chart,hint,devices)
  const info=ui('details')
  info.append(ui('summary',t('香港时间 · 自 '+since+' 起统计','Hong Kong time · Tracking since '+since)),
   ui('p',t('仅统计到达网关并成功返回 HTML 的浏览器打开请求，刷新会再计一次。原网址和自选网址合并，更新版本后继续累计。平台检查、预加载和页内操作不计入。部分浏览器可能漏记。','Browser page loads that reach the gateway and return HTML count, including reloads. Both addresses and all versions share totals. Platform checks, preloads and in-page actions are excluded. Some browsers may be missed.')),
   ui('p',t('访客按当天的网络地址和浏览器信息估算。共用网络可能少算，换网络或网关重启可能多算。横线表示当天尚未开始统计。','Daily visitors are estimated from network and browser information. Shared networks may undercount, while network changes or gateway restarts may overcount. A dash marks days before tracking started.')))
  panel.append(info)
 }
 el('trafficRefresh').onclick=()=>run(async alive=>{
  const a=item
  el('trafficStatus').textContent=t('正在刷新…','Refreshing…')
  let traffic
  try{traffic=(await call('analytics',{id:a.id})).traffic}
  finally{if(alive())el('trafficStatus').textContent=''}
  if(!alive()||a!==item)return
  if(!traffic&&a.traffic){
   el('trafficStatus').textContent=t('刷新失败，仍显示上次读取的数据。','Refresh failed. Showing the previous figures.')
   return
  }
  a.traffic=traffic
  if(traffic)a.todayViews=traffic.days[6].views
  renderTraffic(traffic)
  if(traffic)el('trafficStatus').textContent=t('已刷新','Refreshed')
  draw()
 })
 function dnsRow(type,name,value){
  const box=ui('div',null,'dnsRecord')
  box.append(ui('b',type))
  for(const [label,v] of [[t('主机名','Name'),name],[t('记录值','Value'),value]]){
   const row=ui('div'),copy=ui('button',t('复制','Copy'))
   copy.setAttribute('aria-label',t('复制','Copy ')+type+' '+label)
   copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(v);copy.textContent=t('已复制','Copied')}
    catch{copy.textContent=t('请手动复制','Select to copy')}
   }
   row.append(ui('small',label),ui('code',v),copy)
   box.append(row)
  }
  return box
 }
 function renderDomain(){
  const d=item.domain,host=d?.hostname,status=el('domainStatus')
  visible('domainForm',!!d&&!host)
  visible('domainButtons',!!host)
  visible('domainInfo',!!host)
  visible('domainVisit',!!d?.active&&!closed(item))
  el('domainVisit').removeAttribute('href')
  el('domainName').textContent=host||''
  const records=el('dnsRecords')
  records.replaceChildren()
  status.className=''
  status.textContent=d?'':t('暂时无法读取绑定，请重新打开详情。','Reopen this app to reload its domain.')
  if(!host)return
  if(d.active&&!closed(item))el('domainVisit').href='https://'+host+'/'
  el('dnsDetails').open=!d.active
  records.append(dnsRow('TXT','_deploypop.'+host,d.challenge),dnsRow('A',host,d.address))
  const alt=ui('details')
  alt.append(ui('summary',t('子域名也可用 CNAME 代替 A，两者选一','For subdomains you can replace A with CNAME')),dnsRow('CNAME',host,d.target))
  records.append(alt)
  const errors={
   txt:t('未找到匹配的 TXT 记录。请核对主机名和记录值，稍后再验证。','No matching TXT record yet. Check its name and value, then retry.'),
   address:t('域名未完全指向这里。请检查 A、AAAA 或 CNAME 记录并关闭代理。','Check A, AAAA or CNAME records. All addresses must point here. Turn off proxying.'),
   dns:t('暂时无法查询 DNS，请稍后再试。','DNS lookup unavailable. Try again later.'),
   expired:t('验证已过期。请检查两条记录并重新验证。','Verification expired. Check both records and verify again.')
  }
  status.className=d.problem?'bad':''
  const live=closed(item)?t('应用下线期间无法访问。','The site is unavailable while offline.'):
   t('首次访问会申请 HTTPS 证书，可能需要稍等。分享前请先打开网站确认。','HTTPS setup starts on the first visit and may take a moment. Open the site before sharing.')
  status.textContent=(d.active?t('DNS 已验证。','DNS verified. ')+live+' ':'')+(errors[d.problem]||(!d.active?t('等待 DNS 验证。','Waiting for DNS verification.'):''))
 }
 function changeDomain(action){
  if(!item||pending)return
  const d=item.domain,id=item.id
  const hostname=action==='add'?el('customHost').value.trim().toLowerCase().replace(/\.$/,''):d.hostname
  if(action==='remove'&&!confirm(t('解除 '+hostname+' 的绑定？该域名将停止访问此应用。','Disconnect '+hostname+'? It will stop serving this app.')))return
  run(async alive=>{
   const line=el('domainStatus')
   line.className=''
   line.textContent=action==='verify'?t('正在检查 DNS…','Checking DNS…'):t('正在保存…','Saving…')
   try{
    const result=await call('domain',{id,action,hostname,challenge:d.challenge},{'X-Pop-Domain':'confirm'})
    if(!alive())return
    item.domain=result
    el('customHost').value=''
    renderDomain()
    if(action==='remove')line.textContent=t('已解绑。请到域名服务商移除对应的 DNS 记录。','Disconnected. Remove the corresponding DNS records at your provider.')
   }catch(e){
    if(!alive())return
    if(['unauthorized','expired'].includes(e.message))throw e
    line.className='bad'
    line.textContent=e.message==='invalid_input'?t('请输入自己的完整域名，不含 https://、端口或路径。国际化域名请填 Punycode。','Enter your own domain without https://, port or path. Use Punycode for international names.'):
     e.message==='conflict'?t('绑定已变化或域名已被使用。请重新打开详情核对。','The binding changed or the domain is in use. Reopen the app to check.'):
     t('暂时无法确认结果，请重新打开详情。','Reopen the app to check the result.')
   }
   line.scrollIntoView({block:'nearest'})
  })
 }
 el('domainForm').onsubmit=e=>{e.preventDefault();changeDomain('add')}
 el('domainVerify').onclick=()=>changeDomain('verify')
 el('domainRemove').onclick=()=>changeDomain('remove')
 function renderItem(){
  hideShare()
  const a=item,r=a.current
  el('appName').textContent=title(a)
  el('appMeta').replaceChildren(badge(a))
  if(r)el('appMeta').append(ui('span','v'+r.version+' · '+({static:t('静态网页','Static site'),node:'Node.js',vite:'Vite',go:'Go'})[r.type]))
  if(a.observed)el('appMeta').append(ui('small',t('检查于 ','Checked ')+new Date(a.observed).toLocaleString(en?'en':'zh-CN')))
  visible('appLive',!!r)
  if(r){
   renderDomain()
   renderTraffic(a.traffic)
   const off=closed(a),busy=changing(a.availability)
   visible('appOpen',!off)
   if(off)el('appOpen').removeAttribute('href')
   else el('appOpen').href=r.url
   visible('heldAddress',!!off)
   el('heldAddress').textContent=off?address(a):''
   visible('accessBox',!!a.access||busy)
   const button=el('accessAction')
   button.dataset.action=a.access?.action||'refresh'
   button.textContent=busy?t('刷新状态','Refresh status'):
    a.state==='pause_failed'?t('重试下线','Retry pause'):
    a.state==='resume_failed'?t('重试恢复','Retry resume'):
    off?t('恢复上线','Resume app'):t('暂时下线','Take offline')
   el('accessHint').textContent=busy?t('已关闭公开访问。可以稍后回来查看结果。','Public access is closed. You can come back later.'):
    a.state==='pause_failed'?t('已关闭公开访问，暂未确认服务停止。请重试下线。','Public access is closed. Retry to finish stopping the app.'):
    a.state==='resume_failed'?t('恢复检查未通过，仍未开放访问。可以重试。','Checks failed. Public access remains closed. You can retry.'):
    off?t('地址、版本和数据已保留，仍占名额。恢复检查通过后，原链接即可访问。','URLs, version and data are saved. The app still uses a slot. Links reopen after checks pass.'):
    t('下线后所有链接暂停访问，保留版本和数据，仍占名额。','Taking the app offline closes all links and keeps its version, data and slot.')
   el('appOpen').querySelector('span').textContent=r.url
   visible('appActions',!off&&!a.active)
   visible('appEdit',!off&&r.type==='static'&&!a.active)
   visible('domainBox',!off&&!a.label&&!a.active)
   visible('domainSettings',!off&&(!!a.label||!a.active))
   visible('boundDomain',!!a.label)
   if(a.label)el('boundDomain').textContent=address(a)+' · '+t('原链接仍有效。检查通过后可分享新地址。','The original URL still works. Check the named URL before sharing.')
   else names.reset(/^Web-[a-f0-9]{8}$/.test(title(a))?'':title(a))
  }
  resetDelete()
  visible('deleteArea',!changing(a.availability))
  visible('deleteStart',!!a.deletion)
  visible('deleteBusy',!a.deletion)
  visible('appHistory',true)
  const rows=el('revisions')
  rows.replaceChildren()
  for(const v of a.history){
   const row=ui('div')
   row.append(ui('b','v'+v.version),ui('span',label(v.status)))
   if(v.from)row.append(ui('small',t('恢复自 v','From v')+v.from))
   if(v.current)row.append(ui('strong',t('当前版本','Current')))
   rows.append(row)
  }
  if(!a.history.length)rows.append(ui('p',t('还没有发布记录。','No releases yet.')))
 }
 el('accessAction').onclick=()=>{
  if(!item||pending)return
  const {id,access}=item
  if(!access)return run(alive=>loadItem(id,alive))
  if(access.action==='pause'&&!confirm(t('暂时下线「'+title(item)+'」？所有公开链接将暂停访问。版本、数据和名额会保留。','Take “'+title(item)+'” offline? All public links will stop working. The version, data and slot will be kept.')))return
  run(async alive=>{
   hideShare()
   resetDelete()
   for(const part of ['appUpdate','resumeUpdate','editReview'])visible(part,false)
   archive=null
   let status
   try{
    status=await call('access',{id,...access},{'X-Pop-Access':'confirm'})
    if(!alive())return
    if(changing(status.availability)){
     item={...item,state:status.availability,availability:status.availability,observed:null,access:null,deletion:null}
     renderItem()
     for(let n=0;n<10&&changing(status.availability);n++){
      await new Promise(resolve=>setTimeout(resolve,1000))
      if(!alive())return
      status=await call('accessStatus',{id})
     }
    }
   }catch(e){
    if(alive()&&!['expired','unauthorized'].includes(e.message))await loadItem(id,alive)
    throw e
   }
   if(alive())await loadItem(id,alive)
  })
 }
 function resetDelete(){
  visible('deletePanel',false)
  el('deleteStart').setAttribute('aria-expanded','false')
  el('deleteText').value=''
  el('deleteData').checked=false
  for(const id of ['deleteName','deleteAddress','deleteStatus'])el(id).textContent=''
  el('deleteConfirm').disabled=true
 }
 function syncDelete(){
  el('deleteConfirm').disabled=pending||!item?.deletion||el('deletePanel').hidden||
   el('deleteText').value.trim()!==t('删除','DELETE')||item.deletion.data&&!el('deleteData').checked
 }
 el('deleteText').oninput=el('deleteData').onchange=syncDelete
 el('deleteCancel').onclick=()=>{resetDelete();el('deleteStart').focus()}
 el('deleteStart').onclick=()=>{
  if(!item?.deletion||pending)return
  if(!el('deletePanel').hidden)return resetDelete()
  resetDelete()
  el('deleteName').textContent=title(item)
  el('deleteAddress').textContent=address(item)||item.id
  visible('deleteWarning',item.deletion.data)
  visible('deletePanel',true)
  el('deleteStart').setAttribute('aria-expanded','true')
  el('deletePanel').scrollIntoView({block:'nearest'})
  el(item.deletion.data?'deleteData':'deleteText').focus({preventScroll:true})
 }
 el('deleteConfirm').onclick=()=>{
  syncDelete()
  if(el('deleteConfirm').disabled)return
  const a=item
  run(async alive=>{
   const status=el('deleteStatus')
   status.textContent=t('正在删除…','Deleting…')
   let result
   try{
    result=await call('remove',{id:a.id,...a.deletion},{'X-Pop-Delete':'confirm'})
    if(result.id!==a.id)throw Error('mismatch')
   }catch(e){
    if(!alive())return
    if(['expired','unauthorized'].includes(e.message))throw e
    status.textContent=e.message==='conflict'?t('应用状态已变化，请重新打开详情后再确认。','This app changed. Reopen its details and review again.'):
     t('未能确认删除结果，请刷新应用列表核对。','Could not confirm deletion. Refresh My apps to check.')
    return
   }
   if(!alive())return
   list.apps=list.apps.filter(x=>x.id!==a.id)
   list.quota=result.quota
   detail.close()
   clearItem()
   draw()
   mainText(t('已删除「'+title(a)+'」，名额已释放。','Deleted “'+title(a)+'”. Your slot is free.'))
   el('deskMessage').scrollIntoView({block:'nearest'})
  })
 }
 el('bindDomain').onclick=()=>{
  if(!names.valid())return
  const name=names.value(),id=item.id
  if(!confirm(t('为「'+title(item)+'」绑定 '+name+'.apps.deploypop.com？确认后不能更换。','Bind '+name+'.apps.deploypop.com to '+title(item)+' permanently?')))return
  run(async alive=>{
   await call('claim',{id,label:name},{'X-Pop-Bind':'yes'})
   if(!alive())return
   await loadItem(id,alive)
   if(alive())mainText(t('已绑定。正在准备公开地址，请点击检查并分享。','Bound. Check before sharing the new address.'))
  })
 }
 async function review(alive){
  hideShare()
  const a=item
  mainText(t(...messages.inspecting))
  const r=await call('review',{id:a.id,previous:a.current.release})
  if(!alive())return
  const audit=r.audit
  if(r.state!=='inspected'||r.url!==address(a)||!validLiveURL(r.url))fail('mismatch')
  if(audit?.status!=='pass'||!Array.isArray(audit.issues)||audit.issues.length||
    audit.views?.length!==2||![390,1440].every(w=>audit.views.some(v=>v.width===w&&v.status==='pass'))){
   agentControls('liveAgent',audit?.issues,true)
   const issue=audit?.issues?.find(v=>v.code!=='unavailable')
   mainText(t('未通过检查，请稍后复查。','Check pending. Try again later.')+(issue?' '+issueText(issue,en):''),true)
   return
  }
  link=r.url
  el('appOpen').href=link
  el('appOpen').querySelector('span').textContent=link
  drawQR(el('appQR'),link)
  visible('appShare',true)
  mainText('')
 }
 el('appCheck').onclick=()=>run(review)
 el('appCopy').onclick=async()=>{
  if(!link)return
  const value=link
  try{await navigator.clipboard.writeText(value);if(link===value)mainText(t(...messages.copied))}
  catch{
   if(link!==value)return
   el('appManual').value=value
   visible('appManual',true)
   el('appManual').select()
   mainText(t(...messages.copyFallback))
  }
 }
 el('appSave').onclick=()=>{
  if(!link)return
  const a=ui('a')
  a.href=shareCard(title(item),el('appQR')).toDataURL()
  a.download='DeployPop-'+item.id.slice(0,8)+'.png'
  a.click()
 }
 el('appEdit').onclick=()=>{
  hideShare()
  mainText('')
  visible('appUpdate',el('appUpdate').hidden)
  el('updateTarget').textContent=t('更新当前 v'+item.current.version+'，原链接继续有效，不新增应用。','Replace v'+item.current.version+' at the same URL without creating an app.')
 }
 for(const [b,f] of [['editPick','editFile'],['editFolder','editDir']]){
  el(b).onclick=()=>el(f).click()
  el(f).onchange=e=>{
   const files=Array.from(e.target.files)
   e.target.value=''
   if(!files.length)return
   run(async alive=>{
    archive=null
    renderRepair('editRepair',null)
    el('editAgree').checked=false
    visible('editReview',false)
    const entries=await collect(files)
    if(!alive())return
    const kind=projectKind(entries)
    if(kind)fail(kind)
    const source=prepare(entries)
    const plan=repairPlan(source.files)
    el('editSummary').textContent=t('核对文件 · ','Review files · ')+source.files.length
    el('editFiles').replaceChildren(...source.files.map(v=>ui('li',v.path)))
    function use(fixed){
     const selected=fixed?plan:source
     archive=pack(selected.files)
     const issues=scanSite(selected.files)
     agentControls('editAgent',issues,false)
     el('editWarnings').textContent=issues.map(v=>issueText(v,en)).join(' ')
     el('editAgree').checked=false
     el('editSubmit').disabled=true
     renderRepair('editRepair',plan,fixed,()=>{if(!pending&&alive())use(!fixed)})
    }
    use(false)
    visible('editReview',true)
   })
  }
 }
 el('editAgree').onchange=()=>{el('editSubmit').disabled=pending||!archive||!el('editAgree').checked}
 async function update(alive,resume){
  const id=item.id,previous=item.current.release
  visible('resumeUpdate',false)
  hideShare()
  let state,release
  async function track(){
   for(let retry=0;alive();retry++){
    try{return await call('track',{id,previous})}
    catch(e){
     if(!alive()||!['interrupted','busy'].includes(e.message)||retry>=3)throw e
     mainText(label('reconnecting'))
     await new Promise(resolve=>{tracking=setTimeout(resolve,1500*2**retry)})
    }
   }
  }
  try{
   mainText(t('正在原址更新，请保留页面。','Updating this site. Keep this page open.'))
   let r=resume?await track():await call('update',archive,{'X-Pop-App':id,'X-Pop-Current':previous})
   for(let i=0;alive();i++){
    state=r.state;release=r.release
    if(['verified','failed','waiting_upload'].includes(state))break
    if(i>=100)fail('timeout')
    mainText(label(r.phase==='https'?'https':state))
    await new Promise(resolve=>{tracking=setTimeout(resolve,2500)})
    if(!alive())return
    r=await track()
   }
  }catch(e){
   if(alive()&&e.message==='mismatch'){
    archive=null
    visible('appUpdate',false)
    throw e
   }
   if(alive()&&!['conflict','invalid_source','expired','unauthorized','invalid_input'].includes(e.message)){
    archive=null
    visible('appUpdate',false)
    visible('appEdit',false)
    visible('resumeUpdate',true)
    if(e.message==='link_pending')return mainText(label('link_pending'),true)
    mainText(t('暂时无法确认更新。请继续查询，不要重复发布。','Update unconfirmed. Resume the check before submitting again.'),true)
    return
   }
   throw e
  }
  if(!alive())return
  if(state==='waiting_upload')fail('waiting_upload')
  archive=null
  el('editAgree').checked=false
  visible('appUpdate',false)
  visible('editReview',false)
  await loadItem(id,alive)
  if(!alive())return
  if(state==='failed')return mainText(t('新版发布失败，请核对当前版本。','Update failed. Review the current release.'),true)
  if(!release||item.current?.release!==release)fail('mismatch')
  await review(alive)
 }
 el('editSubmit').onclick=()=>{
  if(archive&&el('editAgree').checked&&!pending)run(alive=>update(alive,false))
 }
 el('resumeUpdate').onclick=()=>run(alive=>update(alive,true))
})()
