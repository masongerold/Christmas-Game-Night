/* Knitted snow for the screens outside the games. Call XSnow(true, bitsD) to start and XSnow(false) to stop. */
window.XSnow=(()=>{
  let cv=null,c=null,sprites=null,flakes=[],raf=0,last=0,W=0,H=0,on=false;
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  /* A snowflake, a small star and a single stitch, drawn in the same stitches as the lettering. */
  const SHAPES=[[[8,42,28,119,28,42,8],7],[[4,14,31,14,4],5],[[1],1]];
  const dpr=()=>Math.min(1.5,devicePixelRatio||1);
  function setup(bits){
    cv=document.createElement('canvas');cv.id='snow';cv.setAttribute('aria-hidden','true');document.body.append(cv);c=cv.getContext('2d');
    sprites=SHAPES.map(([rows,w])=>{const u=8,s=document.createElement('canvas');s.width=(w+1)*u;s.height=(rows.length+1)*u;const x=s.getContext('2d');x.scale(u,u);x.translate(.5,.5);
      const p=new Path2D(bits(rows,w));x.lineCap=x.lineJoin='round';x.strokeStyle='rgba(43,17,69,.35)';x.lineWidth=.85;x.stroke(p);x.strokeStyle='#fff6e6';x.lineWidth=.56;x.stroke(p);return s});
    addEventListener('resize',size);
  }
  const flake=top=>{const r=Math.random(),k=r<.2?0:r<.5?1:2,big=[24,16,7][k]*(.8+Math.random()*.5)*(W>900?1.35:1);
    return{k,w:big,x:Math.random()*W,y:top?-big:Math.random()*H,v:22+big*1.1+Math.random()*16,a:Math.random()*6.3,s:.4+Math.random()*.8,d:8+Math.random()*16}};
  function size(){W=innerWidth;H=innerHeight;cv.width=W*dpr();cv.height=H*dpr();const n=Math.round(Math.min(90,Math.max(26,W*H/14000)));flakes=Array.from({length:n},()=>flake(false))}
  function frame(t){
    raf=requestAnimationFrame(frame);if(t-last<30)return;const dt=Math.min(.1,(t-last)/1000);last=t;const k=dpr();
    c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,W,H);c.globalAlpha=.85;
    flakes.forEach((f,i)=>{f.y+=f.v*dt;f.a+=f.s*dt;if(f.y>H+f.w)f=flakes[i]=flake(true);const s=sprites[f.k];c.drawImage(s,f.x+Math.sin(f.a)*f.d,f.y,f.w,f.w*s.height/s.width)});
  }
  return(want,bits)=>{
    want=!!want&&!still.matches;if(want==on)return;on=want;
    if(on){if(!cv)setup(bits);cv.hidden=false;size();last=0;raf=requestAnimationFrame(frame)}
    else{cancelAnimationFrame(raf);cv.hidden=true}
  };
})();
