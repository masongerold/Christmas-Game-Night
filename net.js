/* Connects the TV and the phones.
   Messages travel through free public MQTT relays over secure websockets, so phones work on
   the party Wi-Fi or on mobile data, and nobody needs an account. Every message goes through all
   relays at once and duplicates are dropped, so one relay failing doesn't matter.
   The relays are public, so everything is encrypted with a key made from the room code. */
window.XNet=(()=>{
  const RELAYS=window.XNET_RELAYS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
  const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',LEN=6;
  const enc=new TextEncoder(),dec=new TextDecoder();
  const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
  const rand=n=>[...crypto.getRandomValues(new Uint8Array(n))];
  const id=()=>hex(new Uint8Array(rand(8)));
  const newCode=()=>rand(LEN).map(x=>ABC[x%ABC.length]).join('');
  const cleanCode=s=>String(s||'').toUpperCase().split('').filter(c=>ABC.includes(c)).join('').slice(0,LEN);
  const goodCode=s=>cleanCode(s).length==LEN;
  const loaded={};
  const script=src=>loaded[src]||(loaded[src]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{delete loaded[src];s.remove();no(new Error('Could not load '+src))};document.head.append(s)}));

  async function keys(code){
    const base=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);
    const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('christmas-game-night'),iterations:100000},base,384));
    return{topic:'xgn/'+hex(bits.slice(0,16)),key:await crypto.subtle.importKey('raw',bits.slice(16),'AES-GCM',false,['encrypt','decrypt'])};
  }

  /* role 'host' (the TV) or 'phone'. Calls back with each new message, and with how many relays are up. */
  async function open({code,role,onmsg,onstatus}){
    if(!window.mqtt)await script('vendor/mqtt.min.js');
    const {topic,key}=await keys(cleanCode(code));
    const up=topic+'/up',down=topic+'/down',out=role=='host'?down:up;
    /* The TV also listens to its own channel, to notice a second TV running the same room. */
    const subs=role=='host'?[up,down]:[down];
    const seen=new Set(),mine=new Set();let closed=false;
    const remember=(set,i)=>{set.add(i);if(set.size>4000)set.delete(set.values().next().value)};
    const live=()=>clients.filter(c=>c.connected).length;
    const status=()=>!closed&&onstatus&&onstatus(live(),clients.length);
    const receive=async(t,buf)=>{
      if(closed||buf.length<28||buf.length>200000)return;
      let m;try{const b=new Uint8Array(buf);m=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12))))}catch(e){return}
      if(closed||!m||typeof m!='object'||mine.has(m.i)||seen.has(m.i))return;
      remember(seen,m.i);onmsg(m,t==down?'down':'up');
    };
    const clients=RELAYS.map(url=>{
      const c=window.mqtt.connect(url,{clientId:'xgn'+id(),clean:true,keepalive:20,reconnectPeriod:2500,connectTimeout:8000,queueQoSZero:false});
      c.on('connect',()=>c.subscribe(subs,{qos:0},()=>status()));
      c.on('close',status);c.on('error',()=>{});c.on('message',receive);return c;
    });
    async function send(m){
      if(closed)return false;
      m={...m,i:id()};remember(mine,m.i);
      const iv=new Uint8Array(rand(12)),ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(m))));
      const b=new Uint8Array(12+ct.length);b.set(iv);b.set(ct,12);
      let n=0;clients.forEach(c=>{if(c.connected){n++;c.publish(out,b,{qos:0})}});return n>0;
    }
    return{send,live,
      wake(){clients.forEach(c=>{if(!c.connected)c.reconnect()})},
      close(){closed=true;clients.forEach(c=>c.end(true))}};
  }

  /* Phone side: resend until the TV confirms it got the message. */
  function reliable(room,from){
    const wait=new Map();
    const iv=setInterval(()=>{const now=Date.now();wait.forEach((w,r)=>{if(now-w.t<1400)return;if(now-w.t0>45000){wait.delete(r);return}w.t=now;room.send(w.m)})},500);
    return{
      tell(m){const r=id(),now=Date.now();m={...m,r,f:from};wait.set(r,{m,t:now,t0:now});room.send(m);return r},
      acked(list){list.forEach(r=>wait.delete(r))},
      drop(test){wait.forEach((w,r)=>{if(test(w.m))wait.delete(r)})},
      stop(){clearInterval(iv)}};
  }
  return{open,reliable,newCode,cleanCode,goodCode,id,script,LEN};
})();
