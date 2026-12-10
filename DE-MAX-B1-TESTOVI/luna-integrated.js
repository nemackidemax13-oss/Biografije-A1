/* DE-MAX B1 — Luna + Transcribe + browser TTS. No Realtime/WebRTC. */
(()=>{
'use strict';
const base='https://demax-b1-luna.nemackidemax13.workers.dev';
const oldRender=renderSpeaking,oldReset=resetSpeaking,oldLeave=leaveSpeaking,oldTheme=chooseSpeakingTheme,oldSlide=goSpeakingSlide,oldComposer=oralComposer;
let rec=null, speechId=0, talking=false;
const valid=(p,part)=>P===p&&P.active&&P.phase==='talk'&&P.part===part;
const modes=['plan','presentation','questions'];
function clean(x){return String(x||'').trim()}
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
function aliveSpeech(){return !!window.speechSynthesis&&talking}
oralStopVoice=function(){speechId++;talking=false;try{window.speechSynthesis?.cancel()}catch{}};
oralSpeak=function(text){
 if(!text||!window.speechSynthesis)return;
 oralStopVoice();const id=++speechId, u=new SpeechSynthesisUtterance(text);
 u.lang='de-DE';u.rate=.98;u.volume=1;
 const voices=speechSynthesis.getVoices().filter(v=>/^de(-|_|$)/i.test(v.lang));
 const v=voices.find(v=>/female|katja|hedda|anna|petra|marlene|vicki/i.test(v.name))||voices.find(v=>v.localService)||voices[0];if(v)u.voice=v;
 talking=true;
 const done=()=>{if(id!==speechId)return;talking=false;if(P.active&&P.phase==='talk')renderSpeaking()};
 u.onend=done;u.onerror=done;
 try{speechSynthesis.speak(u)}catch{done()}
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
 let reply=clean(d.reply),tr=clean(d.translation);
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
 h.push({role:'teacher',text:reply,translationSr:tr,hideTranslation:false,correction});
 if(part===1)o.lunaCard={slide:P.slide,text:reply,translation:tr};
 o.animateNewQuestion=true;oralSpeak(reply);
}
oralTeacher=async function(){
 const p=P,part=P.part,o=oralState();
 if(o.busy||o.listening||o.normalizing||o.reviewing)return;
 const h=o.history[part],last=h.at(-1),turn=last?.role==='student';
 if(!turn&&h.length)return;
 o.busy=true;o.status='';renderSpeaking();
 try{
  const task=context(part)+(turn&&oralRepeatPending(h.slice(0,-1).reverse().find(x=>x.role==='teacher'))?'\nLetzte Antwort ist ein Wiederholungsversuch. Akzeptiere korrekte Varianten und Zusatzinformationen, keine Wiederholungsschleife.':'');
  const d=await request('/chat',{action:turn?'turn':'start',mode:modes[part],task,history:history(part,turn),text:turn?last.text:''});
  if(!valid(p,part))return;appendTeacher(o,part,d);
 }catch(e){if(valid(p,part))o.status=e.message||'Profesor nije dostupan.'}
 finally{if(valid(p,part)){o.busy=false;renderSpeaking()}}
};
function cardOpening(){
 const o=oralState(),card=TEST.SPEAKING.part2.slides[P.slide];
 if(!card||P.theme===null)return;
 const t=card.text;o.lunaCard={slide:P.slide,text:t,translation:card.sr||''};oralSpeak(t);renderSpeaking();
}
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
 oralStopVoice();o.voiceHint='';o.status='';o.draft='';o.normalized='';o.answerSr='';o.assessment='';o.normalizing=true;renderSpeaking();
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
    if(part===1){oralSavePresentation();o.normalizing=false;await oralTeacher()}
    else{ o.history[part].push({role:'student',text:t,rawText:t,normalized:t});o.draft='';o.normalized='';o.assessment='';o.normalizing=false;await oralTeacher() }
   }catch(e){if(valid(p,part))o.voiceHint=e.message||'Prepoznavanje govora nije uspelo.'}
   finally{if(valid(p,part)){o.normalizing=false;o.listening=false;o.voiceStopping=false;renderSpeaking()}}
  };
  recorder.start();s.timer=setTimeout(()=>{if(rec===s){o.voiceStopping=true;stopRec();renderSpeaking()}},60000);
  o.normalizing=false;o.listening=true;renderSpeaking();
 }catch(e){stream?.getTracks().forEach(t=>t.stop());if(valid(p,part)){o.normalizing=false;o.listening=false;o.voiceHint='Mikrofon nije dostupan. Proveri dozvolu.';renderSpeaking()}}
};
oralRequest=async function(action,part,extra={}){
 if(action==='review'){
  const d=await request('/chat',{action:'finish',mode:modes[part],task:context(part),history:history(part)});
  const corrections=[];
  const h=oralState().history[part];
  for(let i=1;i<h.length;i++){const c=clean(h[i].correction);if(h[i].role==='teacher'&&h[i-1].role==='student'&&c)corrections.push({original:h[i-1].text,corrected:c,explanation:'Ispravka iz razgovora.'})}
  return {review:{summary:clean(d.feedback)||clean(d.translation)||clean(d.reply),corrections}};
 }
 if(action==='practice'){
  const t=extra.practice||{},accepted=oralContainsRepeat(t.target,t.attempt);
  return {accepted,reply:accepted?'Sehr gut!':'Bitte wiederholen Sie den Satz.'};
 }
 return {};
};
const style=document.createElement('style');style.textContent='#shell .v20-task-title span{background:#c42139!important;color:#fff!important;padding:4px 8px!important;border-radius:7px!important}';document.head.append(style);
oralComposer=function(){
 let html=oldComposer();
 if(aliveSpeech()&&!oralState().listening)html=html.replace('class="voice-state">','class="voice-state">Profesorka govori… ');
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
  const role=m.querySelector('.v12-role');if(role)role.textContent='Profesorka';
  const task=m.querySelector('.oral-topic');if(task&&!task.querySelector('button')){const b=document.createElement('button');b.className='v12-translate';b.textContent='Postavka ›';b.onclick=oralOpenTask;task.append(' ',b)}
  if(aliveSpeech()){const b=document.createElement('button');b.className='v12-listen';b.textContent='⏹ Zaustavi zvuk';b.onclick=()=>{oralStopVoice();renderSpeaking()};m.querySelector('.v12-prof')?.append(b)}
 }
 return out;
};
})();