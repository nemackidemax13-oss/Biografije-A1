/* DE-MAX 9. čas V7: guided narration */
(()=>{
const sentences=['Ich brauche Wasser.','Du brauchst ein Heft.','Er braucht Hilfe.','Wir brauchen mehr Zeit.','Ihr braucht neue Schuhe.','Sie brauchen einen Arzt.','Es braucht Futter.','Ich brauche keinen Kaffee.','Kinder brauchen Liebe.','Wir brauchen deine Meinung.'];
// Slide uses ambiguous Sie; accept the original exercise's plural/formal answer.
const speak=t=>{if(!window.speechSynthesis)return; speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='de-DE';u.rate=.88;const v=speechSynthesis.getVoices().find(v=>v.lang==='de-DE');if(v)u.voice=v;speechSynthesis.speak(u)};
const originalReveal=reveal;reveal=function(){const s=step;const ok=originalReveal();if(ok&&index===2)speak(sentences[s]);return ok};
$('solve').onclick=()=>reveal();
const groups={
5:{size:[1648,928],duration:108.2775,cues:[
['Haben',14,53,0,[[404,244,538,285]]],
['Ja',19,53,0,[[1190,244,1253,286]]],
['Brauchen',24,53,0,[[407,374,586,416]]],
['Nein',30,53,0,[[1174,374,1274,416]]],
['Was',56,100,1,[[409,505,493,546]]],
['Joghurt',62,100,1,[[1150,504,1302,547]]],
['Wer',74,100,1,[[361,636,451,678]]],
['Ich',80,100,1,[[1185,636,1259,677]]]
]},
7:{size:[1648,928],duration:92.604,cues:[
['mit + Dativ',4,26,0,[[550,242,733,278]]],
['mit dem Zug',28,32.9,0,[[263,417,491,472],[797,427,926,466]]],
['mit der U-Bahn',32.9,38.58,0,[[263,485,670,540],[796,495,1080,535]]],
['mit dem Auto',38.58,43.96,0,[[263,553,502,606],[797,560,930,603]]],
['mit den Eltern',43.96,49.2,0,[[263,619,516,672],[797,628,1012,668]]],
['mit dem Bus',49.2,52.67,0,[[263,685,492,739],[797,695,982,734]]],
['mit dem Taxi',52.67,56.62,0,[[263,752,500,805],[797,762,944,801]]],
['mit der Straßenbahn',56.62,61.57,0,[[263,819,590,873],[797,827,1000,867]]],
['zu Fuß',75.3,89.6,1,[[1311,605,1531,732]]]
]}};
const style=document.createElement('style');style.textContent='.guide-layer{position:absolute;inset:0;z-index:3;pointer-events:none}.guide-layer[hidden],.guide-controls[hidden],.guide-panel[hidden]{display:none!important}.guide-mark{position:absolute;border-radius:7px;opacity:0;transition:opacity .2s ease;mix-blend-mode:multiply;background:#6bdbaf88;box-shadow:inset 0 0 0 2px #159765}.guide-mark.alt{background:#ffd36399;box-shadow:inset 0 0 0 2px #d88b09}.guide-mark.on{opacity:1}.guide-controls{display:flex;gap:4px;align-items:center}.guide-controls button{font-size:12px!important;padding:5px 7px!important}.guide-panel{position:fixed;z-index:30;bottom:52px;right:10px;width:min(520px,calc(100vw - 20px));max-height:calc(100dvh - 65px);overflow:auto;padding:12px;border-radius:12px;background:white;border:1px solid #d7e1ef;box-shadow:0 8px 30px #11274a35;font:500 13px system-ui;color:#14243d}.guide-panel input[type=range]{width:100%}.guide-panel .cue{display:grid;grid-template-columns:minmax(90px,1fr) 64px 64px auto;gap:4px;align-items:center;margin:5px 0}.guide-panel .cue input{min-width:0;width:100%;padding:4px}.guide-panel button{padding:5px 7px;font-size:12px}.guide-panel p{margin:6px 0}@media(max-width:720px){#navCenter:has(.guide-controls:not([hidden])) #progress,#navCenter:has(.guide-controls:not([hidden])) #full{display:none}.guide-controls button{padding:3px!important;font-size:10px!important}}';document.head.append(style);
const layer=document.createElement('div');layer.className='guide-layer';layer.hidden=true;$('stage').append(layer);
const controls=document.createElement('div');controls.className='guide-controls';controls.hidden=true;controls.innerHTML='<button type="button">▶ Audio</button><button type="button" title="Vrati na početak">↺</button><button type="button" title="Vremena i izbor snimka">⚙</button><input type="file" accept="audio/*" hidden>';$('navCenter').insertBefore(controls,$('full'));
const [play,restart,settings,file]=controls.children;
const panel=document.createElement('section');panel.className='guide-panel';panel.hidden=true;document.body.append(panel);
const audio=new Audio();audio.preload='metadata';let current=-1,marks=[],cues=[],raf=0,objectURL='',serial=0;
const storageKey=i=>'demax-guide-v7-'+i;function loadCues(i){const c=groups[i].cues.map(a=>a.slice());try{const a=JSON.parse(localStorage.getItem(storageKey(i)));if(Array.isArray(a)&&a.length===c.length)a.forEach((x,j)=>{if(Array.isArray(x)&&x.length===2&&x.every(Number.isFinite)){c[j][1]=x[0];c[j][2]=x[1]}})}catch{}return c}
function persist(){try{localStorage.setItem(storageKey(current),JSON.stringify(cues.map(c=>[c[1],c[2]])))}catch{}}
function build(){layer.replaceChildren();marks=[];if(!groups[current])return;const [w,h]=groups[current].size,s=slides[current];for(const c of cues){marks.push(c[4].map(([x,y,x2,y2])=>{const e=document.createElement('div');e.className='guide-mark'+(c[3]?' alt':'');Object.assign(e.style,{left:(s.x+x/w*s.w)+'%',top:(y/h*100)+'%',width:((x2-x)/w*s.w)+'%',height:((y2-y)/h*100)+'%'});layer.append(e);return e}))}}
function sync(){const t=audio.currentTime||0;marks.forEach((row,i)=>row.forEach(e=>e.classList.toggle('on',!audio.ended&&t>=cues[i][1]&&t<cues[i][2])));play.textContent=audio.paused?'▶ Audio':'⏸ Audio';if(!panel.hidden){const seek=panel.querySelector('.seek'),clock=panel.querySelector('.clock');if(seek)seek.value=t;if(clock)clock.textContent=t.toFixed(2)+' s'}}
function tick(){sync();if(!audio.paused)raf=requestAnimationFrame(tick)}
audio.addEventListener('play',()=>{cancelAnimationFrame(raf);tick()});['pause','ended','seeked','timeupdate'].forEach(e=>audio.addEventListener(e,sync));audio.addEventListener('loadedmetadata',()=>{const seek=panel.querySelector('.seek');if(seek)seek.max=audio.duration;sync()});
function setupPanel(){panel.replaceChildren();const heading=document.createElement('strong');heading.textContent='Usklađivanje animacije · slajd '+(current+1);panel.append(heading);const p=document.createElement('p');p.textContent='Početna vremena su procene. Pomeraj klizač, pauziraj na izgovoru i podesi početak i kraj označavanja (sekunde).';panel.append(p);const seek=document.createElement('input');seek.type='range';seek.className='seek';seek.min=0;seek.max=audio.duration||groups[current].duration;seek.step=.05;seek.oninput=()=>{if(audio.readyState)audio.currentTime=+seek.value;sync()};panel.append(seek);const clock=document.createElement('div');clock.className='clock';panel.append(clock);for(const c of cues){const row=document.createElement('div');row.className='cue';const l=document.createElement('span');l.textContent=c[0];const a=document.createElement('input'),b=document.createElement('input');[a,b].forEach(e=>{e.type='number';e.min=0;e.step=.1});a.value=c[1];b.value=c[2];a.title='Početak';b.title='Kraj';a.onchange=()=>{c[1]=+a.value;persist();sync()};b.onchange=()=>{c[2]=+b.value;persist();sync()};const mark=document.createElement('button');mark.textContent='Početak sada';mark.onclick=()=>{a.value=audio.currentTime.toFixed(2);a.onchange()};row.append(l,a,b,mark);panel.append(row)}const choose=document.createElement('button');choose.textContent='Izaberi MP3';choose.onclick=()=>file.click();const close=document.createElement('button');close.textContent='Zatvori';close.onclick=()=>panel.hidden=true;panel.append(choose,close);sync()}
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open('demax-guide-audio-v7',1);r.onupgradeneeded=()=>r.result.createObjectStore('audio');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function cache(i,f){try{const d=await db(),tx=d.transaction('audio','readwrite');tx.objectStore('audio').put(f,i);tx.oncomplete=()=>d.close()}catch{}}
async function cached(i){try{const d=await db();return await new Promise((res,rej)=>{const r=d.transaction('audio').objectStore('audio').get(i);r.onsuccess=()=>{d.close();res(r.result)};r.onerror=()=>{d.close();rej(r.error)}})}catch{return null}}
function use(f){if(objectURL)URL.revokeObjectURL(objectURL);objectURL=URL.createObjectURL(f);audio.src=objectURL;audio.load()}
file.onchange=()=>{const f=file.files[0];if(!f||!groups[current])return;cache(current,f);use(f);audio.play().catch(()=>{});file.value=''};
async function toggle(){if(!groups[current])return;if(!audio.paused){audio.pause();return}if(!audio.getAttribute('src')){file.click();return}if(audio.ended)audio.currentTime=0;try{await audio.play()}catch{file.click()}}
play.onclick=toggle;restart.onclick=()=>{if(audio.readyState)audio.currentTime=0;if(audio.paused)toggle();sync()};settings.onclick=()=>{panel.hidden=!panel.hidden;if(!panel.hidden)setupPanel()};
panel.addEventListener('keydown',e=>e.stopPropagation());
const prevDraw=draw;draw=function(){const change=index!==current;if(change){serial++;audio.pause();audio.removeAttribute('src');audio.load();if(objectURL){URL.revokeObjectURL(objectURL);objectURL=''}if(window.speechSynthesis)speechSynthesis.cancel();panel.hidden=true;current=index}prevDraw();const active=!!groups[index];layer.hidden=!active;controls.hidden=!active;if(change){if(active){cues=loadCues(index);build();const embedded=window.DEMAX_GUIDE_AUDIO?.[index];if(embedded){audio.src=embedded;audio.load()}else{const id=serial,i=index;cached(i).then(f=>{if(f&&serial===id&&!audio.getAttribute('src'))use(f)})}}else{layer.replaceChildren();marks=[];cues=[]}}sync()};draw();
})();