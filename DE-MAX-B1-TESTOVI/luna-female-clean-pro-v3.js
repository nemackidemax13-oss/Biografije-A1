/* DE-MAX B1 — Luna + Transcribe + instant German browser speech; no model downloads. */
(()=>{
'use strict';
const base='https://demax-b1-luna.nemackidemax13.workers.dev';
const oldRender=renderSpeaking,oldReset=resetSpeaking,oldLeave=leaveSpeaking,oldTheme=chooseSpeakingTheme,oldSlide=goSpeakingSlide,oldComposer=oralComposer;
let rec=null, speechId=0, talking=false, audio=null, activeUtterance=null, voiceTimer=null;
const valid=(p,part)=>P===p&&P.active&&P.phase==='talk'&&P.part===part;
const modes=['plan','presentation','questions'];
const exam=()=>oralState().dmMode==='exam';
const limits=[28,40,16];
const stageNames=['Pitanja o tvom izlaganju','Izlaganje partnera','Tvoj komentar','Tvoje pitanje','Završeno'];
const guidance=[
 ['Heute möchte ich über … sprechen.','Zuerst …, danach …, zum Schluss …'],
 ['Aus meiner Erfahrung kann ich sagen, dass …','Als ich jünger war, …'],
 ['In meinem Heimatland ist es so, dass …','Zum Beispiel …'],
 ['Ein Vorteil ist, dass …','Ein Nachteil ist, dass …','Meiner Meinung nach …'],
 ['Zusammenfassend möchte ich sagen, dass …','Vielen Dank für Ihre Aufmerksamkeit.']
];
const dmExamples=[
 ['Heute möchte ich über das Thema Mobiltelefone bei Kindern sprechen. Zuerst berichte ich von meinen Erfahrungen, danach von der Situation in meinem Heimatland.','Ich habe mein erstes Handy mit zwölf Jahren bekommen. Damit konnte ich meine Eltern anrufen.','In meinem Heimatland haben viele Kinder schon in der Grundschule ein Handy. Manche benutzen es auch zum Lernen.','Ein Vorteil ist, dass Eltern ihre Kinder erreichen können. Ein Nachteil ist, dass Kinder zu viel Zeit am Handy verbringen. Ich finde, Eltern sollten klare Regeln festlegen.','Zusammenfassend finde ich, dass Handys nützlich sein können. Vielen Dank für Ihre Aufmerksamkeit.'],
 ['Heute möchte ich über das Thema Fernsehen bei Kindern sprechen. Zuerst erzähle ich von meinen Erfahrungen und danach nenne ich Vor- und Nachteile.','Als Kind habe ich oft Zeichentrickfilme gesehen. Am Wochenende durfte ich etwas länger fernsehen.','In meinem Heimatland sehen viele Kinder nach der Schule fern. Manche Familien haben feste Regeln.','Kinder können beim Fernsehen etwas lernen. Aber zu viel Fernsehen lässt wenig Zeit für Bewegung. Meiner Meinung nach sollten Kinder auch draußen spielen.','Zusammenfassend denke ich, dass Fernsehen in Maßen sinnvoll ist. Vielen Dank für Ihre Aufmerksamkeit.']
];
const dmOpenings=[
 ['Hallo! Unser Kursteilnehmer liegt im Krankenhaus. Wann wollen wir ihn besuchen?','Zdravo! Naš polaznik je u bolnici. Kada želimo da ga posetimo?'],
 ['Wir möchten unseren Freund im Krankenhaus besuchen. Hast du am Wochenende Zeit?','Želimo da posetimo prijatelja u bolnici. Imaš li vremena za vikend?'],
 ['Ich habe gehört, dass unser Freund im Krankenhaus liegt. Was hältst du von einem Besuch am Samstag?','Čula sam da je naš prijatelj u bolnici. Šta misliš o poseti u subotu?'],
 ['Unser Freund braucht unsere Hilfe. Wann passt dir ein Besuch im Krankenhaus?','Našem prijatelju treba pomoć. Kada ti odgovara poseta bolnici?'],
 ['Wir sollten unseren Freund diese Woche besuchen. Welcher Tag passt dir am besten?','Trebalo bi da posetimo prijatelja ove nedelje. Koji dan ti najviše odgovara?']
];
function dmState(){const o=oralState();return o.dm||(o.dm={points:[],stage:0,done:false,role:'partner',confirmed:false,help:false,example:false,touched:[],opened:false})}
function dmParse(text){let meta=null;const value=String(text||'').replace(/\[\[DM:([\s\S]*?)\]\]/g,(_,raw)=>{try{meta=JSON.parse(raw)}catch{}return ''}).trim();return {value,meta}}
function dmScore(text,max){let score=null;const value=String(text||'').replace(/\[\[DM_SCORE:(\d+(?:\.\d+)?)\]\]/g,(_,n)=>{const v=Number(n);if(Number.isFinite(v)&&v>=0&&v<=max)score=v;return ''}).trim();return {value,score}}
function dmQuestionFallback(o,part){const d=dmState();if(part===0){const i=[0,1,2,3].find(i=>!d.points.includes(i+1));const q=['Wann wollen wir ihn besuchen?','Wie kommen wir zum Krankenhaus?','Was wollen wir ihm mitbringen?','Wie können wir ihm nach der Entlassung helfen?'];return {reply:'Danke für deine Antwort. '+(q[i]||'Sind wir uns über unseren Plan einig?'),translation:['Hvala na odgovoru. Kada ćemo ga posetiti?','Hvala na odgovoru. Kako ćemo do bolnice?','Hvala na odgovoru. Šta ćemo poneti?','Hvala na odgovoru. Kako mu možemo pomoći posle izlaska iz bolnice?'][i]||'Da li smo se dogovorili?'}}return {reply:'Danke. Kannst du noch etwas dazu sagen?',translation:'Hvala. Možeš li još nešto reći o tome?'}}

function clean(x){return String(x||'').trim()}
const cyr='АБВГДЂЕЖЗИЈКЛЉМНЊОПРСТЋУФХЦЧЏШ',lat=['A','B','V','G','D','Đ','E','Ž','Z','I','J','K','L','Lj','M','N','Nj','O','P','R','S','T','Ć','U','F','H','C','Č','Dž','Š'];
function latin(x){return clean(x).replace(/[А-Яа-яЂђЈјЉљЊњЋћЏџ]/g,c=>{const i=cyr.indexOf(c.toUpperCase());return i<0?c:c===c.toUpperCase()?lat[i]:lat[i].toLowerCase()})}
let voiceCache=[];
function updateVoices(){voiceCache=window.speechSynthesis?.getVoices()||[]}
updateVoices();window.speechSynthesis?.addEventListener('voiceschanged',updateVoices);
async function request(route,body){
 const form=body instanceof FormData;
 const r=await fetch(base+route,{method:'POST',headers:form?{}:{'Content-Type':'application/json'},body:form?body:JSON.stringify(body),signal:AbortSignal.timeout(70000)});
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(j.error||'Worker HTTP '+r.status);
 return j;
}
function context(part){
 const d=TEST.SPEAKING,o=oralState();
 const task=part===0?{title:d.part1.title,situation:d.part1.situation,points:d.part1.points,instruction:d.part1.instruction}:part===1?{theme:oralTheme(),slide:P.slide+1,card:d.part2.slides[P.slide]}:{theme:oralTheme(),task:d.part3,presentation:o.slides};
 const rules=part===0?'Bearbeite die vier Stichpunkte in der Reihenfolge, erkenne bereits beantwortete Punkte. Bei einem wichtigen Fehler korrigiere kurz und bitte einmal um Wiederholung. Nach einer korrekten Wiederholung auch zusätzliche Antworten akzeptieren. Nach höchstens einem weiteren Versuch weitergehen. Am Ende gemeinsam zusammenfassen und freundlich abschließen.':part===1?'Beziehe dich nur auf diese Folie. Gib kurze Rückmeldung, ob der Auftrag erfüllt ist. Korrigiere echte Fehler; bei fehlendem Inhalt stelle eine kurze passende Frage. Bei erfüllter Aufgabe sage, dass die nächste Folie folgen kann.':'Stelle zunächst konkrete Rückfragen zur gehaltenen Präsentation. Danach gib als Partner einen kurzen eigenen Beitrag, bitte um Rückmeldung und um eine Frage. Beantworte diese und schließe freundlich ab.';
 const dm=dmState();
 const modeRules=exam()?'Prüfungssimulation: keine Korrektur, keine Wiederholungsaufforderung, keine Hilfen, keine Bewertung während des Gesprächs. Reagiere natürlich; Fehler erst in der Schlussanalyse.':'Übungsmodus: kurze Hilfen, echte Fehler kurz korrigieren. Akzeptiere sinngleiche grammatisch richtige Varianten und Zusatzinformationen. Bei einer Wiederholung maximal zwei Versuche insgesamt, danach weiter.';
 const flow=part===0?'Bereits vereinbarte Punkte (1–4): '+JSON.stringify(dm.points)+'. Ergänze nur wirklich gemeinsam vereinbarte Punkte anhand der Schülerantworten, nicht anhand deiner Fragen. Mache gelegentlich einen Gegenvorschlag. Setze done erst nach Zusammenfassung aller vier Punkte. Frage nicht erneut nach bereits vereinbarten Punkten. Reagiere auf Fragen des Lernenden. Wenn nur der Tag, aber keine Uhrzeit genannt wurde, frage nach der Uhrzeit. Bei einer offenen Frage keine Einigung behaupten.':part===2?'Ablauf: 0 konkrete Rückfragen zur tatsächlichen Präsentation, 1 eigener kurzer Partnerbeitrag (andere angebotene Thematik), 2 bitte um Rückmeldung, 3 bitte um eine eigene Frage, 4 beantworte die Frage und beende freundlich. Aktuelle Stufe '+dm.stage+'. Partnerbeitrag darf 65 Wörter haben.':'Bewerte nur die aktuelle Folie im Übungsmodus.';
 const marker=part===1?'':' Am ENDE des Feldes reply füge unsichtbare maschinenlesbare Metadaten exakt in diesem Format an: [[DM:{"points":[1],"stage":0,"role":"partner","done":false}]]. points enthält alle wirklich vereinbarten Punkte, stage 0–4 für Teil 3, role partner oder examiner, done nur bei vollständiger Aufgabe. Nicht übersetzen oder aussprechen.';
 return JSON.stringify({...task,otherTheme:part===2?d.part2.themes.find(x=>x.title!==oralTheme()?.title):undefined}).slice(0,12000)+'\n'+rules+' '+modeRules+' '+flow+' Kurze vollständige Sätze, normalerweise maximal 25 Wörter, eine Frage, A1–B1. Im Partnergespräch du, als Prüfende Sie.'+marker;
}
function history(part,omitLast=false){
 let h=oralState().history[part];
 if(omitLast)h=h.slice(0,-1);
 return h.map(x=>({role:x.role==='student'?'user':'assistant',content:x.rawText||x.text}));
}
function aliveSpeech(){return talking}
oralStopVoice=function(){
 speechId++;apptorCancel();talking=false;clearTimeout(voiceTimer);voiceTimer=null;activeUtterance=null;
 if(audio){audio.pause();audio.removeAttribute('src');audio=null}
 try{window.speechSynthesis?.cancel()}catch{}
};
/* Local Apptor F2 experiment; no paid TTS API. */
const apptorSource="\n/* Apptor Tiny TTS AT v0.2, F2 Hochdeutsch; Apache-2.0, Vocos MIT.\n   https://huggingface.co/apptor/apptor-tiny-tts-at */\nconst root='https://huggingface.co/apptor/apptor-tiny-tts-at/resolve/e28eb444250b4d06162e6ba8e5090c4284345913/web/';\nconst ortRoot='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';\nlet voice=null,active=0,queue=Promise.resolve();\nconst sizes={'models/apptor-g2p-de.onnx':12400000,'models/apptor-tiny-tts-at2.onnx':21400000,'models/apptor-vocos-de.int8.onnx':16700000};\nconst progress={};\nconst cachePromise=typeof caches==='undefined'?Promise.resolve(null):caches.open('demax-apptor-e28eb44-v1').catch(()=>null);\nfunction report(name,n){if(!(name in sizes))return;progress[name]=n;postMessage({type:'progress',mb:Object.values(progress).reduce((a,b)=>a+b,0)/1e6})}\nasync function asset(name){\n const url=root+name,cache=await cachePromise;\n if(cache)try{const hit=await cache.match(url);if(hit){const bytes=new Uint8Array(await hit.arrayBuffer());report(name,bytes.length);return bytes}}catch{}\n const r=await fetch(url);if(!r.ok)throw Error(name+' HTTP '+r.status);\n const chunks=[];let total=0;\n if(r.body){const reader=r.body.getReader();for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);total+=value.length;report(name,total)}}\n else{const v=new Uint8Array(await r.arrayBuffer());chunks.push(v);total=v.length;report(name,total)}\n const bytes=new Uint8Array(total);let off=0;for(const chunk of chunks){bytes.set(chunk,off);off+=chunk.length}\n if(cache)try{await cache.put(url,new Response(bytes,{headers:{'Content-Type':'application/octet-stream'}}))}catch{}\n return bytes;\n}\nasync function json(name){return JSON.parse(new TextDecoder().decode(await asset(name)))}\nasync function load(){\n const ort=await import(ortRoot+'ort.wasm.min.mjs');\n ort.env.wasm.wasmPaths=ortRoot;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;\n const src=await asset('apptor-tts.js');\n const moduleURL=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));\n let api;try{api=await import(moduleURL)}finally{URL.revokeObjectURL(moduleURL)}\n const [F,exceptions,austrian,gm,tm,gb,tb,vb]=await Promise.all([\n  json('frontend-de.json'),json('exceptions-de.json'),json('austrian-de.json'),\n  json('models/apptor-g2p-de.json'),json('models/apptor-tiny-tts-at2.json'),\n  asset('models/apptor-g2p-de.onnx'),asset('models/apptor-tiny-tts-at2.onnx'),asset('models/apptor-vocos-de.int8.onnx')]);\n const opts={executionProviders:['wasm'],graphOptimizationLevel:'all'};\n const g2p=new api.G2P(ort,await ort.InferenceSession.create(gb,opts),gm,exceptions,austrian);\n voice=new api.Voice(ort,await ort.InferenceSession.create(tb,opts),tm,api.makeFrontEnd(F,g2p));\n voice.setVocos(await ort.InferenceSession.create(vb,opts));\n postMessage({type:'ready',sr:tm.sample_rate||24000});\n}\nonmessage=async e=>{\n const m=e.data||{};\n if(m.type==='cancel'){if(active===m.id)active=0;return}\n if(m.type!=='speak'||!voice)return;\n const id=m.id;active=id;\n queue=queue.catch(()=>{}).then(async()=>{\n if(active!==id){postMessage({type:'end',id,ok:false});return}\n try{\n  let count=0;\n  await voice.speak(m.text,{voice:'F2',accent:0,speed:1,keep:false,cancelled:()=>active!==id,\n   onChunk:(samples)=>{if(active!==id||!samples.length)return;const a=new Float32Array(samples);postMessage({type:'chunk',id,a},[a.buffer]);count++}});\n  postMessage({type:'end',id,ok:count>0&&active===id});\n }catch(e){postMessage({type:'speech-error',id,error:String(e)})}finally{if(active===id)active=0}\n });\n};\nload().catch(e=>postMessage({type:'fatal',error:String(e)}));\n";
let apptorWorker=null,apptorURL=null,apptorState='idle',apptorMB=0,apptorSR=24000,apptorCtx=null,apptorJob=null,apptorSequence=0,apptorLoadTimer=null,cleanVoiceBus=null;
// Gentle speech mastering: reject rumble and very high-frequency hiss,
// tame peaks without aggressive gating or boosting quiet background noise.
function cleanVoiceOutput(){
 if(cleanVoiceBus)return cleanVoiceBus;
 const ctx=apptorCtx,high=ctx.createBiquadFilter(),low=ctx.createBiquadFilter(),comp=ctx.createDynamicsCompressor(),gain=ctx.createGain();
 high.type='highpass';high.frequency.value=85;high.Q.value=.707;
 low.type='lowpass';low.frequency.value=Math.min(9500,apptorSR*.43,ctx.sampleRate*.43);low.Q.value=.707;
 comp.threshold.value=-16;comp.knee.value=15;comp.ratio.value=3;comp.attack.value=.004;comp.release.value=.13;
 gain.gain.value=.94;high.connect(low);low.connect(comp);comp.connect(gain);gain.connect(ctx.destination);cleanVoiceBus=high;return high;
}
function cleanVoiceSamples(input){
 const samples=new Float32Array(input.length);let peak=0,sum=0;
 for(let i=0;i<input.length;i++){const x=Number.isFinite(input[i])?input[i]:0;samples[i]=x;peak=Math.max(peak,Math.abs(x));sum+=x*x;}
 const rms=Math.sqrt(sum/Math.max(1,samples.length));
 // Only moderate gain for already audible speech; preserve quiet pauses.
 const scale=peak>0?Math.min(.88/peak,rms>.015?Math.min(1.55,Math.max(.75,.16/rms)):1):1;
 const edge=Math.min(Math.round(apptorSR*.006),Math.floor(samples.length/2));
 for(let i=0;i<samples.length;i++){const fade=edge?Math.min(1,i/edge,(samples.length-1-i)/edge):1;samples[i]*=scale*fade;}
 return samples;
}
function apptorBadge(){
 const badge=document.getElementById('demaxApptorStatus');if(!badge)return;
 const state=apptorState;
 badge.textContent=state==='ready'?'Glas F2 · spreman':state==='loading'?'F2 · prvo učitavanje '+Math.min(50,Math.round(apptorMB))+'/50 MB':state==='fallback'?'Rezervni nemački glas':'F2 · čeka pripremu';
}
function apptorUnlock(){
 try{if(!apptorCtx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;apptorCtx=new AC()}if(apptorCtx.state==='suspended')apptorCtx.resume().catch(()=>{})}catch{}
}
document.addEventListener('pointerdown',apptorUnlock,{capture:true});
document.addEventListener('keydown',apptorUnlock,{capture:true});
function apptorFinish(j,ok){
 if(!j||j.finished)return;
 j.finished=true;clearTimeout(j.timer);
 if(!ok)for(const n of j.nodes){try{n.stop()}catch{}}
 if(!j.cancelled)j.done(ok,j.started);
}
function apptorCancel(){
 const j=apptorJob;if(!j)return;j.cancelled=true;
 if(!j.ended)apptorWorker?.postMessage({type:'cancel',id:j.id});
 apptorFinish(j,false);
 apptorJob=null;
}
function apptorFail(error){
 console.warn('Apptor F2:',error);
 clearTimeout(apptorLoadTimer);apptorState='fallback';apptorBadge();
 apptorWorker?.terminate();apptorWorker=null;if(apptorURL){URL.revokeObjectURL(apptorURL);apptorURL=null}
 const j=apptorJob;apptorJob=null;apptorFinish(j,false);
}
function apptorWarm(){
 if(apptorState!=='idle')return;
 if(!window.Worker||!window.WebAssembly||!(window.AudioContext||window.webkitAudioContext)||navigator.connection?.saveData){apptorState='fallback';apptorBadge();return}
 apptorState='loading';apptorBadge();
 try{
  navigator.storage?.persist?.().catch(()=>{});
  apptorURL=URL.createObjectURL(new Blob([apptorSource],{type:'text/javascript'}));
  apptorWorker=new Worker(apptorURL,{type:'module'});
  apptorLoadTimer=setTimeout(()=>apptorFail('load timeout'),300000);
  apptorWorker.onerror=e=>apptorFail(e.message||'worker error');
  apptorWorker.onmessage=e=>{
   const m=e.data||{};
   if(m.type==='progress'){apptorMB=m.mb;apptorBadge();return}
   if(m.type==='ready'){clearTimeout(apptorLoadTimer);apptorSR=m.sr;apptorState='ready';apptorBadge();URL.revokeObjectURL(apptorURL);apptorURL=null;return}
   if(m.type==='fatal'){apptorFail(m.error);return}
   const j=apptorJob;if(!j||m.id!==j.id)return;
   if(m.type==='speech-error'){apptorFail(m.error);return}
   if(m.type==='chunk'&&!j.cancelled&&!j.finished){
    try{
     const samples=cleanVoiceSamples(m.a);
     const buf=apptorCtx.createBuffer(1,samples.length,apptorSR);buf.copyToChannel(samples,0);
     const n=apptorCtx.createBufferSource();n.buffer=buf;n.connect(cleanVoiceOutput());
     j.next=Math.max(j.next,apptorCtx.currentTime+.04);j.nodes.add(n);
     n.onended=()=>{j.nodes.delete(n);if(j.ended&&!j.nodes.size){if(apptorJob===j)apptorJob=null;apptorFinish(j,j.ok)}};
     n.start(j.next);j.next+=buf.duration+.075;j.started=true;
    }catch(error){apptorFail(error)}
   }else if(m.type==='end'){
    j.ended=true;j.ok=m.ok;clearTimeout(j.timer);
    if(j.cancelled||j.finished||!j.nodes.size){apptorJob=null;apptorFinish(j,j.ok)}
   }
  };
 }catch(e){apptorFail(e)}
}
function apptorSpeak(text,done){
 if(apptorState!=='ready'||!apptorWorker||apptorJob||!apptorCtx||apptorCtx.state!=='running')return false;
 const j={id:++apptorSequence,done,nodes:new Set(),next:apptorCtx.currentTime+.08,started:false,ended:false,cancelled:false,finished:false};
 apptorJob=j;j.timer=setTimeout(()=>apptorFail('generation timeout'),Math.max(45000,text.length*500));
 try{apptorWorker.postMessage({type:'speak',id:j.id,text});window.DEMAX_TTS_ENGINE='Apptor F2 · čist zvuk';const indicator=document.getElementById('googleVoiceStatus');if(indicator)indicator.textContent='Glas: '+window.DEMAX_TTS_ENGINE;return true}catch(e){apptorJob=null;clearTimeout(j.timer);apptorFail(e);return false}
}


const failedGermanVoices=new Set();
function germanVoiceScore(v){
 const name=String(v.name||'')+' '+String(v.voiceURI||'');
 const quality=/natural|neural|premium|enhanced|online/i.test(name);
 if(/(?:seraphina|katja|amala|anna)/i.test(name)&&quality)return 5000+(v.lang==='de-DE'?10:0);
 if(/google/i.test(name))return 4000+(v.lang==='de-DE'?10:0);
 if(/seraphina/i.test(name)&&quality)return 3000+(v.lang==='de-DE'?10:0);
 if(/katja/i.test(name)&&quality)return 1100;
 if(/amala/i.test(name)&&quality)return 1000;
 if(/anna/i.test(name)&&quality)return 850;
 if(/anna/i.test(name))return 800;
 if(/katja/i.test(name))return 780;
 if(quality&&/female|hedda|petra|marlene|vicki|siri|ingrid|amala|seraphina|elke|sabine|helena|sandy|marie/i.test(name))return 750;
 if(/female|hedda|petra|marlene|vicki|siri|ingrid|amala|seraphina|elke|sabine|helena|sandy|marie/i.test(name))return 650;
 return (quality?400:200)+(v.lang==='de-DE'?10:0)+(v.default?2:0);
}
function germanVoiceKey(v){return v?(v.voiceURI||v.name)+'|'+v.lang:'de-DE-default'}
oralSpeak=function(text,onDone){
 text=clean(text);if(!text){onDone?.(false);return}
 oralStopVoice();const id=++speechId,p=P,part=P.part;talking=true;
 if(P.active&&P.phase==='talk')renderSpeaking();
 const synth=window.speechSynthesis;
 let settled=false,attempt=0;
 const done=(ok,hint='')=>{
  if(id!==speechId||settled)return;settled=true;attempt++;
  clearTimeout(voiceTimer);voiceTimer=null;activeUtterance=null;talking=false;
  if(valid(p,part)){if(hint)oralState().voiceHint=hint;renderSpeaking()}
  onDone?.(ok);
 };
 const browserSpeak=()=>{
 if(!synth||!window.SpeechSynthesisUtterance){done(false,'Pregledač ne podržava čitanje teksta.');return}
 const say=()=>{
  if(id!==speechId||settled)return;
  updateVoices();
  const all=voiceCache.filter(v=>/^de(?:[-_]|$)/i.test(v.lang)).sort((a,b)=>germanVoiceScore(b)-germanVoiceScore(a));
  if(voiceCache.length&&!all.length){done(false,'Nemački glas nije dostupan. Dodaj nemački glas u podešavanjima uređaja.');return}
  const unique=all.filter((v,i)=>all.findIndex(w=>germanVoiceKey(w)===germanVoiceKey(v))===i);
  const good=unique.filter(v=>!failedGermanVoices.has(germanVoiceKey(v)));
  const candidates=unique.length?(good.length?good:unique):[null];
  const next=(index)=>{
   if(id!==speechId||settled)return;
   if(index>=candidates.length){done(false,'Glas nije dostupan. Pritisni ikonu zvuka za ponovno slušanje.');return}
   const v=candidates[index],u=new SpeechSynthesisUtterance(text),current=++attempt;
   let started=false;
   const live=()=>id===speechId&&!settled&&attempt===current;
   activeUtterance=u;u.lang=v?.lang||'de-DE';if(v)u.voice=v;
   u.rate=.95;u.pitch=1;u.volume=.9;
   const stop=()=>{attempt++;clearTimeout(voiceTimer);voiceTimer=null;try{synth.cancel()}catch{}};
   const fallback=(error)=>{
    if(!live())return;
    if(error==='not-allowed'){stop();done(false,'Pritisni ikonu zvuka da pokreneš govor.');return}
    if(started){stop();done(false,'Govor je prekinut. Pritisni ikonu zvuka za ponovno slušanje.');return}
    if(v){console.warn('DE-MAX TTS fallback:',v.name,error);failedGermanVoices.add(germanVoiceKey(v));if(failedGermanVoices.size>100)failedGermanVoices.clear()}
    stop();next(index+1);
   };
   voiceTimer=setTimeout(()=>fallback('timeout'),v&&germanVoiceScore(v)>=4000?4000:2500);
   u.onstart=()=>{
    if(!live())return;started=true;
    window.DEMAX_TTS_ENGINE='Browser: '+(v?.name||'de-DE');
    console.info('DE-MAX TTS:',window.DEMAX_TTS_ENGINE);
    const indicator=document.getElementById('googleVoiceStatus');if(indicator)indicator.textContent='Glas: '+(v?.name||'de-DE (podrazumevani)')+' · rezervni';
    clearTimeout(voiceTimer);
    voiceTimer=setTimeout(()=>fallback('timeout'),Math.max(30000,text.length*140+10000));
   };
   u.onend=()=>{if(live())done(true)};
   u.onerror=e=>fallback(e.error);
   try{synth.resume();synth.speak(u)}catch{fallback('synthesis-failed')}
  };
  next(0);
 };
 updateVoices();
 if(voiceCache.length)say();else voiceTimer=setTimeout(say,250);
 };
 if(!apptorSpeak(text,(ok,started)=>{if(id!==speechId||settled)return;if(ok)done(true);else if(started)done(false,'Govor je prekinut. Pritisni ikonu za ponovno slušanje.');else browserSpeak()}))browserSpeak();
};
function stopRec(discard=false){
 const s=rec;if(!s)return;s.discard ||= discard;clearTimeout(s.timer);
 if(s.recorder&&s.recorder.state!=='inactive'){try{s.recorder.stop()}catch{}}
 if(discard){rec=null;s.stream?.getTracks().forEach(t=>t.stop());s.o.listening=false;s.o.voiceStopping=false;s.o.normalizing=false}
}
const stopLegacy=oralStopRecognition;
oralStopRecognition=function(){stopRec(true);stopLegacy()};
resetSpeaking=function(){stopRec(true);oralStopVoice();oldReset()};
leaveSpeaking=function(){stopRec(true);oralStopVoice();oldLeave()};
window.addEventListener('pagehide',()=>{stopRec(true);oralStopVoice()});
function appendTeacher(o,part,d){
 const h=o.history[part],last=h.at(-1);
 const parsed=dmParse(d.reply),dm=dmState();let reply=parsed.value,tr=latin(dmParse(d.translation).value);
  if(parsed.meta&&part!==1){const m=parsed.meta;dm.confirmed=true;if(part===0&&last?.role==='student'&&Array.isArray(m.points))dm.points=[...new Set([...dm.points,...m.points.filter(n=>Number.isInteger(n)&&n>=1&&n<=4)])];if(part===2&&Number.isInteger(m.stage))dm.stage=Math.max(dm.stage,Math.min(4,Math.max(0,m.stage)));dm.role=m.role==='examiner'?'examiner':'partner';dm.done=m.done===true&&(part===0?dm.points.length===4:dm.stage===4);}
  if(exam()&&oralRepeatRequest(reply)){const f=dmQuestionFallback(o,part);reply=f.reply;tr=f.translation;}
 if(!reply)throw Error('AI nije vratio odgovor.');
 const prev=last?.role==='student'?h.slice(0,-1).reverse().find(x=>x.role==='teacher'):null;
 if(!exam()&&prev&&oralRepeatPending(prev)&&oralRepeatRequest(reply)){
  const target=oralRepeatTarget(prev);
  const accepted=target&&oralContainsRepeat(target,last.text);
  // Only suppress a redundant repetition of the same already accepted sentence.
  const attempts=(o.dmRepeatAttempts||0)+1;o.dmRepeatAttempts=attempts;
   if((accepted&&(!d.correction||oralContainsRepeat(target,d.correction)))||attempts>=2){
   const f=dmQuestionFallback(o,part);reply=(accepted?'Sehr gut! ':'')+f.reply;tr=(accepted?'Odlično! ':'')+f.translation; o.dmRepeatAttempts=0;
  }
  prev.repeatResolved=true;
 }
 if(!oralRepeatRequest(reply))o.dmRepeatAttempts=0;
 const correction=exam()?'':(typeof d.correction==='object'&&d.correction?clean(d.correction.corrected||d.correction.correctedText):clean(d.correction));
 if(part===0&&last?.role==='student'&&TEST.id==='01'){
   const checks=[/\b(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|wochenende|uhr|morgen|nachmittag)\b/i,/\b(?:bus|bahn|auto|taxi|fahrrad|zu fuß|mitfahren)\b/i,/\b(?:blumen|schokolade|obst|geschenk|buch|karte|kuchen)\b/i,/\b(?:abholen|einkaufen|kochen|putzen|helfen|besorgen|unterstützen)\b/i];
   dm.touched=[...new Set([...dm.touched,...checks.flatMap((re,i)=>re.test(last.text)?[i+1]:[])])];
  }
  h.push({role:'teacher',text:reply,translationSr:tr,hideTranslation:!P.translation,correction,roleLabel:part===0?'Partnerka':part===2?(dm.role==='examiner'?'Ispitivačica':'Partnerka'):'Profesorka'});
 if(part===1)o.lunaCard={slide:P.slide,text:reply,translation:tr};
 o.animateNewQuestion=true;o.lunaShown=last?.role==='student'?last.text:o.lunaShown;oralSpeak(reply);
}
oralTeacher=async function(){
 const p=P,part=P.part,o=oralState();
 if(o.busy||o.listening||o.normalizing||o.reviewing)return;
 const h=o.history[part],last=h.at(-1),turn=last?.role==='student';
 if(!turn&&h.length)return;
 const dm=dmState();
 if(part===0&&!turn&&TEST.id==='01'&&!dm.opened){dm.opened=true;const pair=dmOpenings[Math.floor(Math.random()*dmOpenings.length)];appendTeacher(o,part,{reply:pair[0],translation:pair[1]});return}
 if(part===2&&!turn)dm.role='examiner';
 if(part===2&&turn&&dm.stage===0&&TEST.id==='01'){
  dm.stage=2;dm.role='partner';
  const other=TEST.SPEAKING.part2.themes.findIndex(x=>x.title!==oralTheme()?.title);
  const de=other===1?'Ich habe über Fernsehen gesprochen. Als Kind habe ich gern Zeichentrickfilme gesehen. Fernsehen kann interessant sein, aber Kinder brauchen auch Bewegung. Eltern sollten Regeln festlegen. Was hältst du von meiner Präsentation?':'Ich habe über Mobiltelefone gesprochen. Ein Handy ist praktisch, weil Eltern ihre Kinder erreichen können. Zu viel Zeit am Handy ist aber nicht gut. Eltern sollten Regeln festlegen. Was hältst du von meiner Präsentation?';
  const sr=other===1?'Govorila sam o televiziji. Kao dete sam rado gledala crtane filmove. Televizija može biti zanimljiva, ali deci je potrebno i kretanje. Roditelji treba da postave pravila. Šta misliš o mojoj prezentaciji?':'Govorila sam o mobilnim telefonima. Telefon je praktičan jer roditelji mogu da kontaktiraju decu. Previše vremena na telefonu ipak nije dobro. Roditelji treba da postave pravila. Šta misliš o mojoj prezentaciji?';
  appendTeacher(o,part,{reply:de,translation:sr});return;
 }
 if(part===2&&turn&&dm.stage===2&&!/\?/.test(last.text)&&TEST.id==='01'){dm.stage=3;dm.role='partner';appendTeacher(o,part,{reply:'Vielen Dank für deine Rückmeldung! Welche Frage hast du zu meiner Präsentation?',translation:'Hvala na komentaru! Koje pitanje imaš o mojoj prezentaciji?'});return}
 o.busy=true;o.status='';renderSpeaking();
 try{
  const task=context(part)+(turn&&oralRepeatPending(h.slice(0,-1).reverse().find(x=>x.role==='teacher'))?'\nLetzte Antwort ist ein Wiederholungsversuch. Akzeptiere korrekte Varianten und Zusatzinformationen, keine Wiederholungsschleife.':'');
  const instruction=(part===2?(dm.stage===0?'\nStelle genau eine konkrete Frage als Prüfende zur echten Schülerpräsentation; stage bleibt 0, role examiner.':dm.stage>=2?'\nAntworte auf die tatsächliche Frage des Lernenden zur Partnerpräsentation. Wenn noch keine Frage gestellt wurde, bitte darum. Wenn die Frage beantwortet ist, beende höflich und setze stage 4, done true.':''):'')+'\nÜbersetze ausschließlich in serbische lateinische Schrift (sr-Latn, niemals Kyrillisch). '+(!turn?'Eröffne das Gespräch jetzt mit einer konkreten Frage; verabschiede dich nicht.':'');
  if(turn){o.lunaShown=last.text;o.lunaShownPart=part;o.lunaShownSlide=P.slide;o.lunaShownSr='';renderSpeaking()}
  o.nextQuestionAt=0;
  const d=await request('/chat',{action:turn?'turn':'start',mode:modes[part],task:task+instruction,history:history(part,turn),text:turn?last.text:''});
  if(!valid(p,part))return;if(turn){last.translationSr=latin(d.studentTranslation);o.lunaShownSr=last.translationSr}appendTeacher(o,part,d);
  if(part===2&&!turn){dm.stage=0;dm.role='examiner';h.at(-1).roleLabel='Ispitivačica'}
  if(part===1&&turn&&!exam())dm.help=false;
 }catch(e){if(valid(p,part))o.status=e.message||'Profesor nije dostupan.'}
 finally{if(valid(p,part)){o.nextQuestionAt=0;o.busy=false;renderSpeaking()}}
};
function cardOpening(){
 const o=oralState(),card=TEST.SPEAKING.part2.slides[P.slide];
 if(!card||P.theme===null)return;
 const t=card.text;o.lunaCard={slide:P.slide,text:t,translation:latin(card.sr)};o.lunaShown='';o.lunaShownSr='';oralSpeak(t);renderSpeaking();
}
const oldEnter=oralEnterPart;
oralEnterPart=function(){oralStopVoice();const o=oralState();o.lunaShown='';o.lunaShownSr='';oldEnter();if(P.part===1&&P.theme!==null&&!exam())cardOpening()};
chooseSpeakingTheme=function(i){const before=P.theme;oldTheme(i);if(P.phase==='talk'&&P.part===1&&P.theme!==null&&before!==P.theme&&!exam())cardOpening()};
goSpeakingSlide=async function(i){
 if(exam()&&P.phase==='talk'&&P.part===1&&P.theme!==null){if(i>=0&&i<5&&!oralState().busy&&!oralState().normalizing){P.slide=i;renderSpeaking()}return}
 if(oralState().listening||oralState().busy||oralState().normalizing)return;
 const before=P.slide;dmState().help=false;dmState().example=false;await oldSlide(i);if(P.phase==='talk'&&P.part===1&&P.slide!==before&&!exam())cardOpening();
};
oralCheckTopic=async()=>false; // Each recorded presentation card receives Luna feedback directly.
oralMic=async function(){
 const p=P,part=P.part,o=oralState();
 if(rec&&rec.p===p){o.voiceStopping=true;stopRec();renderSpeaking();return}
 if(o.busy||o.normalizing||o.voiceStopping||o.listening)return;
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){o.voiceHint='Ovaj pregledač ne podržava snimanje mikrofona.';renderSpeaking();return}
 oralStopVoice();o.lunaShown='';o.lunaShownSr='';o.voiceHint='';o.status='';o.draft='';o.normalized='';o.answerSr='';o.assessment='';o.normalizing=true;renderSpeaking();
 let stream;
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:{ideal:1}}});
  if(!valid(p,part)){stream.getTracks().forEach(t=>t.stop());return}
  const mime=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(m=>MediaRecorder.isTypeSupported(m));
  const recorder=new MediaRecorder(stream,{...(mime?{mimeType:mime}:{}),audioBitsPerSecond:96000}),s={p,part,o,stream,recorder,chunks:[],discard:false};rec=s;
  recorder.ondataavailable=e=>{if(e.data.size)s.chunks.push(e.data)};
  recorder.onerror=()=>{s.discard=true;stopRec(true);if(valid(p,part)){o.voiceHint='Snimanje nije uspelo.';renderSpeaking()}};
  recorder.onstop=async()=>{
   clearTimeout(s.timer);stream.getTracks().forEach(t=>t.stop());if(rec===s)rec=null;
   if(s.discard||!valid(p,part))return;
   o.listening=false;o.voiceStopping=false;o.normalizing=true;renderSpeaking();
   try{
    const blob=new Blob(s.chunks,{type:recorder.mimeType||'audio/webm'});if(!blob.size)throw Error('Nema snimka.');
    const form=new FormData();form.append('audio',blob,blob.type.includes('mp4')?'antwort.mp4':'antwort.webm');
    const r=await request('/transcribe',form);if(!valid(p,part))return;
    const t=clean(r.text);if(!t)throw Error('Govor nije prepoznat. Pokušaj ponovo.');
    o.draft=t;o.normalized=t;o.assessment=t;
    if(o.reviewing){o.normalizing=false;await oralPracticeSubmit();return}
    if(part===1&&exam()&&!o.reviewing){const existing=o.slides.find(x=>x.slide===0);if(existing)existing.text+=' '+t;else o.slides.push({slide:0,text:t});o.history[part].push({role:'student',text:t,rawText:t,normalized:t,recordedAudio:blob});o.draft='';o.normalized='';o.assessment='';o.lunaShown=t;o.lunaShownPart=part;o.lunaShownSlide=P.slide;o.normalizing=false;}
     else if(part===1){oralSavePresentation();const item=o.history[part].at(-1);if(item?.role==='student')item.recordedAudio=blob;o.normalizing=false;await oralTeacher()}
    else{ o.history[part].push({role:'student',text:t,rawText:t,normalized:t,recordedAudio:blob});o.draft='';o.normalized='';o.assessment='';o.normalizing=false;await oralTeacher() }
   }catch(e){if(valid(p,part))o.voiceHint=e.message||'Prepoznavanje govora nije uspelo.'}
   finally{if(valid(p,part)){o.normalizing=false;o.listening=false;o.voiceStopping=false;renderSpeaking()}}
  };
  recorder.start();s.timer=setTimeout(()=>{if(rec===s){o.voiceStopping=true;stopRec();renderSpeaking()}},part===1&&exam()&&!o.reviewing?180000:60000);
  o.normalizing=false;o.listening=true;renderSpeaking();
 }catch(e){stream?.getTracks().forEach(t=>t.stop());if(valid(p,part)){o.normalizing=false;o.listening=false;o.voiceHint='Mikrofon nije dostupan. Proveri dozvolu.';renderSpeaking()}}
};
oralRequest=async function(action,part,extra={}){
 if(action==='review'){
  const rubric=['Aufgabenerfüllung 8, Interaktion 4, Wortschatz/Register 8, Strukturen 8','Aufgabenerfüllung 12, Kohärenz 4, Wortschatz/Register 12, Strukturen 12','Aufgabenerfüllung 16 (Rückmeldung, Fragen und Antworten)'][part];
   const fullTask=part===1?JSON.stringify({theme:oralTheme(),slides:TEST.SPEAKING.part2.slides,presentation:oralState().slides}):context(part);
   const d=await request('/chat',{action:'finish',mode:modes[part],task:fullTask+'\nBewerte ausschließlich den Schülerbeitrag im gesamten Teil. Feedback auf Serbisch in lateinischer Schrift: Inhalt, Stärken, tatsächliche Fehler mit richtigen Beispielen und Tipps. Keine Aussprache aus Transkript bewerten. Rubrik: '+rubric+'. Wenn Aufgabenerfüllung null ist, ist der gesamte Teil null. Maximal '+limits[part]+' Punkte. Gib am Ende des Feldes feedback genau einen Marker [[DM_SCORE:NN]] mit der begründeten Punktzahl an; wenn keine ausreichende Grundlage, keinen Marker. Nicht in reply aussprechen. Optional füge bis zu fünf echte, im Transkript belegte Korrekturen als [[DM_CORRECTIONS:[{"original":"...","corrected":"...","explanation":"..."}]]] im feedback an; Erklärung auf Serbisch lateinisch.',history:history(part)});
  const corrections=[];
  const h=oralState().history[part];
  for(let i=1;i<h.length;i++){const c=clean(h[i].correction);if(h[i].role==='teacher'&&h[i-1].role==='student'&&c)corrections.push({original:h[i-1].text,corrected:c,explanation:'Ispravka iz razgovora.'})}
  const scored=dmScore(latin(d.feedback)||latin(d.translation)||clean(d.reply),limits[part]);
   const transcript=h.filter(x=>x.role==='student').map(x=>x.text).join(' ');
   const summary=scored.value.replace(/\[\[DM_CORRECTIONS:(\[[\s\S]*?\])\]\]/g,(_,raw)=>{try{const list=JSON.parse(raw);if(Array.isArray(list))for(const x of list.slice(0,5)){if(typeof x.original==='string'&&typeof x.corrected==='string'&&x.original.trim()&&x.corrected.trim()&&transcript.toLocaleLowerCase('de-DE').includes(x.original.toLocaleLowerCase('de-DE'))&&!corrections.some(y=>y.original===x.original&&y.corrected===x.corrected))corrections.push({original:x.original,corrected:x.corrected,explanation:latin(x.explanation)})}}catch{}return ''}).trim();
   return {review:{summary,score:scored.score,corrections}};
 }
 if(action==='practice'){
  const t=extra.practice||{},accepted=oralContainsRepeat(t.target,t.attempt);
  if(accepted)return {accepted:true,reply:'Sehr gut!'};
   try{const d=await request('/chat',{action:'turn',mode:modes[part],task:'Prüfe nur, ob der Wiederholungsversuch grammatisch richtig ist und die Bedeutung des Ziels bewahrt. Akzeptiere alternative korrekte Formulierungen und zusätzliche richtige Sätze. Ziel: '+t.target+'. Antworte im Feld reply ausschließlich ACCEPTED oder RETRY.',history:[],text:t.attempt});if(/^ACCEPTED[.!]?$/i.test(clean(d.reply)))return {accepted:true,reply:'Sehr gut!'}}catch{}
   return {accepted:false,reply:'Bitte wiederholen Sie den Satz.'};
 }
 return {};
};

/* V39 — play the student's original recording and replay all dialogue turns. */
let dialogueSession=null,dialogueSerial=0,studentAudioUrl=null;
function historyRelease(){
 if(studentAudioUrl){URL.revokeObjectURL(studentAudioUrl);studentAudioUrl=null}
}
function historyStop(d){
 dialogueSerial++;
 oralStopVoice();historyRelease();
 if(!d)return;
 d.auto=false;d.index=-1;
 d.dialog.querySelectorAll('.luna-history-playing').forEach(x=>x.classList.remove('luna-history-playing'));
 d.dialog.querySelectorAll('.luna-history-play').forEach(b=>{b.textContent='🔊 Slušaj';b.removeAttribute('aria-current')});
 d.autoButton.textContent='▶ AUTO';d.autoButton.setAttribute('aria-pressed','false');
}
function historyStatus(d,t){if(dialogueSession===d)d.status.textContent=t}
function historyTurn(d,i,auto){
 if(dialogueSession!==d||!d.dialog.open||!valid(d.owner,d.part))return;
 historyStop(d);d.auto=auto;d.index=i;const serial=++dialogueSerial;
 d.autoButton.textContent=auto?'■ STOP':'▶ AUTO';d.autoButton.setAttribute('aria-pressed',String(auto));
 const item=d.items[i],row=d.rows[i];
 if(!item||!row){historyStop(d);return}
 row.classList.add('luna-history-playing');
 const button=row.querySelector('.luna-history-play');
 button.textContent='♫ Slušanje…';button.setAttribute('aria-current','true');
 row.scrollIntoView({block:'nearest',inline:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 historyStatus(d,(i+1)+' / '+d.items.length+' · '+(item.role==='teacher'?'Profesorka':item.recordedAudio?'Tvoj snimak':'Tvoj odgovor · AI čitanje'));
 let ended=false;
 const done=ok=>{
  if(ended||serial!==dialogueSerial||dialogueSession!==d||!d.dialog.open)return;
  ended=true;historyRelease();
  if(!ok){historyStop(d);historyStatus(d,'Reprodukcija nije uspela. Pritisni Slušaj za ponovni pokušaj.');return}
  if(auto&&i+1<d.items.length){setTimeout(()=>{if(serial===dialogueSerial&&dialogueSession===d&&d.dialog.open)historyTurn(d,i+1,true)},350)}
  else{historyStop(d);historyStatus(d,auto?'Ceo dijalog je preslušan.':'Reprodukcija završena.')}
 };
 if(item.role==='student'&&item.recordedAudio instanceof Blob&&item.recordedAudio.size){
  const id=++speechId;talking=true;
  studentAudioUrl=URL.createObjectURL(item.recordedAudio);audio=new Audio(studentAudioUrl);audio.preload='auto';audio.volume=1;
  audio.onended=()=>{if(id===speechId){talking=false;done(true)}};audio.onerror=()=>{if(id===speechId){talking=false;done(false)}};
  audio.play().catch(()=>{if(id===speechId){talking=false;done(false)}});
 }else if(item.role==='student'){
  oralSpeak(item.rawText||item.text,done);
 }else oralSpeak(item.text,done);
}
const legacyHistory=oralOpenHistory;
oralOpenHistory=function(){
 const dialog=$('dialog'),o=oralState(),part=P.part;
 if(!dialog||dialog.open)return;
 if(o.listening||o.voiceStopping||o.normalizing||o.busy){o.voiceHint='Završi snimanje i obradu odgovora pre preslušavanja dijaloga.';renderSpeaking();return}
 oralStopVoice();
 legacyHistory();
 if(!dialog.open)return;
 const items=o.history[part].slice(),rows=[...dialog.querySelectorAll('.v14-history-card')];
 const head=dialog.querySelector('.v13-task-title');
 const autoButton=document.createElement('button');autoButton.type='button';autoButton.className='luna-history-auto';autoButton.textContent='▶ AUTO';autoButton.setAttribute('aria-pressed','false');autoButton.disabled=!items.length;autoButton.setAttribute('aria-label','Automatski preslušaj ceo dijalog');
 const status=document.createElement('div');status.className='luna-history-status';status.setAttribute('role','status');status.textContent=items.length?'Preslušaj pojedinačne replike ili izaberi AUTO.':'Razgovor još nije započet.';
 head.insertBefore(autoButton,head.querySelector('.v13-task-close'));head.after(status);
 const d={owner:P,part,dialog,items,rows,autoButton,status,index:-1,auto:false};dialogueSession=d;
 rows.forEach((row,i)=>{
  const item=items[i],line=row.querySelector('.v12-inline');if(!item||!line)return;
  let b=line.querySelector('.v12-listen');if(!b){b=document.createElement('button');b.type='button';b.className='v12-listen';line.prepend(b)}
  b.removeAttribute('onclick');b.classList.add('luna-history-play');b.textContent='🔊 Slušaj';b.disabled=false;
  b.setAttribute('aria-label',item.role==='student'?(item.recordedAudio?'Poslušaj svoj originalni snimak':'Poslušaj pročitani odgovor'):'Poslušaj profesorku');
  b.onclick=()=>historyTurn(d,i,false);
  if(item.role==='student'){const label=row.querySelector('b');if(label){const badge=document.createElement('small');badge.className='luna-history-source';badge.textContent=item.recordedAudio?'Moj snimak':'Čitanje teksta';label.append(' ',badge)}}
 });
 autoButton.onclick=()=>{if(d.auto){historyStop(d);historyStatus(d,'Automatsko slušanje zaustavljeno.')}else historyTurn(d,0,true)};
 dialog.addEventListener('close',()=>{if(dialogueSession===d){historyStop(d);dialogueSession=null}}, {once:true});
};
window.addEventListener('pagehide',()=>{if(dialogueSession)historyStop(dialogueSession);dialogueSession=null});

const style=document.createElement('style');style.textContent=
'#shell .v20-task-title span{background:#c42139!important;color:#fff!important;padding:4px 8px!important;border-radius:7px!important}'+
'#shell .oral-live .v12-prof,#shell .oral-live .v12-student{border:1px solid #dbe5f1;border-radius:16px;box-shadow:0 4px 15px #2447690b;padding:9px 12px;min-height:0}'+
'#shell .oral-live .v12-prof{background:linear-gradient(135deg,#fff,#fff2f3);border-left:4px solid #bc304c}'+
'#shell .oral-live .v12-student{background:linear-gradient(135deg,#fff,#edf5ff);border-left:4px solid #397bd4}'+
'#shell .v12-prof-text,#shell .v12-student-text{font-size:clamp(15px,4.2vw,20px);line-height:1.36;letter-spacing:.005em;overflow-wrap:anywhere;white-space:pre-wrap}'+
'#shell .v12-prof-text{color:#942b45;font-weight:600}#shell .v12-student-text{color:#24558d}'+
'#shell .v12-role,#shell .voice-top b{font-size:13px;font-weight:800;letter-spacing:.02em}'+
'#shell .v12-trans{background:#fffbec;border:1px solid #f1dfaa;border-radius:9px;font-size:clamp(12px,3.5vw,15px);line-height:1.35;padding:6px 9px;color:#51482b}'+
'#shell .luna-speaking .v12-role::after{content:"";display:inline-block;width:20px;height:10px;margin-left:9px;vertical-align:middle;background:repeating-linear-gradient(90deg,#c32d53 0 3px,transparent 3px 6px);border-radius:2px;animation:lunaWave .7s ease-in-out infinite alternate}'+
'#shell .luna-answer-new .v12-student-text,#shell .luna-question-new .v12-prof-text{animation:lunaReveal .35s ease-out both}'+
'#shell .sp-theme{border-radius:15px!important;padding:12px!important;border:1px solid #d4e3f7!important;background:linear-gradient(135deg,#fff,#edf5ff)!important;box-shadow:0 3px 12px #24476910;transition:transform .15s,border-color .15s}'+
'#shell .sp-theme.active{border:2px solid #2866b6!important;background:#e1efff!important}#shell .sp-theme:active{transform:scale(.98)}'+
'#shell .sp-theme strong{font-size:clamp(15px,4vw,20px);line-height:1.25}'+
'#shell .sp-slide{border-radius:15px!important;box-shadow:0 4px 16px #233c6015;animation:lunaReveal .3s ease-out both}'+
'#shell .sp-slides button{border-radius:8px!important}#shell .sp-slides button.active{background:#2364b4!important;color:white!important}'+
'#shell .luna-card-progress{display:flex;gap:4px;margin:3px 0 5px}#shell .luna-card-progress i{height:4px;flex:1;background:#dce7f6;border-radius:6px}#shell .luna-card-progress i.on{background:#397bd4}'+
'#shell .v17-next-progress{flex:none;margin:4px 0;border-radius:10px;padding:5px 9px}'+
'#shell .luna-answer-new{border-left-color:#1c9b72!important}'+
'@keyframes lunaReveal{from{opacity:.45;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}@keyframes lunaWave{from{transform:scaleY(.45)}to{transform:scaleY(1)}}@media(prefers-reduced-motion:reduce){#shell *{animation:none!important}}';
style.textContent +=
'#shell .luna-translate-all{border:1px solid #c9d9ed;border-radius:7px;background:#f0f5fb;color:#315a87;font-size:10px;font-weight:800;padding:4px 7px;cursor:pointer}'+
'#shell .luna-translate-all[aria-pressed="true"]{background:#fff0b1;border-color:#e8cf75;color:#71500a}'+
'#shell .luna-compact-task{padding:4px 6px;gap:3px;border-radius:10px}#shell .luna-compact-task .v20-points-grid{gap:3px}#shell .luna-compact-task .v20-points-grid>div{font-size:clamp(10px,2.9vw,12px);padding:4px 5px;line-height:1.22;border:1px solid #e0e9f5;background:#f4f8fe;align-items:center}'+
'#shell .luna-compact-task .v20-points-grid>div span{display:inline-grid;place-items:center;width:19px;height:19px;border-radius:6px;background:#dceaff;font-size:10px}'+
'#shell .oral-live .v13-flow>.v12-prof,#shell .oral-live .v13-flow>.v12-student{padding:7px 9px;gap:4px;flex:0 0 auto;min-height:0}'+
'#shell .oral-live .v12-prof-text,#shell .oral-live .v12-student-text{font-size:clamp(14px,3.8vw,18px);line-height:1.32;padding:1px 0}'+
'#shell .oral-live .v12-role{display:flex;align-items:center;gap:6px;min-height:26px}#shell .oral-live .v12-role .v12-listen{margin-left:auto;min-height:25px;min-width:30px;padding:3px 7px;border-radius:7px}'+
'#shell .oral-live .v12-trans{font-size:clamp(11px,3.2vw,14px);padding:4px 7px;line-height:1.27}'+
'#shell .luna-student-sr{background:#eef5ff;border-color:#cbdff7;color:#3a587a}#shell .luna-has-answer{border-left-color:#397bd4!important}'+
'#shell .voice-presentation .v12-student{max-height:40%;flex:0 0 auto}#shell .voice-presentation .oral-presentation{overflow:auto}'+
'#shell .sp-theme{padding:9px!important}#shell .sp-slide{padding:9px!important}#shell .sp-slide h2,#shell .sp-slide h3{margin:4px 0}#shell .sp-slide p{margin:4px 0}';

style.textContent +=
'#shell .oral-live .v20-task-title span{font-size:9px!important;line-height:1.1!important;padding:3px 5px!important;border-radius:5px!important;box-shadow:none!important;min-height:0!important}'+
'#shell .oral-live .oral-topic .v12-translate{font-size:9px!important;min-height:19px!important;padding:3px 5px!important;border-radius:5px!important;background:#c42139;color:white}'+
'#shell .oral-live .v21-speaking-head{column-gap:5px;min-height:23px;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)}'+
'#shell .oral-live .v21-speaking-head .v21-prep-label{justify-self:end;display:flex;align-items:center}'+
'#shell .oral-live .v21-speaking-head .timer{font-size:16px!important;line-height:1.05;color:#c51f39}'+
'#shell .oral-live .luna-translate-all{font-size:9px;padding:3px 6px;border-radius:6px;white-space:nowrap}'+
'#shell .oral-live .v12-prof-text{color:#b3223c!important}'+
'#shell .oral-live .luna-repeat-mark{display:inline;color:#a32b17;background:#ffedaa;border-radius:5px;padding:1px 3px;box-decoration-break:clone;-webkit-box-decoration-break:clone;font-weight:800;box-shadow:inset 0 -1px #e8bf4e}'+
'@media(max-height:480px){#shell .oral-live .v21-speaking-head .timer{font-size:14px!important}}';
function markRepeat(el,turn){
 if(!el||!turn)return;
 const t=el.textContent||'';
 if(!t)return;
 const correction=typeof turn.correction==='string'?turn.correction.trim():String(turn.correction?.corrected||'').trim();
 const quotes=[...t.matchAll(/„[^“”\n]+[“”]|“[^”\n]+”|«[^»\n]+»|»[^«\n]+«|"[^"\n]+"/g)];
 const cue=oralRepeatRequest(t)||/korrektur|korrekt heißt|sagen sie|sag bitte|richtig heißt|besser wäre|sprich nach|formulieren sie/i.test(t);
 let start=-1,end=-1;
 if(correction){
  const norm=correction.replace(/^[„“«»"]+|[“”«»"]+$/g,'').trim();
  const q=quotes.find(m=>m[0].slice(1,-1).trim()===norm||m[0].slice(1,-1).trim().replace(/[.!?]$/,'')===norm.replace(/[.!?]$/,''));
  if(q){start=q.index;end=start+q[0].length}
  else if(norm.length>2&&cue){start=t.indexOf(norm);if(start>=0)end=start+norm.length}
 }
 if(start<0&&cue&&quotes.length){const q=quotes.find(m=>/korrektur|sagen sie|sag bitte|wiederhol|richtig|sprich|besser/i.test(t.slice(Math.max(0,m.index-90),m.index)))||quotes[0];start=q.index;end=start+q[0].length}
 if(start<0||end<=start)return;
 const mark=document.createElement('mark');mark.className='luna-repeat-mark';mark.textContent=t.slice(start,end);mark.setAttribute('aria-label','Ponovi: '+mark.textContent);
 el.replaceChildren(document.createTextNode(t.slice(0,start)),mark,document.createTextNode(t.slice(end)));
}

style.textContent += '#shell .oral-live .luna-prof-controls{display:inline-flex;gap:5px;align-items:center;margin-left:auto;flex:none}#shell .oral-live .luna-prof-controls .v12-listen{margin-left:0;min-height:25px;min-width:30px}#shell .oral-live .luna-prof-controls .luna-translate-all{min-height:25px;font-size:10px;padding:3px 7px}#shell .oral-live .luna-prof-controls .v12-listen:disabled{opacity:.65}';
style.textContent +=
'#dialog .luna-history-auto{flex:none;margin-left:auto;background:#176cae;color:white;border:0;border-radius:8px;padding:6px 9px;font-size:11px;font-weight:900;white-space:nowrap}'+
'#dialog .luna-history-auto[aria-pressed="true"]{background:#b92540}#dialog .luna-history-auto:disabled{opacity:.45}'+
'#dialog .luna-history-status{flex:none;font-size:11px;color:#52708d;background:#edf4fc;border-radius:7px;padding:5px 8px;margin:0 0 4px}'+
'#dialog .v14-history-card{transition:background .2s,box-shadow .2s;scroll-margin:10px}'+
'#dialog .v14-history-card.luna-history-playing{outline:2px solid #3a9a7b;outline-offset:-2px;background:#effbf4;box-shadow:0 2px 10px #2a8e6920}'+
'#dialog .luna-history-source{font-size:10px;font-weight:500;color:#627d97}'+
'#dialog .luna-history-playing .luna-history-play{background:#13875e;color:white}';
style.textContent+='#shell .dm-mode{display:grid;grid-template-columns:1fr 1fr;gap:6px;flex:none}#shell .dm-mode button{border:1px solid #cbdcf1;border-radius:10px;background:#fff;color:#194b86;padding:8px 5px;text-align:left;cursor:pointer}#shell .dm-mode button.selected{background:#e5f0ff;border:2px solid #2766b8}#shell .dm-mode small{display:block;font-size:10px;margin-top:3px}#shell .main.oral-intro>.sp-intro{grid-template-rows:repeat(7,minmax(min-content,auto));overflow:auto}#shell .v20-points-grid>div.dm-point-done{background:#e4f8eb;color:#167044;border-color:#95d5aa}#shell .v20-points-grid>div.dm-point-active{background:#fff4cd;color:#845b10;border-color:#e8cf75}#shell .dm-steps{background:#eef5ff;color:#24558d;border-radius:7px;padding:5px 8px;font-size:11px;line-height:1.3;flex:none}#shell .dm-help{border:1px solid #b8d2ed;background:#f0f6ff;color:#225a94;border-radius:8px;padding:5px;font-size:11px;cursor:pointer}#shell .dm-result{border:1px solid #d0e0f0;background:#fff;border-radius:14px;padding:12px;color:#193c63}#shell .dm-result h2{font-size:17px;margin:0 0 8px}#shell .dm-result-row{display:flex;justify-content:space-between;border-bottom:1px solid #e2eaf3;padding:5px 0;font-size:13px}#shell .dm-total{font-weight:800;font-size:17px;color:#175b41;margin:8px 0}#shell .dm-result label{display:block;font-size:12px;margin-top:8px}#shell .dm-result input{width:65px;padding:5px;border:1px solid #cbdcf1;border-radius:6px}#shell .dm-score-small{font-weight:800;color:#177249;padding:6px;background:#e7f8ed;border-radius:8px}#shell [hidden]{display:none!important}';
style.textContent+='#shell .v20-points-grid>div.dm-point-mentioned:not(.dm-point-done){border-style:dashed;border-color:#c69432}#shell .dm-steps span{display:inline-block;margin:2px 5px 2px 0;font-size:10px;color:#61748a}#shell .dm-steps span.done{color:#167044}#shell .dm-steps span.active{font-weight:800;color:#ae2b3f}#shell .dm-help-row{display:flex;gap:5px;flex-wrap:wrap}#shell .dm-example{font-size:13px;line-height:1.35;background:#edf8ef;border:1px solid #c4e5cd;border-radius:8px;padding:7px;color:#22563e}#shell .dm-finish-ready{box-shadow:0 0 0 2px #4ec994!important}';
document.head.append(style);
const oldReview=oralReview,oldAdvance=oralAdvance,oldReviewHTML=oralReviewHTML,oldToggleTranslation=toggleSpeakingTranslation,oldRepeatSpeaking=repeatSpeaking,oldBeginSpeaking=beginSpeaking;
const directMode=new URLSearchParams(location.search).get('section')==='sprechen';
function directStart(){W.active=false;H.active=false;P.active=true;renderSpeaking()}
if(directMode){leaveSpeaking=function(){oralStopVoice();stopRec(true);location.href=location.pathname+'?test='+encodeURIComponent(TEST.id)+'&v=3'};repeatSpeaking=function(){resetSpeaking();directStart()}}
beginSpeaking=function(){if(exam()&&P.theme===null){P.part=1;P.phase=P.phase==='intro'?'prep':P.phase;renderSpeaking();const el=document.createElement('div');el.className='sp-error';el.textContent='Prvo izaberi temu za prezentaciju.';$('main').prepend(el);return}return oldBeginSpeaking()};
toggleSpeakingTranslation=function(){if(exam())return;return oldToggleTranslation()};
oralReview=async function(){const p=P,part=P.part;await oldReview();if(P===p&&exam()&&P.part===part&&oralState().reviewing)oralAdvance()};
oralAdvance=function(){const o=oralState();o.dm=null;o.dmRepeatAttempts=0;return oldAdvance()};
oralReviewHTML=function(part){const o=oralState(),r=o.reviews[part];let html=oldReviewHTML(part);if(Number.isFinite(r?.score))html=html.replace('<h2>','<div class="dm-score-small">AI procena: '+r.score+' / '+limits[part]+' bodova</div><h2>');return html};
const originalSound=sound;sound=function(...args){if(P.active&&P.phase==='talk')return;return originalSound(...args)};
oralComposer=function(){
 let html=oldComposer();
 const o=oralState();
 if(aliveSpeech()&&!o.listening)html=html.replace('class="voice-state">','class="voice-state">Profesorka govori… ');
 if(o.lunaShown&&o.lunaShownPart===P.part&&(P.part!==1||o.lunaShownSlide===P.slide)&&!o.listening&&!o.reviewing){
  html=html.replace(/(<div id="oralLiveText"[^>]*>)[\s\S]*?(<\/div>)/,(_,a,b)=>a+esc(o.lunaShown)+b);
 }
 html=html.replace(/<button id="v18StudentTranslation"[^>]*>[\s\S]*?<\/button>/,'').replace(/<div id="v12StudentSr"[^>]*>[\s\S]*?<\/div>/,'');
 if(P.translation&&o.lunaShownSr&&o.lunaShown&&o.lunaShownPart===P.part&&(P.part!==1||o.lunaShownSlide===P.slide)&&!o.listening&&!o.reviewing){
  html=html.replace('</section><div class="v12-control">','<div class="v12-trans luna-student-sr">'+esc(o.lunaShownSr)+'</div></section><div class="v12-control">');
 }
 return html;
};
renderSpeaking=function(){
 if(rec&&!valid(rec.p,rec.part))stopRec(true);
 const out=oldRender();
 if(P.active&&exam()&&['prep','ready','talk'].includes(P.phase)){$('footer').querySelectorAll('.sp-translate').forEach(b=>b.hidden=true);P.translation=false;}
 if(P.active&&P.phase==='intro'){
   const intro=$('main').querySelector('.sp-intro')||$('main'),choice=document.createElement('div');choice.className='dm-mode';choice.setAttribute('role','group');choice.setAttribute('aria-label','Režim usmenog');
   for(const [id,title,sub] of [['training','Vežbaj usmeni','Pomoć i ispravke'],['exam','Simulacija ispita','Bez pomoći i prekidanja']]){const b=document.createElement('button');b.type='button';b.className=(exam()===(id==='exam')?'selected':'');b.setAttribute('aria-pressed',String(exam()===(id==='exam')));b.innerHTML='<b>'+title+'</b><small>'+sub+'</small>';b.onclick=()=>{oralState().dmMode=id;P.translation=id!=='exam';renderSpeaking()};choice.append(b)}
   const note=intro.querySelector('.sp-note');intro.insertBefore(choice,note||null);
 }
 if(P.active&&P.phase==='done'){
   const o=oralState(),m=$('main'),scores=o.reviews.map(r=>r?.score),all=scores.every(Number.isFinite),sum=all?scores.reduce((a,b)=>a+b,0):null;const panel=document.createElement('section');panel.className='dm-result';
   panel.innerHTML='<h2>Rezultat usmenog · '+(exam()?'Simulacija':'Vežbanje')+'</h2>'+scores.map((v,i)=>'<div class="dm-result-row"><b>Teil '+(i+1)+'</b><span>'+(Number.isFinite(v)?v:'—')+' / '+limits[i]+'</span></div>').join('')+'<div class="dm-result-row"><b>Izgovor (Aussprache)</b><span>— / 16</span></div><p class="dm-total">'+(all?'AI procena: '+sum+' / 84':'Bodovanje nije u potpunosti dostupno')+'</p><small>Izgovor mora posebno oceniti nastavnik na osnovu audio-snimka. AI procena nije zvanični rezultat.</small>';
   if(all){const label=document.createElement('label');label.textContent='Nastavnik: unesi ocenu izgovora (0–16) ';const input=document.createElement('input');input.type='number';input.min='0';input.max='16';input.step='1';input.placeholder='—';label.append(input);const total=document.createElement('p');total.className='dm-total';input.oninput=()=>{const n=Number(input.value);total.textContent=input.value!==''&&Number.isInteger(n)&&n>=0&&n<=16?'Ukupno: '+(sum+n)+' / 100 · '+(sum+n>=60?'BESTANDEN (probni)':'NICHT BESTANDEN (probni)'):''};panel.append(label,total)}
   m.querySelector('.sp-hero')?.after(panel);
   m.querySelectorAll('.oral-final-card').forEach((card,i)=>{const items=o.history[i].filter(x=>x.role==='student'&&x.recordedAudio);if(!items.length)return;const section=document.createElement('section');section.className='dm-steps';section.textContent='Originalni audio · '+items.length+' snimaka';items.forEach((x,j)=>{const b=document.createElement('button');b.className='oral-listen';b.textContent='🔊 Snimak '+(j+1);b.onclick=()=>{oralStopVoice();const u=URL.createObjectURL(x.recordedAudio);const a=new Audio(u);a.onended=a.onerror=()=>URL.revokeObjectURL(u);a.play().catch(()=>URL.revokeObjectURL(u))};section.append(b)});card.append(section)});
 }

 if(P.active&&['intro','prep','ready','talk'].includes(P.phase)){apptorWarm();const m=document.getElementById('main');if(m&&!document.getElementById('demaxApptorStatus')){const status=document.createElement('div');status.id='demaxApptorStatus';status.setAttribute('role','status');status.style.cssText='font-size:10px;color:#48617c;text-align:center;padding:2px;';m.append(status)}apptorBadge();}
 if(P.active&&P.phase==='talk'&&!oralState().reviewing){
  const o=oralState(),m=$('main');
  if(P.part===1&&P.theme!==null&&!exam()&&o.lunaCard?.slide===P.slide){
   const c=o.lunaCard,el=m.querySelector('.oral-presentation');
   if(el){const div=document.createElement('div');div.className='v12-prof';div.innerHTML='<div class="v12-role">Profesorka</div><div class="v12-prof-text" lang="de">'+esc(c.text)+'</div><button class="v12-listen" type="button">🔊 Slušaj</button>'+(P.translation&&c.translation?'<div class="v12-trans">'+esc(c.translation)+'</div>':'');div.querySelector('button').onclick=()=>oralSpeak(c.text);el.append(div)}
  }
  const role=m.querySelector('.v12-role');if(role)role.textContent=P.part===0?'Partnerka · AI':P.part===2?(dmState().role==='examiner'?'Ispitivačica · AI':'Partnerka · AI'):'Profesorka · AI';
  if(role){const voiceLabel=document.createElement('small');voiceLabel.id='googleVoiceStatus';voiceLabel.style.cssText='display:block;font-size:10px;line-height:1.15;font-weight:500;color:inherit';voiceLabel.textContent=window.DEMAX_TTS_ENGINE?'Glas: '+window.DEMAX_TTS_ENGINE.replace(/^Browser: /,'')+(window.DEMAX_TTS_ENGINE.startsWith('Browser: ')?' · rezervni':''):'Glas: Apptor F2 (priprema)';role.after(voiceLabel);}
  const header=m.querySelector('.v21-prep-label');if(header)header.replaceChildren();
  m.querySelectorAll('#v18TeacherTranslation,#v18StudentTranslation,.v18-slide-meta .v12-translate').forEach(b=>b.remove());
  m.querySelectorAll('.v12-trans').forEach(el=>{el.hidden=!P.translation});
  const profCard=m.querySelector('.v12-prof'),voiceRow=profCard?.querySelector('.v12-inline'),listen=profCard?.querySelector('.v12-listen');
  if(role){
   const controls=document.createElement('span');controls.className='luna-prof-controls';
   const b=document.createElement('button');b.type='button';b.className='luna-translate-all';b.textContent='Prevod';b.setAttribute('aria-pressed',String(P.translation));b.onclick=()=>{P.translation=!P.translation;for(const h of o.history)for(const x of h)x.hideTranslation=!P.translation;renderSpeaking()};controls.append(b);
   if(listen){const isRetry=/pokreni razgovor/i.test(listen.textContent);if(!isRetry){listen.textContent='🔊';listen.setAttribute('aria-label','Poslušaj profesorku');controls.append(listen);if(voiceRow&&!voiceRow.children.length)voiceRow.remove()}}
   role.append(controls);
  }else if(header){const b=document.createElement('button');b.className='luna-translate-all';b.textContent='Prevod';b.setAttribute('aria-pressed',String(P.translation));b.onclick=()=>{P.translation=!P.translation;for(const h of o.history)for(const x of h)x.hideTranslation=!P.translation;renderSpeaking()};header.append(b)}
  const question=m.querySelector('.v20-pinned-points');if(question){question.classList.add('luna-compact-task');const dm=dmState();if(!exam())question.querySelectorAll('.v20-points-grid>div').forEach((el,i)=>{const done=dm.points.includes(i+1);const touched=dm.touched.includes(i+1);el.classList.toggle('dm-point-mentioned',!done&&touched);const active=!done&&i===Array.from({length:4},(_,j)=>j).find(j=>!dm.points.includes(j+1));el.classList.toggle('dm-point-done',done);el.classList.toggle('dm-point-active',active);if(done)el.querySelector('span').textContent='✓';else if(touched)el.querySelector('span').textContent='•';el.title=done?'Dogovoreno prema AI proceni':touched?'Pomenuto u odgovoru; dogovor još nije potvrđen':'Još nije potvrđeno'});}
  const student=m.querySelector('.v12-student');if(student&&o.lunaShown&&!o.listening)student.classList.add('luna-has-answer');
  const task=m.querySelector('.oral-topic');if(task&&!task.querySelector('button')){const b=document.createElement('button');b.className='v12-translate';b.textContent='Postavka ›';b.onclick=oralOpenTask;task.append(' ',b)}
  const prof=m.querySelector('.v12-prof');
  if(prof){const turn=[...o.history[P.part]].reverse().find(x=>x.role==='teacher');const el=prof.querySelector('.v12-prof-text');if(turn&&el&&el.textContent.trim()===turn.text.trim())markRepeat(el,turn)}
  if(prof){prof.classList.toggle('luna-speaking',aliveSpeech());const b=prof.querySelector('.luna-prof-controls .v12-listen');if(b&&aliveSpeech())b.disabled=true;}
  if(o.nextQuestionAt&&P.part===1&&!m.querySelector('#v17NextProgress'))m.insertAdjacentHTML('beforeend',oralNextProgressHTML(o));
  if(exam()){m.querySelectorAll('.v12-trans,.luna-translate-all,.sp-translation,.v18-slide-meta .v12-translate').forEach(el=>el.hidden=true);}
  if(P.part===2&&!exam()){const steps=document.createElement('div');steps.className='dm-steps';steps.innerHTML=stageNames.map((s,i)=>'<span class="'+(i<dmState().stage?'done':i===dmState().stage?'active':'')+'">'+(i<dmState().stage?'✓ ':i+1+'. ')+esc(s)+'</span>').join('');m.querySelector('.oral-topic')?.after(steps)}
  if(dmState().done&&P.part!==1){const b=$('footer').querySelector('.v12-right');if(b){b.textContent=P.part===0?'Završi · Teil 2 ›':'Završi usmeni ✓';b.classList.add('dm-finish-ready')}}
  if(P.part===1&&P.theme!==null){
   if(exam()){const footer=$('footer');footer.querySelectorAll('.slide-key').forEach((b,i)=>b.disabled=!!o.busy||!!o.normalizing||(i===0?P.slide===0:P.slide===4));const info=document.createElement('div');info.className='dm-steps';info.textContent=o.listening?'Snimanje u toku · slobodno menjaj kartice':'Samostalno izlaganje · do 3 min bez prekidanja';m.querySelector('.oral-presentation')?.prepend(info);m.querySelector('.v12-right')?.remove();const btn=footer.querySelector('.btn.next');if(btn)btn.textContent='Završi prezentaciju';}
   else {const help=document.createElement('button');help.type='button';help.className='dm-help';help.textContent=dmState().help?'Sakrij pomoć':'Pomoć · korisne rečenice';help.onclick=()=>{dmState().help=!dmState().help;renderSpeaking()};const pres=m.querySelector('.oral-presentation');const helpRow=document.createElement('div');helpRow.className='dm-help-row';helpRow.append(help);
   if(TEST.id==='01'){const ex=document.createElement('button');ex.type='button';ex.className='dm-help';ex.textContent=dmState().example?'Sakrij primer':'Primer B1';ex.onclick=()=>{dmState().example=!dmState().example;renderSpeaking()};helpRow.append(ex)}pres?.append(helpRow);
   if(dmState().help){const box=document.createElement('div');box.className='dm-steps';box.textContent=guidance[P.slide].join(' • ');pres?.append(box)}
   if(dmState().example&&TEST.id==='01'){const box=document.createElement('div');box.className='dm-example';box.textContent=dmExamples[P.theme][P.slide];pres?.append(box)}}
   const slide=m.querySelector('.sp-slide');if(slide){const bar=document.createElement('div');bar.className='luna-card-progress';bar.setAttribute('aria-label','Kartica '+(P.slide+1)+' od 5');bar.innerHTML=Array.from({length:5},(_,i)=>'<i class="'+(i<=P.slide?'on':'')+'"></i>').join('');slide.prepend(bar)}}

 }
 return out;
};
if(directMode)directStart();
})();