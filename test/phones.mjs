// Plays Jingle Brains, Stocking Stuffers and Scribble Sleigh with one TV and several simulated phones.
// BASE=https://... tests a published copy instead of these files.
// RELAY=local runs its own relay (needs aedes and ws). Otherwise the real public relays are used.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const require=createRequire(process.env.MODULES?path.join(process.env.MODULES,'x.js'):import.meta.url);
const {chromium,devices}=require('playwright');
const root=path.resolve(import.meta.dirname,'..'),N=+process.env.PHONES||6,shots=process.env.SHOTS,PORT=+process.env.PORT||8123;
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
const base=process.env.BASE||`http://localhost:${PORT}/`,errs=[];
const check=(ok,what)=>{if(!ok)throw new Error('FAILED: '+what);console.log('ok  '+what)};
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
const ctx=async o=>{const c=await b.newContext(o);await c.route(/fonts\.(googleapis|gstatic)/,r=>r.abort());if(relays)await c.addInitScript(r=>{window.XNET_RELAYS=r},relays);await c.addInitScript(()=>sessionStorage.setItem('gift-opened','1'));
  const p=await c.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>errs.push(e.message));return p};
const snap=async(p,n)=>shots&&p.screenshot({path:`${shots}/${n}.png`});
try{
  const tv=await ctx({viewport:{width:1366,height:768}});
  await tv.goto(base+'index.html#join');await tv.click('#pon');await tv.waitForSelector('.code');await tv.waitForFunction(()=>!document.querySelector('.note'));
  const code=await tv.getAttribute('.code','aria-label');await tv.waitForSelector('.qr svg');
  const ph=[];
  for(let i=0;i<N;i++){const p=await ctx({...devices['iPhone 13'],defaultBrowserType:undefined});ph.push(p);await p.goto(base+'play.html#'+code);await p.fill('#nm','Guest '+(i+1));if(!i)await snap(p,'p-name');await p.click('.pri');await p.waitForSelector('[data-t]');if(!i)await snap(p,'p-team');await p.click(`[data-t="${i%3}"]`)}
  await tv.waitForFunction(n=>document.querySelectorAll('.who-row').length==n&&document.querySelector('#joinChip').textContent.includes(n+' phone'),N);await snap(tv,'tv-join');
  check(true,`${N} phones joined room ${code}`);
  const snow=p=>p.evaluate(()=>{const c=document.querySelector('#snow');return!!c&&!c.hidden});
  check(await snow(tv)&&await snow(ph[0]),'it snows on the join screen and in the lobby');await snap(ph[0],'p-lobby');
  check(await tv.evaluate(()=>{const q=document.querySelector('.qr'),s=document.querySelector('#snow');return+getComputedStyle(q).zIndex>+getComputedStyle(s).zIndex}),'snow stays off the join code');
  await tv.evaluate(()=>location.hash='home');await tv.waitForTimeout(300);await snap(tv,'tv-home');await tv.evaluate(()=>location.hash='teams');await tv.click('#crown');await tv.waitForTimeout(3000);await snap(tv,'tv-crown');await tv.click('[data-close]');
  // trivia
  await tv.evaluate(()=>location.hash='trivia');
  for(const [i,p] of ph.entries()){await p.waitForSelector('[data-j]');await p.click(`[data-j="${i%3}"]`)}
  await tv.waitForFunction(n=>document.querySelector('#phc').textContent.startsWith(`${n} of ${n} `),N);check(true,'every trivia answer reached the TV');await snap(ph[0],'p-trivia');
  await tv.click('#trev');await ph[0].waitForSelector('.big');await snap(tv,'tv-trivia');await snap(ph[0],'p-trivia-result');
  const right=await tv.$$eval('.opt',o=>o.findIndex(x=>x.classList.contains('right'))),on=await tv.$$eval('[data-tg]',b=>b.map(x=>x.getAttribute('aria-pressed')=='true'));
  check(on.every((v,i)=>v==(i<3&&i==right)),'teams are marked right by their phones');
  await tv.click('#taw');check(!await snow(tv)&&!await snow(ph[0]),'no snow during a game');
  // stuffers
  await tv.evaluate(()=>location.hash='stuffers');let wrote=0;
  await tv.waitForTimeout(1500);
  for(const [i,p] of ph.entries()){await p.waitForSelector('#tx,#tk');if(await p.$('#tx')){await p.fill('#tx',`<b>Joke</b> ${i}`);if(!wrote)await snap(p,'p-write');await p.click('.pri');wrote++}else if(i==N-1)await snap(p,'p-writer-wait')}
  check(wrote==3,'one writer per team');await tv.waitForFunction(()=>document.querySelector('#rev').textContent.includes('(3 in)'));await snap(tv,'tv-write');
  await tv.click('#rev');for(const p of ph){await p.waitForSelector('[data-j]');await p.click('[data-j] >> nth=0')}
  await tv.waitForFunction(n=>[...document.querySelectorAll('.votes b')].reduce((a,x)=>a+ +x.textContent,0)==n,N);check(true,'every vote was counted');await snap(tv,'tv-vote');await snap(ph[0],'p-vote');
  check(await tv.$$eval('.ans .txt',a=>a.every(x=>x.textContent.startsWith('<b>'))),'answers are shown as plain text');
  await tv.click('#who');await tv.waitForSelector('#next');
  // scribble
  await tv.evaluate(()=>location.hash='scribble');const d=ph[0];
  const suggested=n=>tv.waitForFunction(n=>document.querySelector('.pick .title-big')?.getAttribute('aria-label')==n,n,{timeout:5000}).then(()=>true,()=>false);
  await tv.waitForSelector('#pkok');check(await tv.$eval('#sgo',b=>b.disabled)&&!(await tv.$('.codebox'))&&!(await d.$('#rv')),'the word is locked until someone is chosen');await snap(tv,'tv-choose');await snap(d,'p-next');
  await tv.selectOption('#pksel',{index:1});await tv.click('#pkok');await ph[3].waitForSelector('#rv');check(!(await d.$('#rv')),'only the chosen phone can reveal');await snap(ph[3],'p-reveal');await ph[3].click('#rv');await ph[3].waitForSelector('#go');await tv.waitForFunction(()=>document.querySelector('.pick').textContent.includes('have seen'));
  await ph[3].click('#un');await tv.waitForSelector('#pkok');check(await suggested('Guest 1'),'passing suggests someone else');await tv.click('#pkok');await d.click('#rv');await d.waitForSelector('#go');await snap(d,'p-word');await snap(ph[1],'p-other');await d.click('#go');await d.waitForSelector('#pad');await tv.waitForSelector('#live');
  const r=await d.locator('#pad').boundingBox();check(r.y+r.height<664,'the drawing area fits on the phone');
  const line=async(pts)=>{await d.mouse.move(r.x+pts[0][0]*r.width,r.y+pts[0][1]*r.height);await d.mouse.down();for(const [x,y] of pts.slice(1))await d.mouse.move(r.x+x*r.width,r.y+y*r.height,{steps:12});await d.mouse.up()};
  const circle=(x,y,q)=>Array.from({length:25},(_,i)=>[x+q*Math.cos(i/12*Math.PI),y+q*Math.sin(i/12*Math.PI)]);
  await line([[.1,.1],[.9,.9]]);await d.click('#clr');await line(circle(.5,.68,.22));await line(circle(.5,.32,.14));await d.click('[data-pen="3"]');await line([[.5,.32],[.62,.36]]);
  await tv.waitForTimeout(2500);await snap(d,'p-draw');await snap(tv,'tv-draw');
  const ink=(p,s)=>p.$eval(s,c=>{const g=c.getContext('2d'),w=c.width,o=[];for(let y=0;y<40;y++)for(let x=0;x<40;x++)o.push(g.getImageData((x+.5)*w/40,(y+.5)*w/40,1,1).data[3]>128?1:0);return o});
  const A=await ink(d,'#pad'),B=await ink(tv,'#live'),diff=A.filter((v,i)=>v!=B[i]).length;check(A.some(Boolean)&&diff<=12,`the TV drawing matches the phone (${diff} of 1600 points differ)`);
  // a phone that reloads gets straight back in, and so does the TV
  await ph[1].reload();await ph[1].waitForSelector('#hd:not([hidden])');check(true,'a reloaded phone rejoins by itself');
  await d.click('#gt');await tv.waitForSelector('#snext');await d.waitForSelector('.mid .big');check(true,'the drawer can end the round');await snap(tv,'tv-draw-done');
  await tv.reload();await tv.waitForFunction(n=>document.querySelector('#joinChip').textContent.includes(n+' phone'),N);check(true,'phones reconnect after the TV reloads');
  // thumb race: set up on the TV, typed on the phones
  check(await tv.evaluate(async()=>{await XNet.script('keys.js');return XKeys.WORDS.join(' ')==document.querySelector('#t9words').textContent.trim().split(/\s+/).join(' ')}),'phones and laptop share the same T9 words');
  await tv.evaluate(()=>location.hash='texting');await tv.waitForSelector('[data-rc]');await snap(tv,'tv-race-setup');
  const type=async(p,dev,tx)=>{ // tap the keys, in the page, the way fast thumbs would
    await p.waitForSelector('#kb button:not([disabled])');
    return p.evaluate(async({dev,tx})=>{
      const tap=k=>{const b=document.querySelector(`#kb [data-k="${k}"]`),t=new Event('touchstart',{bubbles:true,cancelable:true});b.dispatchEvent(t);b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));if(!t.defaultPrevented)throw Error('a tap could zoom')},nap=ms=>new Promise(r=>setTimeout(r,ms));
      const pads=['abc','def','ghi','jkl','mno','pqrs','tuv','wxyz'];let y=0,x=0,last='';
      const words=tx.split(' ');
      if(dev=='t9p'){for(const [i,w] of words.entries()){for(const c of w)tap(pads.findIndex(g=>g.includes(c))+2);for(let n=0;n<12&&document.querySelector('#kb')&&document.querySelector('#lcd u')?.textContent!=w;n++)tap('next');if(i<words.length-1)tap('0');await nap(30)}return}
      for(const c of tx){
        if(dev=='qw')tap(c);
        else if(dev=='t9'){if(c==' '){tap('0');last='';continue}const g=pads.findIndex(g=>g.includes(c));if(last===g)tap('next');for(let n=0;n<=pads[g].indexOf(c);n++)tap(g+2);last=g}
        else{const i=c==' '?26:c.charCodeAt(0)-97,Y=i/7|0,X=i%7;while(y<Y){tap('down');y++}while(y>Y){tap('up');y--}while(x<X){tap('right');x++}while(x>X){tap('left');x--}tap('ok')}
        await nap(12)}
    },{dev,tx})};
  for(const [r,dev] of ['abc','t9','t9p','qw'].entries()){
    if(r)await tv.click(`[data-round="${r}"]`);if(dev=='qw')await tv.check('#xall');
    await tv.waitForTimeout(700);await tv.click('#startR');await tv.waitForFunction(()=>document.querySelector('.lane')&&!document.querySelector('#rph').textContent.startsWith('Racers'));
    const tx=(await tv.textContent('#rph')).replaceAll(' · ',' '),run=[];await tv.waitForTimeout(500);for(const p of ph)if(await p.$('#kb'))run.push(p);
    check(run.length==(dev=='qw'?N:3),`${run.length} phones are racing on ${dev}`);
    const full=run[0].viewportSize();for(const size of [{width:375,height:550},full]){await run[0].setViewportSize(size);const fit=await run[0].evaluate(()=>{const k=document.querySelector('#kb').getBoundingClientRect(),p=document.querySelector('#rph>div').getBoundingClientRect(),q=document.querySelector('#rph').getBoundingClientRect();return k.bottom<=innerHeight+1&&k.right<=innerWidth&&p.height<=q.height});check(fit,`the ${dev} keyboard fits on a ${size.width} by ${size.height} screen`)}
    if(dev=='qw'){await type(run[1],dev,tx.slice(0,20));await tv.waitForTimeout(900);await snap(run[1],'p-race-'+dev);await snap(tv,'tv-race');await Promise.all(run.map((p,i)=>i==1?p.evaluate(()=>document.querySelector('#rq').click()):type(p,dev,tx)))}
    else{await snap(run[0],'p-race-'+dev);await Promise.all(run.map(p=>type(p,dev,tx)))}
    await tv.waitForSelector('#aw');const t=await tv.$$eval('.lb>div',d=>d.map(x=>x.textContent));check(t.length==run.length&&t.filter(x=>/\ds$/.test(x)).length==run.length-(dev=='qw'?1:0),`${dev} times reached the TV`);
    if(dev=='qw'){await snap(tv,'tv-race-results');await snap(run[0],'p-race-result')}
  }
  // backwards carols: the Speaker and the Mimic record on their phones
  await tv.evaluate(()=>location.hash='reverse');const sp=ph[3],mi=ph[1];
  await tv.waitForSelector('#pkok');check(await tv.$eval('#reveal',b=>b.disabled)&&!(await tv.$('.secret')),'the phrase is locked until someone is chosen');check(await suggested('Guest 4'),'the game suggests whoever has had fewer turns');
  await tv.click('#pkok');await sp.click('#rv');await sp.waitForSelector('#rb');await snap(sp,'p-speaker');
  await sp.evaluate(()=>{const m=navigator.mediaDevices;m.real=m.getUserMedia;m.getUserMedia=async()=>{throw new DOMException('no','NotAllowedError')}});
  await sp.click('#rb');await sp.waitForSelector('.help');check((await sp.textContent('.help')).includes('Settings'),'a blocked microphone explains how to fix it');await snap(sp,'p-mic-help');
  await sp.evaluate(()=>{const m=navigator.mediaDevices;m.getUserMedia=m.real});
  const record=async(p,ms)=>{await p.click('#rb');await p.waitForSelector('.recb.on');await p.waitForTimeout(ms);await p.click('#rb')};
  await record(sp,3000);await tv.waitForSelector('#pa-rev');await sp.waitForFunction(()=>document.querySelector('#rb')?.textContent=='Record it again');check(true,'the Speaker’s recording reached the TV');
  check(await tv.$eval('#wv-a',c=>{const g=c.getContext('2d'),d=g.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)n+=d[i]>0;return n>c.width*2}),'the recording has sound in it');
  await mi.click('#rc');await mi.waitForSelector('#rp');await snap(mi,'p-mimic');await snap(tv,'tv-carols');await mi.click('#rp');await record(mi,9500).catch(()=>{});
  await tv.waitForSelector('#pb-rev',{timeout:20000});check(true,'the Mimic’s full-length recording reached the TV');
  check(await tv.evaluate(()=>{const c=new AudioContext(),b=c.createBuffer(1,48000,48000),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=.9*Math.sin(i/48000*440*6.283);const r=XMic.unpack(XMic.join(XMic.split(XMic.pack(b))),c).getChannelData(0);let e=0;for(let i=0;i<r.length;i++)e=Math.max(e,Math.abs(r[i]-d[i*3+1]));return r.length==16000&&e<.05}),'sound survives the trip');
  await tv.click('#reset');await tv.waitForSelector('#pkok');await sp.waitForFunction(()=>document.querySelector('#app').textContent.includes('choosing'));check(true,'the next round starts clean');
  await tv.click('#rec-a');await tv.waitForSelector('#stop-a');await tv.waitForTimeout(800);await tv.click('#stop-a');await tv.waitForSelector('#pa-rev');check(true,'recording on the laptop still works');
  // tinsel dial: the target goes to the chosen phone
  await tv.evaluate(()=>location.hash='dial');await tv.waitForSelector('#pkok');check(await tv.$eval('#toDial',b=>b.disabled)&&!(await tv.$('#peek')),'the target is locked until someone is chosen');
  await tv.click('#pkok');const ps=await Promise.any([0,3].map(i=>ph[i].waitForSelector('#rv').then(()=>ph[i])));await ps.click('#rv');await ps.waitForSelector('#cg');await snap(ps,'p-dial');await ps.click('#cg');
  await tv.waitForSelector('#lock');const before=await tv.$$eval('#mini span',s=>s.map(x=>+x.textContent));await tv.click('#lock');await tv.waitForSelector('#next');await tv.waitForTimeout(1200);const after=await tv.$$eval('#mini span',s=>s.map(x=>+x.textContent));check(!(await tv.textContent('#app')).toLowerCase().includes('steal')&&after.slice(1).every((v,i)=>v==before[i+1]),'locking the dial shows the target, with no steal');await ps.waitForFunction(()=>/bullseye|close|missed/.test(document.querySelector('#app').textContent));check(true,'a full Tinsel Dial round plays with phones');
  // backup: no phones
  await tv.evaluate(()=>location.hash='join');await tv.click('#poff');await tv.evaluate(()=>location.hash='trivia');await tv.waitForSelector('#trev');check(!(await tv.$('#phc'))&&(await tv.textContent('#app')).includes('fingers'),'with phones off, the TV version plays as before');
  for(const [v,locked,open] of [['reverse','#reveal','#peek'],['dial','#toDial','#peek'],['scribble','#sgo','#speek']]){
    await tv.evaluate(v=>location.hash=v,v);if(v=='reverse')await tv.click('#reset');if(v=='dial')await tv.click('#next');if(v=='scribble'&&await tv.$('#snext'))await tv.click('#snext');await tv.waitForSelector('#pknm');check(await tv.$eval(locked,b=>b.disabled)&&!(await tv.$(open))&&!(await tv.$('.codebox')),`${v} is locked without phones`);
    await tv.fill('#pknm','Alex');await tv.click('#pkok');await tv.waitForSelector(open);check(!(await tv.$eval(locked,b=>b.disabled))&&!!(await tv.$('.codebox')),`${v} unlocks on the TV once a player is confirmed`)}
  await tv.evaluate(()=>location.hash='texting');await tv.click('[data-round="1"]');await tv.click('#startR');await tv.click('#go');await tv.click('[data-k="2"]');check((await tv.textContent('#lcd'))=='a','the laptop keypad still types one letter per click');
  check(!errs.length,'no page errors '+errs.join(' | '));
}catch(e){console.error(e.message.slice(0,600),errs);process.exitCode=1}
await b.close();process.exit();
