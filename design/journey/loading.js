// 本地演示模拟首取和主动刷新。正式接入时用请求完成事件替代计时器。
const readyViews=new WeakSet()
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
let pendingView=null
function cancelViewLoad(){
 if(!pendingView)return
 clearTimeout(pendingView.timer)
 pendingView.root.removeAttribute('aria-busy')
 pendingView.root.inert=false
 pendingView.button.removeAttribute('aria-disabled')
 pendingView=null
}
function showView(root,refresh=false){
 const button=appRoot.querySelector('[data-cmd=refreshPage]')
 const empty=!!root.querySelector('.blank')
 button.hidden=empty
 const title=root.querySelector('h1')?.textContent||'当前页面'
 function reveal(){
   $('#announcer').textContent=title+'已就绪'
   if(!reduceMotion.matches){
    for(const block of root.querySelectorAll(':scope > .panel,:scope > .pageBody,:scope > .duo,:scope > .projects')){
      block.animate([{opacity:.76},{opacity:1}],{duration:190,easing:'ease-out'})
    }
   }
 }
 if(empty||(!refresh&&readyViews.has(root))){reveal();return}
 if(pendingView?.root===root)return
 root.setAttribute('aria-busy','true')
 root.inert=true
 button.setAttribute('aria-disabled','true')
 $('#announcer').textContent='正在加载'+title
 const request={root,button}
 pendingView=request
 request.timer=setTimeout(()=>{
   if(pendingView!==request||page!==root||!root.isConnected)return
   cancelViewLoad()
   readyViews.add(root)
   reveal()
 },650)
}
function moveSelection(){
 const prev=appRoot.querySelector('[data-nav][aria-current]')
 const next=appRoot.querySelector('[data-nav="'+tab+'"]')
 if(!next||prev===next)return
 const delta=prev?prev.getBoundingClientRect().top-next.getBoundingClientRect().top:0
 next.style.setProperty('--travel',delta+'px')
}
