/* DE-MAX B1 — Luna + Transcribe + local Supertonic 3 F1; Piper Kerstin and browser fallback. */
(()=>{
'use strict';
const base='https://demax-b1-luna.nemackidemax13.workers.dev';
const oldRender=renderSpeaking,oldReset=resetSpeaking,oldLeave=leaveSpeaking,oldTheme=chooseSpeakingTheme,oldSlide=goSpeakingSlide,oldComposer=oralComposer;
let rec=null, speechId=0, talking=false, audio=null;const clips=new Map();
// Piper Kerstin (de-DE, CC0 dataset). Local synthesis in a dedicated browser worker.
let piperWorker=null,piperJob=null,piperReady=false,piperDisabled=false;
const piperWorkerCode=`
let modulePromise=null;
self.onmessage=async ({data})=>{
 try{
  modulePromise ||= import('https://esm.sh/@mintplex-labs/piper-tts-web@1.0.3?deps=onnxruntime-web@1.18.0');
  const tts=await modulePromise;
  const wav=await tts.predict({text:data.text,voiceId:'de_DE-kerstin-low'});
  self.postMessage({ok:true,wav});
 }catch(e){self.postMessage({ok:false,error:String(e?.message||e)})}
};`;
function piperReset(reason){
 const job=piperJob;piperJob=null;
 if(job){clearTimeout(job.timer);job.reject(Error(reason))}
 piperWorker?.terminate();piperWorker=null;piperReady=false;
}
function piperVoice(text){
 if(piperDisabled||!window.Worker||!navigator.storage?.getDirectory)return Promise.reject(Error('Piper nije podržan'));
 if(!piperWorker){
  const url=URL.createObjectURL(new Blob([piperWorkerCode],{type:'text/javascript'}));
  try{piperWorker=new Worker(url,{type:'module',name:'demax-piper-kerstin'})}finally{URL.revokeObjectURL(url)}
  piperWorker.onmessage=({data})=>{
   const job=piperJob;if(!job)return;
   clearTimeout(job.timer);piperJob=null;
   if(data.ok&&data.wav instanceof Blob&&data.wav.size){piperReady=true;job.resolve(data.wav)}
   else{piperDisabled=true;piperReset('Piper nije dostupan');job.reject(Error(data.error||'Piper nije dostupan'))}
  };
  piperWorker.onerror=()=>{piperDisabled=true;piperReset('Piper nije dostupan')};
  piperWorker.onmessageerror=()=>{piperDisabled=true;piperReset('Piper odgovor nije ispravan')};
 }
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{piperDisabled=true;piperReset('Piper učitavanje je isteklo')},piperReady?20000:60000);
  piperJob={resolve,reject,timer};
  try{piperWorker.postMessage({text})}catch(e){piperDisabled=true;piperReset('Piper nije dostupan')}
 });
}
window.addEventListener('pagehide',()=>piperReset('Stranica zatvorena'));


let superWorker=null,superJob=null,superReady=false,superDisabled=false;
function superReset(reason){
 const job=superJob;superJob=null;
 if(job){clearTimeout(job.timer);job.reject(Error(reason))}
 superWorker?.terminate();superWorker=null;superReady=false;
}
function superVoice(text,progress){
 if(superDisabled||!window.Worker||navigator.connection?.saveData||((navigator.deviceMemory||8)<=2))return Promise.reject(Error('Supertonic preskočen zbog uređaja ili uštede podataka'));
 if(!superWorker){
  superWorker=new Worker(new URL('supertonic-voice-worker.js?v=1',location.href),{type:'module',name:'demax-supertonic-f1'});
  superWorker.onmessage=({data})=>{
   const job=superJob;if(!job)return;
   if(data.progress){job.progress?.(data.progress);return}
   clearTimeout(job.timer);superJob=null;
   if(data.ok&&data.wav instanceof Blob&&data.wav.size){superReady=true;job.resolve(data.wav)}
   else{superDisabled=true;superReset('Supertonic nije dostupan');job.reject(Error(data.error||'Supertonic nije dostupan'))}
  };
  superWorker.onerror=()=>{superDisabled=true;superReset('Supertonic nije dostupan')};
  superWorker.onmessageerror=()=>{superDisabled=true;superReset('Supertonic odgovor nije ispravan')};
 }
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{superDisabled=true;superReset('Supertonic učitavanje je isteklo')},superReady?20000:120000);
  superJob={resolve,reject,timer,progress};
  try{superWorker.postMessage({text})}catch(e){superDisabled=true;superReset('Supertonic nije dostupan')}
 });
}
window.addEventListener('pagehide',()=>superReset('Stranica zatvorena'));

const valid=(p,part)=>P===p&&P.active&&P.phase==='talk'&&P.part===part;
const modes=['plan','presentation','questions'];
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
 return JSON.stringify(task).slice(0,2900)+'\n'+rules+' Kurze vollständige Sätze, maximal 25 Wörter, eine Frage, A1–B1. Verwende durchgehend Sie.';
}
function history(part,omitLast=false){
 let h=oralState().history[part];
 if(omitLast)h=h.slice(0,-1);
 return h.map(x=>({role:x.role==='student'?'user':'assistant',content:x.rawText||x.text}));
}
function aliveSpeech(){return talking}
oralStopVoice=function(){speechId++;talking=false;if(superJob)superReset('Govor prekinut');if(piperJob)piperReset('Govor prekinut');if(audio){audio.pause();audio.removeAttribute('src');audio=null}try{window.speechSynthesis?.cancel()}catch{}};
function browserVoice(text,id,onDone){
 if(id!==speechId)return;if(!window.speechSynthesis){talking=false;onDone?.(false);return}
 const u=new SpeechSynthesisUtterance(text);
 u.lang='de-DE';u.rate=.95;u.pitch=1;u.volume=1;
 updateVoices();const voices=voiceCache.filter(v=>/^de(-|_|$)/i.test(v.lang));
 const score=v=>(/natural|neural|premium|enhanced/i.test(v.name)?100:0)+(/katja|hedda|anna|petra|marlene|vicki|female|siri/i.test(v.name)?30:0)+(/google/i.test(v.name)?20:0)+(v.lang==='de-DE'?10:0);
 const v=voices.sort((a,b)=>score(b)-score(a))[0];if(v){u.voice=v;u.lang=v.lang}
 talking=true;
 const done=ok=>{if(id!==speechId)return;talking=false;if(P.active&&P.phase==='talk')renderSpeaking();onDone?.(ok)};
 u.onend=()=>done(true);u.onerror=()=>done(false);
 try{speechSynthesis.speak(u)}catch{done(false)}
}
oralSpeak=async function(text,onDone){
 text=clean(text);if(!text){onDone?.(false);return}
 oralStopVoice();const id=++speechId,p=P,part=P.part;talking=true;
 if(P.active&&P.phase==='talk')renderSpeaking();
 const done=ok=>{if(id!==speechId)return;talking=false;if(P.active&&P.phase==='talk')renderSpeaking();onDone?.(ok)};
 try{
  let src=clips.get(text);
  if(!src){
   if(text.length>1500){window.DEMAX_TTS_ENGINE='Browser';browserVoice(text,id,onDone);return}
   const showHint=msg=>{if(id===speechId&&valid(p,part)){oralState().voiceHint=msg;renderSpeaking()}};
   let blob,source;
   try{
    if(!superReady&&!superDisabled)showHint('Učitavanje Supertonic glasa… prvi put oko 398 MB');
    blob=await superVoice(text,step=>showHint('Učitavanje Supertonic glasa… '+step));
    source='Supertonic 3 F1';
   }catch(e){
    if(id!==speechId)return;
    console.warn('Supertonic:',e.message);
    if(piperDisabled){showHint('');window.DEMAX_TTS_ENGINE='Browser';browserVoice(text,id,onDone);return}
    if(!piperReady)showHint('Učitavanje rezervnog nemačkog glasa…');
    try{blob=await piperVoice(text);source='Piper Kerstin'}
    catch(err){if(id===speechId){showHint('');window.DEMAX_TTS_ENGINE='Browser';browserVoice(text,id,onDone)}return}
   }
   if(id!==speechId)return;
   showHint('');
   if(!blob.size||!blob.type.startsWith('audio/'))throw Error('TTS nije audio');
   window.DEMAX_TTS_ENGINE=source;
   console.info('DE-MAX TTS:',source);
   src=URL.createObjectURL(blob);clips.set(text,src);
   if(clips.size>50){const key=clips.keys().next().value;URL.revokeObjectURL(clips.get(key));clips.delete(key)}
  }
  if(id!==speechId||!valid(p,part))return;
  audio=new Audio(src);audio.volume=.9;audio.preload='auto';audio.onended=()=>done(true);audio.onerror=()=>{if(id===speechId){browserVoice(text,id,onDone)}};
  try{await audio.play()}catch{if(id===speechId){oralState().voiceHint='Pritisni ikonu zvuka ako pregledač blokira automatsku reprodukciju.';done(false)}}
 }catch(e){if(id===speechId){browserVoice(text,id,onDone)}}
};
window.addEventListener('pagehide',()=>{for(const u of clips.values())URL.revokeObjectURL(u);clips.clear()});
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
 let reply=clean(d.reply),tr=latin(d.translation);
 if(!reply)throw Error('AI nije vratio odgovor.');
 const prev=last?.role==='student'?h.slice(0,-1).reverse().find(x=>x.role==='teacher'):null;
 if(prev&&oralRepeatPending(prev)&&oralRepeatRequest(reply)){
  const target=oralRepeatTarget(prev);
  const accepted=target&&oralContainsRepeat(target,last.text);
  // Only suppress a redundant repetition of the same already accepted sentence.
  if(accepted&&(!d.correction||oralContainsRepeat(target,d.correction))){
   const f=oralRepeatFallback(part,h,true);reply=f.reply;tr=f.replySr;
  }
  prev.repeatResolved=true;
 }
 const correction=clean(d.correction);
 h.push({role:'teacher',text:reply,translationSr:tr,hideTranslation:!P.translation,correction});
 if(part===1)o.lunaCard={slide:P.slide,text:reply,translation:tr};
 o.animateNewQuestion=true;o.lunaShown=last?.role==='student'?last.text:o.lunaShown;oralSpeak(reply);
}
oralTeacher=async function(){
 const p=P,part=P.part,o=oralState();
 if(o.busy||o.listening||o.normalizing||o.reviewing)return;
 const h=o.history[part],last=h.at(-1),turn=last?.role==='student';
 if(!turn&&h.length)return;
 o.busy=true;o.status='';renderSpeaking();
 try{
  const task=context(part)+(turn&&oralRepeatPending(h.slice(0,-1).reverse().find(x=>x.role==='teacher'))?'\nLetzte Antwort ist ein Wiederholungsversuch. Akzeptiere korrekte Varianten und Zusatzinformationen, keine Wiederholungsschleife.':'');
  const instruction='\nÜbersetze ausschließlich in serbische lateinische Schrift (sr-Latn, niemals Kyrillisch). '+(!turn?'Eröffne das Gespräch jetzt mit einer konkreten Frage; verabschiede dich nicht.':'');
  if(turn){o.lunaShown=last.text;o.lunaShownPart=part;o.lunaShownSlide=P.slide;o.lunaShownSr='';renderSpeaking()}
  o.nextQuestionAt=0;
  const d=await request('/chat',{action:turn?'turn':'start',mode:modes[part],task:task+instruction,history:history(part,turn),text:turn?last.text:''});
  if(!valid(p,part))return;if(turn){last.translationSr=latin(d.studentTranslation);o.lunaShownSr=last.translationSr}appendTeacher(o,part,d);
 }catch(e){if(valid(p,part))o.status=e.message||'Profesor nije dostupan.'}
 finally{if(valid(p,part)){o.nextQuestionAt=0;o.busy=false;renderSpeaking()}}
};
function cardOpening(){
 const o=oralState(),card=TEST.SPEAKING.part2.slides[P.slide];
 if(!card||P.theme===null)return;
 const t=card.text;o.lunaCard={slide:P.slide,text:t,translation:latin(card.sr)};o.lunaShown='';o.lunaShownSr='';oralSpeak(t);renderSpeaking();
}
const oldEnter=oralEnterPart;
oralEnterPart=function(){oralStopVoice();const o=oralState();o.lunaShown='';o.lunaShownSr='';oldEnter();if(P.part===1&&P.theme!==null)cardOpening()};
chooseSpeakingTheme=function(i){const before=P.theme;oldTheme(i);if(P.phase==='talk'&&P.part===1&&P.theme!==null&&before!==P.theme)cardOpening()};
goSpeakingSlide=async function(i){
 if(oralState().listening||oralState().busy||oralState().normalizing)return;
 const before=P.slide;await oldSlide(i);if(P.phase==='talk'&&P.part===1&&P.slide!==before)cardOpening();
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
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  if(!valid(p,part)){stream.getTracks().forEach(t=>t.stop());return}
  const mime=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(m=>MediaRecorder.isTypeSupported(m));
  const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:{}),s={p,part,o,stream,recorder,chunks:[],discard:false};rec=s;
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
    if(part===1){oralSavePresentation();const item=o.history[part].at(-1);if(item?.role==='student')item.recordedAudio=blob;o.normalizing=false;await oralTeacher()}
    else{ o.history[part].push({role:'student',text:t,rawText:t,normalized:t,recordedAudio:blob});o.draft='';o.normalized='';o.assessment='';o.normalizing=false;await oralTeacher() }
   }catch(e){if(valid(p,part))o.voiceHint=e.message||'Prepoznavanje govora nije uspelo.'}
   finally{if(valid(p,part)){o.normalizing=false;o.listening=false;o.voiceStopping=false;renderSpeaking()}}
  };
  recorder.start();s.timer=setTimeout(()=>{if(rec===s){o.voiceStopping=true;stopRec();renderSpeaking()}},60000);
  o.normalizing=false;o.listening=true;renderSpeaking();
 }catch(e){stream?.getTracks().forEach(t=>t.stop());if(valid(p,part)){o.normalizing=false;o.listening=false;o.voiceHint='Mikrofon nije dostupan. Proveri dozvolu.';renderSpeaking()}}
};
oralRequest=async function(action,part,extra={}){
 if(action==='review'){
  const d=await request('/chat',{action:'finish',mode:modes[part],task:context(part)+'\nFeedback ausschließlich auf Serbisch in lateinischer Schrift.',history:history(part)});
  const corrections=[];
  const h=oralState().history[part];
  for(let i=1;i<h.length;i++){const c=clean(h[i].correction);if(h[i].role==='teacher'&&h[i-1].role==='student'&&c)corrections.push({original:h[i-1].text,corrected:c,explanation:'Ispravka iz razgovora.'})}
  return {review:{summary:latin(d.feedback)||latin(d.translation)||clean(d.reply),corrections}};
 }
 if(action==='practice'){
  const t=extra.practice||{},accepted=oralContainsRepeat(t.target,t.attempt);
  return {accepted,reply:accepted?'Sehr gut!':'Bitte wiederholen Sie den Satz.'};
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
  const id=++speechId;talking=true;browserVoice(item.rawText||item.text,id,done);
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
document.head.append(style);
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
 if(P.active&&P.phase==='talk'&&!oralState().reviewing){
  const o=oralState(),m=$('main');
  if(P.part===1&&P.theme!==null&&o.lunaCard?.slide===P.slide){
   const c=o.lunaCard,el=m.querySelector('.oral-presentation');
   if(el){const div=document.createElement('div');div.className='v12-prof';div.innerHTML='<div class="v12-role">Profesorka</div><div class="v12-prof-text" lang="de">'+esc(c.text)+'</div><button class="v12-listen" type="button">🔊 Slušaj</button>'+(P.translation&&c.translation?'<div class="v12-trans">'+esc(c.translation)+'</div>':'');div.querySelector('button').onclick=()=>oralSpeak(c.text);el.append(div)}
  }
  const role=m.querySelector('.v12-role');if(role)role.textContent='Profesorka · AI';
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
  const question=m.querySelector('.v20-pinned-points');if(question){question.classList.add('luna-compact-task')}
  const student=m.querySelector('.v12-student');if(student&&o.lunaShown&&!o.listening)student.classList.add('luna-has-answer');
  const task=m.querySelector('.oral-topic');if(task&&!task.querySelector('button')){const b=document.createElement('button');b.className='v12-translate';b.textContent='Postavka ›';b.onclick=oralOpenTask;task.append(' ',b)}
  const prof=m.querySelector('.v12-prof');
  if(prof){const turn=[...o.history[P.part]].reverse().find(x=>x.role==='teacher');const el=prof.querySelector('.v12-prof-text');if(turn&&el&&el.textContent.trim()===turn.text.trim())markRepeat(el,turn)}
  if(prof){prof.classList.toggle('luna-speaking',aliveSpeech());const b=prof.querySelector('.luna-prof-controls .v12-listen');if(b&&aliveSpeech())b.disabled=true;}
  if(o.nextQuestionAt&&P.part===1&&!m.querySelector('#v17NextProgress'))m.insertAdjacentHTML('beforeend',oralNextProgressHTML(o));
  if(P.part===1&&P.theme!==null){const slide=m.querySelector('.sp-slide');if(slide){const bar=document.createElement('div');bar.className='luna-card-progress';bar.setAttribute('aria-label','Kartica '+(P.slide+1)+' od 5');bar.innerHTML=Array.from({length:5},(_,i)=>'<i class="'+(i<=P.slide?'on':'')+'"></i>').join('');slide.prepend(bar)}}

 }
 return out;
};
})();