import {readFileSync,existsSync} from 'node:fs'

// Public, immutable for the lifetime of this server. No project data, account or session involved.
const source=new URL('./deploy.md',import.meta.url)
const guide=readFileSync(existsSync(source)?source:new URL('./public/deploy.md',import.meta.url))
export function serveGuide(req,res,path){
 if(path!=='/deploy'&&path!=='/deploy/')return false
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
 if(!['GET','HEAD'].includes(req.method)){
  res.writeHead(405,{'Allow':'GET, HEAD'}).end()
 }else{
  res.writeHead(200,{'Content-Type':'text/markdown; charset=utf-8','Content-Length':guide.length})
  res.end(req.method==='HEAD'?undefined:guide)
 }
 return true
}
