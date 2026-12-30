// Local bridge with a fixed loopback API. No hosted fallback.
import {website} from '../bridge/serve.mjs'
const server = website({api:'http://127.0.0.1:8080'})
server.listen(Number(process.env.PORT || 4176),'127.0.0.1',()=>{
  console.log('DeployPop local http://127.0.0.1:'+server.address().port+'/')
})
