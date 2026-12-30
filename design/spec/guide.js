const $=id=>document.getElementById(id)
const root=document.documentElement, style=getComputedStyle(root)
const token=name=>style.getPropertyValue('--dp-'+name).trim()
const roles={page:'页面',panel:'面板',hover:'悬停',active:'选中',line:'分隔线',stroke:'控件边界',ink:'正文与主操作',quiet:'次要文字',brand:'品牌标志',link:'链接',focus:'键盘焦点',muted:'说明文字',success:'已通过',error:'出错',warning:'需注意',inverse:'反色文字'}
function paint(){
 $('palette').innerHTML=Object.entries(roles).map(([k,name])=>'<div><div class="swatch" style="background:var(--dp-'+k+')"></div>'+name+'<code>--dp-'+k+'</code><small>'+token(k)+'</small></div>').join('')
}
$('theme').onclick=()=>{
 const dark=root.dataset.theme==='dark'
 root.dataset.theme=dark?'light':'dark'
 $('theme').textContent=dark?'切换深色':'切换浅色'
 paint()
}
paint()
const type={title:'应用概览',section:'最近发布',body:'网页已上线，朋友可以打开。',note:'更新失败，上一版仍可访问。',code:'sunset-run.example'}
$('typeRows').innerHTML=Object.entries(type).map(([k,t])=>'<article><code>--dp-'+k+'</code><div style="font:var(--dp-'+k+')">'+t+'</div></article>').join('')
$('gaps').innerHTML=[1,2,3,4,6,8,12].map(k=>'<span><i style="width:'+token('gap-'+k)+'"></i>'+token('gap-'+k)+'</span>').join('')
function measure(){
 for(const node of document.querySelectorAll('.metric')){
  const button=node.previousElementSibling
  node.textContent='高 '+button.offsetHeight+' px　圆角 '+getComputedStyle(button).borderRadius
 }
}
measure()
window.addEventListener('resize',measure)

const slug=$('slug'),agree=$('accept'),send=$('send'),result=$('result')
let timer,failed=false
function validate(input,note){
 const valid=labelOK(input.value)
 input.setAttribute('aria-invalid',String(!valid))
 note.dataset.tone=valid?'':'error'
 note.textContent=valid?input.value+'.apps.deploypop.example':reservedNames.has(input.value)?'这个名称已保留，请换一个。':'请输入 3–32 位小写字母、数字或单连字符。以字母开头，结尾不能是连字符。'
 return valid
}
function clear(){
 agree.checked=false
 result.textContent=''
 send.disabled=true
 send.textContent='模拟公开发布'
 agree.disabled=!validate(slug,$('where'))
}
function busy(on){
 for(const id of ['pass','fail','slug','accept'])$(id).disabled=on
 send.setAttribute('aria-busy',String(on))
 send.disabled=true
}
function outcome(value){
 failed=value
 $('pass').setAttribute('aria-pressed',String(!failed))
 $('fail').setAttribute('aria-pressed',String(failed))
 clear()
}
$('pass').onclick=()=>outcome(false)
$('fail').onclick=()=>outcome(true)
slug.oninput=clear
agree.onchange=()=>{send.disabled=!agree.checked||!labelOK(slug.value)}
$('reset').onclick=()=>{
 clearTimeout(timer);busy(false)
 slug.value='sunset-run';outcome(false)
}
clear()
$('publish').onsubmit=e=>{
 e.preventDefault()
 if(send.disabled||!agree.checked||!labelOK(slug.value))return
 busy(true);result.textContent='';send.textContent='正在检查访问'
 timer=setTimeout(()=>{
  busy(false);agree.checked=false
  result.dataset.tone=failed?'error':'success'
  result.textContent=failed?'访问检查失败，草稿已保留。请检查后重新确认。':'模拟检查通过。分享网址为 '+slug.value+'.apps.deploypop.example，仅供本页演示。'
  send.textContent=failed?'重新确认后重试':'模拟发布完成'
  if(!failed)agree.disabled=true
 },1000)
}
$('name').oninput=()=>validate($('name'),$('reason'))
$('name').oninput()
$('focusField').onclick=()=>{$('name').focus();$('name').select()}
let loadTimer
function refresh(){
 const list=$('records')
 const set=on=>{
  list.setAttribute('aria-busy',String(on))
  for(const node of list.querySelectorAll('span,code')){
   node.classList.toggle('dp-skeleton',on)
   if(on)node.setAttribute('aria-hidden','true')
   else node.removeAttribute('aria-hidden')
  }
 }
 clearTimeout(loadTimer)
 set(true)
 loadTimer=setTimeout(()=>set(false),1500)
}
$('reload').onclick=refresh
$('refresh').onclick=()=>{location.hash='loading';refresh()}
const checks=['组件已列出默认、悬停、按下、焦点、禁用和等待状态。','检查深浅主题、中英文长文案、手机和低高度桌面。','键盘可操作，错误带文字，减少动态效果时仍看得懂进度。','分别从选文件和注册进入，验证后能继续，确认前没有上传。','检查超时、失败重试和访客地址。切换栏目时导航保持可用。','记录变更原因、复现路径、测试结果与尚未验证的范围。']
$('checks').innerHTML=checks.map(t=>'<label><input type="checkbox">'+t+'</label>').join('')
$('checks').onchange=()=>$('total').textContent='已检查 '+$('checks').querySelectorAll(':checked').length+' / '+checks.length
$('checks').onchange()
const links=[...document.querySelectorAll('nav a')]
function position(){
 const selected=window.scrollY+innerHeight>=document.documentElement.scrollHeight-1?links.at(-1):links.filter(a=>$(a.hash.slice(1)).getBoundingClientRect().top<=130).at(-1)||links[0]
 if(selected.hasAttribute('aria-current'))return
 for(const a of links)a.removeAttribute('aria-current')
 selected.setAttribute('aria-current','location')
 if(innerWidth<=760)selected.parentElement.scrollLeft=selected.offsetLeft-16
}
position()
window.addEventListener('scroll',position,{passive:true})
