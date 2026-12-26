// One phone on its own must be able to play both parts of Backwards Carols, round after round.
import {base,ctx,check,snap,done,errs,phone} from './kit.mjs';
try{
  const tv=await ctx({viewport:{width:1366,height:768}}),p=await ctx(phone);
  await tv.addInitScript(()=>{const A=window.AudioContext;window.AudioContext=class extends A{constructor(...a){super(...a);window.testAudio=this}}});
  await tv.goto(base+'index.html#join');await tv.click('#pon');await tv.waitForSelector('.code[aria-label]');
  await p.goto(base+'play.html#'+await tv.getAttribute('.code','aria-label'));await p.fill('#nm','Solo');await p.click('.pri');await p.click('[data-t="1"]');
  await tv.waitForFunction(()=>document.querySelector('#joinChip').textContent.includes('1 phone'));await tv.evaluate(()=>location.hash='reverse');
  const record=async()=>{await p.click('#rb');await p.waitForSelector('.recb.on');await p.waitForTimeout(1500);await p.click('#rb');await p.waitForFunction(()=>document.querySelector('#rb')?.textContent=='Record it again')};
  for(const round of [1,2]){
    await tv.waitForFunction(()=>document.querySelector('.pick .title-big')?.getAttribute('aria-label')=='Solo');check(true,`round ${round}: the only player is suggested as Speaker`);
    await tv.click('#pkok');await p.click('#rv');await record();await tv.waitForSelector('#pa-rev');check((await tv.textContent('#panel')).includes("Solo's phone recording is here"),'the TV says the recording arrived');
    if(round==1){await snap(p,'one-speaker');await p.click('#rm')}else await tv.click('#miok');
    await p.waitForSelector('#rp');await record();await tv.waitForSelector('#pb-rev');check(true,`the Speaker can also be the Mimic, chosen on the ${round==1?'phone':'TV'}`);
    await tv.click('#miagain');await p.waitForFunction(()=>document.querySelector('#rb')?.textContent.includes('● Record'));await record();await tv.waitForSelector('#pb-rev');check(true,'the Mimic can record again');await snap(tv,'one-tv');
    await tv.click('[data-free="mi"]');await tv.waitForSelector('#miok');await p.click('#rm');await p.waitForSelector('#rp');check(true,'and can be chosen again');
    await tv.click('#reset');
  }
  await tv.evaluate(()=>window.testAudio.suspend());await tv.waitForSelector('#sndnote:not([hidden])');check(true,'a laptop that needs a click for sound says so');await tv.mouse.click(700,120);await tv.waitForSelector('#sndnote',{state:'hidden'});
  check(!errs.length,'no page errors '+errs.join(' | '));
  await done();
}catch(e){await done(e)}
