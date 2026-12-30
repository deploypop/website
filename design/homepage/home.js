function landing(){
 const steps=[
  ['01','选好网页文件','只有一个网页就选 HTML。还有图片或样式文件？把它们放在一起，选择整个文件夹或 ZIP。'],
  ['02','预览并确认公开','检查手机排版，验证邮箱，选好网址。确认前，网页文件留在你的设备上。'],
  ['03','把链接发给朋友','等访问检查通过，再复制网址。朋友打开的是你的作品，你可以回控制台更新或下线。']
 ]
 const faq=[
  ['我没有网页文件，可以先试吗？','可以。点「用这个示例体验发布」，就能用日落跑道走完整个流程。这个评审版只在本机演示，刷新后清空。'],
  ['选择文件后，其他人就能看到了吗？','选文件只会在本机预览。正式发布需要验证邮箱并确认公开，知道网址的人都能打开。请先移除私人资料。这个演示版不会上传文件。'],
  ['我用 AI 做的网页，应该选哪个文件？','单个网页选 HTML。多文件静态网站的根目录要有 index.html，最多 500 个文件，解压后不超过 24 MB。需要构建的工程请先导出静态成品。需要服务器的项目请查看 CLI 或 Skill 的使用说明。'],
  ['为什么示例能点，我的网页却不能？','内置作品已预先检查。你选择的文件只做静态预览，脚本、表单和外部资源会停用，发布后请重新检查完整功能。'],
  ['我可以把演示网址发给别人吗？','这里的 .example 地址仅供演练。登录、发布和访问检查均为模拟，只有当前标签页能体验。']
 ]
 return `<div class="publicHome">
 <section class="pitch proposal">
  <div class="intro">
   <h1>把电脑里的网页<br>变成一个链接<span>。</span></h1>
   <p>先在本机预览，确认后再发布。<br>朋友用手机点开链接就能用。</p>
   <div class="dropzone quickPick"><div class="heroActions">
   ${btn('pick','选择 HTML 或 ZIP','upload','btn primary lg')}
   ${btn('folder','选择文件夹','folder','btn lg')}
   </div>
   <div class="dragCopy">也可以直接把网页文件拖到这里</div>
   <div class="readState"><span class="spinner"></span>正在读取网页… ${btn('stopRead','取消','','quiet')}</div>
   <div class="msg" role="alert"></div></div>
   <div class="resumeArea"></div>
  </div>
  <div class="runner" id="examples">
   ${skyline()}
   <section class="demoWindow" aria-label="可以操作的配速计算器">
    <div class="windowBar"><span class="lights"><i></i><i></i><i></i></span><span class="windowURL">${icon('lock',12)}sunset-run.apps.deploypop.example</span><span class="tag">示例</span></div>
    <div class="miniRun"></div>
   </section>
   ${btn('sample0','用这个示例体验发布 '+icon('arrow',15),'','runnerLink')}
  </div>
  <div class="prototype">${icon('lock',13)}本地评审版 · 不发送邮件，不上传文件，不会公开</div>
 </section>
 <section class="lower process" id="how"><h2>第一次发布怎么做？</h2>
 <div class="guideSteps">${steps.map(([i,h,p])=>`<div><b>${i}</b><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>
 ${link('drop','打开文件选择页 '+icon('arrow'),'btn')}
 </section>
 <section class="lower" id="faq"><h2>常见问题</h2>${faq.map(([h,p])=>`<details><summary>${h}${icon('plus')}</summary><p>${p}</p></details>`).join('')}</section>
 <footer class="foot flex between">${brand()+link('drop','发布网页')+link('how','使用指南')+link('faq','常见问题')+btn('top','回到顶部','','quiet')}</footer></div>`
}

// 只在首页收紧内置配速计算器的排版。文件预览仍由原有的受限 iframe 处理。
function mountRunner(){
 const host=page.querySelector('.miniRun')
 if(host.firstChild)return
 const css=`html{color-scheme:light}body{display:block;padding:0;background:#fffdf4;min-height:0}
 main{width:100%;max-width:none;border-radius:0;box-shadow:none}
 header{padding:11px 6%;font-size:12px}header small{font-size:11px}
 h1{font-size:7vw;top:11%}article{padding:4% 6% 5%}
 h2{display:none}.choices{gap:8px;margin:0 0 13px}
 button{border-radius:8px;padding:7px 0;font-size:14px}button:hover{border-color:#193e33}
 label{font-size:14px}.row strong{font-size:15px}
 input{width:100%;display:block;height:18px;margin:7px 0 14px}
 .result{padding:9px 5%;border-radius:10px;font-size:14px}.result output{font-size:34px}
 .result small{display:inline;margin-left:9px;font-size:11px}
 p{display:none}@media(max-width:365px){.result small{display:none}header{font-size:11px}header small{font-size:10px}}
 `
 const src=source(0)
 src.html=src.html.replace('</style>',css+'</style>')
 const view=frame(src,'日落跑道示例，可选择距离并调整目标用时')
 host.append(view)
}
