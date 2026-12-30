// Loopback preview of the standalone homepage and its agent manual only.
// No sign-in or application publishing API is connected to this process.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {serveGuide} from '../bridge/deploy-guide.mjs'

const home=readFileSync(new URL('../dist/DeployPop-Website.html',import.meta.url))
const server=createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:'+server.address().port)return res.writeHead(403).end()
 const path=req.url.split('?')[0]
 if(serveGuide(req,res,path))return
 if(!['GET','HEAD'].includes(req.method)||path!=='/')return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':home.length,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'})
 res.end(req.method==='GET'?home:undefined)
})
server.listen(Number(process.env.PORT||0),'127.0.0.1',()=>{
 console.log('DeployPop preview http://127.0.0.1:'+server.address().port+'/')
})
