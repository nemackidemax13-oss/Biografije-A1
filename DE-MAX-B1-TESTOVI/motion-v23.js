(()=>{'use strict';
let audio=null;
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const style=document.createElement('style');style.textContent="\nhtml body.view-intro #goMailList .a1-go-arrow{display:inline-block!important;font-size:.72em!important;line-height:1!important;margin-left:4px;vertical-align:1px}\n.a1-opening-stars{position:fixed;inset:0;z-index:9999;pointer-events:none;overflow:hidden}\n.a1-opening-stars span{position:absolute;left:var(--x);top:var(--y);font-size:var(--size);color:var(--color);text-shadow:0 0 7px #ffdf7b80;opacity:0;animation:a1-star-float 850ms ease-out var(--delay) both}\n@keyframes a1-star-float{0%{opacity:0;transform:translateY(12px) scale(.3) rotate(-15deg)}25%{opacity:.85;transform:translateY(0) scale(1) rotate(8deg)}100%{opacity:0;transform:translateY(-38px) scale(.5) rotate(35deg)}}\n@media(prefers-reduced-motion:reduce){.a1-opening-stars{display:none!important}}\n\n.a1-click-spark{position:fixed;z-index:10000;pointer-events:none;left:var(--x);top:var(--y);width:0;height:0}\n.a1-click-spark i{position:absolute;font-style:normal;color:var(--c);font-size:var(--s);text-shadow:0 0 5px #ffe39a80;animation:a1-click-spark-out 620ms ease-out both}\n@keyframes a1-click-spark-out{0%{transform:translate(-50%,-50%) scale(.3);opacity:0}18%{opacity:1}100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(.55);opacity:0}}\n@media(prefers-reduced-motion:no-preference){\n .mail-card:active,#mobileStartTop:active,#mobileStartBottom:active,#check:enabled:active{scale:.97;filter:brightness(1.07)}\n .a1-choice-enter{animation:a1-choice-enter 260ms ease-out both}\n}\n@keyframes a1-choice-enter{from{opacity:.65;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}\n\n.mail-card,#mailPickerList button[data-mail-index]{position:relative;overflow:hidden}\n.a1-local-stars{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3;border-radius:inherit}\n.a1-local-stars i{position:absolute;left:50%;top:50%;font-style:normal;color:var(--c);font-size:var(--s);text-shadow:0 0 4px #ffe39a88;animation:a1-local-star-v59 260ms ease-out both}\n@keyframes a1-local-star-v59{0%{opacity:0;transform:translate(-50%,-50%) scale(.4)}28%{opacity:1}100%{opacity:0;transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(.8)}}\n@media(prefers-reduced-motion:no-preference){.a1-mail-selected{animation:a1-selected-v59 260ms ease-out both}}\n@keyframes a1-selected-v59{0%{transform:scale(1)}35%{transform:scale(.96);filter:brightness(1.08)}100%{transform:scale(1)}}\n\n@media(prefers-reduced-motion:no-preference){.v23-arrive{animation:a1-choice-enter 260ms ease-out both}}\n.a1-local-stars{z-index:9}\n";document.head.append(style);
function a1OpeningStars(){
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 document.querySelector('.a1-opening-stars')?.remove();
 const layer=document.createElement('div');layer.className='a1-opening-stars';layer.setAttribute('aria-hidden','true');
 for(let i=0;i<16;i++){
  const star=document.createElement('span');star.textContent=i%3===0?'✦':'✧';
  star.style.setProperty('--x',(6+(i*37)%88)+'%');
  star.style.setProperty('--y',(8+(i*23)%82)+'%');
  star.style.setProperty('--size',(13+(i%4)*4)+'px');
  star.style.setProperty('--delay',(i%5)*55+'ms');
  star.style.setProperty('--color',i%3===0?'#ffca39':i%3===1?'#f7d66b':'#68b5ee');
  layer.append(star);
 }
 document.body.append(layer);setTimeout(()=>layer.remove(),1150);
}

 function sound(kind){
  try{
   const AC=window.AudioContext||window.webkitAudioContext;
   if(!AC)return;
   audio=audio||new AC();
   const play=()=>{
    if(audio.state!=='running')return;
    const t=audio.currentTime;
    // Warm, softly struck bell/marimba tones for the three main actions.
    const chimes={
      choose:[[523.25,0,.20,.037],[659.25,.065,.24,.033]],
      open:[[523.25,0,.20,.033],[783.99,.075,.25,.030]],
      check:[[587.33,0,.21,.036],[739.99,.065,.23,.029],[880,.13,.28,.024]],
      result:[[523.25,0,.30,.034],[659.25,.08,.32,.030],[783.99,.16,.34,.027],[1046.5,.24,.37,.018]]
    };
    if(chimes[kind]){
     for(const [hz,delay,duration,amp] of chimes[kind]){
      const start=t+delay;
      for(const [ratio,weight,decay] of [[1,1,1],[2,.13,.52],[3,.035,.32]]){
       const osc=audio.createOscillator(),gain=audio.createGain();
       const end=start+duration*decay;
       osc.type='sine';osc.frequency.value=hz*ratio;
       gain.gain.setValueAtTime(.0001,start);
       gain.gain.exponentialRampToValueAtTime(amp*weight,start+.009);
       gain.gain.exponentialRampToValueAtTime(.0001,end);
       osc.connect(gain);gain.connect(audio.destination);
       osc.start(start);osc.stop(end+.01);
      }
     }
     return;
    }
    const special=['result','check','choose','open'].includes(kind);
    const nav=['forward','previous','scrollUp','scrollDown'].includes(kind);
    const font=['fontPlus','fontMinus'].includes(kind);
    const translation=kind==='translationOn'||kind==='translationOff';
    // Soft tactile tap: short, filtered transient, without a loud beep.
    const length=Math.ceil(audio.sampleRate*.045);
    const buffer=audio.createBuffer(1,length,audio.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/(audio.sampleRate*.007))*Math.min(1,i/(audio.sampleRate*.002));
    const click=audio.createBufferSource(),filter=audio.createBiquadFilter(),volume=audio.createGain();
    click.buffer=buffer;filter.type='lowpass';filter.frequency.value=kind==='back'||kind==='previous'?650:font?900:translation?1350:1100;volume.gain.value=.075;
    click.connect(filter);filter.connect(volume);volume.connect(audio.destination);click.start(t);
    const patterns={result:[523.25,659.25,783.99],check:[587.33,783.99],choose:[523.25,659.25],open:[523.25,659.25],back:[280],forward:[340,480],previous:[480,340],scrollUp:[310,370],scrollDown:[370,310],translationOn:[440,554.37],translationOff:[554.37,440],fontPlus:[520,620],fontMinus:[620,520],tap:[390]};
    const notes=patterns[kind]||patterns.tap;
    notes.forEach((hz,i)=>{
     const start=t+i*(kind==='result'?.072:font?.025:nav?.032:.045),end=start+(kind==='result'?.17:special?.105:translation?.075:.052);
     const oscillator=audio.createOscillator(),gain=audio.createGain();
     oscillator.type='sine';oscillator.frequency.setValueAtTime(hz,start);
     gain.gain.setValueAtTime(.0001,start);
     gain.gain.exponentialRampToValueAtTime(special?(i===0?.027:.019):font?.015:nav?.020:translation?.018:.023,start+.006);
     gain.gain.exponentialRampToValueAtTime(.0001,end);
     oscillator.connect(gain);gain.connect(audio.destination);oscillator.start(start);oscillator.stop(end+.005);
    });
   };
   if(audio.state==='suspended')audio.resume().then(play).catch(()=>{});else play();
  }catch{}
 }
 function stars(layer,local){
  for(let i=0;i<10;i++){
   const star=document.createElement('i');star.textContent=i%2?'✧':'✦';
   const a=i*Math.PI/5,dist=local?20+(i%3)*9:32+(i%3)*13;
   star.style.setProperty('--dx',Math.cos(a)*dist+'px');
   star.style.setProperty('--dy',Math.sin(a)*dist+'px');
   star.style.setProperty('--s',(12+i%3*4)+'px');
   star.style.setProperty('--c',['#ffc43d','#67b5ed','#47c994'][i%3]);
   layer.append(star);
  }
 }
 function burst(button){
  const rect=button.getBoundingClientRect();if(!rect.width||!rect.height)return;
  const layer=document.createElement('span');layer.className='a1-click-spark';layer.setAttribute('aria-hidden','true');
  layer.style.setProperty('--x',(rect.left+rect.width/2)+'px');layer.style.setProperty('--y',(rect.top+rect.height/2)+'px');
  stars(layer,false);document.body.append(layer);setTimeout(()=>layer.remove(),700);
 }

function local(button){if(!button||reduced())return;button.querySelector('.a1-local-stars')?.remove();const layer=document.createElement('span');layer.className='a1-local-stars';layer.setAttribute('aria-hidden','true');stars(layer,true);button.append(layer);setTimeout(()=>layer.remove(),280)}
window.DemaxMotion={sound,local,burst,opening:a1OpeningStars};
function enter(){a1OpeningStars();const main=document.querySelector('main');if(main){main.classList.add('v23-arrive');setTimeout(()=>main.classList.remove('v23-arrive'),300)}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',enter,{once:true});else enter();
window.addEventListener('pageshow',e=>{if(e.persisted)enter()});
})();