const byId=id=>document.getElementById(id),choices=document.querySelectorAll('[data-km]')
// The website passes popLang when it shows this page inside its guide.
const en=typeof popLang==='boolean'?popLang:location.search.includes('lang=en')
if(en){
 const text={kind:'01 / Pace calculator',unit:'min',per:'Time per km',mmss:'min / sec',lapLead:'At this pace, one 400 m lap takes about ',lapTail:'.'}
 for(const id in text)byId(id).textContent=text[id]
 document.querySelector('h1').textContent='Sunset Run'
 document.querySelector('h2').textContent='How far today?'
 document.querySelector('label').textContent='Target time'
 for(const el of choices)el.textContent=el.dataset.km+' km'
}
let km=5
function update(){
 const t=Number(byId('minutes').value)
 const seconds=Math.round(60*t/km), lap=Math.round(24*t/km)
 const pad=x=>String(x).padStart(2,'0')
 byId('duration').textContent=t
 byId('pace').textContent=pad(Math.floor(seconds/60))+':'+pad(seconds%60)
 byId('lap').textContent=en?Math.floor(lap/60)+' min '+lap%60+' sec':Math.floor(lap/60)+' 分 '+lap%60+' 秒'
 for(const el of choices)el.setAttribute('aria-pressed',String(Number(el.dataset.km)===km))
}
for(const el of choices)el.onclick=()=>{km=Number(el.dataset.km);update()}
byId('minutes').oninput=update
update()
