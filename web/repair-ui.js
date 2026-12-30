// A plan never mutates the input files. Rebuild the archive only from the
// version the owner reviewed, and invalidate any earlier publication consent.
function repairPlan(files){
 try{return repairSite(files)}catch{return null}
}
function renderRepair(id,plan,active,toggle,confirmUpdate){
 const host=el(id)
 host.replaceChildren()
 host.hidden=!plan
 if(!plan)return
 const add=(tag,text,action)=>{
  const n=document.createElement(tag)
  n.textContent=text
  if(action){n.type='button';n.onclick=action}
  host.append(n)
  return n
 }
 const count=plan.changes.length
 const model=plan.changes.some(c=>!c.mobile)
 host.dataset.fixed=String(active)
 add('strong',active?t('已修复 '+count+' 处 · 仅本机',count+' fixed on this device'):
  model?t('AI 找到 '+count+' 处可修复的问题','AI found '+count+' possible '+(count===1?'fix':'fixes')):
   t('建议适配手机屏幕','Improve mobile display'))
 const list=add('ul','')
 for(const c of plan.changes){
  const li=document.createElement('li')
  li.textContent=c.path+' · '+(c.mobile?t('添加手机屏幕宽度设置','Add mobile viewport'):c.from+' → '+c.to)
  list.append(li)
 }
 const note=active?(plan.diagnostics.length?t('仍有 '+plan.diagnostics.length+' 项需要核对。','Still needs review: '+plan.diagnostics.length+'. '):
    t('本机路径复查通过。','Local paths checked. '))+
    (confirmUpdate?t('当前线上版本尚未改变。','Your live site is unchanged.'):t('原文件未改变。请核对后再发布。','Originals unchanged. Review before publishing.')):
    t('修复只改本机副本，可撤销。','Changes stay on this device and can be undone.')
 add('p',note)
 const buttons=add('div','')
 const button=(label,action,key)=>{
  const b=add('button',label,action)
  b.dataset.fix=key
  buttons.append(b)
 }
 if(active){
  if(confirmUpdate)button(t('确认原址更新','Publish at same URL'),confirmUpdate,'publish')
  button(t('下载修复版 ZIP','Download fixed ZIP'),()=>{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([pack(plan.files)],{type:'application/zip'}))
   a.download='deploypop-fixed.zip'
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  },'download')
  button(t('撤销修复','Undo fixes'),toggle,'undo')
 }else button(model?t('AI 一键修复','Apply AI fixes'):t('一键适配手机','Apply mobile fix'),toggle,'apply')
}
function showUploadRepair(){
 const live=!!chosen.audit
 const valid=live?!!chosen.repairKey&&!chosen.changed&&!chosen.repairing:!submitted
 const plan=valid?chosen.plan:null
 const apply=()=>{
  if(busy||!chosen||chosen.plan!==plan||chosen.repairing)return
  const fixed=!chosen.fixed
  const next=fixed?plan:chosen.original
  chosen.pageName=preview(next.files)
  Object.assign(chosen,{fixed,files:next.files,size:next.size,diagnostics:next.diagnostics})
  el('agree').checked=false
  translate()
  lock(false)
 }
 const update=live&&chosen.repairKey&&key?()=>{
  if(busy||!chosen.fixed||phase!=='shared'||chosen.repairing)return
  if(!confirm(t('将修复版公开发布到原网址，替换当前版本。继续吗？','Publish the fixed files publicly at the same URL and replace the current version?')+'\n'+chosen.liveURL))return
  chosen.repairing=true
  chosen.plan=chosen.original=null
  chosen.audit=null
  chosen.fixed=false
  attempt=0
  visible('checks',false)
  renderRepair('autoRepair',null)
  publish('upload')
 }:null
 renderRepair('autoRepair',plan,!!chosen.fixed,apply,update)
 if(plan&&live&&chosen.fixed){
  visible('recheck',false)
  el('checkNote').textContent=t('上方是当前线上版本的检查结果。','The results above describe the current live version.')
 }else if(plan&&!live&&!chosen.fixed)el('checkNote').textContent=t('可在下方应用修复并预览。','Apply the fixes below to preview the changes.')
}
function downloadReport(report){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
 a.download='deploypop-repair.json'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function agentControls(id,issues,live){
 const host=el(id)
 const report=agentReport(issues,live,en)
 host.hidden=!report
 host.replaceChildren()
 if(!report)return
 const add=(tag,label)=>{
  const node=document.createElement(tag)
  node.textContent=label
  host.append(node)
  return node
 }
 const copy=add('button',t('复制给本地 AI','Copy for local AI'))
 const save=add('button',t('下载诊断单','Save report'))
 const note=add('p',t('在项目中打开 Codex 或 Claude Code，粘贴修复任务。','Paste the task into Codex or Claude Code in your project.'))
 copy.type=save.type='button'
 save.onclick=()=>downloadReport(report)
 copy.onclick=async()=>{
  const task=agentPrompt(report,en)
  try{
   await navigator.clipboard.writeText(task)
   note.textContent=t(...messages.repairCopied)
  }catch{
   if(!host.contains(copy))return
   const box=host.querySelector('textarea')||add('textarea','')
   box.readOnly=true
   box.value=task
   box.setAttribute('aria-label',copy.textContent)
   box.select()
  }
 }
}
