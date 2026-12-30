// 官网和 Drop 使用同一份草稿，临时展示只保存在当前标签页内。
let previewLease=null,clockID=0,otpUntil=0,resendAt=0,authTimer=0,mailEdited=false
const inAuth=()=>['signup','login','verify'].includes(current)
const localHost='apps.deploypop.example'
function webhead(){
 const minimal=inAuth()||['drop','replace','publishing','success','failed','trial'].includes(current)
 const key=[account||'guest',minimal?current:'home',loginKind].join('|')
 if(head.dataset.owner===key)return
 head.dataset.owner=key
 const signup=current==='signup'||current==='verify'&&loginKind==='signup'
 const next=signup?link('login','登录','btn'):link('signup','免费注册','btn primary')
 const user=account?link('apps','控制台 '+icon('arrow'),'btn primary'):inAuth()?next:link('login','登录')+link('signup','免费注册','btn primary')
 const nav='<nav aria-label="官网导航">'+link('home','首页')+link('drop','发布网页')+btn('webExamples','示例'+icon('down',13),'','quiet','aria-expanded="false" aria-controls="webFly"')+link('how','使用指南')+link('faq','常见问题')+'</nav>'
 head.innerHTML='<header class="webbar '+(minimal?'minimal':'')+'"><div class="flex">'+brand()+(minimal?(current==='drop'?'<span class="slash hideM">/</span><span class="hideM">Drop</span>':''):nav)+'</div><div class="tools">'+theme()+(busy?'<small>本地模拟</small>':user)+(!minimal?ib('webMenu','打开导航','menu','frontMenu'):'')+'</div><div id="webFly" hidden></div></header>'
 const mb=head.querySelector('[data-cmd=webMenu]')
 if(mb){mb.setAttribute('aria-expanded','false');mb.setAttribute('aria-controls','webFly')}
}
function closeFly(focus=false){
 const fly=head.querySelector('#webFly')
 if(!fly||fly.hidden)return
 const trigger=head.querySelector('[aria-expanded=true]')
 fly.hidden=true;fly.replaceChildren()
 trigger?.setAttribute('aria-expanded','false')
 if(focus)trigger?.focus()
}
function webMenu(b){
 const mobile=b.dataset.cmd==='webMenu'
 const was=b.getAttribute('aria-expanded')==='true'
 closeFly()
 if(was)return
 const fly=$('#webFly')
 const choices=templates.map(([name],i)=>btn('sample'+i,sym(i)+'<span>'+name+'<small>'+(i?'四人旅行分账':'跑步配速计算器')+'</small></span>'+icon('next',14),'','flyChoice')).join('')
 fly.innerHTML=(mobile?link('drop',icon('upload')+'发布网页','flyChoice'):'')+choices+(mobile?link('how',icon('book')+'使用指南','flyChoice')+link('faq',icon('help')+'常见问题','flyChoice'):'')
 fly.hidden=false
 b.setAttribute('aria-expanded','true')
 fly.style.left=mobile?'12px':Math.min(b.getBoundingClientRect().left-12,innerWidth-284)+'px'
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#webFly,[data-cmd=webMenu],[data-cmd=webExamples]'))closeFly()})
document.addEventListener('focusin',e=>{if(!e.target.closest('#webFly,[aria-expanded=true]'))closeFly()})
document.addEventListener('keydown',e=>{
 const fly=head.querySelector('#webFly')
 if(!fly||fly.hidden)return
 if(e.key==='Escape'){closeFly(true);e.preventDefault()}
 if(e.key==='Tab'){
  if(!e.shiftKey&&document.activeElement.getAttribute('aria-expanded')==='true'){
   e.preventDefault();fly.firstElementChild.focus()
  }else if(e.shiftKey&&document.activeElement===fly.firstElementChild){
   e.preventDefault();closeFly(true)
  }else if(!e.shiftKey&&document.activeElement===fly.lastElementChild)closeFly(true)
 }
 if(['ArrowDown','ArrowUp'].includes(e.key)){
  const choices=[...fly.querySelectorAll('a,button')],i=choices.indexOf(document.activeElement)
  e.preventDefault();choices[(i<0?e.key==='ArrowDown'?0:choices.length-1:(i+(e.key==='ArrowUp'?-1:1)+choices.length)%choices.length)].focus()
 }
})
window.addEventListener('resize',()=>closeFly())
function skyline(){
 // 两束曲线围绕作品预览，边缘逐渐消隐。
 const curves=Array.from({length:38},(_,i)=>'<path opacity="'+(.14+i*.011)+'" d="M-60 '+(82+i*8)+' C190 '+(36+i*5)+' 235 '+(534-i*6)+' 550 '+(356-i*6)+' S944 '+(45+i*6)+' 1260 '+(190+i*8)+'"/>').join('')
 return '<svg viewBox="0 0 1200 510" preserveAspectRatio="none" class="skyline" aria-hidden="true"><defs><linearGradient id="sky"><stop stop-color="#f34008"/><stop offset=".23" stop-color="#ffae47"/><stop offset=".5" stop-color="#fe5420"/><stop offset=".77" stop-color="#ffb13c"/><stop offset="1" stop-color="#fa4908"/></linearGradient></defs><g fill="none" stroke="url(#sky)" stroke-width="1">'+curves+'</g></svg>'
}
function landing(){
 const steps=[['file','选择成品','只有一个网页时选 HTML。有图片或样式文件时，选择整个文件夹或 ZIP。'],['view','先试一下','切到手机宽度检查布局，试试按钮。内置示例可以交互，自带文件仅提供静态预览。'],['globe','确认并分享','选择新建或更新，核对网址和访问范围。发布后用访客视角打开，再去控制台管理。']]
 const faq=[['可以先试用再注册吗？','可以。直接打开任一内置示例，或选好自己的网页后，点「模拟临时展示」。一小时内可以随时关闭，也可以验证邮箱后继续发布。'],['哪些文件能直接打开？','支持单个 HTML、静态网页文件夹或 ZIP。多个文件要放在同一目录，第一层包含 index.html。源码工程请先导出网页成品。'],['为什么自己的网页不能点击？','本机预览关闭自带脚本、表单和外部请求。要体验完整交互，请试用日落跑道或海岛周末。'],['示例链接能发给别人吗？','演练网址使用 .example 保留域名，只能在本页体验访客视角。这里不会发送邮件、绑定域名或发布到公网。刷新将清空体验数据。']]
 return '<div class="publicHome"><section class="pitch"><div class="intro"><h1>把网页变成一个链接<span>。</span></h1><p>选好电脑里的网页，先试一试，再发给朋友。</p><div class="heroActions">'+link('drop',icon('upload',18)+'开始发布','btn primary lg')+link('examples','试用示例 '+icon('down',16),'btn lg')+'</div><div class="resumeArea"></div></div>'+
 '<section id="examples" class="showcase" aria-label="网页示例">'+skyline()+'<div class="demoTabs">'+templates.map(([t],i)=>btn('show'+i,sym(i)+t,'','demoTab','aria-pressed="'+(i===0)+'"')).join('')+'</div><div class="demoWindow"><div class="windowBar"><span class="lights"><i></i><i></i><i></i></span><span class="windowURL"></span>'+btn('launchDemo','打开示例 '+icon('open',14),'','quiet')+'</div><button type="button" class="demoPane" data-cmd="launchDemo" aria-label="打开网页示例"></button></div></section><p class="localLabel">'+icon('lock',13)+'本地体验 · 文件留在本机，不会公开上线</p></section>'+
 '<section class="lower" id="how"><h2>从电脑到朋友的手机</h2><div class="guideSteps">'+steps.map(([i,h,p],n)=>'<div>'+icon(i,21)+'<h3>'+h+'</h3><p>'+p+'</p></div>').join('')+'</div>'+link('drop','选择网页 '+icon('arrow'),'btn')+'</section>'+
 '<section class="lower" id="faq"><h2>常见问题</h2>'+faq.map(([h,p])=>'<details><summary>'+h+icon('plus')+'</summary><p>'+p+'</p></details>').join('')+'</section>'+
 '<footer class="foot flex between">'+brand()+link('drop','发布网页')+link('how','使用指南')+link('faq','常见问题')+btn('top','回到顶部','','quiet')+'</footer></div>'
}
function showDemo(i){
 const pane=page.querySelector('.demoPane')
 if(pane.dataset.index===String(i))return
 pane.dataset.index=i
 page.querySelectorAll('.demoTab').forEach((el,n)=>el.setAttribute('aria-pressed',String(n===i)))
 page.querySelector('.windowURL').innerHTML=icon('lock',12)+templates[i][1]+'.'+localHost
 // 保留两张已加载的封面，来回切换时避免 iframe 重新加载。
 if(!pane.firstChild){
  for(const [n] of templates.entries())pane.append(coverFrame(source(n)))
  thumbs.observe(pane)
 }
 pane.setAttribute('aria-label','打开示例 · '+templates[i][0])
 for(const [n,f] of [...pane.children].entries()){
  f.classList.toggle('active',n===i)
  if(pane.clientWidth)f.style.transform='scale('+pane.clientWidth/parseInt(f.style.width)+')'
 }
}
function dropPage(){
 return '<div class="landing"><section class="hero uploadPage"><h1>发布你的网页<span>。</span></h1><p>拖入网页成品，确认前只有你能看到。</p><div class="resumeArea"></div>'+chooseBox()+'<div class="dropHelp">'+link('how','查看发布指南 '+icon('arrow',14))+'</div></section></div>'
}
function syncResume(){
 const r=page.querySelector('.resumeArea')
 if(!r)return
 r.innerHTML=draft?'<div class="resume"><span>'+icon('file')+esc(draft.name)+'</span>'+link(previewLease?'trial':'review',previewLease?'查看临时展示':'继续草稿','btn')+ib('removeDraft','丢弃草稿','x')+'</div>':''
}
function auth(verify=false){
 const signup=loginKind==='signup',back=draft&&returnTo==='review'
 const h=verify?'验证你的邮箱':signup?'创建 DeployPop 账号':'登录 DeployPop'
 const hint=back?'<div class="saved">'+sym(draft.src.kind)+'<span>'+esc(draft.name)+'</span>'+link('review','返回预览','textAction')+'</div>':''
 return '<div class="authWrap"><section class="auth '+(signup?'joining':'')+'"><img src="'+logo+'" alt=""><h1>'+h+'</h1><p>'+(verify?'为 <strong>'+esc(mail)+'</strong> 输入 8 位体验码。':back?'验证后继续发布，所选文件和修改都会保留。':signup?'通过邮箱创建个人工作区，开始第一次发布。':'使用你的邮箱继续管理应用。')+'</p>'+
 '<form id="authForm" novalidate>'+(verify?
 '<div class="demoMail flex between"><span>模拟邮件　<code>'+otp+'</code></span>'+btn('fill','一键填入','','btn','type="button"')+'</div><label class="field">验证码<input id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="8 位数字" aria-describedby="authError"></label>':
 '<label class="field">邮箱地址<div class="inputFrame">'+icon('mail',17)+'<input id="email" type="email" inputmode="email" autocomplete="off" value="'+esc(mail)+'" placeholder="you@example.com" required aria-describedby="authError">'+btn('eraseMail','','x','icon sm','aria-label="清空邮箱" type="button"')+'</div></label>')+
 '<div id="authError" role="alert" class="msg"></div><button type="submit" class="btn primary wide">'+(verify?'验证并继续':'获取体验验证码')+icon('arrow')+'</button>'+
 (verify?'<div class="flex between">'+btn('changeEmail','修改邮箱','','quiet','type="button"')+btn('resend','重新获取','','quiet','type="button"')+'</div>':'')+
 '</form>'+hint+'<div class="under flex">'+(signup?'已有账号？':'第一次使用？')+link(signup?'login':'signup',signup?'去登录':'免费注册','textAction')+'</div>'+
 '<div class="note">本地演练 · 不发送邮件，不创建真实账号</div></section></div>'
}
function authUI(){
 clearInterval(authTimer)
 const verify=current==='verify'
 const submit=page.querySelector('#authForm button[type=submit]')
 const tick=()=>{
  if(!page.contains(submit))return clearInterval(authTimer)
  if(verify){
   const wait=Math.max(0,Math.ceil((resendAt-Date.now())/1000))
   const b=page.querySelector('[data-cmd=resend]')
   b.disabled=!!wait;b.textContent=wait?'重新获取 ('+wait+'s)':'重新获取'
   submit.disabled=$('#otp').value.length!==8||Date.now()>=otpUntil
   if(Date.now()>=otpUntil)$('#authError').textContent='体验码已过期，请重新获取。'
  }else{
   submit.disabled=!$('#email').value.trim()
   page.querySelector('[data-cmd=eraseMail]').hidden=submit.disabled
  }
 }
 tick()
 if(verify)authTimer=setInterval(tick,1000)
}
function issue(){
 const old=otp
 do{otp=String(10000000+Math.floor(Math.random()*90000000))}while(otp===old)
 otpUntil=Date.now()+300000;resendAt=Date.now()+10000
}
function authenticate(e){
 e.preventDefault()
 const email=$('#email'),code=$('#otp'),field=email||code,error=$('#authError')
 function bad(t){error.textContent=t;field.setAttribute('aria-invalid','true');field.focus();field.select()}
 if(email){
  if(!email.value.trim()||!email.checkValidity()||!email.value.trim().split('@')[1]?.includes('.'))return bad('请填写完整的邮箱地址，例如 name@example.com。')
  mail=email.value.trim().toLowerCase()
  if(loginKind==='login'&&!accounts.has(mail))return bad('当前体验中没有这个账号。请先免费注册，或使用 creator@example.com。')
  if(loginKind==='signup'&&accounts.has(mail))return bad('此邮箱已有工作区，请选择「去登录」。')
  issue();go('verify');return
 }
 if(Date.now()>=otpUntil)return bad('体验码已过期，请重新获取。')
 if(code.value!==otp||!otp)return bad('验证码不正确，请对照模拟邮件重新输入。')
 account=mail;otp='';mailEdited=false
 if(!accounts.has(mail))accounts.set(mail,[])
 projects=accounts.get(mail);idx=0
 if(draft&&returnTo==='review'){
  draft.agree=false;draft.postLogin=true
  stopLease()
 }
 go(returnTo==='review'&&draft?'review':'apps',true)
}
function targetForm(){
 const d=draft,editing=d.target!==null
 const options=account&&projects.length?'<label class="field">发布到<select id="destination"><option value="">新建应用</option>'+projects.map((p,i)=>'<option value="'+i+'" '+(i===d.target?'selected ':'')+(p.offline?'disabled':'')+'>更新 · '+esc(p.name)+(p.offline?'（已下线）':'')+'</option>').join('')+'</select></label>':''
 return options+'<label class="field">应用名称<input id="projectName" value="'+esc(d.name)+'" maxlength="48" '+(editing?'readonly':'')+' aria-describedby="nameNote"><small id="nameNote" class="msg"></small></label>'+
 '<label class="field">网页地址<div class="compound"><input id="slug" value="'+esc(d.slug)+'" spellcheck="false" maxlength="32" '+(editing?'readonly':'')+' aria-describedby="slugNote"><span>.'+localHost+'</span></div><small id="slugNote"></small></label>'+
 '<div class="draftNote"><h3 class="flex">'+icon('globe')+(editing?'替换已发布内容':'公开访问')+'</h3><p class="statusnote">'+(editing?'确认后将替换「'+esc(d.name)+'」的 v'+projects[d.target].ver+'，网址不变。':'正式发布后，拿到链接的人都能打开网页。')+'本次仅在本机模拟。</p></div>'+
 (account?'<label class="field checkMode">模拟检查结果<select id="outcome"><option>通过检查</option><option>'+(editing?'检查失败，保留原版':'检查失败，返回修改')+'</option></select></label>':'')
}
function editor(){
 const s=draft.src
 return '<div class="studio"><header class="bar"><div class="flex">'+btn('backFromDraft','返回','prev')+'<strong class="hideM fileName">'+esc(s.file)+'</strong></div>'+displayControls()+'<div class="tools"><small class="hideM">'+(s.kind<0?'静态预览':'本地交互预览')+'</small>'+btn('panel','继续','','btn primary mobileOnly')+'</div></header>'+
 '<div class="studioBody"><div class="stage"></div><section class="editPanel">'+
 '<div class="flex between"><h1 id="reviewTitle">发布网页</h1>'+btn('change','更换文件','','quiet')+'</div>'+
 '<details class="fileBox"><summary>'+icon('folder')+s.files.length+' 个文件 <small>'+(s.size/1024).toFixed(1)+' KB</small>'+icon('down',13)+'</summary><pre>'+esc(s.files.join('\n'))+'</pre></details>'+
 (s.kind<0?'<p class="statusnote">仅预览静态内容，脚本、表单和外部资源已关闭。</p>':'')+
 '<div id="targetForm"></div><div class="msg" id="publishError" role="alert"></div><div id="continue" class="endbox"></div></section></div></div>'
}
function continueBox(){
 const update=draft.target!==null
 $('#reviewTitle').textContent=update?'更新应用':'发布网页'
 $('#targetForm').innerHTML=targetForm()
 if($('#outcome'))$('#outcome').selectedIndex=draft.fail?1:0
 $('#continue').innerHTML=account?
 '<small>个人工作区 · '+esc(account)+'</small><label class="agree"><input id="agree" type="checkbox" '+(draft.agree?'checked':'')+'>我已确认文件内容可以公开。</label>'+btn('publish',update?'模拟更新':'模拟公开发布','upload','btn primary wide'):
 '<p class="statusnote">验证邮箱后继续，文件和预览状态都会保留。</p>'+btn('continueLogin','登录或注册后继续','arrow','btn primary wide')+btn('openTrial',previewLease?'返回临时展示':'模拟临时展示 · 1 小时','time','btn wide')
 validateSlug()
}
function setTarget(value){
 const d=draft
 if(d.target===null)d.original={name:d.name,slug:d.slug}
 d.target=value===''?null:Number(value)
 const target=d.target===null?d.original:projects[d.target]
 d.name=target.name;d.slug=target.slug;d.fail=false;d.agree=false
 continueBox()
 $('#destination')?.focus({preventScroll:true})
}
function validateSlug(){
 if(!$('#slug')||!draft)return false
 const s=draft.slug
 const issue=!labelOK(s)?'用 3–32 位小写字母、数字或连字符，以字母开头，避开保留名称。':projects.some((p,i)=>p.slug===s&&i!==draft.target)?'该地址已被使用。换个前缀，或选择更新已有应用。':''
 const missing=!draft.name.trim()?'请填写应用名称。':''
 $('#nameNote').textContent=missing
 $('#projectName').setAttribute('aria-invalid',String(!!missing))
 $('#slugNote').textContent=issue||(draft.target===null?'此模拟地址可用':'将保留当前网址')
 $('#slugNote').style.color=issue?'var(--error)':'var(--green)'
 $('#slug').setAttribute('aria-invalid',String(!!issue))
 for(const b of $('#continue').querySelectorAll('button'))b.disabled=!!issue||!!missing||!!account&&!draft.agree||busy
 return !issue&&!missing
}
function trial(){
 const d=draft
 return '<div class="centered"><section class="result"><div class="tick">'+icon('time',23)+'</div><h1>临时展示已准备好</h1><p class="trialName">'+esc(d.name)+' · <span id="leaseClock"></span></p>'+
 '<div class="panel"><div class="trialThumb"></div><div class="block"><p>仅本机可看，没有生成公网链接。到期或刷新后临时展示结束。</p><div class="tools">'+btn('trialLook','访客视角','open')+btn('claim','登录或注册后保留','arrow','btn primary')+'</div></div></div>'+
 '<div class="tools secondaryActions">'+link('review','返回修改')+btn('endTrial','立即撤销','','quiet')+'</div></section></div>'
}
function watchLease(){
 clearInterval(clockID)
 function tick(){
  if(!previewLease){clearInterval(clockID);return}
  const left=Math.ceil((previewLease-Date.now())/1000)
  if(left<=0){stopLease('临时展示已到期，草稿仍在本页');return}
  if($('#leaseClock'))$('#leaseClock').textContent='剩余 '+Math.floor(left/60)+' 分 '+String(left%60).padStart(2,'0')+' 秒'
 }
 clockID=setInterval(tick,1000);tick()
}
function stopLease(message){
 clearInterval(clockID)
 previewLease=null
 destroy('trial');destroy('trialVisit')
 if(current==='trial'||current==='trialVisit')go('review',true)
 else if(current==='review')continueBox()
 if(message)toast(message)
}
function result(failed){
 const p=projects[successId]
 if(failed)return '<div class="centered"><section class="result"><div class="tick red">'+icon('x',24)+'</div><h1>更新未通过检查</h1><p>'+esc(p.name)+' · v'+p.ver+' 仍可访问</p><section class="panel"><div class="block"><h2>新版入口页没有响应</h2><p>检查首页文件，或将模拟检查结果改回「通过检查」再试。</p>'+link('review','返回检查','btn primary')+'</div></section>'+href('history/'+p.history.length,'查看失败详情','quiet')+'</section></div>'
 return '<div class="centered receipt"><section class="result"><div class="tick">'+icon('check',22)+'</div><h1>模拟发布成功</h1><p>'+esc(p.name)+' · v'+p.ver+' 已就绪</p><section class="panel">'+
 '<div class="addressInput"><span>'+icon('globe')+p.host+'</span>'+ib('copy','复制示例网址','copy')+'</div>'+
 '<button class="thumb" data-cmd="visit" data-pic="'+idx+'" aria-label="打开访客视角"><span class="zoom">'+icon('open',15)+'</span></button>'+
 '<div class="block"><div class="tools">'+btn('visit','访客视角','open')+href('overview','管理应用 '+icon('arrow'),'btn primary')+'</div><small>此地址为本机示例，不能对外分享。</small></div></section>'+
 '<div class="tools secondaryActions">'+href('history/'+p.history.length,'发布详情','quiet')+href('domains','管理域名','quiet')+btn('new','再发布一个网页','','quiet')+'</div></section></div>'
}
function publicAction(cmd,b){
 switch(cmd){
 case 'webExamples':case 'webMenu':webMenu(b);break
 case 'show0':case 'show1':showDemo(Number(cmd.slice(-1)));break
 case 'launchDemo':start(source(Number(page.querySelector('.demoPane').dataset.index)));break
 case 'top':go('home');break
 case 'removeDraft':
  popup('丢弃草稿？','<p>将移除已选的本地文件和临时展示，已发布的应用不受影响。</p>',btn('discardDraft','丢弃草稿','','btn danger'));break
 case 'discardDraft':
  modal.close();stopLease();draft=null;destroy('review');syncResume();break
 case 'eraseMail':$('#email').value='';$('#email').focus();mailEdited=true;authUI();$('#authError').textContent='';break
 case 'openTrial':
  if(!previewLease){previewLease=Date.now()+3600000;watchLease()}
  go('trial');break
 case 'trialLook':go('trialVisit');break
 case 'claim':returnTo='review';draft.postLogin=true;go('signup');break
 case 'endTrial':stopLease('已撤销临时展示，保留草稿');break
 case 'returnTrial':go('trial');break
 case 'stopRead':reading++;page.querySelector('.dropzone').removeAttribute('aria-busy');page.querySelector('.msg').textContent='';break
 default:return false
 }
 return true
}
function frontFields(el){
 if(el.id==='email'){mailEdited=true;mail=el.value.trim()}
 if(el.id==='otp')el.value=el.value.replace(/\D/g,'').slice(0,8)
 if(el.id==='otp'||el.id==='email')authUI()
 if(el.id==='destination')setTarget(el.value)
 if(current==='review'&&$('#publishError'))$('#publishError').textContent=''
 if(current==='review'&&['slug','projectName','outcome'].includes(el.id)){
  draft.agree=false
  if($('#agree'))$('#agree').checked=false
 }
}
function dragHint(on){
 const zone=page.querySelector('.dropzone')
 if(zone)zone.classList.toggle('over',on)
 document.body.classList.toggle('dragPage',on&&['drop','replace','home'].includes(current))
}
