/* DE-MAX B1 — Luna + Transcribe + instant German browser speech; no model downloads. */
(()=>{
'use strict';
const base=String(window.DEMAX_SPEAKING_WORKER||'https://demax-b1-luna.nemackidemax13.workers.dev').replace(/\/$/,'');
const oldRender=renderSpeaking,oldReset=resetSpeaking,oldLeave=leaveSpeaking,oldTheme=chooseSpeakingTheme,oldSlide=goSpeakingSlide,oldComposer=oralComposer;
let rec=null, speechId=0, talking=false, audio=null, activeUtterance=null, voiceTimer=null;
const valid=(p,part)=>P===p&&P.active&&P.phase==='talk'&&P.part===part;
const modes=['plan','presentation','questions'];
const exam=()=>false;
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
function dmScore(text,max){let score=null;const value=String(text||'').replace(/\[\[\s*DM_SCORE\s*:\s*(\d+(?:[.,]\d+)?)\s*\]\]/gi,(_,n)=>{const v=Number(n.replace(',','.'));if(Number.isFinite(v)&&v>=0&&v<=max)score=v;return ''}).trim();return {value,score}}
function taskPoints(){return TEST.SPEAKING.part1.points.filter(x=>String(x).trim()&&!/^[.…\s]+$/.test(String(x)))}
function dmQuestionFallback(o,part){
 const d=dmState();
 if(part===0){
  const pts=taskPoints(),i=pts.findIndex((_,j)=>!d.points.includes(j+1));
  return i<0?{reply:'Sind wir uns über unseren Plan einig?',translation:'Da li smo se dogovorili?'}:{reply:'Danke! Was meinst du zu diesem Punkt: '+pts[i],translation:'Hvala! Šta misliš o ovoj tački zadatka?'};
 }
 return {reply:'Danke. Kannst du noch etwas dazu sagen?',translation:'Hvala. Možeš li još nešto reći o tome?'};
}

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
 const rules=part===0?'Bearbeite alle übermittelten konkreten Stichpunkte in der Reihenfolge (Auslassungspunkte nicht als eigenen Pflichtpunkt zählen), erkenne bereits beantwortete Punkte. Bei einem wichtigen Fehler korrigiere kurz und bitte einmal um Wiederholung. Nach einer korrekten Wiederholung auch zusätzliche Antworten akzeptieren. Nach höchstens einem weiteren Versuch weitergehen. Am Ende gemeinsam zusammenfassen und freundlich abschließen.':part===1?'Beziehe dich nur auf diese Folie. Gib kurze Rückmeldung, ob der Auftrag erfüllt ist. Korrigiere echte Fehler; bei fehlendem Inhalt stelle eine kurze passende Frage. Bei erfüllter Aufgabe sage, dass die nächste Folie folgen kann.':'Stelle zunächst konkrete Rückfragen zur gehaltenen Präsentation. Danach gib als Partner einen kurzen eigenen Beitrag, bitte um Rückmeldung und um eine Frage. Beantworte diese und schließe freundlich ab.';
 const dm=dmState();
 const modeRules=exam()?'Prüfungssimulation: keine Korrektur, keine Wiederholungsaufforderung, keine Hilfen, keine Bewertung während des Gesprächs. Reagiere natürlich; Fehler erst in der Schlussanalyse.':'Übungsmodus: kurze Hilfen, echte Fehler kurz korrigieren. Akzeptiere sinngleiche grammatisch richtige Varianten und Zusatzinformationen. Bei einer Wiederholung maximal zwei Versuche insgesamt, danach weiter.';
 const flow=part===0?'Bereits vereinbarte Punkte: '+JSON.stringify(dm.points)+'. Ergänze nur wirklich gemeinsam vereinbarte Punkte anhand der Schülerantworten, nicht anhand deiner Fragen. Mache gelegentlich einen Gegenvorschlag. Setze done erst nach Zusammenfassung aller konkreten Punkte. Frage nicht erneut nach bereits vereinbarten Punkten. Reagiere auf Fragen des Lernenden. Wenn ein Stichpunkt ausdrücklich Tag und Uhrzeit verlangt, kläre beide; erfinde keine zusätzlichen Pflichtpunkte. Bei einer offenen Frage keine Einigung behaupten.':part===2?'Ablauf: 0 konkrete Rückfragen zur tatsächlichen Präsentation, 1 eigener kurzer Partnerbeitrag (andere angebotene Thematik), 2 bitte um Rückmeldung, 3 bitte um eine eigene Frage, 4 beantworte die Frage und beende freundlich. Aktuelle Stufe '+dm.stage+'. Partnerbeitrag darf 65 Wörter haben.':'Bewerte nur die aktuelle Folie im Übungsmodus.';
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
  if(parsed.meta&&part!==1){const m=parsed.meta;dm.confirmed=true;if(part===0&&last?.role==='student'&&Array.isArray(m.points))dm.points=[...new Set([...dm.points,...m.points.filter(n=>Number.isInteger(n)&&n>=1&&n<=taskPoints().length)])];if(part===2&&Number.isInteger(m.stage))dm.stage=Math.max(dm.stage,Math.min(4,Math.max(0,m.stage)));dm.role=m.role==='examiner'?'examiner':'partner';dm.done=m.done===true&&(part===0?dm.points.length===taskPoints().length:dm.stage===4);}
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
  h.push({role:'teacher',text:reply,translationSr:tr,hideTranslation:!P.translation,correction,roleLabel:'Profesorka'});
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
  const instruction=(part===2?(dm.stage===0?(turn?'\nReagiere auf die Antwort zur Präsentation, dann gib als Partnerin einen kurzen eigenen Beitrag zum anderen angebotenen Thema und bitte um Rückmeldung. Setze stage 2, role partner.':'\nStelle genau eine konkrete Frage als Prüfende zur echten Schülerpräsentation; stage bleibt 0, role examiner.'):dm.stage>=2?'\nAntworte auf die tatsächliche Frage des Lernenden zur Partnerpräsentation. Wenn noch keine Frage gestellt wurde, bitte darum. Wenn die Frage beantwortet ist, beende höflich und setze stage 4, done true.':''):'')+'\nÜbersetze ausschließlich in serbische lateinische Schrift (sr-Latn, niemals Kyrillisch). '+(!turn?'Eröffne das Gespräch jetzt mit einer konkreten Frage; verabschiede dich nicht.':'');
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
     else if(part===1){oralSavePresentation();const item=o.history[part].at(-1);if(item?.role==='student')item.recordedAudio=blob;o.normalizing=false;await v7CheckSlide()}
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
  const rubric=['Aufgabenerfüllung 8, Interaktion 4, Wortschatz/Register 8, Strukturen 8','Aufgabenerfüllung 12, Kohärenz 4, Wortschatz/Register 12, Strukturen 12','Aufgabenerfüllung 12 (Rückmeldung, eigene Frage, Antworten), Wortschatz/Register 4; adaptierte Übungsbewertung, keine offizielle Gesamtbewertung'][part];
   const fullTask=part===1?JSON.stringify({theme:oralTheme(),slides:TEST.SPEAKING.part2.slides,presentation:oralState().slides}):context(part);
   const d=await request('/chat',{action:'finish',mode:modes[part],task:fullTask+'\nBewerte ausschließlich den Schülerbeitrag im gesamten Teil. Zielniveau B1; berücksichtige Relevanz, verständliche zusammenhängende Sätze, Wortstellung, Nebensätze und Wortschatz. A2-Formulierungen akzeptieren, aber die sprachliche Leistung differenziert bewerten. Feedback auf Serbisch in lateinischer Schrift mit getrennten Absätzen: Sadržaj zadatka (erfüllte und fehlende Punkte konkret nennen), Šta je dobro, Gramatika i red reči, Vokabular i povezanost, Zašto su bodovi izgubljeni (Rubrik mit Einzelpunkten und Summe), Šta da vežbaš (drei konkrete Übungen mit deutschen B1-Beispielsätzen). Unterscheide tatsächlich gesagte Sätze von vorgeschlagenen Beispielen. Bewerte fehlende oder themenfremde Folien nicht als erfüllt; bewahre alle Versuche und unterscheide selbstständige Antworten von korrigierten Wiederholungen. Keine Aussprache aus Transkript bewerten. Rubrik: '+rubric+'. Wenn Aufgabenerfüllung null ist, ist der gesamte Teil null. Maximal '+limits[part]+' Punkte. Gib am Ende des Feldes feedback genau einen Marker [[DM_SCORE:NN]] mit der begründeten Punktzahl an; wenn keine ausreichende Grundlage, keinen Marker. Nicht in reply aussprechen. Optional füge bis zu fünf echte, im Transkript belegte Korrekturen als [[DM_CORRECTIONS:[{"original":"...","corrected":"...","explanation":"..."}]]] im feedback an; Erklärung auf Serbisch lateinisch.',history:history(part)});
  const corrections=[];
  const h=oralState().history[part];
  for(let i=1;i<h.length;i++){const c=clean(h[i].correction);if(h[i].role==='teacher'&&h[i-1].role==='student'&&c)corrections.push({original:h[i-1].text,corrected:c,explanation:'Ispravka iz razgovora.'})}
  const scored=dmScore(latin(d.feedback)||latin(d.translation)||clean(d.reply),limits[part]);
   if(scored.score===null){for(const field of [d.feedback,d.translation,d.reply]){const x=dmScore(field,limits[part]);if(x.score!==null){scored.score=x.score;break}}}
   if(scored.score===null&&h.some(x=>x.role==='student'&&clean(x.text))){
    try{const retry=await request('/chat',{action:'finish',mode:modes[part],task:fullTask+'\nBewerte den tatsächlichen Schülerbeitrag nach dieser B1-Rubrik: '+rubric+'. Höchstpunktzahl '+limits[part]+'. Keine Aussprache bewerten. Bei null Aufgabenerfüllung null Gesamtpunkte. Gib im Feld feedback den Marker [[DM_SCORE:NN]] mit der Gesamtpunktzahl aus, auch bei schwachen Antworten. Keine Beispiele als Schülerantwort erfinden.',history:history(part)});
     for(const field of [retry.feedback,retry.translation,retry.reply]){const x=dmScore(field,limits[part]);if(x.score!==null){scored.score=x.score;break}}
    }catch{}
   }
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
if(directMode){leaveSpeaking=function(){oralStopVoice();stopRec(true);location.href='usmeni-testovi.html?v=50'};repeatSpeaking=function(){resetSpeaking();directStart()}}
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
 if(P.active&&P.phase==='done'){
   const o=oralState(),m=$('main');dmFinalResult();
   m.querySelectorAll('.oral-final-card').forEach((card,i)=>{const items=o.history[i].filter(x=>x.role==='student'&&x.recordedAudio);if(!items.length)return;const section=document.createElement('section');section.className='dm-steps';section.textContent='Originalni audio · '+items.length+' snimaka';items.forEach((x,j)=>{const b=document.createElement('button');b.className='oral-listen';b.textContent='🔊 Snimak '+(j+1);b.onclick=()=>{oralStopVoice();const u=URL.createObjectURL(x.recordedAudio);const a=new Audio(u);a.onended=a.onerror=()=>URL.revokeObjectURL(u);a.play().catch(()=>URL.revokeObjectURL(u))};section.append(b)});card.append(section)});
 }

 if(P.active&&['intro','prep','ready','talk'].includes(P.phase))apptorWarm();
 if(P.active&&P.phase==='talk'&&!oralState().reviewing){
  const o=oralState(),m=$('main');
  if(P.part===1&&P.theme!==null&&!exam()&&o.lunaCard?.slide===P.slide){
   const c=o.lunaCard,el=m.querySelector('.oral-presentation');
   if(el){const div=document.createElement('div');div.className='v12-prof';div.innerHTML='<div class="v12-role">Profesorka</div><div class="v12-prof-text" lang="de">'+esc(c.text)+'</div><button class="v12-listen" type="button">🔊 Slušaj</button>'+(P.translation&&c.translation?'<div class="v12-trans">'+esc(c.translation)+'</div>':'');div.querySelector('button').onclick=()=>oralSpeak(c.text);el.append(div)}
  }
  const role=m.querySelector('.v12-role');if(role)role.textContent=P.part===0?'Partnerka · AI':P.part===2?(dmState().role==='examiner'?'Ispitivačica · AI':'Partnerka · AI'):'Profesorka · AI';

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
  const question=m.querySelector('.v20-pinned-points');if(question){question.classList.add('luna-compact-task');const dm=dmState();if(!exam())question.querySelectorAll('.v20-points-grid>div').forEach((el,i)=>{const done=dm.points.includes(i+1);const touched=dm.touched.includes(i+1);el.classList.toggle('dm-point-mentioned',!done&&touched);const active=!done&&i===taskPoints().findIndex((_,j)=>!dm.points.includes(j+1));el.classList.toggle('dm-point-done',done);el.classList.toggle('dm-point-active',active);if(done)el.querySelector('span').textContent='✓';else if(touched)el.querySelector('span').textContent='•';el.title=done?'Dogovoreno prema AI proceni':touched?'Pomenuto u odgovoru; dogovor još nije potvrđen':'Još nije potvrđeno'});}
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
/* V4 — unified guided speaking design. Existing voice/AI handlers are preserved. */
const dmDesign=document.createElement('style');
dmDesign.textContent=`
#shell .dm-modern{--dm-red:#a71930;--dm-blue:#204d86;--dm-ink:#14243b;--dm-line:#e4eaf1;--dm-green:#18814a;background:#f7f9fc!important;padding:8px 10px!important;gap:7px!important;color:var(--dm-ink)}
#shell .dm-modern .dm-brand{display:flex;align-items:center;justify-content:space-between;gap:7px;flex:none;font-weight:850;color:var(--dm-red);font-size:11px;letter-spacing:.055em}
#shell .dm-brand .dm-brand-name{white-space:nowrap}
#shell .dm-brand .dm-training{font-size:9px;letter-spacing:0;color:#14663f;background:#e4f6e8;border-radius:30px;padding:4px 7px;text-align:center}
#shell .dm-modern .sp-heading.v21-speaking-head{min-height:30px;grid-template-columns:1fr auto 1fr;gap:4px}
#shell .dm-modern .v21-speaking-head .timer{background:#fff0f2!important;color:#ad1d32!important;border:1px solid #f6d4d9;border-radius:24px;padding:4px 12px;font-size:20px!important;line-height:1.1}
#shell .dm-modern .v21-speaking-head .v21-part-label{grid-column:3;font-size:10px!important;color:#6b778b!important;line-height:1.15}
#shell .dm-modern .sp-nav{gap:5px;margin:0!important;flex:none}
#shell .dm-modern .sp-nav button{background:#eaf0f7!important;border:1px solid transparent!important;color:#576d89!important;min-height:25px;border-radius:20px!important;padding:3px 7px;font-size:11px;font-weight:800}
#shell .dm-modern .sp-nav button.active{background:#b51e38!important;color:#fff!important;opacity:1!important}
#shell .dm-modern .sp-nav button:disabled:not(.active){opacity:.9}
#shell .dm-part-ribbon{background:linear-gradient(110deg,#fbe9ed,#fff4f6);border:1px solid #f4dce3;border-radius:10px;color:#a51b32;padding:6px 9px;font-size:clamp(11px,3.15vw,14px);font-weight:850;line-height:1.2;flex:none}
#shell .dm-modern .v20-pinned-points,#shell .dm-modern .oral-topic,#shell .dm-modern .sp-task{border:1px solid #e0e7ef!important;background:#fff!important;border-radius:14px!important;box-shadow:0 3px 12px #18385409;padding:8px!important}
#shell .dm-modern .v20-task-title{font-size:clamp(12px,3.6vw,16px);color:#1b2d46;gap:7px}
#shell .dm-modern .v20-task-title b{flex:1}
#shell .dm-task-icon{display:inline-grid;place-items:center;flex:none;width:34px;height:34px;border-radius:11px;background:#eaf4ff;color:#3273be}
#shell .dm-task-icon svg{width:22px;height:22px}
#shell .dm-modern .v20-points-grid{gap:5px!important}
#shell .dm-modern .v20-points-grid>div{min-height:26px;align-items:center!important;font-size:clamp(10px,2.9vw,12px)!important;line-height:1.25!important;background:#f0f2f6!important;border:1px solid #e7ebf1!important;border-radius:9px!important;color:#35445a!important;padding:5px 6px!important}
#shell .dm-modern .v20-points-grid>div span{width:19px;height:19px;border-radius:50%!important;background:#e0e5ec!important;color:#64748b!important;display:inline-grid;place-items:center}
#shell .dm-modern .v20-points-grid>div.dm-point-done{background:#e5f7e9!important;border-color:#c4e9cc!important;color:#13663a!important}
#shell .dm-modern .v20-points-grid>div.dm-point-done span{background:#239b50!important;color:#fff!important}
#shell .dm-modern .v20-points-grid>div.dm-point-active{background:#fff2cc!important;border-color:#f2d884!important;color:#79520b!important}
#shell .dm-modern .v20-points-grid>div.dm-point-active span{background:#f7d26a!important;color:#805600!important}
#shell .dm-modern .v13-flow{display:flex!important;flex-direction:column;gap:8px!important;overflow-y:auto!important;overscroll-behavior:contain;min-height:0!important;padding:3px 1px 5px!important}
#shell .dm-modern .v12-prof,#shell .dm-modern .v12-student,#shell .dm-modern .dm-history-turn{position:relative;border-radius:15px!important;box-shadow:none!important;padding:9px 11px!important;flex:0 0 auto!important;min-height:0!important;max-height:none!important;border:1px solid #f2dce3!important;border-left:1px solid #f2dce3!important;background:#fff1f4!important;gap:4px!important}
#shell .dm-modern .v12-student{background:#eaf3ff!important;border-color:#dbe9fa!important;margin-left:10px}
#shell .dm-modern .v12-prof,#shell .dm-modern .dm-history-turn{margin-right:10px}
#shell .dm-modern .v12-role,#shell .dm-modern .voice-top b,#shell .dm-modern .dm-history-role{font-size:13px!important;font-weight:850;color:#a71930!important;display:flex;align-items:center;gap:6px;min-height:25px}
#shell .dm-modern .voice-top b{color:#20528c!important}
#shell .dm-avatar{width:27px;height:27px;flex:none;border-radius:50%;overflow:hidden;display:inline-grid;place-items:center}
#shell .dm-avatar svg{width:100%;height:100%}
#shell .dm-modern .v12-prof-text,#shell .dm-modern .v12-student-text,#shell .dm-modern .dm-history-text{font-size:clamp(14px,3.8vw,18px)!important;font-weight:650;line-height:1.33!important;color:#15263b!important;white-space:pre-wrap;overflow-wrap:anywhere;max-height:none!important}
#shell .dm-modern .v12-trans,#shell .dm-modern .dm-history-sr{background:transparent!important;border:0!important;border-top:1px solid #d8dfe9!important;border-radius:0!important;color:#536277!important;font-style:italic;font-size:clamp(11px,3.1vw,14px)!important;line-height:1.3!important;padding:5px 0 0!important;margin-top:4px}
#shell .dm-modern .luna-prof-controls{gap:4px!important}
#shell .dm-modern .luna-prof-controls button,#shell .dm-modern .dm-help,#shell .dm-modern .dm-mini{background:#e3efff!important;border:1px solid #d4e4f8!important;color:#23558d!important;border-radius:20px!important;font-weight:800;font-size:10px!important;padding:4px 7px!important;cursor:pointer}
#shell .dm-modern .luna-prof-controls .luna-translate-all{display:none!important}
#shell .dm-modern .dm-help-row{margin:4px 0;gap:6px}
#shell .dm-modern .dm-example{background:#eaf8eb!important;border:1px solid #cfe9d2!important;border-radius:11px!important;color:#213d30!important;padding:8px!important;line-height:1.36}
#shell .dm-modern .dm-example:before{content:'✓ Primer B1';display:block;color:#17703d;font-size:11px;font-weight:850;margin-bottom:5px}
#shell .dm-modern .sp-slide{background:#fff!important;border:1px solid #e1e7f0!important;color:#1b2d46!important;padding:9px!important;border-radius:14px!important;box-shadow:0 3px 12px #18385409!important}
#shell .dm-modern .sp-slide h2,#shell .dm-modern .sp-slide h3{color:#1b2d46!important}
#shell .dm-modern .sp-slide small{display:inline-block;border-radius:20px;background:#fbe7eb;color:#a71930!important;padding:3px 8px;font-weight:850}
#shell .dm-modern .sp-slides{gap:4px!important}
#shell .dm-modern .sp-slides button{background:#e9edf4!important;border:0!important;border-radius:20px!important;color:#243c5c!important;font-size:11px!important;padding:5px 3px!important}
#shell .dm-modern .sp-slides button.active{background:#b51e38!important;color:white!important}
#shell .dm-modern .luna-card-progress i.on{background:#bc304b!important}
#shell .dm-modern .dm-stage-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;background:#fff;border:1px solid #e0e7ef;border-radius:12px;padding:5px;flex:none}
#shell .dm-modern .dm-stage-grid span{margin:0!important;display:flex;align-items:center;justify-content:center;text-align:center;min-height:30px;border-radius:9px;background:#eef1f5;color:#59677d!important;font-weight:750;font-size:10px;line-height:1.15;padding:4px 3px}
#shell .dm-modern .dm-stage-grid span.done{background:#e4f7e8;color:#166b3b!important}
#shell .dm-modern .dm-stage-grid span.active{background:#fff0c5;color:#845b10!important}
#shell .dm-modern .oral-topic{display:flex;align-items:center;gap:7px;font-weight:850;color:#263a54;font-size:12px;flex:none}
#shell .dm-modern .oral-topic button{margin-left:auto;flex:none}
#shell .dm-modern .oral-presentation{flex:1 1 auto!important;min-height:0!important;overflow:auto!important;display:flex;flex-direction:column;gap:5px}
#shell .dm-modern.voice-presentation>.v12-student{flex:0 1 auto!important;max-height:30dvh!important;overflow:auto}
#shell .dm-modern.voice-presentation>.v12-control{display:none!important}
#shell .dm-modern-footer{display:flex!important;flex-direction:column!important;gap:4px!important;padding:5px 10px max(6px,env(safe-area-inset-bottom))!important;background:#fff!important;box-shadow:0 -4px 20px #162b4c12;border-top:1px solid #e6eaf0;border-radius:18px 18px 0 0;flex:none!important}
#shell .dm-modern-footer .v12-control{display:grid!important;grid-template-columns:minmax(0,1fr) 60px minmax(0,1fr)!important;align-items:center;width:100%!important;max-width:none!important;gap:9px!important;padding:2px 3px!important;background:none!important;box-shadow:none!important;border:0!important}
#shell .dm-modern-footer .v12-control>button{min-height:35px!important;font-size:12px!important;font-weight:850;border-radius:12px!important;padding:5px!important}
#shell .dm-modern-footer .v14-dialog-btn{background:#e5edf9!important;color:#254e81!important;border:1px solid #dce6f4!important}
#shell .dm-modern-footer .v12-right{background:linear-gradient(135deg,#22a455,#0e8040)!important;color:#fff!important;border:0!important}
#shell .dm-modern-footer .v12-mic{width:54px!important;height:54px!important;background:linear-gradient(135deg,#d84154,#a9102b)!important;border:1px solid #a51831!important;box-shadow:0 4px 12px #ad1c3b38!important;color:#fff!important}
#shell .dm-modern-footer .v12-mic.recording{background:#a71930!important}
#shell .dm-modern-footer .v12-mic svg{width:27px!important;height:27px!important}
#shell .dm-modern-footer .v12-mic-wrap small{font-size:10px!important;font-weight:800;color:#23364e}
#shell .dm-footer-tools{display:flex;align-items:center;justify-content:space-between;gap:5px;width:100%}
#shell .dm-footer-tools button{background:#f0f4f9;border:1px solid #dfe7f0;border-radius:20px;font-size:11px;font-weight:750;color:#36536f;padding:4px 9px;cursor:pointer}
#shell .dm-footer-tools button[aria-pressed="true"]{background:#e4edfa;color:#164d8a}
#shell .dm-modern .sp-intro .sp-hero{background:linear-gradient(125deg,#a91832,#d34456)!important}
#shell .dm-modern .sp-intro .sp-part-card{border-radius:14px!important}
#shell .dm-modern .dm-intro-support{background:#e6f6eb;color:#1b7444;border-radius:12px;padding:9px;text-align:center;font-weight:850;font-size:13px}
#shell .dm-modern .dm-result{border-radius:16px!important}
#shell .dm-modern #demaxApptorStatus,#shell .dm-modern #googleVoiceStatus{display:none!important}
@media(max-height:630px){#shell .dm-modern{padding:5px 7px!important;gap:4px!important}#shell .dm-modern .dm-brand{font-size:10px}#shell .dm-modern .dm-training{font-size:8px;padding:3px 5px}#shell .dm-modern .v21-speaking-head .timer{font-size:16px!important;padding:3px 9px}#shell .dm-modern .dm-part-ribbon{padding:4px 7px}#shell .dm-modern-footer .v12-mic{width:45px!important;height:45px!important}#shell .dm-modern-footer .v12-control{grid-template-columns:1fr 49px 1fr!important}#shell .dm-modern .v12-prof,#shell .dm-modern .v12-student,#shell .dm-modern .dm-history-turn{padding:6px 8px!important}}
@media(prefers-reduced-motion:reduce){#shell .dm-modern *,#shell .dm-modern-footer *{animation:none!important}}
`;
document.head.append(dmDesign);
const dmAvatar=(student=false)=>student?'<span class="dm-avatar" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="#d8e8fb"/><circle cx="24" cy="17" r="9" fill="#4b80bc"/><path d="M8 48v-7c0-11 7-16 16-16s16 5 16 16v7" fill="#3870af"/></svg></span>':'<span class="dm-avatar" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="#f9dce3"/><path d="M9 32V19C9 8 16 4 24 4s16 5 16 15v14l-7 5H15Z" fill="#623f37"/><path d="M7 48v-4c0-9 8-14 17-14s17 5 17 14v4" fill="#b82942"/><path d="M19 29h10v9H19z" fill="#efb99c"/><ellipse cx="24" cy="20" rx="11" ry="13" fill="#ffd2b1"/><path d="M12 19Q9 7 24 7q12 0 14 13-9-3-12-9-4 7-14 8" fill="#623f37"/><circle cx="20" cy="21" r="1.1" fill="#51332d"/><circle cx="28" cy="21" r="1.1" fill="#51332d"/><path d="M20 26q4 4 8 0" stroke="#b14a54" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg></span>';
const dmTaskIcon=(part)=>'<span class="dm-task-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(part===0?'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M9 5V2h6v3M12 9v7M8.5 12.5h7M9 21v-3h6v3"/>':part===1?'<rect x="4" y="3" width="16" height="13" rx="2"/><path d="M12 16v5m-4 0h8M8 12l3-3 3 2 3-4"/>':'<path d="M20 11a8 8 0 0 1-8 8H8l-5 3 1-6a8 8 0 1 1 16-5Z"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>')+'</svg></span>';
function dmButton(text,fn,cls='dm-mini'){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.onclick=fn;return b}
function dmToggleTranslation(){const o=oralState();P.translation=!P.translation;for(const h of o.history)for(const x of h)x.hideTranslation=!P.translation;renderSpeaking()}
function dmOpenSupport(kind){if(kind==='help'){v9PhraseDialog('Pomoćne rečenice',P.part===0?v9Planning:P.part===1?v9Phrases[P.slide]:v9Questions);return}const o=oralState(),d=$('dialog');if(!d||d.open)return;const box=document.createElement('div');box.style.cssText='padding:12px;display:flex;flex-direction:column;gap:10px';const h=document.createElement('h2');h.textContent=kind==='help'?'Pomoć · korisne rečenice':'Ispravke iz razgovora';h.style.color='#a71930';box.append(h);
 if(kind==='help'){let lines=P.part===0?['Was hältst du davon, wenn wir …?','Wir könnten …, weil …','Leider passt mir das nicht. Wie wäre es mit …?','Einverstanden! Dann machen wir es so.']:P.part===1?guidance[P.slide]:['Deine Präsentation hat mir gut gefallen, weil …','Ich bin auch der Meinung, dass …','Ich sehe das etwas anders, weil …','Ich möchte dich noch etwas fragen: …'];lines.forEach(x=>{const el=document.createElement('p');el.textContent=x;el.style.cssText='margin:0;padding:8px;border-radius:8px;background:#eaf3ff;color:#244c7d';box.append(el)})}
 else{const list=o.history[P.part].map((x,i)=>({x,prev:o.history[P.part][i-1]})).filter(z=>z.x.role==='teacher'&&z.x.correction&&z.prev?.role==='student');if(!list.length){const el=document.createElement('p');el.textContent='Još nema zabeleženih ispravki.';box.append(el)}for(const z of list){const el=document.createElement('div');const wrong=document.createElement('p');wrong.style.color='#b3243d';wrong.textContent=z.prev.text;const right=document.createElement('p');right.style.color='#168047';right.textContent=z.x.correction;el.append(wrong,right,dmButton('🔊 Poslušaj ispravku',()=>oralSpeak(z.x.correction)));box.append(el)}}
 box.append(dmButton('Zatvori',()=>d.close(),'dialogbtn next'));d.replaceChildren(box);d.showModal()}
function dmHistoryCard(turn){const el=document.createElement('section');el.className='dm-history-turn';const title=document.createElement('div');title.className='dm-history-role';title.innerHTML=dmAvatar(false);title.append(document.createTextNode((turn.roleLabel||(P.part===0?'Partnerka':'Ispitivačica'))+' · AI'));const play=dmButton('🔊',()=>oralSpeak(turn.text));play.setAttribute('aria-label','Poslušaj raniju poruku');play.style.marginLeft='auto';title.append(play);const text=document.createElement('div');text.className='dm-history-text';text.lang='de';text.textContent=turn.text;el.append(title,text);if(P.translation&&turn.translationSr){const tr=document.createElement('div');tr.className='dm-history-sr';tr.textContent=turn.translationSr;el.append(tr)}return el}
/* V5: independent mobile layout, no inherited presentation positioning. */
const compactStyle=document.createElement('style');compactStyle.textContent=`
#shell .dm-v5{display:flex!important;flex-direction:column!important;gap:5px!important;padding:8px 8px 4px!important;overflow:hidden!important;min-height:0!important;background:#f7f9fc!important;--v5-ink:#1b2c43;--v5-red:#b21f38}
#shell .dm-v5 .v5-top{display:flex;align-items:center;justify-content:space-between;gap:5px;flex:none;min-height:23px;margin:0}
#shell .dm-v5 .v5-clock{font-size:14px!important;font-weight:900;font-variant-numeric:tabular-nums;color:#b21f38!important;line-height:1.05;white-space:nowrap}
#shell .dm-v5 .v5-clock.urgent{color:#d6142b!important}
#shell .dm-v5 .v5-top-right{display:flex;gap:5px;align-items:center}
#shell .dm-v5 .v5-top button{border:0;border-radius:7px;background:#b51f38;color:#fff;font-weight:800;font-size:10px;line-height:1.1;padding:5px 8px;min-height:23px;cursor:pointer}
#shell .dm-v5 .v5-top button.v5-tr-off{background:#e4e9f1;color:#536984}
#shell .dm-v5 .v5-nav{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;flex:none}
#shell .dm-v5 .v5-nav button{border:0;border-radius:20px;background:#e8eef5;color:#58718e;font-weight:850;font-size:12px;padding:5px 4px;min-height:27px;line-height:1.1}
#shell .dm-v5 .v5-nav button.active{background:#b51f38;color:#fff}
#shell .dm-v5 .v5-nav button:disabled{opacity:1}
#shell .dm-v5 .v5-ribbon{flex:none;background:#fff0f2;border:1px solid #f2dce0;border-radius:9px;padding:5px 8px;font-size:12px;font-weight:850;color:#a51b32;line-height:1.15}
#shell .dm-v5 .v5-task{flex:none;min-height:0;background:white;border:1px solid #e0e7ef;border-radius:13px;padding:7px;display:flex;flex-direction:column;gap:5px}
#shell .dm-v5 .v5-task-title{display:flex;align-items:center;gap:6px;font-size:13px;line-height:1.2;font-weight:850;color:var(--v5-ink)}
#shell .dm-v5 .v5-task-title .dm-task-icon{width:25px;height:25px;border-radius:7px;background:#f9e6eb;color:#b21f38}
#shell .dm-v5 .v5-task-title .dm-task-icon svg{width:17px;height:17px}
#shell .dm-v5 .v5-points{display:grid;grid-template-columns:1fr 1fr;gap:4px}
#shell .dm-v5 .v5-point{min-width:0;display:flex;align-items:center;gap:5px;background:#eff2f6;border:1px solid #e4e8ee;color:#35445a;border-radius:8px;padding:5px;font-size:11px;font-weight:750;line-height:1.2;overflow-wrap:anywhere}
#shell .dm-v5 .v5-point i{font-style:normal;display:grid;place-items:center;width:17px;height:17px;flex:none;border-radius:50%;background:#dce3ed;color:#50637d;font-size:10px;font-weight:900}
#shell .dm-v5 .v5-point.done{background:#e3f6e8;color:#146b3a;border-color:#c6e8ce}
#shell .dm-v5 .v5-point.done i{background:#269849;color:white}
#shell .dm-v5 .v5-point.active{background:#fff2cb;color:#76520c;border-color:#f1d887}
#shell .dm-v5 .v5-point.active i{background:#f7d46c;color:#79520b}
#shell .dm-v5 .v5-stage{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;flex:none}
#shell .dm-v5 .v5-stage .v5-point{display:block;text-align:center;padding:5px 2px;font-size:10px}
#shell .dm-v5 .v5-folien{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
#shell .dm-v5 .v5-folien button{min-width:0;border:0;border-radius:20px;background:#e9eef5;color:#334d6b;font-size:11px;font-weight:800;padding:5px 1px}
#shell .dm-v5 .v5-folien button.active{background:#b51f38;color:#fff}
#shell .dm-v5 .v5-folien button.completed:not(.active){background:#e1f5e7;color:#167241}
#shell .dm-v5 .v5-slide{display:flex;flex-direction:column;gap:3px;border-radius:9px;background:#f7f9fc;border:1px solid #e5eaf2;padding:6px;min-height:0;position:static!important}
#shell .dm-v5 .v5-slide strong{font-size:13px;color:#a51b32;line-height:1.2}
#shell .dm-v5 .v5-slide p{margin:0;font-size:11.5px;line-height:1.25;color:#263a54}
#shell .dm-v5 .v5-slide em{font-size:10.5px;line-height:1.2;color:#63758b}
#shell .dm-v5 .v5-assist{display:flex;gap:5px;flex-wrap:wrap}
#shell .dm-v5 .v5-chip{border:1px solid #d5e3f6;background:#e8f1ff;color:#24538c;border-radius:20px;font-size:10px;font-weight:800;padding:4px 7px;line-height:1.1;cursor:pointer;white-space:nowrap}
#shell .dm-v5 .v5-dialogue{display:flex;flex-direction:column;flex:1 1 0;min-height:0;gap:5px;overflow:hidden}
#shell .dm-v5 .v5-card{border-radius:12px;display:flex;flex-direction:column;flex:1 1 0;min-height:0;gap:3px;overflow:hidden;padding:7px 8px;background:#fff0f3;border:1px solid #f2dce3;position:relative}
#shell .dm-v5 .v5-card.student{background:#eaf3ff;border-color:#d9e8f9}
#shell .dm-v5 .v5-card-head{display:flex;align-items:center;gap:5px;flex:none;min-height:22px;color:#ad1d34;font-size:12px;font-weight:850}
#shell .dm-v5 .v5-card.student .v5-card-head{color:#20528c}
#shell .dm-v5 .v5-card-head .dm-avatar{width:23px;height:23px}
#shell .dm-v5 .v5-card-head .v5-card-tools{margin-left:auto;display:flex;align-items:center;gap:4px}
#shell .dm-v5 .v5-card-head button{border:0;border-radius:20px;padding:4px 7px;min-height:21px;background:#e3edfa;color:#23558d;font-size:10px;font-weight:800}
#shell .dm-v5 .v5-card-copy{display:flex;flex-direction:column;justify-content:flex-start;gap:4px;min-height:0;flex:1;overflow:hidden}
#shell .dm-v5 .v5-de{font-size:var(--v5-font,16px);font-weight:650;color:#17273b;line-height:1.26;white-space:pre-wrap;overflow-wrap:anywhere}
#shell .dm-v5 .v5-sr{font-size:calc(var(--v5-font,16px)*.79);font-style:italic;line-height:1.23;color:#536277;border-top:1px solid #d9dfe9;padding-top:4px;white-space:pre-wrap;overflow-wrap:anywhere}
#shell .dm-v5 .v5-card-more{flex:none;text-align:right;align-self:flex-end;font-size:10px;color:#225a94;background:#fff9;border:0;border-radius:6px;padding:2px 6px}
#shell .dm-v5 .v5-card-more[hidden]{display:none!important}
#shell .dm-v5 .v5-status{flex:none;font-size:10px;color:#536e89;line-height:1.15;overflow-wrap:anywhere}
#shell .dm-v5 .v5-error{flex:none;font-size:11px;background:#fff0f0;color:#ac2537;padding:4px 6px;border-radius:7px}
#shell .dm-v5 .v5-error button{margin-left:5px}
#shell .v5-footer{display:grid!important;grid-template-columns:1fr 58px 1fr!important;gap:8px!important;align-items:center!important;flex:none!important;padding:5px 8px max(5px,env(safe-area-inset-bottom))!important;border-radius:16px 16px 0 0;background:#fff!important;box-shadow:0 -3px 14px #15345c12}
#shell .v5-footer .v5-action,#shell .v5-footer .v5-mic{position:relative;overflow:hidden;isolation:isolate;cursor:pointer;box-shadow:0 3px 8px #173b5a20}
#shell .v5-footer .v5-action{min-height:36px;border:0;border-radius:10px;color:white;font-size:12px;font-weight:850;padding:6px 4px}
#shell .v5-footer .v5-left{background:linear-gradient(135deg,#3b91ed,#205caf)}
#shell .v5-footer .v5-right{background:linear-gradient(135deg,#27b96a,#0a8045)}
#shell .v5-footer .v5-mic-box{display:grid;justify-items:center;gap:2px;font-size:10px;font-weight:850;color:#21334a}
#shell .v5-footer .v5-mic{width:48px;height:48px;border-radius:50%;border:1px solid #aa1c32;color:white;background:linear-gradient(135deg,#e44759,#ac142d);display:grid;place-items:center}
#shell .v5-footer .v5-mic svg{width:26px;height:26px}
#shell .v5-footer .v5-mic.recording{background:#b01a30}
#shell .v5-footer .v5-action:after,#shell .v5-footer .v5-mic:after{content:'';position:absolute;pointer-events:none;z-index:1;top:-35%;bottom:-35%;left:-65%;width:35%;transform:skewX(-23deg);background:linear-gradient(90deg,transparent,#ffffff75,transparent);animation:v5Shine 3.6s ease-in-out infinite}
#shell .v5-footer .v5-right:after{animation-delay:1.2s}
#shell .v5-footer .v5-mic:after{animation-delay:.6s}
#shell .v5-footer button:disabled{opacity:.5;cursor:default}
#shell .v5-footer button:disabled:after{animation:none}
@keyframes v5Shine{0%,35%{left:-65%}65%,100%{left:135%}}
#shell .dm-v5 .v5-prep-work{min-height:0;flex:1 1 0;overflow:hidden;display:flex;flex-direction:column}
#shell .dm-v5 .v5-prep-work .sp-task{position:static!important;display:flex!important;flex-direction:column!important;gap:3px!important;min-height:0!important;height:auto!important;max-height:none!important;padding:7px!important;overflow:visible!important;line-height:1.2!important;font-size:var(--v5-prep-font,13px)!important}
#shell .dm-v5 .v5-prep-work .sp-task *{position:static!important;transform:none!important}
#shell .dm-v5 .v5-prep-work .sp-task h2{font-size:1.16em!important;line-height:1.15!important;margin:0!important}
#shell .dm-v5 .v5-prep-work .sp-task h3{font-size:1.1em!important;margin:0!important}
#shell .dm-v5 .v5-prep-work .sp-task p{font-size:1em!important;line-height:1.22!important;margin:2px 0!important}
#shell .dm-v5 .v5-prep-work .sp-task .sp-instruction{font-size:.9em!important}
#shell .dm-v5 .v5-prep-work .sp-task .sp-points{gap:3px!important;margin:2px 0!important}
#shell .dm-v5 .v5-prep-work .sp-task .sp-points>div{padding:4px!important;font-size:1em!important}
#shell .dm-v5 .v5-prep-work .sp-slide{display:block!important;height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;padding:6px!important}
#shell .dm-v5 .v5-prep-work .sp-slides{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr));flex:none!important;gap:3px!important}
#shell .dm-v5 .v5-prep-work .sp-theme{min-height:0!important;height:auto!important;padding:6px!important}
#shell .dm-v5 .v5-prep-work .sp-theme strong{font-size:1em!important}
#shell .dm-v5 .v5-prep-work .sp-translation{padding:4px!important;font-size:.92em!important}
#shell .dm-v5 .v5-prep-work .sp-task{flex:0 0 auto!important}
#shell .dm-v5 .v5-intro{display:grid;grid-template-rows:minmax(90px,1.4fr) minmax(55px,.9fr) repeat(3,minmax(43px,.8fr));gap:9px;flex:1;min-height:0;width:100%;max-width:600px;margin:auto}
#shell .dm-v5 .v5-intro-hero{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:5px;border-radius:18px;background:linear-gradient(125deg,#9f1530,#d33e54);color:#fff;box-shadow:0 5px 16px #9f153027}
#shell .dm-v5 .v5-intro-hero:after{content:'';position:absolute;width:150px;height:150px;right:-40px;top:-90px;border:1px solid #ffffff40;border-radius:50%;box-shadow:0 0 0 18px #ffffff10,0 0 0 36px #ffffff0b}
#shell .dm-v5 .v5-intro-hero small{font-size:10px;font-weight:850;letter-spacing:.14em}
#shell .dm-v5 .v5-intro-hero h1{margin:0;font-size:clamp(28px,7vw,40px);line-height:1.1;color:white}
#shell .dm-v5 .v5-intro-hero p{margin:0;font-size:12px;color:#ffedf1}
#shell .dm-v5 .v5-intro-info,#shell .dm-v5 .v5-intro-part{background:white;border:1px solid #e0e7ef;border-radius:13px;padding:9px 11px;display:flex;align-items:center;gap:9px;box-shadow:0 3px 10px #14385309;min-height:0;animation:v5In .4s ease-out both}
#shell .dm-v5 .v5-intro-info{border-left:4px solid #b51f38;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:3px}
#shell .dm-v5 .v5-intro-info strong{font-size:15px;color:#1f4d83}
#shell .dm-v5 .v5-intro-info p{margin:0;font-size:12px;line-height:1.3;color:#3e5069}
#shell .dm-v5 .v5-intro-part .dm-task-icon{width:32px;height:32px}
#shell .dm-v5 .v5-intro-part .v5-intro-label{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
#shell .dm-v5 .v5-intro-label small{font-size:10px;color:#a51b32;font-weight:850}
#shell .dm-v5 .v5-intro-label strong{font-size:13px;line-height:1.2;color:#1c3556}
#shell .dm-v5 .v5-intro-part>small{font-size:10px;color:#516a86;background:#ecf2fa;border-radius:20px;padding:4px 6px;white-space:nowrap}
@keyframes v5In{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@media(max-height:650px){#shell .dm-v5{padding:6px 6px 3px!important;gap:4px!important}#shell .dm-v5 .v5-card{padding:5px 6px;gap:2px}#shell .dm-v5 .v5-task{padding:5px;gap:3px}#shell .dm-v5 .v5-point{font-size:10px;padding:4px}#shell .dm-v5 .v5-ribbon{padding:4px 6px;font-size:11px}#shell .v5-footer .v5-mic{width:42px;height:42px}#shell .v5-footer{grid-template-columns:1fr 48px 1fr!important;gap:6px!important}#shell .dm-v5 .v5-intro{gap:5px}}
@media(prefers-reduced-motion:reduce){#shell .dm-v5 *,#shell .v5-footer *{animation:none!important}}
`;document.head.append(compactStyle);
const dmPreviousRender=renderSpeaking;
function v5El(tag,cls,txt){const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el}
function v5Btn(label,fn,cls='v5-chip',disabled=false){const el=v5El('button',cls,label);el.type='button';el.onclick=fn;el.disabled=disabled;return el}
function v5TextDialog(title,de,sr){const body=v9Dialog(title);if(!body)return;body.append(v5El('div','v9-copy',de));if(P.translation&&sr)body.append(v5El('div','v9-translation',sr))}
function v5Example(){if(TEST.id!=='01'||P.theme===null)return;v9PhraseDialog('Primer B1 · Folie '+(P.slide+1),v10Examples[P.theme][P.slide],true)}
function v5Top(m,prep){const top=v5El('div','v5-top');const clock=v5El('span','v5-clock','00:00');clock.id='speakTimer';const right=v5El('div','v5-top-right');if(prep)right.append(v5El('span','v5-status','Priprema'));const tr=v5Btn('Prevod',dmToggleTranslation,P.translation?'v6-translate':'v6-translate v5-tr-off');tr.setAttribute('aria-pressed',String(P.translation));right.append(clock,v5Btn('Postavka',oralOpenTask),tr);top.append(right);m.append(top)}
function v5Navigation(m,prep){const nav=v5El('div','v5-nav');for(let i=0;i<3;i++)nav.append(v5Btn('Teil '+(i+1)+(P.completed[i]?' ✓':''),()=>goSpeakingPart(i),i===P.part?'active':'',!prep));m.append(nav,v5El('div','v5-ribbon','Teil '+(P.part+1)+' · '+speakingPartTitle(P.part)))}
function v5Task(m,o){const d=TEST.SPEAKING,task=v5El('section','v5-task');const title=v5El('div','v5-task-title');title.innerHTML=dmTaskIcon(P.part);if(P.part===0){title.append(v5El('span','',d.part1.title));task.append(title);const points=v5El('div','v5-points'),list=d.part1.points.filter(x=>String(x).trim()&&!/^[.…\s]+$/.test(String(x))),dm=dmState();const short=TEST.id==='01'?['Wann besuchen? (Tag, Uhrzeit?)','Wie hinkommen?','Was mitnehmen?','Wie danach helfen?']:list;const next=list.findIndex((_,i)=>!dm.points.includes(i+1));list.forEach((x,i)=>{const done=dm.points.includes(i+1),el=v5El('div','v5-point'+(done?' done':i===next?' active':''));el.title=x;el.append(v5El('i','',done?'✓':String(i+1)),v5El('span','',short[i]||x));points.append(el)});task.append(points)}
 else if(P.part===1){const theme=oralTheme();title.append(v5El('span','',theme?.title||'Wählen Sie ein Thema'));task.append(title);if(!theme){task.classList.add('v6-theme-select');const choices=v5El('div','v6-theme-choices');for(const [i,t] of d.part2.themes.entries()){const btn=v5Btn('',()=>v7SelectTheme(i,btn),'v6-theme-choice');const icon=v5El('span','v6-theme-icon');icon.setAttribute('aria-hidden','true');icon.innerHTML=i===0?'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"><rect x="13" y="5" width="22" height="38" rx="5"/><path d="M21 9h6M16 13h16M16 35h16"/><circle cx="24" cy="39" r="1" fill="currentColor"/></svg>':'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="15" width="38" height="25" rx="5"/><path d="m16 5 8 10 8-10M12 40l-2 4m26-4 2 4"/><path d="m21 22 9 5-9 5z" fill="currentColor" stroke="none"/></svg>';const label=v5El('span','v6-theme-label');label.append(v5El('small','','Thema '+(i+1)),v5El('strong','',t.title));if(P.translation&&t.sr)label.append(v5El('em','',t.sr));const arrow=v5El('span','v6-theme-arrow','›');arrow.setAttribute('aria-hidden','true');btn.append(icon,label,arrow);btn.setAttribute('aria-label',t.title);choices.append(btn)}task.append(choices);m.append(task);return}
 const nav=v5El('div','v5-folien');d.part2.slides.forEach((_,i)=>nav.append(v5Btn('Folie '+(i+1),()=>goSpeakingSlide(i),i===P.slide?'active':o.slides.some(x=>x.slide===i+1)?'completed':'',o.busy||o.normalizing||o.listening)));task.append(nav);const slide=d.part2.slides[P.slide];const card=v5El('div','v5-slide');card.append(v5El('strong','',(P.slide+1)+'/5 · '+(P.slide===2?theme.home:slide.title)));const current=o.lunaCard?.slide===P.slide?o.lunaCard.text:'';card.append(v5El('p','',slide.text));if(P.translation)card.append(v5El('em','',slide.sr));task.append(card);const tools=v5El('div','v5-assist');tools.append(v5Btn('Korisne rečenice',v8Phrases));if(TEST.id==='01')tools.append(v5Btn('Primer B1',v5Example));tools.append(v5Btn('Moje izlaganje',v8Presentation));task.append(tools)}
 else{title.append(v5El('span','',oralTheme()?.title||'Über ein Thema sprechen'));task.append(title);const stage=v5El('div','v5-stage');const n=dmState().qAnswered||0;['Pitanje 1','Pitanje 2','Komentar','Tvoje pitanje'].forEach((s,i)=>stage.append(v5El('span','v5-point'+(i<n?' done':i===n?' active':''),(i<n?'✓ ':i+1+'. ')+s)));task.append(stage);const tools=v5El('div','v5-assist');tools.append(v5Btn('Moja prezentacija',v8Presentation),v5Btn('Pomoćne rečenice',()=>dmOpenSupport('help')),v5Btn('Ispravke',()=>v9Corrections([1,2])));task.append(tools)}
 m.append(task)}
function v5Card(kind,title,de,sr,tools=[]){const card=v5El('section','v5-card'+(kind==='student'?' student':''));const head=v5El('div','v5-card-head');head.innerHTML=dmAvatar(kind==='student');head.append(v5El('span','',title));if(tools.length){const t=v5El('span','v5-card-tools');for(const b of tools)t.append(b);head.append(t)}const copy=v5El('div','v5-card-copy');const text=v5El('div','v5-de',de);text.lang='de';copy.append(text);if(P.translation&&sr)copy.append(v5El('div','v5-sr',sr));card.append(head,copy);const more=v5Btn('Ceo tekst',()=>v5TextDialog(title,de,sr),'v5-card-more');more.hidden=true;card.append(more);return card}
function v5Fit(m){if(!m.isConnected||!m.classList.contains('dm-v5'))return;const deck=m.querySelector('.v5-dialogue');if(deck){const cards=[...deck.querySelectorAll('.v5-card')];for(const card of cards){const copy=card.querySelector('.v5-card-copy'),more=card.querySelector('.v5-card-more');more.hidden=true;card.style.setProperty('--v5-font',innerWidth>600?'18px':'16px');for(let i=0;i<12&&copy.scrollHeight>copy.clientHeight+1;i++){const x=parseFloat(card.style.getPropertyValue('--v5-font'));if(x<=11)break;card.style.setProperty('--v5-font',(x-.5)+'px')}if(copy.scrollHeight>copy.clientHeight+1)more.hidden=false}}
 const w=m.querySelector('.v5-prep-work');if(w){const task=w.querySelector('.sp-task');if(task){let size=P.font||13;w.style.setProperty('--v5-prep-font',size+'px');while(task.scrollHeight>w.clientHeight+1&&size>9){size-=.25;w.style.setProperty('--v5-prep-font',size+'px')}if(task.scrollHeight>w.clientHeight+1){w.style.overflowY='auto'}else w.style.overflowY='hidden'}}}
let v5FitFrame=0;function v5Schedule(m){cancelAnimationFrame(v5FitFrame);v5FitFrame=requestAnimationFrame(()=>v5Fit(m))}
window.addEventListener('resize',()=>{if(P.active)v5Schedule($('main'))});
if(window.visualViewport)window.visualViewport.addEventListener('resize',()=>{if(P.active)v5Schedule($('main'))});
function v5Controls(f,o){f.classList.add('v5-footer');const lock=o.busy||o.normalizing||o.voiceStopping||o.listening;const left=v5Btn(P.part===1?'‹ Slajd':'Ceo dijalog',P.part===1?()=>goSpeakingSlide(P.slide-1):oralOpenHistory,'v5-action v5-left',P.part===1?(lock||P.slide===0):false);const micBox=v5El('div','v5-mic-box');const mic=v5Btn('',oralMic,'v5-mic'+(o.listening?' recording':''),o.busy||o.normalizing||o.voiceStopping||(!o.listening&&(aliveSpeech()||o.v8Ending||(P.part===1&&P.theme===null)||(P.part===2&&dmState().done))));mic.setAttribute('aria-label',o.listening?'Zaustavi mikrofon':'Pokreni mikrofon');mic.innerHTML=o.listening?'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>';micBox.append(mic,v5El('span','',o.listening?'Zaustavi':'Govori'));const right=v5Btn(P.part===0?'Završi · Teil 2 ›':P.part===2?'Završi usmeni ✓':P.slide===4?'Završi · Teil 3 ›':'Slajd ›',()=>P.part===1&&P.slide<4?goSpeakingSlide(P.slide+1):oralReview(),'v5-action v5-right',lock||o.v8Ending||(P.part===1&&P.theme===null)||(P.part===2&&!o.history[2].some(x=>x.role==='student')));f.replaceChildren(left,micBox,right)}
function v5Intro(m,f){const intro=v5El('div','v5-intro');const hero=v5El('div','v5-intro-hero');hero.append(v5El('small','','DE-MAX TUTIN · B1'),v5El('h1','','SPRECHEN'),v5El('p','','Mündliche Prüfung · B1'));intro.append(hero);const info=v5El('div','v5-intro-info');info.append(v5El('strong','','Vorbereitung: 15 Minuten'),v5El('p','','Sie bereiten sich allein vor und dürfen Notizen machen. Sprechen Sie möglichst frei.'));intro.append(info);TEST.SPEAKING.durations.forEach((s,i)=>{const card=v5El('div','v5-intro-part');card.style.animationDelay=(i*.08)+'s';card.innerHTML=dmTaskIcon(i);const label=v5El('div','v5-intro-label');label.append(v5El('small','','Teil '+(i+1)),v5El('strong','',speakingPartTitle(i)));card.append(label,v5El('small','','ca. '+s/60+' Min.'));intro.append(card)});m.replaceChildren(intro)}
renderSpeaking=function(){
 const out=dmPreviousRender();const m=$('main'),f=$('footer');f.classList.remove('v5-footer','dm-modern-footer');if(!P.active)return out;
 m.classList.add('dm-modern','dm-v5');
 if(P.phase==='intro'){v5Intro(m,f);return out}
 if(P.phase==='done'||oralState().reviewing){m.classList.remove('dm-v5');return out}
 if(!['prep','ready','talk'].includes(P.phase))return out;
 const prep=P.phase!=='talk',o=oralState(),oldTask=prep?m.querySelector('.sp-work .sp-task'):null;
 m.replaceChildren();v5Top(m,prep);v5Navigation(m,prep);
 if(prep){const w=v5El('div','v5-prep-work');if(oldTask)w.append(oldTask);m.append(w);f.querySelectorAll('.sp-translate').forEach(b=>b.remove());speakingClock();v5Schedule(m);return out}
 v5Task(m,o);
 if(o.status){const err=v5El('div','v5-error',o.status);if(!o.busy&&!o.listening)err.append(v5Btn('Ponovi',P.part===1?v7CheckSlide:oralTeacher));m.append(err)}
 if(P.part===1&&P.theme===null){v5Controls(f,o);speakingClock();return out}
 const h=o.history[P.part],lastTeacher=[...h].reverse().find(x=>x.role==='teacher'),lastStudent=[...h].reverse().find(x=>x.role==='student'&&(P.part!==1||x.slide===P.slide+1));
 const teacher=P.part===1?(o.lunaCard?.slide===P.slide?o.lunaCard:null):lastTeacher;
 const teacherText=teacher?.text||(P.part===1?'Stellen Sie Ihr Thema vor.':'Profesorica započinje razgovor…'),teacherSr=teacher?.translationSr||teacher?.translation||'';
 const role=P.part===2&&dmState().role==='partner'?'Partnerka':'Profesorka';
 const deck=v5El('div','v5-dialogue');const tools=[];if(P.part===0)tools.push(v5Btn('Pomoćne rečenice',()=>dmOpenSupport('help')),v5Btn('Ispravke',()=>v9Corrections([0])));if(teacher)tools.push(v5Btn('🔊',()=>oralSpeak(teacherText),'v5-chip',o.listening||aliveSpeech()));const teacherCard=v5Card('teacher',role,teacherText,teacherSr,tools);if(P.part===1)teacherCard.classList.add('v8-teacher');
 let studentText=o.listening?'Govori na nemačkom…':o.normalizing?'Prepoznajem govor…':(o.lunaShownPart===P.part&&(P.part!==1||o.lunaShownSlide===P.slide)?o.lunaShown:'')||lastStudent?.text||'Pritisni mikrofon i odgovori na nemačkom.';
 let studentSr=o.listening||o.normalizing?'':(o.lunaShownPart===P.part&&(P.part!==1||o.lunaShownSlide===P.slide)?o.lunaShownSr:'')||lastStudent?.translationSr||'';
 const studentRole=P.part===1?'Tvoja prezentacija':'Tvoj odgovor';
 const studentCard=v5Card('student',studentRole,studentText,studentSr);const status=o.listening?'● Slušam te':o.normalizing?'Prepoznajem govor…':o.busy?'Profesorka priprema odgovor…':aliveSpeech()?'Profesorka govori…':o.voiceHint||'';if(status)studentCard.querySelector('.v5-card-head').append(v5El('span','v5-status',status));
 deck.append(teacherCard,studentCard);m.append(deck);v5Controls(f,o);speakingClock();v5Schedule(m);return out
};
const dmLeave=leaveSpeaking;leaveSpeaking=function(){ $('footer').classList.remove('v5-footer','dm-modern-footer');return dmLeave() };
/* V6 — final theme-selection polish and progress scope. */
const v6Style=document.createElement('style');v6Style.textContent=`
#shell .dm-v5 .v5-top{min-height:29px;gap:8px}
#shell .dm-v5 .v5-clock{display:inline-flex;align-items:center;justify-content:center;gap:5px;background:#fff0f3;border:1px solid #f0cbd3;border-radius:10px;padding:5px 8px;min-width:66px;font-size:14px!important;box-shadow:0 2px 5px #ad1d3210}
#shell .dm-v5 .v5-clock:before{content:'';display:inline-block;width:13px;height:13px;flex:none;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.3' stroke-linecap='round'%3E%3Ccircle cx='12' cy='14' r='8'/%3E%3Cpath d='M9 2h6M12 2v4m0 4v4l3 2M19 5l2 2'/%3E%3C/svg%3E") center/contain no-repeat}
#shell .dm-v5 .v5-top-right{margin-left:auto;gap:6px}
#shell .dm-v5 .v5-top button{min-height:28px;padding:5px 10px;border-radius:9px;background:linear-gradient(150deg,#d33148,#ae1831);box-shadow:0 2px 5px #ac173025;font-size:11px}
#shell .dm-v5 .v5-top button.v6-translate{background:linear-gradient(145deg,#ffe47d,#ffc21b)!important;color:#604000!important;border:1px solid #e9b321;box-shadow:0 2px 5px #b5841425}
#shell .dm-v5 .v5-top button.v6-translate.v5-tr-off{background:#fff4cd!important;color:#8c6c22!important;border-color:#e7d8a2}
#shell .dm-v5 .v6-theme-select{flex:1 1 0!important;min-height:0;gap:clamp(8px,2dvh,17px);padding:clamp(9px,2vw,16px);box-shadow:0 6px 20px #18385912}
#shell .dm-v5 .v6-theme-select .v5-task-title{font-size:clamp(17px,4.8vw,24px);gap:10px;padding:5px 2px}
#shell .dm-v5 .v6-theme-select .dm-task-icon{width:40px;height:40px;border-radius:12px}
#shell .dm-v5 .v6-theme-select .dm-task-icon svg{width:25px;height:25px}
#shell .dm-v5 .v6-theme-choices{display:grid;grid-template-rows:repeat(2,minmax(0,1fr));gap:clamp(9px,2dvh,18px);flex:1 1 0;min-height:0}
#shell .dm-v5 .v6-theme-choice{position:relative;isolation:isolate;overflow:hidden;display:grid;grid-template-columns:clamp(42px,15vw,72px) minmax(0,1fr) 28px;align-items:center;gap:clamp(7px,2.3vw,16px);padding:clamp(9px,3vw,20px);min-height:0;width:100%;text-align:left;background:linear-gradient(145deg,#eff8ff,#cee7fb);border:1px solid #a9d3f5;border-radius:18px;box-shadow:inset 0 0 0 2px #ffffffa8,0 5px 11px #235f9220;color:#113f73;cursor:pointer;animation:v6ChoiceIn .42s ease-out both;transition:transform .15s,box-shadow .15s}
#shell .dm-v5 .v6-theme-choice:nth-child(2){animation-delay:.1s}
#shell .dm-v5 .v6-theme-choice:after{content:'';position:absolute;z-index:-1;pointer-events:none;width:90%;height:45%;right:-15%;bottom:-24%;background:#6ab9ee33;transform:rotate(-14deg);border-radius:50%}
#shell .dm-v5 .v6-theme-choice:active{transform:scale(.98);box-shadow:inset 0 0 0 2px #fff,0 2px 4px #235f9220}
#shell .dm-v5 .v6-theme-icon{display:grid;place-items:center;aspect-ratio:1;border-radius:50%;background:#b9dcf6;color:#164b80}
#shell .dm-v5 .v6-theme-icon svg{width:66%;height:66%}
#shell .dm-v5 .v6-theme-label{display:flex;flex-direction:column;gap:5px;border-left:1px solid #a9c9e6;padding-left:clamp(7px,2vw,14px);min-width:0;overflow-wrap:anywhere}
#shell .dm-v5 .v6-theme-label small{font-size:10px;letter-spacing:.05em;color:#376c9c;font-weight:850}
#shell .dm-v5 .v6-theme-label strong{font-size:clamp(17px,4.7vw,26px);line-height:1.17;color:#103762;font-weight:850}
#shell .dm-v5 .v6-theme-label em{font-size:clamp(10px,2.9vw,13px);line-height:1.2;color:#476a8d;font-style:normal}
#shell .dm-v5 .v6-theme-arrow{display:grid;place-items:center;width:28px;height:28px;background:#fff;border-radius:50%;color:#245987;font-size:25px;line-height:1;font-weight:800;box-shadow:0 2px 5px #285e9020}
#shell #overallStrip{height:3px!important;min-height:3px!important;flex:none;margin:4px 9px 3px!important;background:#f1cbd3!important;border-radius:5px!important;overflow:hidden}
#shell #overallBar{height:100%!important;background:linear-gradient(90deg,#ad1630,#e34154)!important;border-radius:5px!important;transition:width .45s ease}
#shell .v5-footer .v5-mic:not(:disabled){box-shadow:0 0 0 3px #ffe1e8,0 0 0 6px #e3486740,0 0 20px #e32d5370!important;animation:v6MicGlow 2s ease-in-out infinite}
#shell .v5-footer .v5-mic.recording:not(:disabled){animation:v6MicGlow .85s ease-in-out infinite}
#shell .v5-footer .v5-action:after,#shell .v5-footer .v5-mic:after{animation-duration:2.8s}
#shell .v5-footer .v5-action:disabled,#shell .v5-footer .v5-mic:disabled{opacity:.62}
@keyframes v6MicGlow{0%,100%{box-shadow:0 0 0 3px #ffe1e8,0 0 0 5px #e3486730,0 0 12px #e32d5350}50%{box-shadow:0 0 0 4px #ffe9ee,0 0 0 8px #e3486750,0 0 23px #e32d5380}}
@keyframes v6ChoiceIn{from{opacity:.3;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@media(max-height:530px){#shell .dm-v5 .v6-theme-select{gap:5px;padding:6px}#shell .dm-v5 .v6-theme-choice{padding:6px;gap:5px;grid-template-columns:38px minmax(0,1fr) 23px}#shell .dm-v5 .v6-theme-label strong{font-size:15px}#shell .dm-v5 .v6-theme-label{gap:2px}#shell .dm-v5 .v6-theme-arrow{width:23px;height:23px}#shell .dm-v5 .v6-theme-select .dm-task-icon{width:28px;height:28px}}
@media(prefers-reduced-motion:reduce){#shell .v5-footer .v5-mic,#shell .dm-v5 .v6-theme-choice{animation:none!important}}
`;document.head.append(v6Style);
const v6Overall=updateOverallProgress;
updateOverallProgress=function(){
 v6Overall();
 if(!directMode||!P.active)return;
 const strip=$('overallStrip'),bar=$('overallBar');if(!strip||!bar)return;
 let fraction=0;const o=oralState();
 if(P.phase==='done')fraction=1;
 else if(P.phase==='talk'){
  const done=P.completed.filter(Boolean).length;let current=0;
  if(P.part===0)current=Math.min(.95,(o.dm?.points?.length||0)/Math.max(1,taskPoints().length));
  else if(P.part===1)current=Math.min(.95,new Set(o.slides.map(s=>s.slide).filter(n=>n>=1&&n<=5)).size/5);
  else current=Math.min(.95,(o.dm?.qAnswered||0)/4);
  fraction=Math.min(.99,(done+current)/3)
 }
 const pct=Math.round(fraction*100);bar.style.width=pct+'%';strip.setAttribute('aria-valuenow',String(pct));strip.setAttribute('aria-label','Napredak usmenog ispita');strip.title='Napredak usmenog: '+pct+'%'
};
const v6Render=renderSpeaking;
renderSpeaking=function(){const out=v6Render();updateOverallProgress();return out};
const v7Style=document.createElement('style');v7Style.textContent=`
#shell .dm-v5 .v5-top{justify-content:flex-end}
#shell .dm-v5 .v6-theme-choice.v7-selected{background:linear-gradient(145deg,#e4f9e8,#b9eac7)!important;border:2px solid #299650;animation:v7Select .3s ease both}
#shell .dm-v5 .v6-theme-choice.v7-selected .v6-theme-arrow{background:#22964e;color:#fff}
#shell .dm-v5 .v6-theme-choice.v7-muted{opacity:.45}
#shell .dm-v5 .v7-guide .v5-de{font-weight:600;white-space:pre-line;line-height:1.23}
#shell .dm-v5 .v7-guide{flex:1.3 1 0}
@keyframes v7Select{0%,100%{transform:scale(1)}50%{transform:scale(.98)}}
@media(prefers-reduced-motion:reduce){#shell .dm-v5 .v7-selected{animation:none!important}}
`;document.head.append(v7Style);
const v7End=['Jetzt bin ich am Ende meiner Präsentation und bedanke mich herzlich fürs Zuhören.','Mein Vortrag ist jetzt zu Ende und ich bedanke mich fürs Zuhören.','Jetzt bin ich am Ende meines Vortrags und ich bedanke mich für Ihre Aufmerksamkeit.','Herzlichen Dank für Ihre Aufmerksamkeit.'];
function v7IntroLines(){const phrase=TEST.id==='01'?(P.theme===0?'mit Mobiltelefonen':'mit dem Fernsehen'):'zu diesem Thema';return ['Zuerst spreche ich über meine persönlichen Erfahrungen '+phrase+'.','Dann berichte ich Ihnen über die Situation in meinem Heimatland.','Danach zeige ich einige Vor- und Nachteile auf.','Anschließend sage ich meine Meinung und komme zum Schluss meiner Präsentation.']}
function v7SelectionSound(){try{apptorUnlock();const ctx=apptorCtx;if(!ctx||ctx.state!=='running')return;for(const [i,hz] of [660,880].entries()){const a=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.095;a.type='sine';a.frequency.value=hz;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.065,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+.12);a.connect(g);g.connect(ctx.destination);a.start(t);a.stop(t+.13)}}catch{}}
let v7Picking=false;
function v7SelectTheme(i,button){if(v7Picking)return;v7Picking=true;const p=P;button.classList.add('v7-selected');const arrow=button.querySelector('.v6-theme-arrow');if(arrow)arrow.textContent='✓';for(const b of button.parentElement.children){b.disabled=true;if(b!==button)b.classList.add('v7-muted')}v7SelectionSound();setTimeout(()=>{v7Picking=false;if(P===p&&P.active&&P.part===1&&P.theme===null)chooseSpeakingTheme(i)},320)}
function v7Guide(){const o=oralState(),slide=TEST.SPEAKING.part2.slides[P.slide];if(!slide||P.theme===null)return;o.v7Guide=true;o.v7Retries=0;o.lunaShown='';o.lunaShownSr='';o.lunaShownPart=1;o.lunaShownSlide=P.slide;
const first=P.slide===0&&!o.v8Greeting;const pair=first?['Guten Tag! Bitte präsentieren Sie jetzt Ihr Thema und erklären Sie kurz den Aufbau Ihrer Präsentation.','Dobar dan! Predstavite sada svoju temu i ukratko objasnite strukturu prezentacije.']:v9Prompts[P.slide];const [text,sr]=pair;o.v8Greeting=true;o.lunaCard={slide:P.slide,text,translation:sr};renderSpeaking();oralSpeak(text)}
cardOpening=v7Guide;
let v7NextTimer=null;function v7CancelNext(){clearTimeout(v7NextTimer);v7NextTimer=null}
const v7SlideOriginal=goSpeakingSlide;goSpeakingSlide=async function(i){v7CancelNext();return v7SlideOriginal(i)};
const v7ReviewOriginal=oralReview;oralReview=async function(){v7CancelNext();return v7ReviewOriginal()};
const v7MicOriginal=oralMic;oralMic=async function(){v7CancelNext();return v7MicOriginal()};
function v7Proceed(p,slide){v7CancelNext();v7NextTimer=setTimeout(async()=>{v7NextTimer=null;const o=oralState();if(!valid(p,1)||P.slide!==slide||o.listening||o.busy||o.normalizing||o.reviewing||$('dialog')?.open)return;if(slide<4)await goSpeakingSlide(slide+1);else{await oralReview();if(valid(p,1)&&oralState().reviewing)oralAdvance()}},1800)}
function v7Decision(raw){let state='';const text=String(raw||'').replace(/\[\[SLIDE:(OK|TOPIC|CORRECT|MORE)\]\]/ig,(_,s)=>{state=s.toUpperCase();return ''}).trim();return {state,text}}
async function v7CheckSlide(){const p=P,o=oralState(),slide=P.slide,h=o.history[1],last=h.at(-1);if(!last||last.role!=='student'||o.busy)return;o.busy=true;o.status='';o.lunaShown=last.text;o.lunaShownPart=1;o.lunaShownSlide=slide;o.lunaShownSr='';renderSpeaking();let advance=false;
try{const task=JSON.stringify({theme:oralTheme(),card:TEST.SPEAKING.part2.slides[slide],slide:slide+1,presentation:o.slides,correctionAttempts:o.v7Retries||0,previousAttemptsOnThisSlide:h.filter(x=>x.role==='student'&&x.slide===slide+1).map(x=>x.text),latestAnswer:last.text})+'\nDu bist eine ruhige Deutschlehrerin für B1, A2 bis B1 Wortschatz, vor allem B1. Bewerte den tatsächlichen Beitrag zur aktuellen Folie, auch frühere Beiträge auf derselben Folie. Folie 1: Thema und Aufbau mit eigenen Worten. Folie 2: Erfahrung. Folie 3: Heimatland. Folie 4: Vor- und Nachteile und Meinung. Folie 5: eine angemessene Schlussformel und Dank reicht. Wenn Inhalt ausreichend und verständlich, reply exakt [[SLIDE:OK]], kein gesprochener Kommentar. Wenn deutlich vom Thema abgewichen, kurze Rückführung und [[SLIDE:TOPIC]]. Bei schwerem sinnstörendem Fehler kurz einen tatsächlich gesprochenen Satz korrigieren und einmal um Wiederholung bitten, [[SLIDE:CORRECT]]. Wenn wesentlicher Inhalt fehlt, kurze Frage und [[SLIDE:MORE]]. Prüfe zuerst, ob die Antwort wirklich zum ausgewählten Thema gehört; eine Präsentation über Handys ist bei einem Thema über Fernsehen nicht ausreichend, außer ein relevanter Vergleich. Erfinde keine Fehler oder Erfahrungen. Bei Folie 1 müssen Thema und Aufbau erkennbar sein. Folie 4 verlangt mindestens einen Vor- und einen Nachteil und eine Meinung. Akzeptiere sinngleiche korrekte Varianten. Kleine Fehler erst in der Schlussanalyse. Nach einer erfolglosen sprachlichen Wiederholung formuliere eine kurze Hilfsfrage statt OK, wenn die Aufgabe weiterhin nicht erfüllt ist. Themenverfehlung niemals als OK bewerten. Keine endlosen Wiederholungsschleifen; keine Lösung vorsagen, wenn der Lernende selbst antworten kann. Benutze Sie, natürliche B1-Sätze, eine Frage. Übersetzung serbisch lateinisch. Marker nur im reply.';
const d=await request('/chat',{action:'turn',mode:'presentation',task,history:history(1,true),text:last.text});if(!valid(p,1)||P.slide!==slide)return;
const result=v7Decision(d.reply);if(!result.state){const alternate=v7Decision(d.feedback);if(alternate.state)result.state=alternate.state;else if(/^OK$/i.test(result.text))result.state='OK';else if(/(?:nächsten? Folie|jetzt mit Ihren persönlichen Erfahrungen|mit der nächsten|weiter zur|weiter mit|Vielen Dank für (?:Ihre|deine) Präsentation)/i.test(result.text)&&!oralRepeatRequest(result.text)&&!clean(d.correction))result.state='OK';}last.translationSr=latin(d.studentTranslation);o.lunaShownSr=last.translationSr;
const correction=typeof d.correction==='object'&&d.correction?clean(d.correction.corrected||d.correction.correctedText):clean(d.correction);
if(result.state==='OK'){(o.v9Accepted??=new Set()).add(slide+1);o.v7Guide=false;o.lunaCard={slide,text:'Ich höre Ihnen zu.',translation:'Slušam vas.'};advance=true}
else{if(result.state==='CORRECT')o.v7Retries=(o.v7Retries||0)+1;let feedback=result.text||v9Prompts[slide][0],tr=latin(v7Decision(d.translation).text)||v9Prompts[slide][1];if(result.state==='TOPIC'){feedback='Bitte bleiben Sie beim Thema: '+oralTheme().title+' '+(result.text||v9Prompts[slide][0]);tr='Molim vas, ostanite pri zadatoj temi: '+(oralTheme().sr||oralTheme().title)+' '+(latin(v7Decision(d.translation).text)||v9Prompts[slide][1])}if(result.state==='CORRECT'&&o.v7Retries>1){feedback='Versuchen Sie es bitte mit einem einfachen eigenen Satz. '+v9Prompts[slide][0];tr='Pokušajte jednostavnom rečenicom svojim rečima. '+v9Prompts[slide][1]}o.v7Guide=false;h.push({role:'teacher',slide:slide+1,text:feedback,translationSr:tr,correction,roleLabel:'Profesorka'});o.lunaCard={slide,text:feedback,translation:tr};oralSpeak(feedback)}
}catch(e){if(valid(p,1))o.status='Provera prezentacije nije dostupna. Ponovi odgovor ili pređi na sledeću karticu.'}
finally{if(valid(p,1)){o.busy=false;renderSpeaking();if(advance)v7Proceed(p,slide)}}}
const v7Render=renderSpeaking;renderSpeaking=function(){const out=v7Render();if(P.active&&P.phase==='talk'&&P.part===1&&oralState().v7Guide)$('main').querySelector('.v5-card')?.classList.add('v7-guide');return out};
const v7TeacherOriginal=oralTeacher;
 oralTeacher=async function(){
  if(P.part!==2)return v7TeacherOriginal();
  const p=P,o=oralState(),h=o.history[2],dm=dmState(),last=h.at(-1),turn=last?.role==='student';
  if(o.busy||o.listening||o.normalizing||o.reviewing||dm.done||(!turn&&h.length))return;
  dm.qAnswered??=0;o.busy=true;o.status='';renderSpeaking();let finish=false;
  try{
   const count=dm.qAnswered,other=TEST.SPEAKING.part2.themes.find(t=>t.title!==oralTheme()?.title);
   const instructions=[
    'Gib eine kurze sachliche Rückmeldung zur tatsächlichen Präsentation. Stelle dann eine konkrete Frage zur tatsächlichen Aussage des Lernenden. Falls die Präsentation zu kurz oder themenfremd war, frage zum gewählten Thema ohne falsche Behauptungen. Wenn eine passende Antwort erfolgt ist, bestätige sie kurz, markiere OK und stelle eine zweite, andere konkrete Frage.',
    'Bewerte die Antwort auf die zweite Frage. Bei einer passenden Antwort markiere OK und wechsle dann ausdrücklich in die Rolle der Gesprächspartnerin. Gib eine kurze eigene B1-Musterpräsentation über das andere angebotene Thema (40 bis 65 Wörter, erfundene Beispiele ausdrücklich als Beispiel). Bitte den Lernenden um eine kurze Rückmeldung dazu. Nutze jetzt du.',
    'Erwarte eine echte Rückmeldung zur Partnerpräsentation. Wenn passend, markiere OK und bitte um eine eigene Frage dazu. Nutze du. Keine eigene Frage anstelle des Lernenden erfinden.',
    'Erwarte eine echte Frage des Lernenden zur Partnerpräsentation. Wenn passend, beantworte sie in 1–2 Sätzen, markiere OK und verabschiede dich höflich. Nutze du.'
   ];
   const task=JSON.stringify({theme:oralTheme(),otherTheme:other,presentation:o.slides,questionsAnswered:count,retryAlready:!!dm.qRetry})+'\nDu führst eine angeleitete Goethe/ÖSD-Zertifikat-B1-Übung. Phase '+count+'. '+instructions[Math.min(count,3)]+' '+(!turn?'Eröffne als Prüfende mit Rückmeldung und Frage 1. Kein Marker beim Start.':'Bei einer sinnvollen Antwort füge [[QUESTION:OK]] an reply an. Bei Themenverfehlung oder schwerem Verständnisproblem stelle eine kurze Hilfsfrage oder korrigiere einen tatsächlich gesprochenen Satz und bitte um Wiederholung; füge [[QUESTION:RETRY]] an. Bei einem zweiten nicht ausreichenden Versuch gib kurze Hilfe, markiere RETRY und lass die Phase unverändert; erfinde keine erfolgreiche Antwort.')+' Verwende verständliches B1, in den ersten zwei Phasen Sie. Nur eine Frage pro Nachricht. Übersetzung serbisch lateinisch, Marker nicht übersetzen.';
   const d=await request('/chat',{action:turn?'turn':'start',mode:'questions',task,history:history(2,turn),text:turn?last.text:''});
   if(!valid(p,2))return;
   let marker='';let reply=dmParse(String(d.reply||'').replace(/\[\[QUESTION:(OK|RETRY)\]\]/ig,(_,v)=>{marker=v.toUpperCase();return ''})).value;
   let tr=latin(dmParse(String(d.translation||'').replace(/\[\[QUESTION:(OK|RETRY)\]\]/ig,'')).value);
   if(!reply)throw Error('Nedostaje pitanje profesorice.');
   if(turn){
    last.translationSr=latin(d.studentTranslation);o.lunaShown=last.text;o.lunaShownSr=last.translationSr;o.lunaShownPart=2;
    if(marker==='OK'&&!oralRepeatRequest(reply)){dm.qRetry=false;dm.qAnswered=Math.min(4,count+1)}
    else{dm.qRetry=true;if(!marker){reply='Bitte antworten Sie noch einmal auf die letzte Frage.';tr='Molim vas, odgovorite još jednom na poslednje pitanje.'}}
   }
   dm.role=dm.qAnswered>=2?'partner':'examiner';
   if(dm.qAnswered>=4){dm.done=true;finish=true;reply+=' Vielen Dank. Damit ist die mündliche Prüfung beendet.';tr+=' Hvala. Time je usmeni ispit završen.'}
   const correction=typeof d.correction==='object'&&d.correction?clean(d.correction.corrected||d.correction.correctedText):clean(d.correction);
   h.push({role:'teacher',text:reply,translationSr:tr,correction,roleLabel:dm.role==='partner'?'Partnerka':'Profesorka'});
   oralSpeak(reply,()=>{if(finish&&valid(p,2)){setTimeout(async()=>{if(!valid(p,2)||oralState().reviewing)return;await oralReview();if(valid(p,2)&&oralState().reviewing)oralAdvance()},500)}});
  }catch(e){if(valid(p,2))o.status='Profesorka nije dostupna. Pritisni Ponovi.'}
  finally{if(valid(p,2)){o.busy=false;renderSpeaking()}}
 };
 function v8Phrases(){v9PhraseDialog('Korisne rečenice · Folie '+(P.slide+1),v9Phrases[P.slide])}
function v8Presentation(){const o=oralState(),body=v9Dialog('Moja prezentacija');if(!body)return;body.append(v5El('div','v9-topic',oralTheme()?.title||'Tema nije izabrana'));TEST.SPEAKING.part2.slides.forEach((sl,i)=>{const card=v5El('section','v9-section'),turns=o.history[1].filter(x=>x.role==='student'&&x.slide===i+1);card.append(v5El('h3','','Folie '+(i+1)+' · '+sl.title));if(!turns.length)card.append(v5El('p','v9-empty','Još nema odgovora.'));for(const t of turns){card.append(v5El('p','v9-copy',t.text));if(P.translation&&t.translationSr)card.append(v5El('p','v9-translation',t.translationSr));}body.append(card)})}
const v8Style=document.createElement('style');v8Style.textContent=`
#shell .dm-v5 .v8-teacher{flex:0 0 auto!important;min-height:64px;max-height:45%;gap:3px}
#shell .dm-v5 .v8-teacher .v5-card-copy{flex:0 1 auto!important}
#shell .dm-v5 .v8-teacher .v5-card-head{min-height:22px}
#shell .dm-v5 .v8-teacher .v5-de{font-size:clamp(13px,3.8vw,16px)}
#shell .dm-v5 .v8-teacher .v5-sr{font-size:clamp(10px,2.8vw,12px)}
#shell .dm-v5 .v5-dialogue:has(.v8-teacher) .student{flex:1 1 0!important}
#shell .dm-v5 .v8-saving{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;font-size:10px;color:#207344;background:#e5f6ea;border-radius:7px;flex:none}
#shell .dm-v5 .v8-saving b{font-size:10px}
#shell .dm-v5 .v8-eval{flex:1;display:grid;place-items:center;text-align:center;padding:14px;color:#23466e}
#shell .dm-v5 .v8-eval strong{display:block;color:#ad1c35;font-size:19px;margin:8px 0}
#shell .dm-v5 .v8-eval p{font-size:13px}
#shell .dm-v5 .v8-spinner{width:36px;height:36px;border:4px solid #f3d3da;border-top-color:#b31d37;border-radius:50%;margin:auto;animation:v8Spin .8s linear infinite}
@keyframes v8Spin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){#shell .dm-v5 .v8-spinner{animation:none}}
`;document.head.append(v8Style);
function v8Advance(){const o=oralState();oralRecordTime();oralStopVoice();P.completed[P.part]=true;o.dm=null;o.dmRepeatAttempts=0;o.v8Ending=false;P.part++;P.end=Date.now()+TEST.SPEAKING.durations[P.part]*1000;oralEnterPart()}
async function v8Evaluate(){const p=P,o=oralState();if(o.v8Evaluating)return;oralRecordTime();oralStopVoice();o.v8Evaluating=true;o.busy=true;o.status='';renderSpeaking();
try{const results=await Promise.allSettled([0,1,2].map(async i=>{if(!o.history[i].some(x=>x.role==='student'))return {review:{summary:'Nema zabeleženog odgovora za ovaj deo.',score:0,corrections:[]}};return oralRequest('review',i,{elapsedSeconds:o.elapsed[i],limitSeconds:TEST.SPEAKING.durations[i]})}));if(!valid(p,2))return;
results.forEach((x,i)=>{if(x.status==='fulfilled'&&x.value?.review)o.reviews[i]=x.value.review;else o.reviews[i]={summary:'Analiza nije dostupna. Snimci i odgovori su sačuvani u ovoj sesiji.',score:null,corrections:[]}});
o.v8Evaluating=false;o.busy=false;o.reviewing=true;oralAdvance()
}finally{if(valid(p,2)){o.v8Evaluating=false;o.busy=false;renderSpeaking()}}}
oralReview=async function(){v7CancelNext();const p=P,o=oralState();if(o.busy||o.listening||o.normalizing||o.v8Ending||o.reviewing)return;if(!o.history[P.part].some(x=>x.role==='student')){o.status='Prvo izgovori svoj odgovor.';renderSpeaking();return}
if(P.part===0){v8Advance();return}
if(P.part===1){if(P.theme===null)return;o.v8Ending=true;const text='Vielen Dank für Ihre Präsentation. Damit ist der zweite Teil beendet.';o.lunaCard={slide:P.slide,text,translation:'Hvala na prezentaciji. Time je drugi deo završen.'};o.history[1].push({role:'teacher',slide:P.slide+1,text,translationSr:o.lunaCard.translation,roleLabel:'Profesorka'});renderSpeaking();let once=false;const next=()=>{if(once)return;once=true;if(valid(p,1))v8Advance()};oralSpeak(text,next);setTimeout(next,25000);return}
await v8Evaluate()};
const v8Render=renderSpeaking;renderSpeaking=function(){const out=v8Render();if(!P.active||P.phase!=='talk'||oralState().reviewing)return out;const o=oralState(),m=$('main');if(o.v8Evaluating){const deck=m.querySelector('.v5-dialogue');if(deck){const panel=v5El('div','v8-eval'),wrap=v5El('div','');wrap.append(v5El('div','v8-spinner'),v5El('strong','','Analiziram sva tri dela'),v5El('p','','Provera sadržaja, gramatike i vokabulara na nivou B1.'));panel.append(wrap);deck.replaceChildren(panel)}return out}
if(P.part===1&&P.theme!==null){const task=m.querySelector('.v5-task');if(task){const saved=new Set(o.slides.map(x=>x.slide));const info=v5El('div','v8-saving');info.append(v5El('b','','✓ Zabeleženo: '+saved.size+'/5 kartica'),v5El('span','','Obrađeno: '+(o.v9Accepted?.size||0)+'/5'));task.append(info)}}
return out};


/* V9 – guided B1 practice, accessible full-width tools and presentation archive. */
const v9Prompts=[
 ['Bitte stellen Sie Ihr Thema vor und erklären Sie den Aufbau Ihrer Präsentation.','Predstavite temu i objasnite strukturu prezentacije.'],
 ['Erzählen Sie uns jetzt bitte etwas über Ihre persönlichen Erfahrungen mit diesem Thema.','Recite nam sada nešto o svojim ličnim iskustvima u vezi sa ovom temom.'],
 ['Wie ist die Situation in Ihrem Heimatland? Berichten Sie bitte darüber und nennen Sie ein Beispiel.','Kakva je situacija u vašoj zemlji? Opišite je i navedite primer.'],
 ['Welche Vor- und Nachteile gibt es? Nennen Sie bitte auch Ihre eigene Meinung.','Koje su prednosti i nedostaci? Navedite i svoje mišljenje.'],
 ['Kommen Sie nun bitte zum Schluss Ihrer Präsentation und bedanken Sie sich bei Ihren Zuhörern.','Završite sada prezentaciju i zahvalite se slušaocima.']
];
const v9Phrases=[
 [
  [
   "Heute möchte ich über das Thema „…“ sprechen.",
   "Danas želim da govorim o temi „…“."
  ],
  [
   "Meine Präsentation besteht aus fünf Teilen.",
   "Moja prezentacija se sastoji iz pet delova."
  ],
  [
   "Zuerst spreche ich über meine persönlichen Erfahrungen.",
   "Najpre govorim o svojim ličnim iskustvima."
  ],
  [
   "Danach berichte ich über die Situation in meinem Heimatland.",
   "Zatim govorim o situaciji u svojoj domovini."
  ],
  [
   "Anschließend nenne ich einige Vor- und Nachteile.",
   "Nakon toga navodim nekoliko prednosti i nedostataka."
  ],
  [
   "Zum Schluss sage ich meine eigene Meinung.",
   "Na kraju iznosim svoje mišljenje."
  ],
  [
   "Guten Tag, ich begrüße Sie herzlich zu meiner Präsentation.",
   "Dobar dan, srdačno vas pozdravljam na svojoj prezentaciji."
  ],
  [
   "Das Thema meiner Präsentation lautet: …",
   "Tema moje prezentacije glasi: …"
  ],
  [
   "Ich habe dieses Thema gewählt, weil …",
   "Izabrao/la sam ovu temu zato što …"
  ],
  [
   "Dieses Thema ist heutzutage sehr wichtig.",
   "Ova tema je danas veoma važna."
  ],
  [
   "Dann berichte ich über die Situation in meinem Heimatland.",
   "Zatim ću govoriti o situaciji u svojoj zemlji."
  ],
  [
   "Danach nenne ich einige Vor- und Nachteile.",
   "Nakon toga ću navesti neke prednosti i nedostatke."
  ],
  [
   "Anschließend sage ich meine eigene Meinung.",
   "Potom ću izneti svoje mišljenje."
  ],
  [
   "Zum Schluss fasse ich das Wichtigste zusammen.",
   "Na kraju ću sažeti ono najvažnije."
  ],
  [
   "Ich beginne mit meinen persönlichen Erfahrungen.",
   "Počeću sa svojim ličnim iskustvima."
  ]
 ],
 [
  [
   "Was meine persönlichen Erfahrungen betrifft, …",
   "Što se tiče mojih ličnih iskustava, …"
  ],
  [
   "Aus eigener Erfahrung kann ich sagen, dass …",
   "Iz ličnog iskustva mogu reći da …"
  ],
  [
   "Ich persönlich habe die Erfahrung gemacht, dass …",
   "Lično sam stekao/stekla iskustvo da …"
  ],
  [
   "Als ich jünger war, …",
   "Kada sam bio mlađi / bila mlađa, …"
  ],
  [
   "Früher habe ich oft …",
   "Ranije sam često …"
  ],
  [
   "In meinem Alltag …",
   "U svom svakodnevnom životu …"
  ],
  [
   "Ich habe damit noch keine Erfahrungen gemacht.",
   "Još nisam imao/imala iskustva s tim."
  ],
  [
   "Aber ich kenne viele Menschen, die …",
   "Ali poznajem mnogo ljudi koji …"
  ],
  [
   "Jetzt möchte ich über meine persönlichen Erfahrungen sprechen.",
   "Sada želim da govorim o svojim ličnim iskustvima."
  ],
  [
   "Ich erinnere mich daran, dass …",
   "Sećam se da …"
  ],
  [
   "In meiner Familie ist es so, dass …",
   "U mojoj porodici je tako da …"
  ],
  [
   "Ein gutes Beispiel aus meinem Leben ist …",
   "Dobar primer iz mog života je …"
  ],
  [
   "Früher habe ich oft …, aber heute …",
   "Ranije sam često …, ali danas …"
  ],
  [
   "Ich habe damit gute / schlechte Erfahrungen gemacht.",
   "Imao/la sam dobra / loša iskustva sa tim."
  ],
  [
   "Ich selbst habe noch keine Erfahrung damit, aber …",
   "Lično još nemam iskustva sa tim, ali …"
  ],
  [
   "Einmal habe ich erlebt, dass …",
   "Jednom sam doživeo/la da …"
  ],
  [
   "In meinem Alltag spielt das eine wichtige Rolle.",
   "To igra važnu ulogu u mom svakodnevnom životu."
  ],
  [
   "Meine Freunde haben ähnliche Erfahrungen gemacht.",
   "Moji prijatelji su imali slična iskustva."
  ],
  [
   "Dadurch habe ich gelernt, dass …",
   "Tako sam naučio/la da …"
  ],
  [
   "Deshalb denke ich, dass …",
   "Zato mislim da …"
  ]
 ],
 [
  [
   "Jetzt möchte ich über die Situation in meinem Heimatland sprechen.",
   "Sada želim da govorim o situaciji u svojoj domovini."
  ],
  [
   "In meinem Heimatland ist es üblich, dass …",
   "U mojoj domovini je uobičajeno da …"
  ],
  [
   "Bei uns ist es so, dass …",
   "Kod nas je tako da …"
  ],
  [
   "Viele Menschen in meinem Heimatland …",
   "Mnogi ljudi u mojoj domovini …"
  ],
  [
   "Besonders junge Menschen …",
   "Posebno mladi ljudi …"
  ],
  [
   "In den letzten Jahren hat sich vieles verändert.",
   "Poslednjih godina mnogo toga se promenilo."
  ],
  [
   "Ein gutes Beispiel dafür ist …",
   "Dobar primer za to je …"
  ],
  [
   "Im Vergleich zu Deutschland …",
   "U poređenju sa Nemačkom …"
  ],
  [
   "Nun komme ich zur Situation in meinem Heimatland.",
   "Sada prelazim na situaciju u svojoj zemlji."
  ],
  [
   "Bei uns ist es oft so, dass …",
   "Kod nas je često tako da …"
  ],
  [
   "Besonders in großen Städten …",
   "Naročito u velikim gradovima …"
  ],
  [
   "Auf dem Land ist die Situation etwas anders.",
   "Na selu je situacija malo drugačija."
  ],
  [
   "Im Vergleich zu früher …",
   "U poređenju sa ranijim vremenima …"
  ],
  [
   "Zum Beispiel kenne ich viele Menschen, die …",
   "Na primer, poznajem mnogo ljudi koji …"
  ],
  [
   "Das hängt auch davon ab, wo man lebt.",
   "To zavisi i od toga gde neko živi."
  ],
  [
   "In meiner Stadt kann man oft beobachten, dass …",
   "U mom gradu često se može primetiti da …"
  ],
  [
   "Viele Familien legen großen Wert darauf, dass …",
   "Mnoge porodice smatraju veoma važnim da …"
  ],
  [
   "Nicht alle Menschen haben die gleiche Meinung dazu.",
   "Nemaju svi ljudi isto mišljenje o tome."
  ],
  [
   "Ein typisches Beispiel dafür ist …",
   "Tipičan primer za to je …"
  ]
 ],
 [
  [
   "Dieses Thema hat sowohl Vorteile als auch Nachteile.",
   "Ova tema ima kako prednosti tako i nedostatke."
  ],
  [
   "Ein großer Vorteil ist, dass …",
   "Velika prednost je to što …"
  ],
  [
   "Ein weiterer Vorteil ist, dass …",
   "Još jedna prednost je to što …"
  ],
  [
   "Positiv finde ich, dass …",
   "Pozitivnim smatram to što …"
  ],
  [
   "Auf der anderen Seite gibt es auch Nachteile.",
   "S druge strane postoje i nedostaci."
  ],
  [
   "Ein großer Nachteil ist, dass …",
   "Veliki nedostatak je to što …"
  ],
  [
   "Ein weiterer Nachteil ist, dass …",
   "Još jedan nedostatak je to što …"
  ],
  [
   "Einerseits …, andererseits …",
   "S jedne strane …, s druge strane …"
  ],
  [
   "Meiner Meinung nach …",
   "Po mom mišljenju …"
  ],
  [
   "Ich bin der Meinung, dass …",
   "Mišljenja sam da …"
  ],
  [
   "Ich persönlich finde, dass …",
   "Lično smatram da …"
  ],
  [
   "Ich denke, dass …",
   "Mislim da …"
  ],
  [
   "Ich bin davon überzeugt, dass …",
   "Uveren/uverena sam da …"
  ],
  [
   "Für mich ist es wichtig, dass …",
   "Za mene je važno da …"
  ],
  [
   "Ich bin dafür, weil …",
   "Ja sam za, zato što …"
  ],
  [
   "Ich bin dagegen, weil …",
   "Ja sam protiv, zato što …"
  ],
  [
   "Jetzt möchte ich die Vor- und Nachteile nennen.",
   "Sada želim da navedem prednosti i nedostatke."
  ],
  [
   "Ein weiterer Vorteil besteht darin, dass …",
   "Još jedna prednost se sastoji u tome što …"
  ],
  [
   "Auf der einen Seite …, auf der anderen Seite …",
   "S jedne strane …, s druge strane …"
  ],
  [
   "Ein Nachteil ist jedoch, dass …",
   "Međutim, jedan nedostatak je to što …"
  ],
  [
   "Ein weiteres Problem ist, dass …",
   "Još jedan problem je to što …"
  ],
  [
   "Ein Beispiel dafür ist …",
   "Primer za to je …"
  ],
  [
   "Ich bin der Ansicht, dass …",
   "Mišljenja sam da …"
  ],
  [
   "Obwohl …, denke ich, dass …",
   "Iako …, mislim da …"
  ],
  [
   "Deshalb würde ich empfehlen, dass …",
   "Zato bih preporučio/la da …"
  ],
  [
   "Ich halte es für sinnvoll, …",
   "Smatram da ima smisla …"
  ],
  [
   "Für mich überwiegen die Vorteile / Nachteile.",
   "Za mene prednosti / nedostaci preovlađuju."
  ],
  [
   "Man sollte darauf achten, dass …",
   "Treba voditi računa o tome da …"
  ]
 ],
 [
  [
   "Zum Schluss möchte ich sagen, dass …",
   "Na kraju želim da kažem da …"
  ],
  [
   "Zusammenfassend kann man sagen, dass …",
   "Ukratko se može reći da …"
  ],
  [
   "Damit bin ich am Ende meiner Präsentation.",
   "Time sam došao/došla do kraja svoje prezentacije."
  ],
  [
   "Ich hoffe, dass Ihnen meine Präsentation gefallen hat.",
   "Nadam se da vam se moja prezentacija dopala."
  ],
  [
   "Vielen Dank für Ihre Aufmerksamkeit.",
   "Hvala vam na pažnji."
  ],
  [
   "Wenn Sie Fragen haben, beantworte ich sie gerne.",
   "Ako imate pitanja, rado ću odgovoriti na njih."
  ],
  [
   "Damit komme ich zum Schluss meiner Präsentation.",
   "Time dolazim do kraja svoje prezentacije."
  ],
  [
   "Zum Schluss möchte ich betonen, dass …",
   "Na kraju želim da naglasim da …"
  ],
  [
   "Das war meine Präsentation zu diesem Thema.",
   "To je bila moja prezentacija o ovoj temi."
  ],
  [
   "Jetzt bin ich am Ende meiner Präsentation und bedanke mich herzlich fürs Zuhören.",
   "Sada sam na kraju svoje prezentacije i srdačno vam zahvaljujem što ste slušali."
  ],
  [
   "Mein Vortrag ist jetzt zu Ende und ich bedanke mich fürs Zuhören.",
   "Moje izlaganje je sada završeno i zahvaljujem vam što ste slušali."
  ],
  [
   "Jetzt bin ich am Ende meines Vortrags und ich bedanke mich für Ihre Aufmerksamkeit.",
   "Sada sam na kraju svog izlaganja i zahvaljujem vam na pažnji."
  ],
  [
   "Herzlichen Dank für Ihre Aufmerksamkeit.",
   "Srdačno vam zahvaljujem na pažnji."
  ],
  [
   "Vielen Dank fürs Zuhören.",
   "Hvala vam što ste slušali."
  ],
  [
   "Ich hoffe, dass meine Präsentation interessant für Sie war.",
   "Nadam se da vam je moja prezentacija bila zanimljiva."
  ],
  [
   "Ich bedanke mich bei Ihnen und freue mich auf Ihre Fragen.",
   "Zahvaljujem vam i radujem se vašim pitanjima."
  ]
 ]
];
const v10Examples=[
 [
  [
   [
    "Guten Tag! Heute möchte ich über das Thema „Brauchen Kinder Mobiltelefone?“ sprechen.",
    "Dobar dan! Danas želim da govorim o temi „Da li su deci potrebni mobilni telefoni?“."
   ],
   [
    "Zuerst berichte ich von meinen persönlichen Erfahrungen.",
    "Prvo ću govoriti o svojim ličnim iskustvima."
   ],
   [
    "Dann beschreibe ich die Situation in meinem Heimatland.",
    "Zatim ću opisati situaciju u svojoj zemlji."
   ],
   [
    "Danach nenne ich Vor- und Nachteile und sage meine Meinung.",
    "Nakon toga ću navesti prednosti i nedostatke i izneti svoje mišljenje."
   ],
   [
    "Zum Schluss fasse ich das Wichtigste zusammen.",
    "Na kraju ću sažeti ono najvažnije."
   ]
  ],
  [
   [
    "Ich habe mein erstes Handy mit zwölf Jahren bekommen.",
    "Prvi mobilni telefon dobio/la sam sa dvanaest godina."
   ],
   [
    "Damit konnte ich meine Eltern anrufen.",
    "Pomoću njega mogao/la sam da pozovem roditelje."
   ],
   [
    "Meine Eltern haben mir aber erlaubt, es nur zu bestimmten Zeiten zu benutzen.",
    "Međutim, roditelji su mi dozvoljavali da ga koristim samo u određeno vreme."
   ]
  ],
  [
   [
    "In meinem Heimatland haben viele Kinder schon in der Grundschule ein Handy.",
    "U mojoj zemlji mnoga deca već u osnovnoj školi imaju mobilni telefon."
   ],
   [
    "Manche benutzen es auch zum Lernen.",
    "Neka ga koriste i za učenje."
   ],
   [
    "Viele Eltern möchten ihre Kinder jederzeit erreichen können.",
    "Mnogi roditelji žele da mogu u svakom trenutku da stupe u kontakt sa svojom decom."
   ]
  ],
  [
   [
    "Ein Vorteil ist, dass Eltern ihre Kinder erreichen können.",
    "Jedna prednost je to što roditelji mogu da stupe u kontakt sa svojom decom."
   ],
   [
    "Ein Nachteil ist, dass Kinder zu viel Zeit am Handy verbringen.",
    "Jedan nedostatak je to što deca provode previše vremena na telefonu."
   ],
   [
    "Ich finde, Eltern sollten klare Regeln festlegen.",
    "Smatram da roditelji treba da postave jasna pravila."
   ]
  ],
  [
   [
    "Zusammenfassend finde ich, dass Handys nützlich sein können.",
    "Ukratko, smatram da mobilni telefoni mogu biti korisni."
   ],
   [
    "Vielen Dank für Ihre Aufmerksamkeit.",
    "Hvala vam na pažnji."
   ]
  ]
 ],
 [
  [
   [
    "Guten Tag! Heute möchte ich über das Thema „Sehen Kinder zu viel fern?“ sprechen.",
    "Dobar dan! Danas želim da govorim o temi „Da li deca previše gledaju televiziju?“."
   ],
   [
    "Zuerst erzähle ich von meinen persönlichen Erfahrungen.",
    "Prvo ću govoriti o svojim ličnim iskustvima."
   ],
   [
    "Dann berichte ich über die Situation in meinem Heimatland.",
    "Zatim ću govoriti o situaciji u svojoj zemlji."
   ],
   [
    "Danach nenne ich Vor- und Nachteile und sage meine Meinung.",
    "Nakon toga ću navesti prednosti i nedostatke i izneti svoje mišljenje."
   ],
   [
    "Zum Schluss fasse ich meine Präsentation kurz zusammen.",
    "Na kraju ću ukratko sažeti svoju prezentaciju."
   ]
  ],
  [
   [
    "Als Kind habe ich oft Zeichentrickfilme gesehen.",
    "Kao dete često sam gledao/la crtane filmove."
   ],
   [
    "Am Wochenende durfte ich etwas länger fernsehen.",
    "Vikendom mi je bilo dozvoljeno da malo duže gledam televiziju."
   ],
   [
    "Meine Eltern wollten aber, dass ich auch draußen spiele.",
    "Međutim, moji roditelji su želeli da se igram i napolju."
   ]
  ],
  [
   [
    "In meinem Heimatland sehen viele Kinder nach der Schule fern.",
    "U mojoj zemlji mnoga deca gledaju televiziju posle škole."
   ],
   [
    "Manche Familien haben feste Regeln.",
    "Neke porodice imaju utvrđena pravila."
   ],
   [
    "Andere Kinder dürfen selbst entscheiden, wie lange sie fernsehen.",
    "Druga deca mogu sama da odluče koliko dugo će gledati televiziju."
   ]
  ],
  [
   [
    "Kinder können beim Fernsehen etwas lernen.",
    "Deca mogu nešto da nauče gledajući televiziju."
   ],
   [
    "Aber zu viel Fernsehen lässt wenig Zeit für Bewegung.",
    "Ali previše gledanja televizije ostavlja malo vremena za kretanje."
   ],
   [
    "Meiner Meinung nach sollten Kinder auch draußen spielen.",
    "Po mom mišljenju, deca treba da se igraju i napolju."
   ]
  ],
  [
   [
    "Zusammenfassend denke ich, dass Fernsehen in Maßen sinnvoll ist.",
    "Ukratko, mislim da gledanje televizije u umerenoj meri ima smisla."
   ],
   [
    "Vielen Dank für Ihre Aufmerksamkeit.",
    "Hvala vam na pažnji."
   ]
  ]
 ]
];
const v9Planning=[["Wann hast du Zeit?","Kada imaš vremena?"],["Wie wäre es mit …?","Kako bi bilo da …?"],["Was hältst du davon, wenn wir …?","Šta misliš o tome da …?"],["Wir könnten …, weil …","Mogli bismo …, zato što …"],["Ich schlage vor, dass wir …","Predlažem da …"],["Das ist eine gute Idee.","To je dobra ideja."],["Leider passt mir das nicht.","Nažalost, to mi ne odgovara."],["Könnten wir stattdessen …?","Da li bismo umesto toga mogli …?"],["Wer kümmert sich darum?","Ko će se pobrinuti za to?"],["Was sollen wir mitbringen?","Šta treba da ponesemo?"],["Einverstanden! Dann machen wir es so.","Dogovoreno! Onda ćemo tako uraditi."],["Also, wir haben uns darauf geeinigt, dass …","Dakle, dogovorili smo se da …"]];
const v9Questions=[["Vielen Dank für Ihre Frage.","Hvala vam na pitanju."],["Das ist eine interessante Frage.","To je zanimljivo pitanje."],["Meiner Meinung nach …","Po mom mišljenju …"],["Ich denke, dass …, weil …","Mislim da …, zato što …"],["Ein konkretes Beispiel dafür ist …","Konkretan primer za to je …"],["Das hängt davon ab, ob …","To zavisi od toga da li …"],["Ich habe damit die Erfahrung gemacht, dass …","Moje iskustvo s tim pokazuje da …"],["Könnten Sie die Frage bitte wiederholen?","Možete li, molim vas, ponoviti pitanje?"],["Wenn ich Sie richtig verstanden habe, …","Ako sam vas dobro razumeo/la, …"],["Deine Präsentation hat mir gut gefallen, weil …","Tvoja prezentacija mi se dopala zato što …"],["Besonders interessant fand ich, dass …","Posebno mi je bilo zanimljivo to što …"],["Für mich war neu, dass …","Za mene je bilo novo to što …"],["Ich sehe das etwas anders, weil …","Ja to vidim malo drugačije, zato što …"],["Ich hätte noch eine Frage zu deinem Thema: …","Imam još jedno pitanje u vezi sa tvojom temom: …"],["Was denkst du über …?","Šta misliš o …?"],["Wie ist das in deinem Heimatland?","Kako je to u tvojoj domovini?"]];
function v9Dialog(title){const d=$('dialog');if(!d||d.open)return null;const wrap=v5El('div','v9-modal'),head=v5El('header','v9-modal-head'),h=v5El('h2','',title),close=v5Btn('×',()=>d.close(),'v9-close');close.setAttribute('aria-label','Zatvori prozor');head.append(h,close);const body=v5El('div','v9-modal-body');wrap.append(head,body);d.replaceChildren(wrap);d.showModal();return body}
function v9PhraseDialog(title,lines,example=false){const body=v9Dialog(title);if(!body)return;body.append(v5El('p','v9-empty',example?'Primer izlaganja na nivou B1 · '+(oralTheme()?.title||''):'Izaberi rečenicu koja ti odgovara i dopuni je svojim rečima. Srpski prevod je ispod svake rečenice.'));for(const [i,line] of lines.entries()){const [de,sr]=Array.isArray(line)?line:[line,''];const el=v5El('div','v9-phrase'),copy=v5El('div','v10-phrase-copy'),original=v5El('div','v10-phrase-de',de);original.lang='de';copy.append(original);if(sr){const translation=v5El('div','v10-phrase-sr',sr);translation.lang='sr-Latn';copy.append(translation)}el.append(v5El('span','v9-number',String(i+1)),copy);body.append(el)}}
function v9Corrections(parts){const o=oralState(),body=v9Dialog('Ispravke');if(!body)return;let n=0;for(const part of parts){const h=o.history[part];for(let i=1;i<h.length;i++){const t=h[i],prev=h[i-1];if(t.role!=='teacher'||!t.correction||prev.role!=='student')continue;n++;const card=v5El('section','v9-section');card.append(v5El('h3','','Teil '+(part+1)+(t.slide?' · Folie '+t.slide:'')),v5El('p','v9-wrong',prev.text),v5El('p','v9-right',t.correction));body.append(card)}}if(!n)body.append(v5El('p','v9-empty','Još nema zabeleženih jezičkih ispravki. Manje greške biće analizirane na kraju ispita.'))}
const v9Style=document.createElement('style');v9Style.textContent=`
#shell .dm-v5 .v5-assist{display:grid!important;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:4px!important;flex-wrap:nowrap!important;width:100%;flex:none}
#shell .dm-v5 .v5-assist .v5-chip{width:100%;min-width:0;min-height:32px;border-radius:8px!important;background:linear-gradient(145deg,#357dc0,#205b9e)!important;color:#fff!important;border:1px solid #215d9e!important;padding:5px 2px!important;font-size:clamp(9px,2.7vw,13px)!important;line-height:1.12;white-space:normal!important;text-align:center;overflow-wrap:normal}
#shell .dm-v5 .v5-assist .v5-chip:active{background:#174778!important}
#shell .dm-v5 .v5-card-tools .v5-chip{color:#215a97;background:#e6f1ff}
#dialog:has(.v9-modal){padding:0!important;width:min(94vw,600px)!important;max-width:94vw!important;max-height:85dvh!important;overflow:hidden!important;border-radius:20px!important}
#dialog .v9-modal{display:flex;flex-direction:column;max-height:82dvh;min-height:0;background:white;color:#1d324b}
#dialog .v9-modal-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 16px;background:#fff;border-bottom:1px solid #e0e7ee;flex:none}
#dialog .v9-modal-head h2{margin:0!important;padding:0!important;font-size:clamp(17px,5vw,24px);line-height:1.15;color:#a91f39}
#dialog .v9-close{width:38px;height:38px;flex:none;border:0;background:#bc203b;color:#fff;border-radius:11px;font-size:28px;line-height:1;cursor:pointer;font-weight:700}
#dialog .v9-modal-body{overflow:auto;overscroll-behavior:contain;padding:12px 14px 18px;display:flex;flex-direction:column;gap:9px;min-height:0}
#dialog .v9-copy{white-space:pre-wrap;line-height:1.5;font-size:clamp(14px,4vw,18px);margin:0;color:#182f48}
#dialog .v9-topic{background:#e9f2ff;color:#1b518e;border:1px solid #d2e4fc;border-radius:10px;padding:10px;font-weight:800}
#dialog .v9-section{border:1px solid #dce5ef;border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:7px}
#dialog .v9-section h3{font-size:14px;color:#a91f39;margin:0 0 3px}
#dialog .v9-translation{font-size:13px;line-height:1.4;background:#f3f7fc;color:#4b6077;padding:8px;border-radius:8px;margin:0}
#dialog .v9-empty{color:#60748b;font-size:13px;line-height:1.4;margin:0}
#dialog .v9-phrase{display:flex;gap:9px;align-items:flex-start;padding:9px;background:#edf5ff;border-radius:9px;color:#194b80;font-size:14px;line-height:1.35}
#dialog .v10-phrase-copy{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}#dialog .v10-phrase-de{font-size:clamp(14px,4vw,17px);font-weight:650;line-height:1.4;color:#194b80}#dialog .v10-phrase-sr{font-size:clamp(10px,2.8vw,12px);line-height:1.35;color:#566b83;font-weight:400}#dialog .v9-number{flex:none;color:#fff;background:#2866aa;border-radius:6px;min-width:24px;text-align:center;font-weight:800}
#dialog .v9-wrong,#dialog .v9-right{padding:8px;margin:0;border-radius:8px;line-height:1.4}
#dialog .v9-wrong{background:#ffeff0;color:#a82639}#dialog .v9-right{background:#e8f8ec;color:#147446}
`;document.head.append(v9Style);


/* V12: B1 speaking result, responsive and honest about pronunciation. */
const dmFinalStyle=document.createElement('style');
dmFinalStyle.textContent="#shell .oral-finished{overflow-y:auto!important;min-height:0;gap:10px!important;padding-bottom:14px!important}\n#shell .dm-final-hero{border-radius:20px;padding:18px 14px;text-align:center;background:linear-gradient(145deg,#102f55,#215f9e);color:white;flex:none;box-shadow:0 5px 18px #13345c25}\n#shell .dm-final-hero h1{font-size:clamp(20px,5vw,29px);margin:7px 0 12px;color:white}\n#shell .dm-brand{font-size:11px;font-weight:800;letter-spacing:1.4px;color:#e2edff}\n#shell .dm-ring{width:138px;height:138px;border-radius:50%;margin:0 auto 10px;display:grid;place-items:center;background:conic-gradient(var(--accent) var(--fill),#ffffff26 0)}\n#shell .dm-ring-inner{width:120px;height:120px;background:#142f50;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center}\n#shell .dm-ring strong{font-size:47px;line-height:1;color:var(--accent);font-variant-numeric:tabular-nums}\n#shell .dm-ring small{color:#e0edff;font-size:14px}\n#shell .dm-final-status{font-size:17px;font-weight:850;margin:7px 0;color:var(--accent)}\n#shell .dm-final-caption{font-size:12px;line-height:1.45;color:#e0edff;margin:4px 0}\n#shell .dm-final-panel{background:white;border:1px solid #dbe4ee;border-radius:16px;padding:13px;flex:none;color:#203b58}\n#shell .dm-final-panel h2{font-size:17px;margin:0 0 12px;color:#16395e}\n#shell .dm-final-part{display:grid;grid-template-columns:1fr auto;gap:5px 10px;align-items:center;padding:9px 0;border-bottom:1px solid #e6edf4}\n#shell .dm-final-part b{font-size:13px}#shell .dm-final-part strong{font-size:15px;font-variant-numeric:tabular-nums}\n#shell .dm-final-track{grid-column:1/-1;background:#e6edf4;height:5px;border-radius:9px;overflow:hidden}\n#shell .dm-final-track i{display:block;height:100%;border-radius:9px}\n#shell .dm-final-note{font-size:12px;line-height:1.5;color:#526a83;margin:9px 0}\n#shell .dm-final-input{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;font-size:12px;font-weight:700}\n#shell .dm-final-input input{width:76px;padding:8px;border:1px solid #b9ccdf;border-radius:9px;font-size:16px}\n#shell .dm-final-retry{width:100%;border:0;border-radius:10px;background:#225c9a;color:white;font-weight:750;padding:11px;margin-top:8px;cursor:pointer}\n#shell .dm-final-retry:disabled{opacity:.6}\n#shell .dm-focus-row{padding:8px 0;border-bottom:1px solid #e6edf4;font-size:13px;line-height:1.45}\n#shell .dm-focus-row b{display:block;color:#a9213b;margin-bottom:3px}\n#shell .oral-final-card{border-radius:14px!important;flex:none}\n#shell .oral-final-card summary{padding:10px!important;font-size:14px!important;line-height:1.4}\n#shell .oral-final-card .oral-review>p{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}\n#shell .oral-final-card .wr-issue-wrong{background:#ffedf0;color:#ae203c;padding:9px;border-radius:8px}\n#shell .oral-final-card .wr-issue-right{background:#e6f8ee;color:#107047;padding:9px;border-radius:8px}\n#shell .dm-correction-listen{border:1px solid #c2d8ec;border-radius:8px;background:#eef6ff;color:#1b5991;font-weight:700;padding:7px 10px;margin:4px 0;cursor:pointer}";document.head.append(dmFinalStyle);
function dmFinalResult(){
 const o=oralState(),m=$('main'),hero=m.querySelector('.sp-hero');if(!hero)return;
 const scores=[0,1,2].map(i=>o.reviews[i]?.score),all=scores.every((v,i)=>Number.isFinite(v)&&v>=0&&v<=limits[i]),sum=scores.reduce((a,v,i)=>a+(Number.isFinite(v)&&v>=0&&v<=limits[i]?v:0),0);
 const hasPron=Number.isInteger(o.dmPronunciation)&&o.dmPronunciation>=0&&o.dmPronunciation<=16;
 const show=all?(hasPron?Math.round((sum+o.dmPronunciation)*10)/10:Math.floor(sum/84*100)):null;
 const pass=show!==null&&show>=60,accent=show===null?'#f5cd79':pass?'#5be5a0':'#ff879a';
 hero.className='dm-final-hero';
 hero.style.setProperty('--accent',accent);hero.style.setProperty('--fill',(show??0)+'%');
 hero.innerHTML='<div class="dm-brand">DE-MAX TUTIN · B1</div><h1>Sprechen · Rezultat</h1><div class="dm-ring"><div class="dm-ring-inner"><strong>'+(show===null?'—':show)+'</strong><small>/ 100 bodova</small></div></div><div class="dm-final-status">'+(show===null?'Rezultat još nije potpun':pass?'✓ POLOŽENO':'✕ NIJE POLOŽENO')+'</div><p class="dm-final-caption">'+(show===null?'Nedostaje AI ocena jednog ili više delova.':hasPron?'Probni rezultat · uključena ocena izgovora nastavnika':'Orijentaciona AI procena · bez ocene izgovora')+'</p><p class="dm-final-caption">Prag za prolaz: 60 / 100</p>';
 const panel=document.createElement('section');panel.className='dm-final-panel';
 const row=(name,v,max)=>{const ok=Number.isFinite(v)&&v>=0&&v<=max;const color=ok?(v/max>=.6?'#16834e':'#c52d45'):'#76889a';return '<div class="dm-final-part"><b>'+name+'</b><strong style="color:'+color+'">'+(ok?v:'—')+' / '+max+'</strong><div class="dm-final-track"><i style="background:'+color+';width:'+(ok?v/max*100:0)+'%"></i></div></div>'};
 panel.innerHTML='<h2>Bodovi po delovima</h2>'+row('Teil 1 · Zajedničko planiranje',scores[0],28)+row('Teil 2 · Prezentacija',scores[1],40)+row('Teil 3 · Pitanja o temi',scores[2],16)+row('Izgovor · Aussprache',hasPron?o.dmPronunciation:null,16)+'<p class="dm-final-note">'+(all?'Jezički deo: '+sum+' / 84. '+(!hasPron?'Procena od 100 izračunata je proporcionalno iz 84 boda, zaokružena naniže; ne uključuje izgovor.':'Konačna probna ocena je zbir sva četiri kriterijuma.'):'Dostupni bodovi: '+sum+' · nedostajuća ocena nije nula.')+' Teil 3 je prilagođena vežba. Ovo nije zvanična ispitna ocena.</p>';
 const label=document.createElement('label');label.className='dm-final-input';label.textContent='Ocena izgovora nastavnika (0–16)';
 const input=document.createElement('input');input.type='number';input.min='0';input.max='16';input.step='1';input.placeholder='—';input.value=hasPron?o.dmPronunciation:'';input.setAttribute('aria-label','Bodovi za izgovor od 0 do 16');input.onchange=()=>{const n=Number(input.value);if(input.value===''||Number.isInteger(n)&&n>=0&&n<=16){o.dmPronunciation=input.value===''?null:n;renderSpeaking()}else input.reportValidity()};label.append(input);panel.append(label);
 if(!all){const b=document.createElement('button');b.type='button';b.className='dm-final-retry';b.disabled=!!o.dmFinalRetry;b.textContent=o.dmFinalRetry?'AI analiza u toku…':'Ponovi analizu nedostajućih delova';b.onclick=async()=>{if(o.dmFinalRetry)return;const p=P;o.dmFinalRetry=true;renderSpeaking();try{await Promise.allSettled([0,1,2].filter(i=>!Number.isFinite(o.reviews[i]?.score)).map(async i=>{if(!o.history[i].some(x=>x.role==='student'&&clean(x.text))){o.reviews[i]={score:0,summary:'Nema zabeleženog odgovora.',corrections:[]};return}const r=await oralRequest('review',i);if(r?.review&&(Number.isFinite(r.review.score)||!o.reviews[i]))o.reviews[i]=r.review}))}finally{o.dmFinalRetry=false;if(P===p&&P.phase==='done')renderSpeaking()}};panel.append(b)}
 hero.after(panel);
 const focus=document.createElement('section');focus.className='dm-final-panel';focus.innerHTML='<h2>Šta treba da popraviš?</h2><p class="dm-final-note">Otvori analizu svakog dela za konkretne greške, ispravke i objašnjenja. Crveno je tvoj zabeleženi odgovor, zeleno ispravka.</p>';
 const tips=['Obradi sve tačke, predlaži rešenja, postavljaj pitanja i dogovori konačan plan.','Obradi svih pet folija, navedi primere, prednosti i mane i svoje mišljenje. Koristi weil, dass i deshalb.','Odgovori punim rečenicama, obrazloži mišljenje i postavi smisleno pitanje.'];
 const order=[0,1,2].sort((a,b)=>(Number.isFinite(scores[a])?scores[a]/limits[a]:2)-(Number.isFinite(scores[b])?scores[b]/limits[b]:2));
 for(const i of order){const r=o.reviews[i],c=r?.corrections?.find(x=>x.original&&x.corrected),div=document.createElement('div');div.className='dm-focus-row';const heading=document.createElement('b');heading.textContent='Teil '+(i+1)+(Number.isFinite(scores[i])?' · '+scores[i]+'/'+limits[i]:' · analiza nedostaje');div.append(heading);if(c){const wrong=document.createElement('div');wrong.style.color='#aa2038';wrong.textContent='Tvoj odgovor: '+c.original;const right=document.createElement('div');right.style.color='#14754a';right.textContent='Ispravno: '+c.corrected;div.append(wrong,right);if(c.explanation){const why=document.createElement('div');why.textContent=c.explanation;div.append(why)}}else{const tip=document.createElement('div');tip.textContent='Smernica za vežbu: '+tips[i];div.append(tip)}focus.append(div)}
 panel.after(focus);
 m.querySelectorAll('.oral-final-card').forEach((card,i)=>{card.open=i===order[0];const summary=card.querySelector('summary');if(summary)summary.textContent='Teil '+(i+1)+' · '+speakingPartTitle(i)+' · '+(Number.isFinite(scores[i])?scores[i]:'—')+'/'+limits[i];const corrections=o.reviews[i]?.corrections||[];card.querySelectorAll('.oral-correction').forEach((el,j)=>{const c=corrections[j];if(!c?.corrected)return;const b=document.createElement('button');b.type='button';b.className='dm-correction-listen';b.textContent='🔊 Poslušaj ispravnu rečenicu';b.onclick=()=>oralSpeak(c.corrected);el.append(b)})});
}


/* V47: separate equally sized start and test-library actions in standalone oral mode. */
const oralSplitStyle=document.createElement('style');
oralSplitStyle.textContent=`
#shell #footer.oral-split-footer{display:flex!important;align-items:center;gap:6px!important;flex-wrap:nowrap!important}
#shell #footer.oral-split-footer .oral-split-actions{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;flex:1 1 0;min-width:0}
#shell #footer.oral-split-footer .oral-split-actions .btn{width:100%;max-width:none;min-width:0;min-height:36px;height:100%;margin:0;padding:6px 4px;font-size:clamp(10px,2.7vw,14px);white-space:normal;font-weight:850;position:relative;overflow:hidden}
#shell #footer.oral-split-footer .oral-tests-button{color:#fff!important;background:linear-gradient(145deg,#a98ae6,#7951bd)!important;border:1px solid #7951bd!important;box-shadow:0 2px 0 #65409f,0 3px 8px #7951bd30!important;border-radius:8px}
#shell #footer.oral-split-footer .oral-exercises-button{color:#fff!important;background:linear-gradient(145deg,#22aa65,#168044)!important;border:1px solid #168044!important;box-shadow:0 2px 0 #106737,0 3px 8px #16804430!important;border-radius:8px}
#shell #footer.oral-split-footer .oral-exercises-button:active{transform:scale(.96);filter:brightness(1.12)}
#shell #footer.oral-split-footer .oral-tests-button:active{transform:scale(.96);filter:brightness(1.12)}
#shell #footer.oral-split-footer .oral-tests-button:focus-visible{outline:2px solid #7650b5;outline-offset:2px}
#shell #footer.oral-split-footer .sp-font{flex:0 0 30px!important;min-width:0}
`;
document.head.append(oralSplitStyle);
const oralSplitRender=renderSpeaking;
renderSpeaking=function(){
 const out=oralSplitRender(),f=$('footer');
 f.classList.remove('oral-split-footer');
 if(!directMode||!P.active||!['intro','prep','ready'].includes(P.phase))return out;
 const start=f.querySelector('.btn.next');
 if(!start)return out;
 const oldBack=f.querySelector('.btn.back');
 if(oldBack)oldBack.remove();
 const group=document.createElement('div');group.className='oral-split-actions';
 start.before(group);group.append(start);
 const list=document.createElement('button');list.type='button';list.className='btn oral-tests-button';list.textContent='Testovi';list.setAttribute('aria-label','Nazad na izbor usmenih testova');
 list.onclick=()=>{if(list.disabled)return;list.disabled=true;window.DemaxMotion?.sound('back');window.DemaxMotion?.local(list);setTimeout(()=>leaveSpeaking(),window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:260)};
 group.prepend(list);
 if(P.phase==='intro'){start.textContent='Vežbe';start.classList.add('oral-exercises-button');start.setAttribute('aria-label','Pokreni vežbe i pripremu za usmeni ispit');}
 f.classList.add('oral-split-footer');
 return out;
};

if(directMode)directStart();
})();