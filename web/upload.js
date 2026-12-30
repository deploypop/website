// This file is scoped with files.mjs by build.mjs.
const el=id=>document.getElementById(id)
// Static releases use the reserved website origin. The bridge also marks local previews.
const hasPublishService=location.origin==='https://hello.apps.deploypop.com'||
 document.querySelector('meta[name="deploypop-web"][content="enabled"]')!==null
const messages={
 logoutFailed:['尚未确认退出。请刷新后核对登录状态。','Sign-out was not confirmed. Reload to check your session.'],
 popup:['请允许打开登录窗口，或使用邮箱登录。','Allow the sign-in window or use email.'],
 cancelled:['已取消授权，可以重新选择登录方式。','Sign-in cancelled. Choose a method to try again.'],
 oauth:['授权未完成或账号已绑定。请重试或使用邮箱登录。','Authorization failed or the account is already linked. Retry or use email.'],
 invalid_label:['请输入 3–32 位小写字母、数字或短横线，以字母开头，不能以短横线结尾或连续使用。平台名称已保留。','Use 3–32 lowercase letters, digits or single hyphens. Start with a letter and end with a letter or digit. Platform names are reserved.'],
 name_taken:['这个名字已被使用，请换一个。','This name is taken. Choose another.'],
 noteCopied:['文案和链接已复制。','Message and link copied.'],
 shareError:['系统分享不可用，请复制链接。','Sharing is unavailable. Copy the link instead.'],
 cardSaved:['分享图已生成。','Share image created.'],
 cardError:['无法保存分享图，请复制链接。','Could not save the image. Copy the link instead.'],
 copyFallback:['已选中内容，请手动复制。','Text selected. Copy it manually.'],
 viteProject:['检测到 Vite 源码。请先构建，再拖入生成的 dist 文件夹，或使用 DeployPop 技能。','This looks like a Vite project. Build it and drop the dist folder, or use the DeployPop skill.'],
 nodeProject:['项目声明了启动命令。若需要 Node.js 服务，请用技能或 CLI 发布源码。纯静态站请选择构建后的文件夹。','This project has a start command. Use the skill or CLI for Node.js, or select a built static folder.'],
 repairCopied:['修复任务已复制。请在项目里打开 Codex 或 Claude Code，粘贴后发送。','Task copied. Paste it into Codex or Claude Code in your project.'],
 checkBusy:['检查繁忙，请稍等几秒后重试。无需重新发布。','Wait a few seconds before retrying. No new publish is needed.'],
 inspecting:['新版本已上线，正在用浏览器检查桌面和手机首页…','Live. Checking the desktop and mobile homepages…'],
 unsafe:['文件路径异常，或包含快捷方式。请重新打包。','Unsafe path or symbolic link. Repack the site.'],
 project:['这是源码项目。请拖入构建后的 dist 文件夹，或让 AI 用 DeployPop 技能发布。','Drop the built dist folder or use the DeployPop skill for this source project.'],
 private:['发现隐藏文件、私密文件或疑似密钥。请移除后重试。','Remove hidden files, private data or possible credentials and try again.'],
 type:['请只选择静态网页和用到的资源，移除其他文件。','Keep only the static site and supported assets.'],
 duplicate:['有重名文件或路径冲突，请检查大小写。','Duplicate paths. Check file names and capitalization.'],
 entry:['找不到首页。请把 index.html 放到网页文件夹的最外层。','Place index.html at the top of your website folder.'],
 empty:['没有找到可用的网页内容。','No page content found.'],
 large:['请控制在 500 个文件、解压后 24 MB 以内。ZIP 本身不能超过 25 MB。','Use up to 500 files, 24 MB unpacked and 25 MB for the ZIP.'],
 zip:['无法读取 ZIP。请先解压，再选择网页文件夹。','Could not read the ZIP. Unzip it and select the folder.'],
 unzip:['请先解压 ZIP，再选择网页文件夹。','Unzip first and select the folder.'],
 read:['读取失败，请重新选择网页。','Could not read the page. Choose it again.'],
 checking:['正在本机检查文件…','Checking files on this device…'],
 sent:['已重新发送验证码。','Code resent.'],
 expired:['验证已失效，请重新登录。','Session expired. Sign in again.'],
 unauthorized:['请核对邮箱和验证码，或重新发送。','Check your email address and code or resend it.'],
 invalid_input:['请检查邮箱或验证码。','Check the email address or code.'],
 too_large:['文件过大，请缩小后重试。','Files too large. Reduce the size and try again.'],
 static_app_limit:['静态网页名额已用完。可在「我的应用」更新原网页。','No static slots left. Update an existing site in My apps.'],
 app_limit:['应用名额已用完。','No app slots left.'],
 rate_limited:['请求过于频繁，请稍后再试。','Please wait before trying again.'],
 invalid_source:['服务未接受这份文件，请检查网页和资源。','The service rejected this archive. Review your files.'],
 denied:['此页面没有发布权限。','Publishing is unavailable on this page.'],
 unavailable:['无法连接发布服务，请稍后重试。','Could not reach the publishing service. Try again later.'],
 reconnecting:['文件已提交，正在重新查询上线进度。无需再次上传。','Files submitted. Rechecking progress automatically. No need to upload again.'],
 submission_unknown:['没有收到上传回执，请先查询本次进度，避免重复上传。','No upload receipt. Check progress before attempting another upload.'],
 no_release:['还没有找到本次发布记录。请到「我的应用」核对后再操作。','No release record yet. Check My apps before trying again.'],
 interrupted:['暂时查不到上线进度。请继续查询本次发布，无需重新上传。','Progress is temporarily unavailable. Resume this publish without uploading again.'],
 mismatch:['未能核对线上版本，暂时不能分享。','Could not verify this version. Sharing is unavailable.'],
 busy:['请求处理中，稍后可继续查询。','Still processing. Check again shortly.'],
 uploading:['正在上传已确认的文件…','Uploading the approved files…'],
 queued:['已收到文件，正在排队…','Files received. Waiting in the build queue…'],
 building:['正在构建网页…','Building the page…'],
 built:['构建完成，准备上线…','Built. Preparing to publish…'],
 deploying:['正在发布网页…','Publishing the page…'],
 verifying:['正在核对公网链接和版本。首次启用 HTTPS 可能需要一些时间，无需重新上传。','Checking the link and version. First-time HTTPS setup can take a moment. No need to upload again.'],
 https:['正在等待 HTTPS 地址就绪，稍后会自动复查。','Waiting for HTTPS. We’ll check again automatically.'],
 link_pending:['公网地址暂时无法访问。请稍后复查，无需重新上传。','The public link is not reachable yet. Check again later without uploading again.'],
 waiting_upload:['上传未完成，请继续本次发布。','Upload incomplete. Resume this publish.'],
 failed:['本次发布失败，未获得可分享的链接。','Publish failed. No verified link is available.'],
 conflict:['文件或线上版本已变化，请在「我的应用」核对。','Files or the live version changed. Check My apps.'],
 timeout:['尚未确认上线，请继续查询本次发布，避免重复创建。','Still unverified. Resume to check this publish again.'],
 lost:['会话已结束，无法继续查询。发布可能仍在进行，请勿重复提交。','Session ended. Publishing may continue. Avoid submitting again.'],
 copied:['链接已复制。','Link copied.'],
 manual:['请选择上方链接手动复制。','Select and copy the link above.']
}
function message(target,code){
 const node=el(target)
 if(code&&!Object.hasOwn(messages,code))code='unavailable'
 node.dataset.code=code
 node.textContent=code?t(...(messages[code]||messages.unavailable)):''
 node.classList.toggle('info',['noteCopied','cardSaved','reconnecting','inspecting','repairCopied','sent','copied','uploading','queued','building','built','deploying','verifying','https'].includes(code))
}

// Only parse in an inert template. The second boundary is a sandboxed frame with a deny-by-default CSP.
function preview(files){
 const map=new Map(files.map(f=>[f.path,f.data])),cache=new Map()
 const template=document.createElement('template'),root=template.content
 const text=path=>new TextDecoder().decode(map.get(path))
 template.innerHTML=text('index.html')
 const title=root.querySelector('title:not(svg title)')?.textContent||''
 const name=Array.from(title.slice(0,1024).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069\s]+/g,' ').trim())
 root.querySelectorAll('script,noscript,base,meta,iframe,frame,object,embed,applet,template,animate,set,animateTransform,foreignObject,title,portal').forEach(n=>n.remove())
 const base='https://preview.invalid/'
 function local(value,from){
  if(!value||/^([a-z][\w+.-]*:|\/\/|#)/i.test(value.trim()))return
  try{
   const url=new URL(value,new URL(from,base))
   if(url.origin!==base.slice(0,-1))return
   const name=decodeURIComponent(url.pathname.slice(1))
   if(map.has(name))return name
  }catch{}
 }
 let budget=12*1024*1024
 function resource(value,from){
  const name=local(value,from)
  if(!name)return ''
  const data=map.get(name)
  const type=({png:'image/png',jpeg:'image/jpeg',jpg:'image/jpeg',webp:'image/webp',gif:'image/gif',svg:'image/svg+xml',avif:'image/avif',woff:'font/woff',woff2:'font/woff2'})[name.split('.').pop().toLowerCase()]
  if(!type||data.length>budget)return ''
  budget-=data.length
  if(!cache.has(name)){
   let raw=''
   for(let i=0;i<data.length;i+=16384)raw+=String.fromCharCode(...data.subarray(i,i+16384))
   cache.set(name,'data:'+type+';base64,'+btoa(raw))
  }
  return cache.get(name)
 }
 function css(s,from){
  return s.replace(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi,(_,url)=>'url("'+resource(url,from)+'")').replace(/<\/style/gi,'<\\/style')
 }
 for(const node of root.querySelectorAll('*')){
  const tag=node.localName
  if(tag==='link'){
   const name=node.rel==='stylesheet'&&local(node.getAttribute('href'),'index.html')
   if(name&&name.toLowerCase().endsWith('.css')){
    const style=root.ownerDocument.createElement('style')
    style.textContent=css(text(name),name)
    node.replaceWith(style)
   }else node.remove()
   continue
  }
  const src=tag==='img'&&node.getAttribute('src')
  for(const attr of [...node.attributes]){
   if(/^(?:on.*|src|srcset|href|xlink:href|action|formaction|target|autofocus|poster|background|ping|srcdoc|contenteditable)$/i.test(attr.name))node.removeAttribute(attr.name)
  }
  if(src){
   const url=/^data[:]image\/(?:png|jpeg|gif|webp);base64,/i.test(src)?src:resource(src,'index.html')
   if(url)node.setAttribute('src',url)
  }
  if(node.matches('button,input,textarea,select'))node.setAttribute('disabled','')
  if(tag==='style')node.textContent=css(node.textContent,'index.html')
  if(node.hasAttribute('style'))node.setAttribute('style',css(node.getAttribute('style'),'index.html'))
 }
 const policy="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'"
 $('#review iframe').srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="'+policy+'">'+template.innerHTML
 return name.slice(0,72).join('')+(name.length>72?'…':'')
}

let chosen,account,key='',busy=false,phase='',submitted=false,pollTimer,attempt=0
const visible=(id,on)=>{el(id).hidden=!on}
function stage(next){
 phase=next
 visible('fileProviders',next==='signIn'&&!fileLink)
 visible('fileLink',next==='signIn'&&!!fileLink)
 for(const id of ['signIn','verify','consent','progress','offline','shared'])visible(id,id===next)
 visible('otherEmail',['verify','consent'].includes(next))
 visible('retry',false)
 message('flowMessage','')
}
function retryLabel(){
 el('retry').textContent=el('retry').dataset.op==='progress'?t('继续查询进度','Check progress again'):t('继续本次发布','Resume this publish')
}
function translate(){
 if(!el('retry').hidden)retryLabel()
 for(const target of ['fileError','flowMessage'])message(target,el(target).dataset.code||'')
 if(!chosen)return
 const {files,size,renamed,omitted}=chosen
 el('fileSummary').textContent=files.length+t(' 个文件',' file'+(files.length===1?'':'s'))+' · '+(size<1024?size+' B':Math.ceil(size/1024)+' KB')
 el('changes').textContent=(renamed?t('首页将从 '+renamed+' 改名为 index.html。',renamed+' will become index.html. '):'')+
 (omitted.length?t('已略过 '+omitted.length+' 个系统文件。','Skipped '+omitted.length+' system files. '):'')+
 t('请移除隐私、密码和不用的文件。','Remove private data, passwords and unused files.')
 showChecks()
 const q=account?.quota
 el('quota').textContent=t('本次会新建一个公开网页。','This creates a new public site. ')+(q?t('静态网页名额已用 ','Static slots used ')+q.static+' / '+q.static_limit+(q.backend_limit?t(' · 后端 ',' · Backends ')+q.backend+' / '+q.backend_limit:''):'')
}
document.addEventListener('poplocale',translate)
function lock(on){
 busy=on
 for(const b of document.querySelectorAll('#review button,#review input,#drop button'))b.disabled=on
 const q=account?.quota
 el('publishNow').disabled=on||!el('agree').checked||!!(q&&(q.static>=q.static_limit||q.apps>=q.app_limit))
}
async function collect(roots){
 const list=[]
 let count=0,bytes=0
 async function add(entry,prefix){
  if(++count>maxFiles*2)fail('large')
  const path=clean(prefix+entry.name)
  if(entry.isDirectory){
   if(entry.name==='node_modules')fail('project')
   const reader=entry.createReader()
   for(;;){
    const batch=await new Promise((resolve,reject)=>reader.readEntries(resolve,reject))
    if(!batch.length)break
    for(const child of batch)await add(child,path+'/')
   }
  }else{
   const file=entry.isFile?await new Promise((resolve,reject)=>entry.file(resolve,reject)):entry
   if(!file.arrayBuffer)fail('read')
   if((bytes+=file.size)>archiveLimit||list.length>=maxFiles)fail('large')
   list.push({path:file.webkitRelativePath||path,file})
  }
 }
 if(roots.some(entry=>/(^|\/)node_modules(\/|$)/i.test(entry.webkitRelativePath||entry.name)))fail('project')
 if(roots.length>maxFiles)fail('large')
 for(const entry of roots)await add(entry,'')
 if(list.length===1&&!list[0].path.includes('/')&&/\.zip$/i.test(list[0].path)){
  try{return await readZip(new Uint8Array(await list[0].file.arrayBuffer()))}
  catch(e){fail(Object.hasOwn(messages,e.message)?e.message:'zip')}
 }
 checkCount(list.length,bytes)
 return Promise.all(list.map(async({path,file})=>({path,data:new Uint8Array(await file.arrayBuffer())})))
}
async function select(roots){
 if(!roots.length||busy||chosen)return
 lock(true)
 message('fileError','checking')
 visible('skillLink',false)
 visible('copyProblem',false)
 el('problemStatus').textContent=''
 try{
  const entries=await collect(roots)
  const kind=projectKind(entries)
  if(kind)fail(kind)
  const result=prepare(entries)
  result.diagnostics=scanSite(result.files)
  result.plan=repairPlan(result.files)
  result.original={files:result.files,size:result.size,diagnostics:result.diagnostics}
  result.pageName=preview(result.files)
  el('chosen').textContent=roots.length===1?(roots[0].webkitRelativePath||roots[0].name).split('/')[0]:roots[0].webkitRelativePath?.split('/')[0]||'index.html'
  el('fileList').replaceChildren(...result.files.map(f=>{const li=document.createElement('li');li.textContent=f.path;return li}))
  chosen=result
  message('fileError','')
  stage(hasPublishService?'signIn':'offline')
  translate()
  $('.hero').hidden=true
  // Keep the same agent and prompt available while the file review owns the hero area.
  $('.pathSteps').before(el('agent'))
  visible('review',true)
  el('reviewTitle').focus({preventScroll:true})
  window.scrollTo({top:0,behavior:'instant'})
  if(hasPublishService){
   const restored=await resume('publish').catch(()=>null)
   if(restored)acceptAccount(restored)
  }
 }catch(e){
  message('fileError',Object.hasOwn(messages,e.message)?e.message:'read')
  visible('skillLink',['project','nodeProject','viteProject'].includes(e.message))
  visible('copyProblem',true)
  el('drop').scrollIntoView({block:'center'})
 }finally{lock(false)}
}
for(const [button,input] of [['pickFile','webFile'],['pickFolder','webFolder']]){
 el(button).onclick=()=>el(input).click()
 el(input).onchange=e=>{select(Array.from(e.target.files));e.target.value=''}
}
document.addEventListener('dragover',e=>{
 if(!e.dataTransfer.types.includes('Files'))return
 e.preventDefault()
 if(el('desk').open){e.dataTransfer.dropEffect='none';return}
 e.dataTransfer.dropEffect=chosen||busy?'none':'copy'
 if(!chosen&&!busy)el('drop').classList.add('over')
})
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)el('drop').classList.remove('over')})
document.addEventListener('drop',e=>{
 e.preventDefault()
 el('drop').classList.remove('over')
 if(el('desk').open||modal.open||chosen||busy)return
 const entries=Array.from(e.dataTransfer.items||[]).filter(i=>i.kind==='file').map(i=>i.webkitGetAsEntry?.())
 select(entries.length&&entries.every(Boolean)?entries:Array.from(e.dataTransfer.files))
})

async function post(op,body={},session=key,extra={}){
 const binary=op==='upload'||op==='update'
 const headers={'Content-Type':binary?'application/zip':'application/json','X-Pop-Client':'1'}
 if(session)headers['X-Pop-Session']=session
 Object.assign(headers,extra)
 if(binary)headers['X-Publish-Public']='yes'
 const polling=op==='progress'||op==='track'
 const res=await fetch('/_publish/'+op,{method:'POST',headers,credentials:'same-origin',redirect:'error',
  body:binary?body:JSON.stringify(body),keepalive:op==='close'||op==='cancel',signal:AbortSignal.timeout(binary?360000:op==='inspect'||op==='review'?125000:45000)})
  .catch(e=>{
   if(polling&&(e.name==='TimeoutError'||e instanceof TypeError))fail('interrupted')
   throw e
  })
 // Gateways can return an HTML error instead of the bridge's JSON response.
 const data=await res.json().catch(()=>null)
 if(polling&&[408,500,502,503,504].includes(res.status)&&(!data?.error||data.error==='unavailable'))fail('interrupted')
 if(!data)fail(polling&&res.ok?'interrupted':'unavailable')
 if(!res.ok)fail(data.error||'unavailable')
 return data
}
let fileLink=''
function forget(){
 fileLink=''
 clearTimeout(pollTimer)
 if(key)post('close').catch(()=>{})
 key=''
 account=null
 el('account').textContent=''
 el('agree').checked=false
 el('otp').value=''
 el('creator').value=''
}
function reset(){
 clearSuccess()
 forget()
 renderRepair('autoRepair',null)
 visible('checks',true)
 chosen=null
 submitted=false
 $('#review iframe').removeAttribute('srcdoc')
 el('fileList').replaceChildren()
 el('shareURL').textContent=''
 for(const id of ['shareURL','openURL'])el(id).removeAttribute('href')
 visible('review',false)
 $('.launch').append(el('agent'))
 $('.hero').hidden=false
 lock(false)
 el('pickFile').focus()
 window.scrollTo({top:0,behavior:'instant'})
}
el('changeFiles').onclick=()=>{
 if(submitted&&phase!=='shared'&&!confirm(t('离开后将无法继续查询，已提交的发布不会被撤回。继续吗？','Leave this publish? Tracking will stop but a submitted publish will not be canceled.')))return
 reset()
}
window.addEventListener('pagehide',forget)
window.addEventListener('pageshow',e=>{if(e.persisted&&chosen)reset()})
el('otherEmail').onclick=async()=>{
 if(busy)return
 lock(true)
 try{
  if(account)await logout()
  forget();stage('signIn');el('creator').focus()
 }catch(e){message('flowMessage',e.message)}
 finally{lock(false)}
}
el('fileLink').querySelector('button').onclick=()=>{fileLink='';stage('signIn')}
function acceptAccount(result){
 fileLink=''
 account=result
 if(result.session)key=result.session
 signedIn(result.email)
 el('account').textContent=account.email
 firstName.reset(chosen.pageName)
 el('useRandom').checked=false
 el('agree').checked=false
 visible('firstChoice',true)
 stage('consent')
 translate()
 if(account.quota?.static>=account.quota?.static_limit)message('flowMessage','static_app_limit')
 else if(account.quota?.apps>=account.quota?.app_limit)message('flowMessage','app_limit')
}
el('agree').onchange=()=>lock(false)
async function auth(op){
 if(busy)return
 lock(true)
 message('flowMessage','')
 try{
  if(op==='start'){
   const data=await post(op,{email:el('creator').value.trim(),link:fileLink})
   key=data.session
   stage('verify')
  }else if(op==='resend'){
   await post(op)
   message('flowMessage','sent')
  }else{
   acceptAccount(await post(op,{code:el('otp').value,remember:true}))
  }
 }catch(e){
  if(e.message==='expired'){forget();stage('signIn')}
  message('flowMessage',e.message)
 }finally{
  lock(false)
  el('otp').value=''
  if(phase==='verify')el('otp').focus()
 }
}
el('signIn').onsubmit=e=>{e.preventDefault();auth('start')}
el('verify').onsubmit=e=>{e.preventDefault();auth('login')}
el('resend').onclick=()=>auth('resend')
function pause(code,op){
 message('flowMessage',code)
 lock(false)
 visible('progress',false)
 if(op){
  el('retry').dataset.op=op
  retryLabel()
  visible('retry',true)
  el('retry').onclick=()=>{attempt=0;publish(op)}
 }
}
async function publish(op,retries=0){
 stage('progress')
 visible('autoRepair',false)
 lock(true)
 message('flowMessage',op==='upload'?'uploading':retries?'reconnecting':'verifying')
 try{
  const extra={}
  if(chosen.repairing)extra['X-Pop-Repair']=chosen.repairKey
  else if(op==='upload'){
   if(chosen.label)extra['X-Pop-Label']=chosen.label
   if(chosen.plan&&!chosen.fixed&&globalThis.crypto?.subtle){
    const hash=await crypto.subtle.digest('SHA-256',pack(chosen.plan.files))
    extra['X-Pop-Plan']=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
   }
  }
  const {state,url,phase:step}=await post(op,op==='upload'?pack(chosen.files):{},key,extra)
  if(state==='verified'){
   if(!validLiveURL(url)||(chosen.label&&url!==publicHost(null,chosen.label)))return pause('mismatch')
   chosen.liveURL=url
   await checkLive()
   return
  }
  if(state==='failed')return pause('failed')
  if(state==='waiting_upload')return pause(state,'upload')
  if(++attempt>120)return pause('timeout','progress')
  message('flowMessage',step==='https'?'https':state)
  pollTimer=setTimeout(()=>publish('progress'),Math.min(1500+attempt*250,5000))
 }catch(e){
  const code=e.message
  if(op==='upload'&&['name_taken','invalid_label'].includes(code)){
   if(chosen.repairing)return pause('conflict')
   submitted=false
   stage('consent')
   el('agree').checked=false
   lock(false)
   message('flowMessage',code)
   firstName.focus()
   return
  }
  if(['expired','unauthorized'].includes(code))return pause('lost')
  if(code==='link_pending')return pause(code,'progress')
  if(code==='mismatch'||code==='no_release')return pause(code)
  if(op==='upload'&&(code==='unavailable'||e.name==='TimeoutError'||e instanceof TypeError))return pause('submission_unknown','progress')
  // Only poll a known submission. Never replay a write or a version mismatch.
  if(op==='progress'&&['interrupted','busy'].includes(code)){
   if(retries>=3)return pause('interrupted','progress')
   message('flowMessage','reconnecting')
   pollTimer=setTimeout(()=>publish('progress',retries+1),1500*2**retries)
   return
  }
  pause(code,['invalid_source','static_app_limit','app_limit','conflict','failed'].includes(code)?null:op)
 }
}
el('publishNow').onclick=()=>{
 if(busy||phase!=='consent'||!el('agree').checked||!key||submitted)return
 chosen.label=el('useRandom').checked?'':firstName.value()
 if(!el('useRandom').checked&&!firstName.valid())return
 submitted=true
 attempt=0
 publish('upload')
}
