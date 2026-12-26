// The host picks one phone as the operator, and that phone runs a round of every game.
import {base,b,ctx,check,snap,done,errs,phone} from './kit.mjs';
try{
  const tv=await ctx({viewport:{width:1366,height:768}}),op=await ctx(phone),gu=await ctx(phone);
  /* lets the test look at the game's own state */
  await tv.route(/index\.html/,async r=>{const q=await r.fetch();r.fulfill({response:q,body:(await q.text()).replace("let cleanup=null,redraw","window.inside=(f,a)=>eval('('+f+')')(a);let cleanup=null,redraw")})});
  const see=(f,a)=>tv.evaluate(([f,a])=>inside(f,a),[f.toString(),a]),until=(f,a)=>tv.waitForFunction(([f,a])=>inside(f,a),[f.toString(),a]);
  await tv.goto(base+'index.html#join');await tv.click('#pon');await tv.waitForSelector('.code[aria-label]');const url=base+'play.html#'+await tv.getAttribute('.code','aria-label');
  const join=async(p,n,t)=>{await p.goto(url);await p.fill('#nm',n);await p.click('.pri');await p.click(`[data-t="${t}"]`);await p.waitForSelector('.pts')};
  await join(op,'Host',0);await join(gu,'Guest',1);
  check(await op.isHidden('#modes')&&await gu.isHidden('#modes'),'nobody who scans the code gets the operator button');
  await until(()=>document.querySelector('#opsel')?.options.length==3);await tv.selectOption('#opsel',{label:'Host'});await op.waitForSelector('#modes:not([hidden])');await snap(tv,'op-join');
  check(await gu.isHidden('#modes'),'only the chosen phone gets it');
  /* the same message from another phone does nothing */
  await gu.evaluate(()=>tell({k:'op',at:Date.now(),a:'go',v:'trivia'}));await gu.evaluate(()=>tell({k:'op',at:Date.now(),a:'score',tm:0,d:1}));await gu.waitForTimeout(2500);
  check(await see(()=>view)=='join'&&(await op.textContent('.pts svg,.pts'))!=null&&await see(()=>S.teams[0].s)==0,'other phones cannot control the TV');
  await op.click('[data-mode="op"]');
  const L=op.locator('#opl'),btn=n=>L.locator('button',{hasText:n}).first(),on=(s,o)=>tv.waitForSelector(s,o),tap=async n=>{await btn(n).click();await op.waitForTimeout(950)},go=async v=>{await op.selectOption('#opgo',v);await until(x=>view==x,v);await op.waitForFunction(x=>ops.v==x&&document.querySelector('#opl').v==x,v)};
  const title=n=>on(`.pick .title-big`).then(()=>until(n=>document.querySelector('.pick .title-big')?.textContent.trim()==n||document.querySelector('.pick .title-big')?.getAttribute('aria-label')==n,n));
  await go('home');await snap(op,'op-home');await tap('Jingle Brains');await until(()=>view=='trivia');check(true,'the operator opens a game');

  await gu.click('[data-j="0"]');await btn('Reveal answer').waitFor();await snap(op,'op-trivia');await tap('Reveal answer');await tap('Award +1 each');await until(()=>TQ.awarded);await tap('Next question');await until(()=>TQ.i==1&&TQ.phase=='ask');check(true,'Jingle Brains: reveal, award, next');
  await op.click('#opme');await op.waitForSelector('[data-j="2"]');await op.click('[data-j="2"]');await until(()=>Object.keys(TQ.ans).length==1);await op.click('[data-mode="op"]');check(true,'the operator can still answer as a guest');

  await go('reverse');const s0=await see(()=>S.pl[R.sug]?.n);await op.waitForFunction(()=>ops.l.some(x=>x.k=='#pksel'));
  const me=await op.evaluate(()=>me);await L.locator('select[data-k="#pksel"]').selectOption(me);await until(m=>R.sug==m,me);await tap('OK, unlock');await until(m=>R.sp==m,me);await snap(op,'op-reverse');
  await op.click('#opme');const rec=async()=>{await op.click('#rb');await op.waitForSelector('.recb.on');await op.waitForTimeout(1300);await op.click('#rb');await op.waitForFunction(()=>document.querySelector('#rb')?.textContent=='Record it again')};
  await op.click('#rv');await rec();await on('#pa-rev');await op.click('[data-mode="op"]');await see(()=>{cur=null});await tap('Play it backwards');await until(()=>!!cur);check(true,'Backwards Carols: unlock, record, play it on the TV');
  await L.locator('select[data-k="#misel"]').selectOption(me);await until(m=>document.querySelector('#misel').value==m,me);await tap("OK, that's the Mimic");await op.click('#opme');await rec();await on('#pb-rev');await op.click('[data-mode="op"]');await btn('Flip the Mimic').waitFor();await snap(op,'op-mimic');
  await tap('Flip the Mimic back around');await tap('Record the Mimic again');await until(()=>!R.b);await tap('Reveal phrase');await until(()=>R.show);
  const a0=await see(()=>S.teams[1].s);await L.locator('button[data-m]').nth(1).click();await until(a=>S.teams[1].s==a+2,a0);await tap('Next round');await until(()=>!R.a&&!R.sp);check(true,'choose the Mimic, record again, reveal, points, next round');

  await go('dial');await tap('OK, unlock');await until(()=>!!D.ps);await tap('Clue given');await until(()=>D.phase=='dial');await op.waitForSelector('#opl input[type=range]');
  await L.locator('input[type=range]').evaluate(e=>{e.value=80;e.dispatchEvent(new Event('input',{bubbles:true}))});await until(()=>D.v==.8);await snap(op,'op-dial');await tap('Lock in the dial');await until(()=>D.phase=='reveal');await tap('Next team');await until(()=>D.phase=='psychic');check(true,'Tinsel Dial: unlock, turn the dial, lock in, next team');

  await go('scribble');await op.waitForFunction(()=>ops.l.some(x=>x.k=='#pksel'));await L.locator('select[data-k="#pksel"]').selectOption(me);await tap('OK, unlock');await until(m=>SC.dr==m,me);await tap('Start 60 seconds');await op.waitForSelector('#pad');check(await op.isHidden('#modes'),'Scribble Sleigh: an operator who is drawing gets the drawing pad');
  await op.click('#gt');await op.waitForSelector('#ops');await until(()=>SC.phase=='done');check(true,'and returns to the controls after');

  await go('stuffers');await gu.waitForTimeout(500);await see(()=>{Q.ans={0:'Socks',1:'Coal'};redraw()});await tap('Reveal the answers');await until(()=>Q.phase=='vote');for(let i=0;i<3;i++)await btn('Add a vote').click();await until(()=>Object.values(Q.votes).includes(3));await snap(op,'op-vote');await tap('Reveal who wrote what');await tap('Next prompt');await until(()=>Q.phase=='write'&&Q.pi==1);check(true,'Stocking Stuffers: reveal, count votes, next');

  await go('texting');await L.locator('label.ck',{hasText:'Everyone races'}).locator('input').check();await until(()=>X.all);await tap('Start round 1');await op.waitForSelector('.race');check(true,'Thumb Race: an operator who races gets the keyboard');
  await op.click('#rq');await op.waitForSelector('#ops');await tap('Stop the race');await tap('Award 3, 2, 1 points');await tap('On to round 2');await until(()=>X.r==1&&X.phase=='intro');check(true,'stop, award, next round');

  const t2=await see(()=>S.teams[2].s);await op.click('#opsc [data-i="2"][data-d="1"]');await op.click('#opsc [data-i="2"][data-d="1"]');await op.click('#opsc [data-i="2"][data-d="-1"]');await until(t=>S.teams[2].s==t+1,t2);check(true,'fix any score');
  await go('teams');await op.fill('#opl [data-k="#ts3"]','7');await op.locator('#opl [data-k="#ts3"]').blur();await until(()=>S.teams[3].s==7);await tap('Reset scores to 0');check(await see(()=>S.teams[3].s)==7,'resetting scores asks first');await snap(op,'op-teams');await tap('Crown the winners');await on('.champ');await tap('Back to party');await tv.waitForSelector('.champ',{state:'detached'});check(true,'crown the winners');
  /* start everything over from the phone, with things left over from every game */
  await go('stuffers');await see(()=>{S.custom={prompts:['Inside joke'],scales:[],phrases:[]};S.guests='Ann, Bo';S.teams[1].n='Old name';Q.pi=0;Q.ans={0:'Socks',2:'Coal'};Q.order=[0,2];Q.phase='vote';redraw()});await gu.waitForSelector('[data-j="1"]');await gu.click('[data-j="1"]');await until(()=>Object.keys(Q.pv).length==1);
  await go('home');await tap('Start everything over');await btn('Yes, start over').waitFor();await snap(op,'op-fresh');await snap(tv,'tv-fresh');await tap('Cancel');check(await see(()=>S.teams[1].n)=='Old name','starting over asks first, and Cancel changes nothing');
  await tap('Start everything over');await tap('Yes, start over');await until(()=>S.run==1&&view=='home');
  check(await see(()=>S.teams.length==4&&S.teams.every(t=>t.s===0&&!t.m.length)&&S.teams[1].n=='Team Holly'&&!S.lb.length&&!Object.keys(S.turns).length),'scores, teams, times and turns are cleared');
  check(await see(()=>TQ.i==0&&!TQ.deck.length&&Q.phase=='write'&&!Object.keys(Q.ans).length&&X.r==0&&!Object.keys(X.awarded).length&&D.phase=='psychic'&&!D.ps&&SC.phase=='ready'&&!SC.dr&&!R.a&&!R.b&&!R.sp),'every game is back at the start');
  check(await see(()=>S.custom.prompts[0]=='Inside joke'&&S.guests=='Ann, Bo'&&Q.deck[0]=='Inside joke'),'your own content and guest list stay');
  await gu.waitForSelector('#nm');await gu.click('.pri');await gu.click('[data-t="1"]');await gu.waitForSelector('.pts');check(await op.locator('#ops').count()==1&&await see(()=>Object.values(S.pl).filter(p=>p.op).length)==1,'the operator stays in control and guests join again');
  await go('stuffers');await see(()=>{Q.ans={0:'Socks',2:'Coal'};Q.order=[0,2];Q.phase='vote';redraw()});await gu.waitForSelector('[data-j="1"]');check(await gu.locator('.opt.on').count()==0,'phones forget old votes');
  for(const v of ['reverse','dial','scribble','texting','trivia','join','home'])await go(v);check(true,'every game opens after starting over');
  await op.reload();await op.waitForSelector('#ops');await go('trivia');check(true,'still the operator after a refresh');
  /* the test tool counts as a click, so stand in for the browser's own record of clicks */
  await tv.addInitScript(()=>{let c=false;addEventListener('pointerdown',()=>c=true,true);Object.defineProperty(navigator,'userActivation',{get:()=>({hasBeenActive:c})})});
  await tv.reload();await on('#sndnote:not([hidden])');await op.waitForSelector('#opmu:not([hidden])');check(true,'both screens say when a restarted laptop needs one click for sound');await tv.mouse.click(700,100);await op.waitForSelector('#opmu',{state:'hidden'});
  await tv.click('#trev');await btn('Next question').waitFor();check(true,'the laptop still works, and the phone follows it');
  await see(()=>location.hash='join');await tv.selectOption('#opsel','');await op.waitForSelector('#modes',{state:'hidden'});await op.waitForSelector('.pts');check(await op.locator('#ops').count()==0,'the laptop can take it back');
  check(!errs.length,'no page errors '+errs.join(' | '));
  await done();
}catch(e){for(const c of b.contexts())for(const p of c.pages())console.error(p.url(),(await p.evaluate(()=>document.body.innerText).catch(()=>'')).slice(0,200));await done(e)}
