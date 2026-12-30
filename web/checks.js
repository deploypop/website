// Preflight and browser results share a panel. Only render text and fixed messages.
function showChecks(){
 visible('checks',true)
 const audit=chosen.audit
 const issues=audit?.issues||chosen.diagnostics
 const status=audit?.status||(issues.length?'issues':'pass')
 const pass=status==='pass'
 el('checks').dataset.status=status
 el('checkBadge').textContent=pass?'✓':'!'
 el('checkTitle').textContent=audit?
   (pass?t('桌面和手机首页检查通过','Desktop and mobile checks passed'):
   status==='issues'?t('首页需要修复','Homepage needs attention'):
   t('首页检查未完成','Homepage checks incomplete')):
   (pass?t('未发现常见路径问题','No common path issues found'):t('发布前请核对','Review before publishing'))
 el('checkNote').textContent=audit?
   t('检查首屏、资源、脚本和页面宽度。按钮与业务流程请单独验证。','Checks cover initial rendering, resources, scripts and layout. Test interactions separately.'):
   (pass?t('文件检查在本机完成。上线后会再用浏览器检查。','Files checked locally. Browser checks run after publishing.'):
   t('建议先修复，再重新选择文件。','Fix these issues, then select your files again.'))
 visible('checkViews',!!audit?.views.length)
 el('checkViews').replaceChildren(...(audit?.views||[]).map(v=>{
  const row=document.createElement('div')
  row.dataset.state=v.status
  row.textContent=(v.width===390?t('手机','Mobile'):t('桌面','Desktop'))+' · '+v.width+'px · '+
    (v.status==='pass'?t('通过','Passed'):v.status==='issues'?t('异常','Issues'):t('待核对','Review'))
  return row
 }))
 visible('checkList',!!issues.length)
 el('checkList').replaceChildren(...issues.map(issue=>{
  const li=document.createElement('li')
  li.textContent=issueText(issue,en)
  return li
 }))
 el('agentHint').textContent=t('在项目里打开 Codex 或 Claude Code，粘贴修复任务。','Paste the task into Codex or Claude Code in your project.')
 const report=agentReport(issues,!!audit,en)
 for(const id of ['copyRepair','saveReport','agentHint'])visible(id,!!report)
 el('saveReport').onclick=report?()=>downloadReport(report):null
 visible('repairFallback',false)
 el('repairFallback').value=''
 visible('recheck',!!audit&&!pass&&!!key)
 showUploadRepair()
 if(audit){
  el('resultTitle').textContent=pass?t('网页已上线，可以分享','Your page is ready to share'):
    chosen.changed?t('版本待核对，请勿分享','Version unconfirmed. Do not share.'):
    t('已上线，建议先检查再分享','Live. Review before sharing.')
  el('shared').classList.toggle('needsReview',!pass)
  visible('copyURL',pass)
  for(const id of ['shareURL','openURL']){
   visible(id,!chosen.changed)
   if(chosen.changed)el(id).removeAttribute('href')
   else el(id).href=chosen.liveURL
  }
  el('shareURL').textContent=chosen.changed?'':chosen.liveURL
  if(pass)showSuccess()
 }
}
el('copyRepair').onclick=async()=>{
 const report=agentReport(chosen.audit?.issues||chosen.diagnostics,!!chosen.audit,en)
 if(!report)return
 const text=agentPrompt(report,en)
 try{
  await navigator.clipboard.writeText(text)
  message('flowMessage','repairCopied')
  el('agentHint').textContent=t(...messages.repairCopied)
 }catch{
  visible('repairFallback',true)
  el('repairFallback').value=text
  el('repairFallback').select()
 }
}
async function checkLive(){
 stage('progress')
 lock(true)
 message('flowMessage','inspecting')
 let notice=''
 if(!chosen.repairing)delete chosen.repairKey
 try{
  const {state,url,audit,repairKey}=await post('inspect',{},key,chosen.repairing?{'X-Pop-Repair':chosen.repairKey}:{})
  if(state!=='inspected'||url!==chosen.liveURL)fail('mismatch')
  if(!Array.isArray(audit?.views)||!Array.isArray(audit.issues)||!['pass','issues','incomplete'].includes(audit.status))fail('unavailable')
  if(audit.status==='pass'&&(audit.issues.length||audit.views.length!==2||![1440,390].every(width=>audit.views.some(v=>v.width===width&&v.status==='pass'))))fail('unavailable')
  if(!chosen.repairing){
   chosen.repairKey=repairKey
   if(chosen.fixed){chosen.plan=chosen.original=null;chosen.fixed=false}
  }
  chosen.audit=audit
  chosen.changed=false
  if(audit.status==='pass')forget()
 }catch(e){
  if(e.message==='mismatch')chosen.changed=true
  if(['expired','unauthorized'].includes(e.message)){forget();notice='lost'}
  if(e.message==='busy')notice='checkBusy'
  if(e.message==='link_pending'){chosen.changed=true;notice='link_pending'}
  chosen.audit={status:'incomplete',views:[],issues:[{code:chosen.changed&&notice!=='link_pending'?'changed':'unavailable'}]}
 }
 stage('shared')
 showChecks()
 message('flowMessage',notice)
 lock(false)
 if(chosen.audit.status==='pass'){
  el('publishedName').focus({preventScroll:true})
  window.scrollTo({top:0,behavior:'instant'})
 }else el('checks').scrollIntoView({block:'center'})
}
el('recheck').onclick=()=>{if(!busy&&key&&phase==='shared')checkLive()}

// Classify common source bundles without installing or running anything inside them.
function projectKind(entries){
 const pkg=entries.find(item=>/(^|\/)package\.json$/i.test(item.path))
 if(pkg&&pkg.data.length<524288){
  try{
   const manifest=JSON.parse(new TextDecoder().decode(pkg.data))
   if(manifest?.scripts?.start&&!/\bvite\s+preview\b/.test(manifest.scripts.start))return 'nodeProject'
   if(manifest?.devDependencies?.vite||manifest?.dependencies?.vite||/\bvite\s+build\b/.test(manifest?.scripts?.build))return 'viteProject'
  }catch{}
 }
 if(entries.some(f=>/(^|\/)vite\.config\.\w+$/i.test(f.path)))return 'viteProject'
 return ''
}
el('copyProblem').onclick=async()=>{
 const code=el('fileError').dataset.code
 if(!Object.hasOwn(messages,code))return
 const text=t('请在本机检查当前网页项目。','Review the current website locally. ')+t(...messages[code])+
   t('请解释原因，给出最小修复步骤，先不要上传、发布或展示任何密钥。',' Explain the cause and minimal fix. Do not upload, publish or expose secrets.')
 try{
  await navigator.clipboard.writeText(text)
  el('problemStatus').textContent=t('已复制','Copied')
 }catch{
  el('problemStatus').textContent=text
 }
}
