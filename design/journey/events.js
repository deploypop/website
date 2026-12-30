window.history.scrollRestoration='manual'
function go(k,replace=false){
 const hash='#'+k
 if(location.hash!==hash)window.history[replace?'replaceState':'pushState'](null,'',hash)
 render(k)
}
function markSection(name){
 head.querySelectorAll('nav a').forEach(el=>{
   if(el.hash==='#'+name)el.setAttribute('aria-current',name==='home'?'page':'location')
   else el.removeAttribute('aria-current')
 })
}
function render(k){
 hideTip();closeActions();closeFly()
 if(k==='how'||k==='faq'||k==='examples'){
   if(current!=='home')render('home')
   markSection(k)
   $('#'+k).scrollIntoView({behavior:'instant',block:'start'})
   return
 }
 if((k==='trial'||k==='trialVisit')&&(!previewLease||!draft||account))return go(draft?'review':'home',true)
 if(busy&&k!=='publishing')cancelPublish()
 if(k==='verify'&&!otp)return go(loginKind,true)
 if(k==='publishing'&&!busy)return go(draft?'review':'home',true)
 if(['signup','login','verify'].includes(k)&&account)return go(draft?'review':'apps',true)
 if(k==='review'&&!draft)return go('home',true)
 if((k==='success'||k==='failed')&&(!projects[successId]||projects[successId].offline))return go(account?'apps':'home',true)
 if(k==='replace'&&(updateTarget===null||!projects[updateTarget]))return go(account?'apps':'home',true)
 const detail=k.match(/^app\/(\d+)\/history\/(\d+)$/)
 const match=k.match(/^app\/(\d+)\/(overview|history|traffic|domains|settings|preview|visitor)$/)||detail
 const isDesk=!!match&&!['preview','visitor'].includes(match[2])||k==='apps'
 if((match||isDesk)&&!account){returnTo='apps';return go('login',true)}
 if(match&&!projects[+match[1]])return go('apps',true)
 if(detail&&(!+detail[2]||+detail[2]>projects[+detail[1]].history.length))return go('app/'+detail[1]+'/history',true)
 if(!isDesk&&!match&&!['home','drop','trial','trialVisit','review','replace','login','signup','verify','success','failed','publishing'].includes(k))return go('home',true)
 if(modal.open)modal.close()
 if(current===k&&views.has(k)&&k!=='replace'){
  if(k==='home'){markSection('home');scrollTo(0,0)}
  return
 }
 cancelViewLoad()
 clearInterval(authTimer)
 if(current==='verify'&&k!=='verify')otp=''
 if(current)positions.set(current,window.scrollY)
 if(['login','verify','signup','publishing','replace'].includes(current))destroy(current)
 reading++
 if(page)page.hidden=true
 current=k
 if(match)idx=+match[1]
 if(k==='success'||k==='failed')idx=successId
 a=projects[idx];tab=detail?'history':match?match[2]:k
 if(tab==='visitor'&&a.offline)return go('app/'+idx+'/overview',true)
 if(k==='home'||k==='drop')updateTarget=null
 site.hidden=isDesk;appRoot.hidden=!isDesk
 if(isDesk){deskState();lastDesk=k}
 else{
  head.hidden=['preview','visitor','review','trialVisit'].includes(tab)
  if(!head.hidden)webhead()
  markSection(k)
 }
 page=views.get(k)
 if(!page){
  page=document.createElement(isDesk?'main':'div');page.dataset.page=k
  if(!isDesk)page.className='page'
  if(isDesk){
   page.innerHTML=(detail?releaseDetail(+detail[2]):deskBody())+'<div class="demo">本地体验 · 统计及发布均为模拟，刷新后清空</div>'
  }else if(k==='home')page.innerHTML=landing()
  else if(k==='drop')page.innerHTML=dropPage()
  else if(k==='trial')page.innerHTML=trial()
  else if(k==='trialVisit')page.innerHTML='<div class="visitor"><div class="bar">'+btn('returnTrial','返回','prev')+'<span>临时展示 · 访客视角</span></div></div>'
  else if(k==='replace')page.innerHTML='<div class="hero">'+href('overview',icon('prev')+' 返回应用概览','quiet',updateTarget)+'<h1 style="font-size:28px;margin:24px auto">更新「'+esc(projects[updateTarget].name)+'」</h1>'+chooseBox(true)+'</div>'
  else if(k==='review')page.innerHTML=editor()
  else if(tab==='preview')page.innerHTML=stagePage()
  else if(tab==='visitor')page.innerHTML=guest()
  else if(['login','verify','signup'].includes(k)){
    if(k!=='verify'){
      loginKind=k
      if(!mailEdited){
       let n=1
       while(accounts.has(n===1?'new@example.com':'new'+n+'@example.com'))n++
       mail=k==='signup'?(n===1?'new@example.com':'new'+n+'@example.com'):demoAccount
      }
    }
    page.innerHTML=auth(k==='verify')
    page.querySelector('form').onsubmit=authenticate
  }else if(k==='publishing')page.innerHTML=progress()
  else page.innerHTML=result(k==='failed')
  ;(isDesk?$('#views'):pages).append(page);views.set(k,page)
  hydrateThumbs(page)
  if(tab==='preview'||k==='review'){
    page.querySelector('.stage').append(frame(k==='review'?draft.src:a.src,'网页预览'))
    setSize(page,k==='review'?draft.phone:false)
  }
  if(k==='trial'){
    const box=page.querySelector('.trialThumb')
    const f=coverFrame(draft.src)
    box.append(f);thumbs.observe(box)
  }
  if(k==='trialVisit')page.querySelector('.visitor').append(frame(draft.src,'临时访客网页'))
  if(tab==='visitor')page.querySelector('.visitor').append(frame(a.src,'访客网页'))
 }
 page.hidden=false
 if(inAuth())authUI()
 if(k==='trial'){
  page.querySelector('.trialName').firstChild.nodeValue=draft.name+' · '
  watchLease()
 }
 if(k==='review'){
   continueBox();switchPanel(narrow.matches&&!!draft.postLogin)
   draft.postLogin=false
 }
 if(k==='home'&&!page.querySelector('.demoPane iframe'))showDemo(0)
 if(k==='home'||k==='drop')syncResume()
 if(k==='drop')page.querySelector('.msg').textContent=''
 if(isDesk)setupActions(page)
 if(k==='apps')filterApps()
 if(detail)$('#pageName').innerHTML=href('history','发布记录','textLink')+' <span class="slash">/</span> v'+Number(detail[2])
 if(tab==='traffic'||tab==='overview')metric=page.querySelector('.metrics button[aria-pressed=true]').dataset.cmd
 const label=page.querySelector('h1')?.textContent||a?.name||'发布网页'
 document.title=label+' · DeployPop'
 if(isDesk)showView(page)
 else $('#announcer').textContent=label
 window.scrollTo(0,positions.get(k)||0)
 if(!narrow.matches&&['login','signup','verify'].includes(k))page.querySelector('input').focus({preventScroll:true})
}
function switchPanel(editing){
 page.classList.toggle('isEditing',editing)
 page.querySelector('[data-cmd=panel]').textContent=editing?'看预览':'继续'
}
function signOut(){
 mailEdited=false;account='';delete projects.query;delete projects.statusFilter;projects=[];mail='';draft=null;updateTarget=null;otp='';returnTo='apps';cacheKey=projectKey=lastDesk=''
 for(const k of [...views.keys()])if(k!=='home')destroy(k)
 appRoot.replaceChildren();document.body.classList.remove('compact')
 go('home',true)
}
function toggleMode(){
 document.documentElement.classList.add('swapping')
 document.documentElement.dataset.theme=dark()?'light':'dark'
 for(const b of document.querySelectorAll('[data-cmd=theme]')){
  b.innerHTML=icon(dark()?'sun':'moon');b.title=dark()?'切换浅色':'切换深色';b.setAttribute('aria-label',b.title)
 }
 void document.body.offsetWidth
 document.documentElement.classList.remove('swapping')
}
document.addEventListener('click',async e=>{
 const l=e.target.closest('a')
 if(l&&l.hash&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){
  e.preventDefault()
  if(busy)return
  const to=l.hash.slice(1)
  if(['signup','login'].includes(to)){
   if(inAuth()&&$('#email')&&mailEdited)mail=$('#email').value.trim()
   if(!inAuth())returnTo=draft?'review':'apps'
  }
  go(to);return
 }
 const b=e.target.closest('[data-cmd]')
 if(!b)return
 const cmd=b.dataset.cmd
 if(cmd==='theme')return toggleMode()
 if(cmd==='cancelPublish'){cancelPublish();go('review',true);return}
 if(busy)return
 if(menu.contains(b))closeActions(true)
 if(publicAction(cmd,b)||workAction(cmd,b))return
 switch(cmd){
 case 'refreshPage':showView(page,true);break
 case 'close':modal.close();break
 case 'pick':case 'folder':$('#'+cmd).click();break
 case 'sample0':case 'sample1':start(source(+cmd.slice(-1)));break
 case 'panel':switchPanel(!page.classList.contains('isEditing'));break
 case 'continueLogin':returnTo='review';draft.postLogin=true;go('signup');break
 case 'changeEmail':go(loginKind,true);break
 case 'fill':$('#otp').value=otp;authUI();$('#otp').focus();$('#authError').textContent='';$('#otp').removeAttribute('aria-invalid');break
 case 'resend':if(Date.now()<resendAt)return;issue();destroy('verify');go('verify',true);toast('体验码已更新');break
 case 'publish':runPublish();break
 case 'backFromDraft':case 'change':updateTarget=draft.target;go(updateTarget===null?(cmd==='change'?'drop':draft.from==='home'?'home':'drop'):'replace');break
 case 'new':if(b.closest('.area .bar'))newMenu(b);else startNew();break
 case 'update':if(a.offline)return;updateTarget=idx;go('replace');break
 case 'phone':case 'desktop':if(current==='review')draft.phone=cmd==='phone';setSize(page,cmd==='phone');break
 case 'reload':{const f=page.querySelector('.stage iframe');f.srcdoc=f.srcdoc;break}
 case 'fromPreview':go(lastDesk||route('overview').slice(1));break
 case 'visit':guestReturn=current;go('app/'+idx+'/visitor');break
 case 'guestBack':go(guestReturn||'app/'+idx+'/overview');break
 case 'copy':{
  const url='https://'+a.host+'/'
  try{await navigator.clipboard.writeText(url);toast('已复制示例地址，仅供演练')}
  catch{popup('手动复制示例地址','<code class="addressInput">'+url+'</code>')}
  break
 }
 case 'find':case 'switch':commandMenu(cmd==='switch');break
 case 'signout':signOut();break
 case 'collapse':document.body.classList.toggle('compact');syncRail();break
 case 'toggle':popup(a.offline?'恢复上线':'暂时下线','<p>'+esc(a.name)+' 的网址和版本都会保留。仅影响本次演示。</p>',btn('apply',a.offline?'确认恢复':'确认下线','','btn '+(a.offline?'primary':'danger')));break
 case 'apply':a.offline=!a.offline;invalidate(idx);destroy('success');go('app/'+idx+'/overview',true);toast(a.offline?'已模拟下线':'已模拟恢复');break
 case 'views':case 'visits':selectMetric(cmd,b);break
 default:
  if(cmd.startsWith('day')){const i=+cmd.slice(3);popup('12 月 '+(23+i)+' 日','<p>浏览量 '+a.views[i]+' 次 · 访客估算 '+a.visits[i]+' 人</p>')}
 }
})
document.addEventListener('paste',e=>{
 if(e.target.id!=='otp')return
 const digits=e.clipboardData?.getData('text').replace(/\D/g,'')
 if(digits?.length!==8)return
 e.preventDefault()
 e.target.value=digits
 e.target.dispatchEvent(new Event('input',{bubbles:true}))
})
document.oninput=e=>{
 const el=e.target
 frontFields(el);handleFields(el)
 if(['email','otp'].includes(el.id)){$('#authError').textContent='';el.removeAttribute('aria-invalid')}
 if(page.dataset.page!=='review')return
 if(el.id==='projectName')draft.name=el.value
 if(el.id==='slug'){el.value=el.value.toLowerCase();draft.slug=el.value}
 if(el.id==='agree')draft.agree=el.checked
 if(el.id==='outcome')draft.fail=el.selectedIndex===1
 validateSlug()
}
for(const picker of [$('#pick'),$('#folder')])picker.onchange=()=>{const files=[...picker.files];picker.value='';readFiles(files)}
document.ondragover=e=>{e.preventDefault();if(e.dataTransfer.types.includes('Files'))dragHint(true)}
document.ondragleave=e=>{if(!e.relatedTarget)dragHint(false)}
document.ondrop=e=>{
 e.preventDefault();dragHint(false)
 const dt=e.dataTransfer,items=[...dt.items].filter(v=>v.kind==='file')
 readFiles(items.length?items.map(v=>v.webkitGetAsEntry?.()||v.getAsFile()).filter(Boolean):[...dt.files])
}
document.onkeydown=e=>{
 if(workKey(e))return
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!appRoot.hidden&&!modal.open){e.preventDefault();closeActions(true);commandMenu(false)}
}
modal.addEventListener('close',()=>{if(!modal.open){modal.onkeydown=null;modal.className=''}})
window.addEventListener('scrollend',()=>{
 if(current==='home'&&window.scrollY<5)markSection('home')
},{passive:true})
window.onhashchange=()=>render(location.hash.slice(1)||'home')
document.body.insertAdjacentHTML('beforeend','<div id="announcer" role="status" class="sr"></div>')
let entry=location.hash.slice(1)
if(document.documentElement.dataset.start==='desk'){
 account=mail=demoAccount
 projects=accounts.get(account)
 if(!entry)entry=document.documentElement.dataset.entry||'app/0/overview'
 if(/^[01]\//.test(entry))entry=entry.endsWith('/apps')?'apps':'app/'+entry
 window.history.replaceState(null,'','#'+entry)
}
render(entry||'home')
