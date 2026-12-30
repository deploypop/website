// Only the release URL confirmed by both the publisher and the browser check can leave this page.
function validLiveURL(url){
 if(typeof url!=='string')return false
 const label=url.match(/^https:\/\/([a-z0-9-]+)\.apps\.deploypop\.com$/)?.[1]
 return labelOK(label)||/^https:\/\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.apps\.deploypop\.com$/.test(url)
}
function ready(){
 return phase==='shared'&&chosen?.audit?.status==='pass'&&!chosen.changed&&
  validLiveURL(chosen.liveURL)
}
function drawQR(canvas,url){
 const {size,data}=makeQR(url,{ecc:'M',border:4})
 const cell=16
 canvas.width=canvas.height=size*cell
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#fff'
 ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.fillStyle='#1b1916'
 data.forEach((row,y)=>row.forEach((on,x)=>{if(on)ctx.fillRect(x*cell,y*cell,cell,cell)}))
}
function showSuccess(){
 if(!ready())return
 if(el('success').hidden){
  el('sendLinks').append(el('shared'))
  el('sendStatus').append(el('flowMessage'))
  document.body.classList.add('published')
  visible('publishReport',false)
  visible('publishAnother',true)
  visible('success',true)
  try{
   drawQR(el('qr'),chosen.liveURL)
   el('success').classList.remove('noQR')
  }catch{el('success').classList.add('noQR')}
 }
 const name=chosen.pageName||t('我的网页','My website')
 el('publishedName').textContent=name
 if(!chosen.edited)el('note').value=t('来看看我做的网页《'+name+'》，点开就能看。','Take a look at my new website, “'+name+'”.')
 visible('nativeShare',typeof navigator.share==='function')
}
function clearSuccess(){
 if(el('success').hidden)return
 document.body.classList.remove('published')
 el('retry').before(el('flowMessage'))
 el('retry').after(el('shared'))
 for(const id of ['success','publishAnother','manualCopy','notePanel','shared'])visible(id,false)
 for(const id of ['compose','showReport'])el(id).setAttribute('aria-expanded','false')
 visible('publishReport',true)
 el('note').value=el('manualCopy').value=el('publishedName').textContent=''
 el('qr').width=0
 message('flowMessage','')
}
el('publishAnother').onclick=()=>{if(ready())reset()}
el('showReport').onclick=()=>{
 const open=el('publishReport').hidden
 visible('publishReport',open)
 el('showReport').setAttribute('aria-expanded',String(open))
 if(open)el('showReport').scrollIntoView({block:'start',behavior:'instant'})
}
el('compose').onclick=()=>{
 const open=el('notePanel').hidden
 visible('notePanel',open)
 el('compose').setAttribute('aria-expanded',String(open))
 visible('manualCopy',false)
 message('flowMessage','')
 if(open)el('note').focus()
}
el('note').oninput=()=>{chosen.edited=true;visible('manualCopy',false);message('flowMessage','')}
async function copyShare(withNote){
 if(!ready())return
 const target=chosen
 const text=(withNote?[el('note').value.trim(),target.liveURL]:[target.liveURL]).filter(Boolean).join('\n')
 visible('manualCopy',false)
 try{
  await navigator.clipboard.writeText(text)
  if(chosen===target)message('flowMessage',withNote?'noteCopied':'copied')
 }catch{
  if(chosen!==target)return
  visible('manualCopy',true)
  el('manualCopy').value=text
  el('manualCopy').focus()
  el('manualCopy').select()
  message('flowMessage','copyFallback')
 }
}
el('copyURL').onclick=()=>copyShare(false)
el('copyNote').onclick=()=>copyShare(true)
el('nativeShare').onclick=async()=>{
 if(!ready())return
 const target=chosen
 message('flowMessage','')
 visible('manualCopy',false)
 try{
  const data={title:el('publishedName').textContent,url:target.liveURL}
  if(!el('notePanel').hidden&&el('note').value.trim())data.text=el('note').value.trim()
  await navigator.share(data)
 }catch(e){
  if(e.name!=='AbortError'&&target===chosen)message('flowMessage','shareError')
 }
}
// Render from trusted artwork and plain text, without loading the published page or third-party images.
function shareCard(name=el('publishedName').textContent,qr=el('qr')){
 const card=document.createElement('canvas')
 card.width=1080
 card.height=1350
 const ctx=card.getContext('2d')
 ctx.fillStyle='#fff1df'
 ctx.fillRect(0,0,1080,1350)
 ctx.save()
 ctx.scale(2.7,2.7)
 ctx.translate(0,-7)
 for(const path of document.querySelectorAll('.flight path')){
  const shape=new Path2D(path.getAttribute('d'))
  const prop=k=>path.getAttribute(k)||path.parentElement.getAttribute(k)
  if(prop('fill')&&prop('fill')!=='none'){ctx.fillStyle=prop('fill');ctx.fill(shape)}
  if(prop('stroke')){
   ctx.strokeStyle=prop('stroke')
   ctx.lineWidth=Number(prop('stroke-width'))
   ctx.lineJoin=ctx.lineCap='round'
   ctx.setLineDash(prop('stroke-dasharray')?[5,8]:[])
   ctx.stroke(shape)
  }
 }
 ctx.restore()
 ctx.fillStyle='#fff'
 ctx.beginPath()
 ctx.roundRect(105,314,870,890,56)
 ctx.fill()
 ctx.textAlign='center'
 ctx.fillStyle='#231f1a'
 const chars=Array.from(name)
 let line='',rows=[]
 ctx.font='750 54px manrope,notosanssc,sans-serif'
 for(const ch of chars){
  if(ctx.measureText(line+ch).width>764){
   rows.push(line)
   line=''
   if(rows.length===2){rows[1]=Array.from(rows[1]).slice(0,-2).join('')+'…';break}
  }
  line+=ch
 }
 if(line)rows.push(line)
 rows.forEach((s,i)=>ctx.fillText(s,540,(rows.length===1?450:410)+i*72,764))
 const size=qr.width/16*12
 ctx.drawImage(qr,(1080-size)/2,795-size/2,size,size)
 ctx.fillStyle='#a63309'
 ctx.font='650 36px manrope,notosanssc,sans-serif'
 ctx.fillText(t('扫码打开网页','Scan to open'),540,1132)
 ctx.fillStyle='#30261d'
 ctx.font='800 41px manrope,sans-serif'
 ctx.fillText('DeployPop',540,1294)
 return card
}
el('saveCard').onclick=()=>{
 if(!ready()||!el('qr').width)return
 try{
  const a=document.createElement('a')
  a.download='DeployPop-'+chosen.liveURL.slice(8,16)+'.png'
  a.href=shareCard().toDataURL()
  a.click()
  message('flowMessage','cardSaved')
 }catch{message('flowMessage','cardError')}
}
