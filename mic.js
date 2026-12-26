/* Recording for Backwards Carols, and clear help when a microphone won't start. */
window.XMic=(()=>{
  const RATE=16000;let ctx=null;
  const ac=()=>ctx||(ctx=new (window.AudioContext||window.webkitAudioContext)());
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1;
  const app=/CriOS/.test(navigator.userAgent)?'Chrome':/FxiOS/.test(navigator.userAgent)?'Firefox':/EdgiOS/.test(navigator.userAgent)?'Edge':'Safari';

  /* Browsers often refuse silently once the microphone has been turned off, so say where to turn it on. */
  function help(e){
    const n=e&&e.name||'Error';
    if(n=='Unsupported')return"This browser can't record. Open the game's link in Safari or Chrome itself, not inside another app.";
    if(n=='NotFoundError')return'No microphone was found on this device.';
    if(n=='NotReadableError'||n=='AbortError')return'Another app is using the microphone. Close calls and voice apps, then try again.';
    if(n=='Empty')return'That recording came out empty. Hold on until it says it is recording, then try again.';
    if(n=='NotAllowedError'||n=='SecurityError'||n=='Waiting'){
      if(ios)return`If no pop-up appears, the microphone is turned off for ${app}. Open the iPhone's Settings, tap Apps, then ${app}, and turn on Microphone. Come back here, refresh the page and try again.${app=='Safari'?' Safari can also block a single site: tap the menu button in the address bar, find the website settings and allow Microphone.':''}`;
      return'If no pop-up appears, the microphone is blocked for this site. Click the icon at the left of the address bar, allow Microphone, then refresh the page and try again.';
    }
    return`The microphone didn't start (${n}). Refresh the page and try again.`;
  }

  /* Asks for the microphone and starts recording. Gives back {stop, clip}, where clip becomes an AudioBuffer. */
  async function record(maxMs){
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder)throw Object.assign(new Error('Unsupported'),{name:'Unsupported'});
    const stream=await navigator.mediaDevices.getUserMedia({audio:true}),mr=new MediaRecorder(stream),chunks=[];
    const clip=new Promise((ok,no)=>{
      mr.ondataavailable=e=>e.data.size&&chunks.push(e.data);
      mr.onerror=e=>{stream.getTracks().forEach(t=>t.stop());no(e.error||new Error('Recorder'))};
      mr.onstop=async()=>{stream.getTracks().forEach(t=>t.stop());clearTimeout(to);
        try{const ab=await new Blob(chunks,{type:mr.mimeType}).arrayBuffer();ok(await new Promise((r,j)=>{const p=ac().decodeAudioData(ab,r,j);if(p&&p.then)p.then(r,j)}))}
        catch(e){no(Object.assign(new Error('Empty'),{name:'Empty'}))}};
    });
    clip.catch(()=>{});mr.start();const stop=()=>{if(mr.state=='recording')mr.stop()},to=setTimeout(stop,maxMs);
    return{stop,clip};
  }

  /* Clips travel as plain 16 kHz samples, 8 bits each on a mu-law curve. Phones and laptops record in
     different formats, and this way the TV never has to understand a phone's. */
  function pack(buf){
    const d=buf.getChannelData(0),k=buf.sampleRate/RATE,n=Math.floor(d.length/k),out=new Uint8Array(n);let peak=0;for(let i=0;i<d.length;i++)peak=Math.max(peak,Math.abs(d[i]));
    const gain=peak>.01?Math.min(8,.9/peak):1;
    for(let i=0;i<n;i++){const a=Math.floor(i*k),b=Math.max(a+1,Math.floor((i+1)*k));let s=0;for(let j=a;j<b;j++)s+=d[j]||0;s=Math.max(-1,Math.min(1,s/(b-a)*gain));
      out[i]=Math.round((Math.sign(s)*Math.log1p(255*Math.abs(s))/Math.log(256)+1)*127.5)}
    return out;
  }
  function unpack(u8,actx){
    const b=actx.createBuffer(1,u8.length,RATE),d=b.getChannelData(0);
    for(let i=0;i<u8.length;i++){const y=u8[i]/127.5-1;d[i]=Math.sign(y)*(Math.pow(256,Math.abs(y))-1)/255}return b;
  }
  const PART=15000;
  function split(u8){const o=[];for(let i=0;i<u8.length;i+=PART)o.push(btoa(String.fromCharCode(...u8.subarray(i,i+PART))));return o}
  function join(parts){const a=parts.map(p=>Uint8Array.from(atob(p),c=>c.charCodeAt(0))),o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let k=0;a.forEach(x=>{o.set(x,k);k+=x.length});return o}
  return{record,help,pack,unpack,split,join,RATE};
})();
