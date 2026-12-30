const $=s=>document.querySelector(s)
const modal=$('#modal'), panel=$('#panel')
const t=(zh,english)=>en?english:zh
let en=new URLSearchParams(location.search).get('lang')==='en'
let mode='',step=0,playing=false,timer,guide=0
// The sample ships inside this script, so trying or downloading it needs no network.
const art=URL.createObjectURL(new Blob([runPage.svg],{type:'image/svg+xml'}))
const sampleBlob=()=>new Blob([Uint8Array.from(atob(runZip),c=>c.charCodeAt(0))],{type:'application/zip'})
$('#sampleLink').addEventListener('click',e=>{if(e.currentTarget.protocol!=='blob:')e.currentTarget.href=URL.createObjectURL(sampleBlob())})
document.querySelectorAll('[data-image]').forEach(img=>img.src=art)

// Loads the bundled sample ZIP into the same local review as a dropped file.
$('#trySample').onclick=async()=>{
 try{
  const data=sampleBlob()
  const files=new DataTransfer()
  files.items.add(new File([data],'sunset-run.zip',{type:'application/zip'}))
  $('#webFile').files=files.files
  $('#webFile').dispatchEvent(new Event('change'))
 }catch{
  $('#fileError').textContent=t('示例没有加载成功，请再试一次。','The sample did not load. Try again.')
 }
}
$('#openApps').onclick=()=>$('#myApps').click()
document.addEventListener('click',e=>{if(e.target.closest('[data-signup]'))$('#myApps').click()})
function localize(){
 document.dispatchEvent(new Event("poplocale"))
 document.documentElement.lang=t('zh-CN','en')
 document.title=t('DeployPop · 把网页分享给朋友','DeployPop · Share your webpage')
 document.querySelectorAll('[data-label]').forEach(x=>x.setAttribute('aria-label',x.dataset.label.split('|')[+en]))
 $('[data-log]').href='https://github.com/deploypop/.github/blob/main/build-log/'+t('README.zh-CN.md','README.md')
 if(modal.open)render()
 paintReel()
}
document.querySelectorAll('.language').forEach(b=>b.onclick=()=>{
 en=!en
 const url=new URL(location.href)
 url.searchParams.set('lang',en?'en':'zh')
 try{history.replaceState(null,'',url)}catch{}
 localize()
})
function show(type,n=0){
 mode=type
 if(type==='guide')guide=n
 step=0
 playing=false
 if(!modal.open)modal.showModal()
 render()
}
function frame(){
 return '<picnic-page></picnic-page>'
}
function render(){
 clearTimeout(timer)
 modal.className=mode
 modal.scrollTop=0
 $('#dialogName').textContent=mode==='demo'?t('发布演示 · 不会上传文件','Demo · No files uploaded'):mode==='guide'?t('新手指南 · 免费注册','Guide · Free signup'):t('示例网页','Sample website')
 if(mode==='demo')walk()
 if(mode==='sample')panel.innerHTML=frame()
 if(mode==='guide')begin()
 const host=$('picnic-page')
 if(host){
  const root=host.attachShadow({mode:'open'})
  root.innerHTML='<style>'+runPage.css.replace('body{',':host{display:block;height:100%;overflow:auto;overscroll-behavior:contain;')+':host{min-height:0;padding:16px 0}</style>'+runPage.body
  root.querySelector('img').src=art
  runPace(root,en)
  // The sample sizes itself from the window, so fit its phone layout to the frame instead.
  const page=root.querySelector('main')
  page.style.width='390px'
  page.style.zoom=Math.min(1,host.clientWidth/420)
 }
}
function begin(){
 const paths=[
 [t('先把网页从对话里拿出来','Save the page from your chat'),t('如果 AI 工具有“发布”或“分享网页”，先试试它。想用 DeployPop，可以请 AI 帮你导出文件。','If your AI tool has a publish option, you can try it first. To use DeployPop, ask your AI tool for the files.'),t('请把这个网页导出成 ZIP，包含 index.html 和用到的图片、样式。请告诉我解压后打开哪个文件能看到网页。','Export this site as a ZIP with index.html, images and styles. Tell me which file to open after unzipping it.')],
 [t('找到装着网页的文件夹','Find your website folder'),t('先解压下载的 ZIP。打开文件夹，双击 index.html，确认图片和文字都在。请把无关文件移出去。','Unzip your download. Open index.html and check that the page and images look right. Move unrelated files out of the folder.')],
 [t('先找到启动网页的项目','Find the project that runs your site'),t('地址里有 localhost 或 127.0.0.1？朋友用这个地址打不开你电脑上的网页。找到你启动它的项目文件夹。若不确定类型，可以先问 AI。','An address with localhost or 127.0.0.1 points to your own device. Find the folder where you started the site. Ask AI if you’re unsure of the project type.'),t('这是静态网页、Vite 还是 Node.js 应用？请告诉我应该在哪个文件夹里运行命令，以及哪些文件不能公开。','Is this a static page, Vite project or Node.js app? Which folder should I run commands in, and what must stay private?')]
 ]
 const [title,description,prompt]=paths[guide]
 panel.innerHTML='<article><h2>'+title+'</h2><p>'+description+'</p>'+
 (prompt?'<div class="snippet"><span>'+prompt+'</span><button data-copy aria-label="'+t('复制提问','Copy prompt')+'">@icon(copy)</button></div>':'')+
 '<p>{{静态网页可以直接拖到本页顶部，预览后用邮箱登录，再确认公开。|For static sites, drop the files at the top of this page, preview, sign in and confirm.}}</p><a class="pill hot" href="#upload" data-drop>{{选择网页|Choose website files}} @icon(arrow)</a><h3>{{用自己的 Agent 发布|Use your agent}}</h3><p>{{在本机用 Codex 或 Claude Code 打开项目，把发布指令粘贴进对话。|Open your local project in Codex or Claude Code and paste the publish prompt into chat.}}</p><a href="#agent" class="pill dark" data-drop>{{查看指令和步骤|Find prompts and steps}}</a><h3>{{用终端发布项目|Publish projects from a terminal}}</h3><ol>'+
 '<li>{{需要邮箱、Node.js 20 或更高版本、npm，并解锁系统凭据库。|You’ll need an email address, Node.js 20 or newer, npm and an unlocked system credential store.}}</li>'+
 '<li>{{打开终端（输入命令的窗口），输入 cd 和一个空格，把作品文件夹拖进窗口，再按回车。也可以用编辑器在项目里打开终端。|Open a terminal. Type cd and a space, drag the project folder into the window, then press Enter. Or open a terminal in the project from your editor.}}</li>'+
 '<li>{{复制下面这行到终端并回车。首次下载先核对包名和版本。|Paste this line into the terminal and press Enter. Check the package name and version before installing.}}<div class="snippet"><code>npx deploypop deploy</code><button data-copy aria-label="'+t('复制命令','Copy command')+'">@icon(copy)</button></div></li>'+
 '<li>{{在终端输入邮箱和 8 位验证码。核对清单和发布服务，确认没有隐私内容再同意公开。看到“可分享”后，把链接发给朋友。|Enter your email and 8-digit code in the terminal. Check the files and service. Confirm public access only if nothing is private. Share the link once it’s ready.}}</li></ol>'+
 '<div class="actions"><button class="pill hot" data-demo>@icon(play) {{看发布演示|Watch demo}}</button><a href="#install" data-drop>{{看安装步骤|Install steps}}</a><a target="_blank" rel="noopener" href="https://github.com/deploypop/cli">{{详细说明|Docs}} @icon(external)</a></div></article>'
}
function walk(){
 const steps=[
 [t('找到做好的网页','Find your webpage'),t('假设你用 AI 做了一个配速计算器。把网页和用到的文件放进同一个文件夹，打开网页检查一下。','Imagine you made a pace calculator with AI. Keep the page and its files in one folder. Open the page to check it looks right.'),t('打开终端','Open terminal')],
 [t('在作品文件夹打开终端','Start in the right folder'),t('终端是输入命令的窗口。把图中这行粘贴进去，按回车。首次下载时，先核对包名和版本。','Open a terminal in this folder. Paste the command shown here and press Enter. Check the package name and version before installing.'),t('运行命令','Run command')],
 [t('验证你的邮箱','Verify your email'),t('第一次发布，在终端输入邮箱，再填入邮件里的 8 位验证码。这里用虚构信息演示。','The first time, enter your email and the 8-digit code from your inbox in the terminal. The details shown here are fictional.'),t('模拟验证','Simulate sign-in')],
 [t('这些文件能公开吗？','Ready to go public?'),t('公开后，任何人都能打开网页。核对服务和上传清单，确认没有隐私或密码再继续。','Anyone will be able to open the page. Check the service and files for private information or passwords before confirming.'),t('模拟公开发布','Simulate publishing')],
 [t('把链接发给朋友','Share your link'),t('等终端显示“可分享”，复制链接发给朋友。这里会模拟发送，不会访问你的聊天软件。','When the terminal says the page is ready, copy the link and send it to a friend. This is a simulated chat.'),t('模拟发送','Simulate sending')],
 [t('朋友点开就能看','Your friend opens it'),t('不用登录，也不用下载文件。现在你就是收到链接的朋友，点一下 10 公里试试。','No login or downloads. You’re the friend now. Tap 10 km to try it.'),t('再看一次','Replay')]
 ]
 const files='<div class="files"><b>&lt;/&gt;</b> index.html</div><div class="files"><b>{ }</b> pace.css, pace.js</div><div class="files"><img src="'+art+'" alt=""> track.svg</div>'
 const url='sunset-run.apps.deploypop.com'
 const screens=[
 '<div class="finder"><div>@icon(folder) sunset-run</div>'+files+'<div class="thumb"><img src="'+art+'" alt=""><strong>{{日落跑道|Sunset Run}}</strong></div></div>',
 '<code><i>sunset-run ›</i> <span class="typed">npx deploypop deploy</span></code>',
 '<code><i>✓</i> npx deploypop deploy</code><p>{{邮箱|Email}}</p><code>alex@example.com</code><p>{{邮件验证码|Email code}}</p><code class="otp">•••• ••••</code>',
 '<code>DeployPop / sunset-run</code>'+files+'<div class="alert">@icon(globe) {{公开访问|Public access}}</div><code>{{确认发布吗？|Publish now?}} (y/N)</code>',
 '<div class="ready">@icon(check) {{可分享|Ready to share}}</div><code>https://'+url+'</code><div class="bubble">{{今天配速多少？|What pace today?}}</div><div class="message"><img alt="" src="'+art+'"><span>{{日落跑道|Sunset Run}}<small>'+url+'</small></span></div>',
 '<div class="receiver">'+frame()+'</div>'
 ]
 const [title,body,next]=steps[step]
 if(step===5)playing=false
 const visual=step>0&&step<4?'<div class="term"><div class="cap">● ● ●　{{终端示意|Terminal demo}}</div>'+screens[step]+'</div>':screens[step]
 panel.innerHTML='<div class="walk"><div class="stage step'+step+'">'+visual+'</div><section class="story">'+
 '<div class="progress">'+steps.map(([name],i)=>'<button data-step="'+i+'" aria-label="'+name+'" class="'+(i<=step?'lit':'')+'" '+(i===step?'aria-current="step"':'')+'></button>').join('')+'</div>'+
 '<div class="counter"><span>0'+(step+1)+' / 06</span><button id="toggle" '+(step===5?'hidden':'')+'>'+(playing?'@icon(pause) {{暂停|Pause}}':'@icon(play) {{自动播放|Play}}')+'</button></div>'+
 '<div aria-live="polite"><h2>'+title+'</h2><p>'+body+'</p></div>'+
 '<div class="actions"><button class="prev" aria-label="'+t('上一步','Previous')+'" '+(!step?'disabled':'')+'>@icon(arrow)</button><button id="next" class="pill hot">'+next+(step===5?' @icon(refresh)':' @icon(arrow)')+'</button></div></section></div>'
 if(playing)timer=setTimeout(()=>{step++;render()},5500)
}
function go(n,play=false){
 step=n
 playing=play
 const focused=document.activeElement.id
 render()
 if(['toggle','next'].includes(focused))$('#'+focused).focus({preventScroll:true})
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.hasAttribute('data-demo'))show('demo')
 if(b.hasAttribute('data-sample'))show('sample')
 if(b.hasAttribute('data-guide'))show('guide',+b.dataset.guide)
 if(b.hasAttribute('data-step'))go(+b.dataset.step)
 if(b.classList.contains('prev'))go(step-1)
 if(b.id==='toggle')go(step,!playing)
 if(b.id==='next')go((step+1)%6,step===5&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
 if(b.classList.contains('closeButton'))modal.close()
 if(b.hasAttribute('data-copy')){
  const text=b.previousElementSibling.querySelector('.'+t('zh','en'))||b.previousElementSibling
  try{await navigator.clipboard.writeText(text.textContent);const idle=b.innerHTML;b.innerHTML='@icon(check)';setTimeout(()=>{b.innerHTML=idle},1800)}
  catch{const range=document.createRange();range.selectNodeContents(text);getSelection().removeAllRanges();getSelection().addRange(range);b.textContent=t('已选中','Selected')}
 }
})
modal.addEventListener('close',()=>{clearTimeout(timer);panel.replaceChildren()})
modal.addEventListener('click',e=>{
 if(e.target!==modal)return
 const r=modal.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&modal.open&&playing)go(step)})

// Scripted replay of the website flow. Everything shown is drawn locally; nothing is uploaded or sent.
const tour=$('.tourStage'),tourSteps=[...document.querySelectorAll('.tourSteps button')],tourCursor=$('.tCursor'),tourFile=$('.tFile')
const tourAt=[0,3200,7600,17800,21000],tourEnd=26500
const tourType=[['#tEmail','you@example.com',8600,10000,'email'],['#tCode','48210937',11700,12900,'code']]
let tourTime=0,tourCue=0,tourPaused=false,tourSeen=false,tourRaf=0,tourLast
const tourSet=o=>Object.assign(tour.dataset,o)
function tourPlace(el,sel,dx=.5,dy=.5){
 const s=tour.getBoundingClientRect(),r=$(sel).getBoundingClientRect()
 el.style.left=((r.left+r.width*dx-s.left)/s.width*100)+'%'
 el.style.top=((r.top+r.height*dy-s.top)/s.height*100)+'%'
}
const tourPoint=(sel,dx,dy)=>tourPlace(tourCursor,sel,dx,dy)
const tourClick=()=>{tourCursor.classList.add('press');setTimeout(()=>tourCursor.classList.remove('press'),220)}
const tourCues=[
 [500,()=>tourPoint('.tFile',.3,.5)],
 [1400,()=>{tourSet({grab:'true'});tourPlace(tourFile,'.tZone',.62,.55);tourPoint('.tZone',.55,.6)}],
 [2300,()=>tourSet({over:'true'})],
 [3200,()=>tourSet({scene:'1',over:'false',grab:'false'})],
 [4500,()=>tourPoint('.tFix')],
 [5500,tourClick],[5700,()=>tourSet({fixed:'true'})],
 [7600,()=>tourPoint('#tEmailBox',.3,.6)],
 [8400,tourClick],
 [10300,()=>tourPoint('.tSend')],
 [11100,tourClick],[11300,()=>tourSet({auth:'code'})],
 [13200,()=>tourPoint('.tVerify')],
 [14000,tourClick],[14200,()=>tourSet({auth:'go'})],
 [15000,()=>tourPoint('.tAgree i')],
 [15800,tourClick],[15950,()=>tourSet({agreed:'true'})],
 [16500,()=>tourPoint('.tGo')],
 [17300,tourClick],
 [17800,()=>tourSet({scene:'2'})],
 [19000,()=>tourPoint('.tCopy')],
 [19800,tourClick],[20000,()=>tourSet({copied:'true'})],
 [21000,()=>tourSet({scene:'3'})],
 [22400,()=>tourPoint('.tLink')],
 [23300,tourClick],[23500,()=>tourSet({opened:'true'})]
]
function tourReset(){
 for(const k of Object.keys(tour.dataset))delete tour.dataset[k]
 tourSet({scene:'0',auth:'email'})
 tourFile.removeAttribute('style');tourCursor.removeAttribute('style')
 tourCue=0
}
function tourPaint(){
 while(tourCue<tourCues.length&&tourCues[tourCue][0]<=tourTime)tourCues[tourCue++][1]()
 let typing=''
 for(const [sel,str,from,to,name] of tourType){
  const v=str.slice(0,Math.round(str.length*Math.max(0,Math.min(1,(tourTime-from)/(to-from)))))
  if($(sel).textContent!==v)$(sel).textContent=v
  if(tourTime>=from-400&&tourTime<to+300)typing=name
 }
 if(tour.dataset.typing!==typing)tour.dataset.typing=typing
 const now=tourAt.findLastIndex(start=>tourTime>=start)
 tourSteps.forEach((b,i)=>{
  const fill=i<now?1:i>now?0:(tourTime-tourAt[i])/((tourAt[i+1]||tourEnd)-tourAt[i])
  b.style.setProperty('--fill',String(Math.min(1,fill)))
  if(i===now)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')
 })
}
function tourTick(ts){
 if(tourLast!=null)tourTime+=ts-tourLast
 tourLast=ts
 if(tourTime>=tourEnd){tourTime=0;tourReset()}
 tourPaint()
 tourRaf=requestAnimationFrame(tourTick)
}
function tourUpdate(){
 cancelAnimationFrame(tourRaf);tourLast=null
 const active=tourSeen&&!tourPaused&&!document.hidden&&!modal.open
 $('.tourToggle').setAttribute('aria-label',tourPaused?t('播放演示','Play animation'):t('暂停演示','Pause animation'))
 $('.tourToggle').classList.toggle('paused',tourPaused)
 tourPaint()
 if(active)tourRaf=requestAnimationFrame(tourTick)
}
function tourSeek(ms){tourReset();tourTime=ms;tourPaint()}
$('.tourToggle').onclick=()=>{tourPaused=!tourPaused;tourUpdate()}
tourSteps.forEach((b,i)=>b.onclick=()=>{tourSeek(tourAt[i]);tourPaused=false;tourUpdate()})
if(matchMedia('(prefers-reduced-motion: reduce)').matches){tourPaused=true;tourSeek(20500)}
document.addEventListener('visibilitychange',tourUpdate)
new MutationObserver(tourUpdate).observe(modal,{attributes:true,attributeFilter:['open']})
new IntersectionObserver(entries=>{tourSeen=entries.at(-1).isIntersecting;tourUpdate()},{threshold:.35}).observe(tour)

// All six scenes share one clock. No network, shell or clipboard access.
const reel=$('.reel'),segments=[...document.querySelectorAll('.tracks button')]
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const shots=[
 [3600,'请 Codex 发布网页','Ask Codex to publish'],
 [2600,'核对网页和配图','Check the page and image'],
 [2900,'确认可以公开','Approve public access'],
 [2850,'Codex 发布并检查链接','Codex checks the link'],
 [4100,'复制链接，发给朋友','Send the link to a friend'],
 [4400,'朋友手机点开，无需登录','No sign-in for your friend']
]
const startAt=shots.map((_,i)=>shots.slice(0,i).reduce((s,[ms])=>s+ms,0))
const duration=startAt.at(-1)+shots.at(-1)[0]
let elapsed=reduced.matches?duration-1500:0, paused=reduced.matches, visible=true, raf=0,lastFrame
function paintReel(){
 if(!reel)return
 const index=startAt.findLastIndex(start=>elapsed>=start)
 const at=elapsed-startAt[index]
 const progress=(start,len)=>Math.max(0,Math.min(1,(at-start)/len))
 const type=(selector,str,start,len)=>{
  const el=$(selector),v=str.slice(0,Math.round(str.length*progress(start,len)))
  if(el.textContent!==v)el.textContent=v
 }
 const assign=(key,value)=>{if(reel.dataset[key]!==value)reel.dataset[key]=value}
 assign('shot',String(index))
 assign('paused',String(paused))
 assign('done',String(at>=[1650,1500,1430,1520,1240,0][index]))
 assign('sent',String(index===4&&at>=1950))
 assign('tapped',String(index===4&&at>=3120))
 const subtitle=shots[index][en?2:1]
 if($('#subtitle').textContent!==subtitle)$('#subtitle').textContent=subtitle
 const label=paused?t('播放首屏演示','Play homepage demo'):t('暂停首屏演示','Pause homepage demo')
 if($('.playToggle').getAttribute('aria-label')!==label)$('.playToggle').setAttribute('aria-label',label)
 if(index===0)type('#prompt',t('帮我把这个网页发布出去','Publish this page for me.'),0,1370)
 if(index===4){
  const x=progress(100,950)
  $('.pointer').style.setProperty('--cursor-x',(7*(1-x)*(1-x))+'cqw')
  $('.pointer').style.setProperty('--cursor-y',(6*(1-x)*(1-x))+'cqw')
 }
 segments.forEach((segment,i)=>{
  const fill=index>i?1:index<i?0:progress(0,shots[index][0])
  if(segment.style.getPropertyValue('--fill')!==String(fill))segment.style.setProperty('--fill',String(fill))
  if(i===index&&!segment.hasAttribute('aria-current'))segment.setAttribute('aria-current','step')
  if(i!==index&&segment.hasAttribute('aria-current'))segment.removeAttribute('aria-current')
 })
}
function tick(ts){
 if(lastFrame!=null)elapsed=(elapsed+ts-lastFrame)%duration
 lastFrame=ts
 paintReel()
 raf=requestAnimationFrame(tick)
}
function updateReel(){
 if(!reel)return
 cancelAnimationFrame(raf)
 lastFrame=null
 const active=visible&&!paused&&!document.hidden&&!modal.open
 reel.classList.toggle('still',!active)
 paintReel()
 if(active)raf=requestAnimationFrame(tick)
}
if(reel){$('.playToggle').onclick=()=>{paused=!paused;updateReel()}
$('.restart').onclick=()=>{elapsed=0;paused=false;updateReel()}}
segments.forEach((b,i)=>b.onclick=()=>{
 elapsed=startAt[i]+shots[i][0]-650
 paused=true
 updateReel()
})
reduced.addEventListener('change',()=>{if(reduced.matches){paused=true;updateReel()}})
document.addEventListener('visibilitychange',updateReel)
new MutationObserver(updateReel).observe(modal,{attributes:true,attributeFilter:['open']})
if(reel)new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;updateReel()},{threshold:0}).observe(reel)

localize()
updateReel()

panel.addEventListener('click',e=>{if(e.target.closest('[data-drop]'))modal.close()})
