// Packaged website service. Local rehearsal requires an explicit loopback API.
import {isolated} from "./health/isolated.mjs"
import {fileURLToPath} from 'node:url'
process.env.DEPLOYPOP_WEB_ASSETS=fileURLToPath(new URL('public/',import.meta.url))
const {website}=await import('./serve.mjs')
const origin=process.env.DEPLOYPOP_WEB_ORIGIN
const api=process.env.DEPLOYPOP_TEST_API
if(api&&!/^http:\/\/127\.0\.0\.1:\d+$/.test(api))throw Error('Expected a loopback test API')
if(!api&&!origin)throw Error('Configure the website origin or a loopback test API')
const server=website({origin,api,inspect:isolated})
process.once('SIGTERM',()=>server.close())
server.listen(Number(process.env.PORT||8080),origin&&!api?'0.0.0.0':'127.0.0.1')
