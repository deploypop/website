// Shared by local file review and My apps. The file objects stay in this tab.
let signedEmail='',enabled=[],revision=0
function signedIn(email){
 revision++
 signedEmail=email||''
 document.body.classList.toggle('signedIn',!!signedEmail)
}
async function readIdentity(){
 const current=revision
 try{
  const r=await fetch('/_publish/identity',{headers:{'X-Pop-Client':'1'},credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(8000)})
  if(!r.ok)return
  const data=await r.json()
  enabled=data.providers||[]
  if(revision===current)signedIn(data.email)
  renderProviders()
 }catch{} // Email sign-in remains usable when provider discovery fails.
}
const initialIdentity=hasPublishService?readIdentity():Promise.resolve()
async function resume(purpose,alive=()=>true){
 // My apps checks the device cookie directly, even if the homepage lookup
 // is still pending or a different tab has signed in since it completed.
 if(purpose==='publish')await initialIdentity
 if(leaving)await leaving
 if(!alive()||(purpose==='publish'&&!signedEmail))return
 try{
  const result=await post('resume',{purpose},'')
  if(!alive()){
   post('close',{},result.session).catch(()=>{})
   return
  }
  if(!result.session||!result.email)throw Error('unavailable')
  signedIn(result.email)
  return result
 }catch(e){
  if(!alive())return
  if(['expired','unauthorized'].includes(e.message))signedIn('')
  else throw e
 }
}
let leaving
async function logout(){
 signedIn('')
 leaving=post('logout',{},'').catch(()=>{throw Error('logoutFailed')})
 try{await leaving}finally{leaving=null}
}
const providerName=name=>name==='wechat'?t('微信','WeChat'):name==='google'?'Google':'GitHub'
const bindings={}
function providerButtons(id,onSelect){
 bindings[id]=onSelect
 renderProviders()
}
function renderProviders(){
 for(const [id,select] of Object.entries(bindings)){
  const box=el(id)
  if(box.dataset.pending)continue
  const link=id==='linkProviders'
  const order=en?['google','github','wechat']:['wechat','google','github']
  box.replaceChildren()
  for(const name of order.filter(name=>enabled.includes(name))){
   const button=document.createElement('button')
   button.type='button'
   button.className='dp-button'
   button.dataset.size='form'
   button.dataset.provider=name
   const label=providerName(name)
   button.textContent=link?t('绑定 '+label,'Link '+label):t(name==='wechat'?'微信扫码登录':'使用 '+label+' 登录','Continue with '+label)
   button.onclick=()=>select(name,box,button)
   box.append(button)
  }
  if(link)el('linkOptions').hidden=!box.childElementCount
  else if(box.childElementCount){
   const divider=document.createElement('span')
   divider.textContent=t('或使用邮箱','Or use email')
   box.append(divider)
  }
 }
}
document.addEventListener('poplocale',renderProviders)
async function authorize(name,box,button,alive){
 const popup=window.open('about:blank','_blank','popup,width=540,height=720')
 if(!popup)throw Error('popup')
 popup.opener=null
 let flow,cancelled=false
 const cancel=document.createElement('button')
 cancel.type='button'
 cancel.textContent=t('取消授权','Cancel sign-in')
 cancel.onclick=()=>{cancelled=true}
 box.dataset.pending='yes'
 button.setAttribute('aria-busy','true')
 box.append(cancel)
 try{
  const start=await post('authorize',{provider:name,purpose:box.id==='fileProviders'?'publish':'manage',link:box.id==='linkProviders'},'')
  flow=start.flow
  if(!alive()||cancelled)throw Error('cancelled')
  popup.location.replace(start.url)
  const end=Date.now()+300000
  while(Date.now()<end){
   await new Promise(done=>setTimeout(done,1000))
   if(!alive()||cancelled)throw Error('cancelled')
   const result=await post('finish',{flow},'')
   if(result.state==='waiting')continue
   flow=''
   if(result.email&&!result.link)signedIn(result.email)
   return result
  }
  throw Error('expired')
 }catch(e){
  if(e.message==='unauthorized')throw Error('oauth')
  throw e
 }finally{
  if(flow)post('cancel',{flow},'').catch(()=>{})
  try{popup.close()}catch{}
  delete box.dataset.pending
  button.removeAttribute('aria-busy')
  cancel.remove()
  if(alive())button.focus()
 }
}
function linkPrompt(name){
 return t('验证邮箱后将绑定 '+providerName(name)+'。已有网页请使用发布时的邮箱。','Verify your email to link '+providerName(name)+'. Use the email you originally published with.')
}
providerButtons('fileProviders',async(name,box,button)=>{
 if(busy)return
 lock(true)
 message('flowMessage','')
 const draft=chosen
 try{
  const a=await authorize(name,box,button,()=>draft===chosen)
  if(draft!==chosen)return
  if(a.link){
   fileLink=a.link
   el('fileLink').querySelector('span').textContent=linkPrompt(name)
   stage('signIn')
  }else acceptAccount(a)
 }catch(e){message('flowMessage',e.message)}
 finally{lock(false)}
 if(fileLink)el('creator').focus()
 else if(!account)button.focus()
})
