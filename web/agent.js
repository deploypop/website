;(()=>{
 const root=document.documentElement
 const tasks=[...document.querySelectorAll('[data-task]')]
 let task='publish',revision=0
 const savedKey='deploypop-theme'
 try{if(localStorage.getItem(savedKey)==='light')root.dataset.theme='light'}catch{}
 function themeLabel(){
  const light=root.dataset.theme==='light'
  $('#theme').setAttribute('aria-label',light?t('切换到深色','Use dark theme'):t('切换到浅色','Use light theme'))
 }
 $('#theme').onclick=()=>{
  root.dataset.theme=root.dataset.theme==='light'?'dark':'light'
  themeLabel()
  try{localStorage.setItem(savedKey,root.dataset.theme)}catch{}
 }
 const menu=$('#navMenu')
 function toggleMenu(open){
  menu.setAttribute('aria-expanded',String(open))
  $('#siteLinks').classList.toggle('expanded',open)
 }
 menu.onclick=()=>{
  const open=menu.getAttribute('aria-expanded')==='false'
  toggleMenu(open)
  if(open)$('#siteLinks a').focus()
 }
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){toggleMenu(false);menu.focus()}
 })
 document.addEventListener('click',e=>{if(!menu.contains(e.target))toggleMenu(false)})
 document.addEventListener('focusin',e=>{if(!e.target.closest('.siteNav'))toggleMenu(false)})
 matchMedia('(max-width:1050px)').addEventListener('change',()=>toggleMenu(false))
 function openCLI(){
  if(location.hash==='#cli'||location.hash==='#offlineGuide')$(location.hash).open=true
 }
 window.addEventListener('hashchange',openCLI)
 $('a[href="#cli"]').onclick=()=>$('#cli').open=true
 $('#fallbackGuide').onclick=()=>$('#offlineGuide').open=true
 openCLI()

 // Never interpolate an arbitrary hosting domain into a command handed to an agent.
 const guide=String(/*guide*/)
 const loopback=location.protocol==='http:'&&location.hostname==='127.0.0.1'
 const guideURL=loopback||location.origin==='https://hello.apps.deploypop.com'?location.origin+'/deploy':'https://deploypop.com/deploy'
 const offline=location.protocol==='file:'
 $('#guideLink').href=offline?URL.createObjectURL(new Blob([guide],{type:'text/plain;charset=utf-8'})):guideURL
 const clipboard=[
  [$('#copyAgent'),$('#agentPrompt'),$('#copyResult')],
  [$('#copyGuide'),$('#guideText'),$('#guideResult')]
 ]
 for(const [button,source,status] of clipboard){
  button.onclick=async()=>{
   if(button.hasAttribute('aria-busy'))return
   const current=revision
   status.textContent=''
   status.removeAttribute('data-tone')
   button.setAttribute('aria-busy','true')
   try{
    await navigator.clipboard.writeText(source.value||source.textContent)
    if(current!==revision)return
    status.dataset.tone='success'
    status.textContent=t('已复制。切回项目对话，粘贴并发送。','Copied. Paste and send in your project chat.')
   }catch{
    if(current!==revision)return
    if(source.tagName==='TEXTAREA'){
     source.hidden=false
     source.focus()
     source.select()
    }else{
     const range=document.createRange()
     range.selectNodeContents(source)
     const selection=window.getSelection()
     selection.removeAllRanges()
     selection.addRange(range)
    }
    status.dataset.tone='warning'
    status.textContent=t('无法自动复制。请手动复制选中的文字。','Copy blocked. Copy the selected text manually.')
   }finally{if(current===revision)button.removeAttribute('aria-busy')}
  }
 }
 function refresh(){
  revision++
  themeLabel()
  for(const [button,,status] of clipboard){
   button.removeAttribute('aria-busy')
   status.removeAttribute('data-tone')
   status.textContent=''
  }
  tasks.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.task===task)))
  const publish=task==='publish'
  const action=publish?t('自动准备 DeployPop 工具，检查并发布当前项目，等我在本机浏览器确认公开后才上传，验收通过后把网址发给我。','set up DeployPop, check and publish this project, wait for my approval in the local browser before uploading, and return the verified URL.'):
    t('自动准备 DeployPop 工具，只在本机检查当前项目并列出待上传文件，不要修改、登录、上传或发布。','set up DeployPop and only check this project locally, listing the files without editing, signing in, uploading or publishing.')
  $('#agentPrompt').textContent=t('请按 '+guideURL+' '+action,'Follow '+guideURL+' to '+action)
  $('#guideText').hidden=true
  $('#guideText').value=t('请按下方手册'+action,'Follow the guide below to '+action)+'\n\n'+guide
  $('#copyAgent span').textContent=publish?t('复制发布指令','Copy publish prompt'):t('复制检查指令','Copy check prompt')
  $('#copyGuide span').textContent=publish?t('复制发布指令和完整手册','Copy publish prompt with guide'):t('复制检查指令和完整手册','Copy check prompt with guide')
  $('#copyResult').textContent=publish?t('无需手动安装 Skill。首次使用在浏览器验证邮箱。','No manual skill setup. Verify your email in the browser on first use.'):t('仅本机检查，无需登录，不会上传。','Local check only. No sign-in or upload.')
 }
 tasks.forEach((b,i)=>{
  b.onclick=()=>{task=b.dataset.task;refresh()}
  b.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
   e.preventDefault()
   const next=tasks[e.key==='Home'?0:e.key==='End'?1:1-i]
   next.focus()
   next.click()
  }
 })
 document.addEventListener('poplocale',refresh)
 refresh()
})();
