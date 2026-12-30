// Shared by the browser and the same-origin upload service. Never extract to disk.
export const limit=24*1024*1024, maxFiles=500, archiveLimit=25*1024*1024
const utf8=new TextEncoder(), decode=new TextDecoder('utf-8',{fatal:true})
const crcTable=Uint32Array.from({length:256},(_,n)=>{
 for(let i=0;i<8;i++) n=(n>>>1)^((n&1)?0xedb88320:0)
 return n
})
function crc(data){
 let n=0xffffffff
 for(const byte of data)n=(n>>>8)^crcTable[(n^byte)&255]
 return (n^0xffffffff)>>>0
}
function fail(code){throw Error(code)}
function clean(path){
 const parts=path.split('/')
 if(parts.length>30||utf8.encode(path).length>1024||/[\\:\p{Cc}\p{Cf}]/u.test(path)||
   parts.some(p=>!p||p==='..'||p==='.'||p==='__proto__'||p.endsWith(' ')||p.endsWith('.')))fail('unsafe')
 return path
}
function checkCount(count,size){
 if(count>maxFiles||size>limit)fail('large')
}
function ignoreFile(path){
 return path.split('/').some(p=>/^(__MACOSX|\.DS_Store|Thumbs\.db|\._.*)$/i.test(p))
}
function checkPath(path){
 if(path.split('/').some(p=>/^(node_modules|package(-lock)?\.json|pnpm-lock\.yaml|yarn\.lock|vite\.config\..+|requirements\.txt|Dockerfile|.*\.(tsx?|jsx|vue|php|py))$/i.test(p)))fail('project')
 if(path.split('/').some(p=>/^([.]|id_(rsa|ed25519|dsa|ecdsa)|credentials?|secrets?\.|service[-_]?account|passwords?\.|token\.json|auth\.json)/i.test(p)||/^(uploads|storage)$/i.test(p)))fail('private')
 if(!/\.(html?|css|m?js|json|webmanifest|xml|txt|svg|ico|webp|avif|png|gif|jpe?g|woff2?|ttf|otf|wasm|mp4|webm|mp3|ogg|wav|pdf)$/i.test(path))fail('type')
}
function checkContent(path,data){
 if(!/\.(html?|css|m?js|json|webmanifest|xml|txt|svg)$/i.test(path))return
 const s=new TextDecoder().decode(data)
 if(/-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|\b(?:gh[pousr]_[\w]{30,}|github_pat_[\w]{30,}|sk-(?:proj-)?[\w-]{24,}|AKIA[A-Z0-9]{16}|[a-f0-9-]{36}\.[a-f0-9]{64})\b|(?:postgres(?:ql)?|mysql|mongodb|https?):\/\/[^\/\s:@]+:[^\/\s@]+@|\b(?:api[_-]?key|password|access[_-]?token|client[_-]?secret)["']?\s*[:=]\s*["'][^"'$\s]{8,}["']|\bBearer\s+[\w.-]{20,}/i.test(s))fail('private')
}
export function prepare(entries){
 let size=0
 const files=[], omitted=[], seen=new Set(), dirs=new Set()
 for(const {path,data} of entries){
  clean(path)
  if(ignoreFile(path)){omitted.push(path);continue}
  checkPath(path)
  checkCount(files.length+1,size+=data.length)
  checkContent(path,data)
  const key=path.normalize('NFC').toLowerCase()
  if(seen.has(key)||dirs.has(key))fail('duplicate')
  const parts=key.split('/')
  for(let i=1;i<parts.length;i++){
   const parent=parts.slice(0,i).join('/')
   if(seen.has(parent))fail('duplicate')
   dirs.add(parent)
  }
  seen.add(key)
  files.push({path,data})
 }
 if(!files.length)fail('empty')
 while(files[0].path.includes('/')){
  const prefix=files[0].path.split('/')[0]+'/'
  if(!files.every(f=>f.path.startsWith(prefix)))break
  for(const f of files)f.path=f.path.slice(prefix.length)
 }
 const pages=files.filter(f=>/^[^/]+\.html?$/i.test(f.path))
 const main=pages.find(f=>f.path==='index.html')||pages.find(f=>/^index\.html?$/i.test(f.path))||(pages.length===1?pages[0]:null)
 if(!main)fail('entry')
 if(!main.data.length)fail('empty')
 const renamed=main.path==='index.html'?'':main.path
 if(files.some(f=>/^index\.html\//i.test(f.path)))fail('duplicate')
 main.path='index.html'
 files.sort((a,b)=>a.path<b.path?-1:1)
 return {files,omitted,size,renamed}
}

// Bounded ZIP32 reader. Decode stored and raw-deflate members only.
// Verify central/local names, CRC and actual expanded sizes before accepting bytes.
export async function readZip(input,storedOnly=false){
 const view=new DataView(input.buffer,input.byteOffset,input.byteLength)
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 if(input.length>archiveLimit)fail('large')
 let end=input.length-22
 for(;end>=0&&end>=input.length-65557;end--){
  if(u32(end)===0x06054b50&&end+22+u16(end+20)===input.length)break
 }
 if(end<0||end<input.length-65557||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))fail('zip')
 const count=u16(end+10), start=u32(end+16)
 if(count>maxFiles*2||u32(end+12)+start!==end)fail('zip')
 let pos=start,total=0
 const entries=[]
 for(let j=0;j<count;j++){
  if(pos+46>end||u32(pos)!==0x02014b50)fail('zip')
  const flags=u16(pos+8),method=u16(pos+10),hash=u32(pos+16),packed=u32(pos+20),size=u32(pos+24)
  const len=u16(pos+28),mode=(u32(pos+38)>>>16)&0xf000,local=u32(pos+42)
  if(flags&1||(storedOnly&&method!==0)||![0,8].includes(method)||local+30>start||u32(local)!==0x04034b50||
     u16(local+8)!==method||u16(local+6)!==flags||u16(local+26)!==len||u16(pos+34))fail('zip')
  const path=decode.decode(input.subarray(pos+46,pos+46+len))
  const offset=local+30+len+u16(local+28)
  if(offset+packed>start||decode.decode(input.subarray(local+30,local+30+len))!==path)fail('zip')
  pos+=46+len+u16(pos+30)+u16(pos+32)
  if(path.endsWith('/')){
   if(size||mode&&mode!==0x4000)fail('unsafe')
   clean(path.slice(0,-1));continue
  }
  if(mode&&mode!==0x8000)fail('unsafe')
  clean(path)
  checkCount(entries.length+1,total+=size)
  const body=input.subarray(offset,offset+packed)
  let data=body
  if(method===8){
   if(typeof DecompressionStream==='undefined')fail('unzip')
   const reader=new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
   data=new Uint8Array(size)
   let used=0
   for(;;){
    const {value,done}=await reader.read()
    if(done)break
    if(value.length>size-used){await reader.cancel();fail('zip')}
    data.set(value,used);used+=value.length
   }
   if(used!==size)fail('zip')
  }
  if(data.length!==size||crc(data)!==hash)fail('zip')
  entries.push({path,data})
 }
 if(pos!==end)fail('zip')
 return entries
}

// Rebuild a deterministic archive: no extra fields, hidden directory members or unreviewed bytes.
export function pack(files){
 const records=files.map(f=>({...f,name:utf8.encode(f.path),hash:crc(f.data)}))
 const size=records.reduce((n,f)=>n+76+2*f.name.length+f.data.length,22)
 if(size>archiveLimit)fail('large')
 const out=new Uint8Array(size),v=new DataView(out.buffer)
 let pos=0
 const w=(n)=>{v.setUint16(pos,n,true);pos+=2},d=(n)=>{v.setUint32(pos,n,true);pos+=4}
 const add=bytes=>{out.set(bytes,pos);pos+=bytes.length}
 function header(f){
  w(20);w(2048);w(0);w(0);w(33);d(f.hash);d(f.data.length);d(f.data.length);w(f.name.length);w(0)
 }
 for(const f of records){f.offset=pos;d(0x04034b50);header(f);add(f.name);add(f.data)}
 const begin=pos
 for(const f of records){d(0x02014b50);w(20);header(f);w(0);w(0);w(0);d(0);d(f.offset);add(f.name)}
 const length=pos-begin
 d(0x06054b50);w(0);w(0);w(files.length);w(files.length);d(length);d(begin);w(0)
 return out
}
