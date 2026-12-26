// Serves the game, runs a relay if asked, and opens pages for the tests.
// BASE=https://... tests a published copy instead of these files.
// RELAY=local runs its own relay (needs aedes and ws). Otherwise the real public relays are used.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const require=createRequire(process.env.MODULES?path.join(process.env.MODULES,'x.js'):import.meta.url);
const {chromium,devices}=require('playwright');
const root=path.resolve(import.meta.dirname,'..'),shots=process.env.SHOTS,PORT=+process.env.PORT||8123;
const types={'.html':'text/html','.js':'text/javascript'};
const web=http.createServer((q,r)=>{const f=path.join(root,path.normalize(decodeURIComponent(new URL(q.url,'http://x').pathname)).replace(/\/$/,'/index.html'));
  if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404).end();return}r.writeHead(200,{'content-type':types[path.extname(f)]||'text/plain'});r.end(fs.readFileSync(f))});
await new Promise(ok=>web.listen(PORT,ok));
let relays=process.env.RELAYS?process.env.RELAYS.split(','):null;
if(process.env.RELAY=='local'){
  const {Aedes}=require('aedes'),{WebSocketServer,createWebSocketStream}=require('ws');const broker=await Aedes.createBroker();
  const s=http.createServer();new WebSocketServer({server:s}).on('connection',(w,q)=>broker.handle(createWebSocketStream(w),q));await new Promise(ok=>s.listen(PORT+1,ok));
  relays=[`ws://localhost:${PORT+1}`,'ws://localhost:9/dead'];
}
export const base=process.env.BASE||`http://localhost:${PORT}/`,errs=[],phone={...devices['iPhone 13'],defaultBrowserType:undefined};
export const done=async e=>{if(e){console.error(e.message.slice(0,600),errs);process.exitCode=1}await b.close();process.exit()};
export const check=(ok,what)=>{if(!ok)throw new Error('FAILED: '+what);console.log('ok  '+what)};
export const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests']});
export const ctx=async o=>{const c=await b.newContext(o);await c.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());if(relays)await c.addInitScript(r=>{window.XNET_RELAYS=r},relays);await c.addInitScript(()=>sessionStorage.setItem('gift-opened','1'));
  const p=await c.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errs.push(e.message));return p};
export const snap=async(p,n)=>shots&&p.screenshot({path:`${shots}/${n}.png`});
