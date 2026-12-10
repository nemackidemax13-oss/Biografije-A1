/* Optional B1 live voice mode. Existing engine and review Worker stay intact. */
(()=>{
if(new URLSearchParams(location.search).get('voice')==='legacy')return;
const url='https://demax-b1-realtime.nemackidemax13.workers.dev/session';
let live=null, secret='', notice='Pritisni mikrofon i odgovori na nemačkom…', closing=false;
const legacy={composer:oralComposer,chat:oralChatHTML,teacher:oralTeacher,enter:oralEnterPart,review:oralReview,reset:resetSpeaking,slide:goSpeakingSlide,render:renderSpeaking};
const active=()=>P.active&&P.phase==='talk'&&!oralState().reviewing;
const refresh=()=>{if(active())renderSpeaking()};
function send(s,e){if(live===s&&s.dc?.readyState==='open')s.dc.send(JSON.stringify(e))}
function stop(message='Veza zaustavljena. Možeš ponovo uključiti mikrofon.'){
 const s=live;live=null;closing=false;
 if(s){clearTimeout(s.deadline);clearTimeout(s.connectTimer);clearTimeout(s.unlock);s.abort.abort();s.stream?.getTracks().forEach(t=>t.stop());try{s.dc?.close();s.pc?.close()}catch{}s.audio?.pause();s.audio?.remove();}
 notice=message;
}
function fail(s,m){if(live===s){stop(m);refresh()}}
function instructions(part){
 const d=TEST.SPEAKING,theme=oralTheme()?.title||'';
 const task=part===0?JSON.stringify(d.part1):part===1?JSON.stringify({theme,slides:d.part2.slides}):JSON.stringify({theme,task:d.part3,actualPresentation:oralState().slides});
 const resume=oralState().history[part].slice(-12).map(x=>({role:x.role,text:x.text}));
 return oralExamRules+" STRIKTE ANTWORTREGEL: Pro gesprochenem Beitrag maximal zwei kurze Sätze, möglichst insgesamt 8–22 Wörter. Nur eine konkrete Frage. Keine langen Erklärungen, Wiederholungen oder Aufzählungen. Sprich langsam, klar und natürlich, mit kurzen Pausen und deutlicher Aussprache auf B1-Niveau. Warte danach auf den Lernenden. Bei einer Korrektur: ein kurzes korrektes Beispiel und höchstens eine kurze Frage oder Aufforderung. Diese Regel gilt auch für Begrüßung und Abschluss."+' Sprich nur Deutsch. Sei freundlich und kurz. Akzeptiere korrigierte Sätze auch mit Zusatz sofort. Stelle höchstens eine Frage pro Antwort. '+(part===0?'Beginne selbst, plane gemeinsam, schließe nach allen Punkten freundlich ab.':part===1?'Begrüße kurz, bitte den Lernenden um seine Präsentation; danach höre zu und unterbrich nicht.': 'Stelle eine Frage zur tatsächlichen Präsentation, warte auf die Antwort und frage passend nach. Lobe am Ende.')+' Aufgabe: '+task+' Bisheriger Verlauf (nur als Kontext): '+JSON.stringify(resume);
}
function append(s,role,txt,slide){
 const t=String(txt||'').trim();if(!t||P!==s.owner||P.part!==s.part)return;
 const o=oralState(),h=o.history[s.part];
 let item={role,text:t,normalized:t,rawText:t};
 if(role==='student'&&s.part===1){item.slide=slide||P.slide+1;let x=o.slides.find(y=>y.slide===item.slide);if(x)x.text+=' '+t;else o.slides.push({slide:item.slide,text:t})}
 h.push(item);
 if(role==='teacher'){item.hideTranslation=!P.translation;s.translations.push({id:String(h.length-1),text:t})}
 refresh();
}
function unlock(s){if(live!==s)return;s.teacherTalking=false;s.ready=true;s.stream.getAudioTracks().forEach(t=>t.enabled=!s.muted&&!closing);notice='Razgovor uživo · govori prirodno.';refresh();for(const t of s.translations.splice(0)){send(s,{type:'response.create',response:{conversation:'none',metadata:{demaxTranslation:t.id},output_modalities:['text'],input:[],instructions:'Translate this German text into Serbian Latin script. Return only the translation: '+JSON.stringify(t.text)}})}}
async function start(){
 if(!active()||live||closing)return;
 if(P.part===1&&P.theme===null)return;
 const s={owner:P,part:P.part,abort:new AbortController(),pending:new Set(),slides:new Map(),ready:false,muted:false,teacherTalking:true,translations:[],speaking:false,configured:false,seen:new Set()};live=s;notice='Povezivanje sa profesorkom…';oralStopVoice();oralStopRecognition();refresh();
 s.connectTimer=setTimeout(()=>fail(s,'Povezivanje traje predugo. Pokušaj ponovo.'),35000);
 try{
 if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)throw Error('Pregledač ne podržava mikrofon ili WebRTC.');
 s.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
 if(live!==s){s.stream.getTracks().forEach(t=>t.stop());return}
 s.pc=new RTCPeerConnection();s.audio=document.createElement('audio');s.audio.autoplay=true;s.audio.playsInline=true;s.audio.style.display='none';document.body.append(s.audio);
 s.pc.ontrack=e=>{if(live===s){s.audio.srcObject=e.streams[0]||new MediaStream([e.track]);s.audio.play().catch(()=>{notice='Pritisni Slušaj za reprodukciju.';refresh()})}};
 s.stream.getAudioTracks().forEach(t=>{t.enabled=false;s.pc.addTrack(t,s.stream)});
 s.dc=s.pc.createDataChannel('oai-events');
 s.dc.onopen=()=>{if(live!==s)return;send(s,{type:'session.update',session:{type:'realtime',instructions:instructions(s.part)+' Beende jeden Satz vollständig, sprich das letzte Wort vollständig aus.',max_output_tokens:1200,audio:{output:{speed:0.85},input:{turn_detection:{type:'semantic_vad',eagerness:'low',create_response:s.part!==1,interrupt_response:false}}}}})};
 s.dc.onmessage=e=>{
  if(live!==s)return;let v;try{v=JSON.parse(e.data)}catch{return}
  if(v.type==='session.updated'&&!s.configured){s.configured=true;clearTimeout(s.connectTimer);s.deadline=setTimeout(()=>{if(live===s){stop('Probno vreme je isteklo. Sačuvan je primljeni transkript.');refresh()}},Math.min(300,TEST.SPEAKING.durations[s.part]+60)*1000);send(s,{type:'response.create',response:{instructions:instructions(s.part)+' '+(s.part===0?(oralState().history[0].length?'Setze das Gespräch konkret anhand des bisherigen Verlaufs fort.':'Beginne direkt mit der konkreten Situation aus der Aufgabe. '+(TEST.id==='01'?'Sage: Hallo, wir wollen unseren Kursteilnehmer diese Woche im Krankenhaus besuchen. Wann hast du Zeit?':'Nenne den konkreten Anlass und frage nach dem ersten Stichpunkt.')+' Frage niemals, was geplant werden soll; die Aufgabe ist bereits bekannt.'):s.part===1?'Bitte den Lernenden kurz um seine Präsentation und höre danach zu.':'Stelle genau eine konkrete Frage zur tatsächlichen Präsentation.')}});s.unlock=setTimeout(()=>{if(live===s&&!s.ready)fail(s,'Glasovni odgovor nije stigao. Pokušaj ponovo.')},45000)}
  if(v.type==='input_audio_buffer.speech_started'){s.speaking=true;if(v.item_id)s.slides.set(v.item_id,P.slide+1);refresh()}
  if(v.type==='input_audio_buffer.speech_stopped'){s.speaking=false;refresh()}
  if(v.type==='input_audio_buffer.committed'){if(v.item_id){s.pending.add(v.item_id);if(!s.slides.has(v.item_id))s.slides.set(v.item_id,P.slide+1)}refresh()}
  if(v.type==='conversation.item.input_audio_transcription.completed'){s.pending.delete(v.item_id);if(!s.seen.has(v.item_id)){s.seen.add(v.item_id);append(s,'student',v.transcript,s.slides.get(v.item_id))}refresh()}
  if(v.type==='conversation.item.input_audio_transcription.failed'){s.pending.delete(v.item_id);notice='Deo govora nije prepoznat. Ponovi ga.';refresh()}
  if(v.type==='response.output_audio_transcript.done'){append(s,'teacher',v.transcript)}
  if(v.type==='response.created'&&v.response?.metadata?.demaxTranslation===undefined){clearTimeout(s.unlock);s.teacherTalking=true;s.stream.getAudioTracks().forEach(t=>t.enabled=false);refresh()}
  if(v.type==='output_audio_buffer.started'){clearTimeout(s.unlock);s.teacherTalking=true;s.stream.getAudioTracks().forEach(t=>t.enabled=false);refresh()}
  if(v.type==='output_audio_buffer.stopped'){clearTimeout(s.unlock);s.unlock=setTimeout(()=>unlock(s),400)}
  if(v.type==='response.done'){
   const r=v.response||{},key=r.metadata?.demaxTranslation;
   if(key!==undefined){const item=oralState().history[s.part][Number(key)];const t=(r.output||[]).flatMap(x=>x.content||[]).map(x=>x.text||'').join('').trim();if(item&&t&&r.status==='completed'){item.translationSr=t;refresh()}return}
   if(r.status==='failed'||r.status==='cancelled'||r.status==='incomplete'){notice='Glasovni odgovor nije završen. Pokušaj ponovo.';if(!s.ready||r.status==='failed'){fail(s,notice);return}}
   if(r.status==='failed'){notice='Glasovni odgovor nije uspeo. Proveri API nalog.';refresh()}
  }
  if(v.type==='error'){notice='API: '+(v.error?.message||'Greška');refresh()}
 };
 s.dc.onclose=()=>fail(s,'Veza je prekinuta.');
 s.pc.onconnectionstatechange=()=>{if(['failed','closed'].includes(s.pc.connectionState))fail(s,'WebRTC veza je prekinuta.')};
 const offer=await s.pc.createOffer();await s.pc.setLocalDescription(offer);
 const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/sdp'},body:offer.sdp,signal:s.abort.signal});
 if(!res.ok){throw Error((await res.text()).slice(0,200))}
 const answer=await res.text();if(live!==s)return;await s.pc.setRemoteDescription({type:'answer',sdp:answer});
 }catch(e){fail(s,'Greška: '+(e.message||'Veza nije uspela.'))}
}
function toggle(){if(!live)return start();const s=live;if(!s.ready)return;s.muted=!s.muted;s.stream.getAudioTracks().forEach(t=>t.enabled=!s.muted&&!s.teacherTalking);notice=s.muted?'Mikrofon pauziran.':'Razgovor uživo · govori prirodno.';refresh()}
async function finish(){
 if(closing||live?.teacherTalking)return;closing=true;const s=live;
 if(s){s.stream?.getAudioTracks().forEach(t=>t.enabled=false);notice='Čuvanje poslednjeg govora…';refresh();await new Promise(r=>setTimeout(r,1400));const until=Date.now()+6500;while(live===s&&(s.pending.size||s.speaking)&&Date.now()<until)await new Promise(r=>setTimeout(r,200));if(live===s&&(s.pending.size||s.speaking)){closing=false;notice='Poslednji govor još nije prepoznat. Sačekaj ili ponovi.';s.stream?.getAudioTracks().forEach(t=>t.enabled=!s.muted&&!s.teacherTalking);refresh();return}}
 stop('Glasovni razgovor završen.');await legacy.review();
}
window.demaxRTStart=start;window.demaxRTToggle=toggle;window.demaxRTStop=()=>{stop();refresh()};window.demaxRTFinish=finish;window.demaxRTPlay=()=>{live?.audio?.play().catch(()=>{})};
oralTeacher=function(){if(active())return start();return legacy.teacher()};
oralEnterPart=function(){stop('Pritisni mikrofon za razgovor uživo.');const o=oralState();o.draft='';o.normalized='';o.answerSr='';o.assessment='';o.voiceHint='';o.status='';o.reviewing=false;o.practiceIndex=null;o.practiceMessage='';o.topicMessage='';P.slide=0;renderSpeaking();if(P.part!==1)void start()};
resetSpeaking=function(){stop();secret='';legacy.reset()};
oralReview=function(){return active()?finish():legacy.review()};
goSpeakingSlide=function(i){if(live&&(live.speaking||live.pending.size||closing)){notice='Sačekaj da se govor sačuva pre promene slajda.';refresh();return}return legacy.slide(i)};
oralChatHTML=function(){const h=oralState().history[P.part];if(!h.some(x=>x.role==='teacher'))return '<section class="v12-prof"><div class="v12-role">Profesorka · Audio Voice</div><div class="v12-prof-text">Profesorka započinje razgovor čim uključiš mikrofon.</div></section>';return legacy.chat()};
oralComposer=function(){
 if(!active())return legacy.composer();
 const o=oralState(),s=live,last=[...o.history[P.part]].reverse().find(x=>x.role==='student'&&(P.part!==1||x.slide===P.slide+1)),on=!!(s?.ready&&!s.muted&&!s.teacherTalking),locked=closing||!!(s&&(!s.ready||s.teacherTalking));
 return '<section class="v12-student '+(on?'voice-active':'')+'"><div class="voice-top"><b>Tvoj odgovor</b><span class="voice-state">'+(s?.teacherTalking?'Profesorka govori…':s?.speaking?'● Slušam te':s&&!s.ready?'Povezivanje…':'')+'</span></div><div class="v12-student-text" lang="de">'+esc(last?.text||'Pritisni mikrofon i odgovori na nemačkom…')+'</div>'+(notice.startsWith('Greška')||notice.startsWith('API:')||notice.startsWith('Povezivanje traje')||notice.startsWith('Poslednji govor')||notice.startsWith('WebRTC')?'<small class="voice-hint">'+esc(notice)+'</small>':'')+'</section><div class="v12-control"><button class="v14-dialog-btn" onclick="sound();oralOpenHistory()">Ceo dijalog</button><div class="v12-mic-wrap"><button class="v12-mic '+(on?'recording':'')+'" onclick="sound();demaxRTToggle()" '+(locked?'disabled':'')+' aria-label="'+(on?'Zaustavi mikrofon':'Pokreni mikrofon')+'">'+(on?'<span class="v12-stop"></span>':'<svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>')+'</button><small>'+(on?'Prestani':'Govori')+'</small></div><button class="v12-right" onclick="sound();demaxRTFinish()" '+(closing||s?.teacherTalking?'disabled':'')+'>'+(P.part===1?'Završi prezentaciju':'Završi dijalog')+'</button></div>';
};
renderSpeaking=function(){if(live&&(!active()||live.owner!==P||live.part!==P.part))stop();return legacy.render()};
window.addEventListener('pagehide',()=>{stop();secret=''});
})();
