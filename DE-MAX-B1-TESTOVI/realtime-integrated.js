/* Optional B1 live voice mode. Existing engine and review Worker stay intact. */
(()=>{
if(new URLSearchParams(location.search).get('voice')==='legacy')return;
const url='https://demax-b1-realtime.nemackidemax13.workers.dev/session';
let live=null, secret='', notice='Pritisni mikrofon i odgovori na nemačkom…', closing=false;
const legacy={composer:oralComposer,chat:oralChatHTML,teacher:oralTeacher,enter:oralEnterPart,review:oralReview,reset:resetSpeaking,slide:goSpeakingSlide,render:renderSpeaking,theme:chooseSpeakingTheme,listen:oralListen};
const active=()=>P.active&&P.phase==='talk'&&!oralState().reviewing;
const refresh=()=>{if(active())renderSpeaking()};
function send(s,e){if(live===s&&s.dc?.readyState==='open')s.dc.send(JSON.stringify(e))}
function stop(message='Veza zaustavljena. Možeš ponovo uključiti mikrofon.'){
 const s=live;live=null;closing=false;
 if(s){clearTimeout(s.deadline);clearTimeout(s.connectTimer);clearTimeout(s.unlock);s.abort.abort();s.stream?.getTracks().forEach(t=>t.stop());try{s.dc?.close();s.pc?.close()}catch{}s.audio?.pause();s.audio?.remove();s.audioContext?.close().catch(()=>{});}
 notice=message;
}
function fail(s,m){if(live===s){stop(m);refresh()}}
function instructions(part){
 const d=TEST.SPEAKING,theme=oralTheme()?.title||'';
 const task=part===0?JSON.stringify(d.part1):part===1?JSON.stringify({theme,slides:d.part2.slides}):JSON.stringify({theme,task:d.part3,actualPresentation:oralState().slides,partnerTheme:d.part2.themes.find((_,i)=>i!==P.theme)?.title||theme});
 const resume=oralState().history[part].map(x=>({role:x.role,text:x.text}));
 return " STRIKTE ANTWORTREGEL: Pro gesprochenem Beitrag maximal zwei kurze Sätze, höchstens 16 Wörter. Nur ein Thema pro Antwort. Einfache Hauptsätze mit A1-B1-Wortschatz. Nur eine konkrete Frage. Keine langen Erklärungen, Wiederholungen oder Aufzählungen. Sprich langsam, klar und natürlich, mit kurzen Pausen und deutlicher Aussprache auf B1-Niveau. Warte danach auf den Lernenden. Bei einer Korrektur: ein kurzes korrektes Beispiel und höchstens eine kurze Frage oder Aufforderung. Diese Regel gilt auch für Begrüßung und Abschluss."+' Sprich nur Deutsch, freundlich und kurz. Wenn der Lernende einen echten Grammatikfehler macht, korrigiere gezielt und bitte um Wiederholung. Bei einer Wiederholung beurteile den ganzen Beitrag: akzeptiere die richtige Zielaussage oder eine grammatisch korrekte sinngleiche Variante auch mit weiteren richtigen Sätzen. Falls nur der Zusatz falsch ist, korrigiere nur den Zusatz und bitte darum, ihn zu wiederholen; verlange nie den bereits richtigen Teil erneut. Ignoriere harmlose Füllwörter und erkennbare Transkriptionsfehler. Erfinde keine Fehler. Stelle höchstens eine Frage pro Antwort. '+(part===0?'Beginne selbst, plane gemeinsam, schließe nach allen Punkten freundlich ab.':part===1?'Führe die fünf Folien nacheinander entsprechend Thema und konkretem Folienauftrag durch. Lass den Lernenden frei sprechen. Gib kurze Rückmeldung erst nach dem gesprochenen Beitrag oder beim Wechsel der Folie.': 'Frage zuerst zur tatsächlichen Präsentation des Lernenden. Danach übernimm die Partnerrolle, präsentiere kurz das andere Thema und bitte den Lernenden um Rückmeldung und eine Frage. Beantworte diese Frage kurz. Lobe gute Leistungen ehrlich, ermutige bei Fehlern.')+' VERBINDLICHER AUFTRAG: Die konkrete Aufgabenstellung bestimmt das gesamte Gespräch. Keine erfundenen Personen, Orte, Termine oder neuen Aufgaben. Reagiere auf die tatsächliche letzte Antwort; bereits vereinbarte Details beibehalten. Nur bei fehlenden Informationen nachfragen. '+(part===0?'Arbeite die Stichpunkte einzeln in ihrer Reihenfolge ab. Erst nach einer klaren gemeinsamen Vereinbarung zum nächsten Punkt wechseln. Bei Datum und Uhrzeit beides klären.':part===2?'Verwende ausschließlich die gewählte Präsentation und ihre tatsächlich gespeicherten Aussagen.':'')+' Aufgabe: '+task+' Vollständiger bisheriger Verlauf: '+JSON.stringify(resume);
}

function shortEnough(t){
 const words=String(t||'').match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)||[];
 const sentences=String(t||'').trim().match(/[^.!?]+[.!?]+/g)||[];
 return words.length>=2&&words.length<=16&&sentences.length>=1&&sentences.length<=2&&((t.match(/\?/g)||[]).length<=1)&&/[.!?]$/.test(t.trim())&&!/\n/.test(t.trim())&&!/[:;{}]/.test(t);
}
function taskPoints(){
 return (TEST.SPEAKING.part1.points||[]).filter(x=>String(x).trim()&&!/^[.…\s]+$/.test(x));
}
function currentPoint(){return Math.min(taskPoints().length,Math.max(0,Number(oralState().rtPoint)||0))}
function simpleFallback(s){
 const correction=correctionState(s);if(correction){const msg=correction+' Bitte wiederhole das.';return shortEnough(msg)?msg:'Bitte wiederhole den korrigierten Satz.';}
 if(s.part===1)return cardOpening(P.slide);
 if(s.part===2){const p=stage3();return p===2?'Wie findest du meinen Beitrag?':p===3?'Welche Frage hast du zu meinem Thema?':'Kannst du ein Beispiel aus deiner Präsentation nennen?';}
 const h=oralState().history[0],last=h.filter(x=>x.role==='teacher').at(-1)?.text||'',i=currentPoint(),points=taskPoints();
 if(i>=points.length)return 'Vielen Dank, wir haben alles besprochen. Gute Arbeit!';
 if(TEST.id==='01'&&/Krankenhaus/i.test(TEST.SPEAKING.part1.title)){
  const qs=[['Wann können wir ihn im Krankenhaus besuchen?','Um wie viel Uhr wollen wir uns treffen?'],['Wie kommen wir zum Krankenhaus?','Wollen wir mit dem Auto fahren?'],['Was wollen wir ihm mitbringen?','Sollen wir ihm Blumen oder Obst mitbringen?'],['Wie können wir ihm nach der Entlassung helfen?','Können wir ihn abholen oder für ihn einkaufen?']];
  const pair=qs[i];if(pair)return last===pair[0]?pair[1]:pair[0];
 }
 const p=String(points[i]||'').replace(/\s*\([^)]*\)\s*/g,' ').replace(/\s+/g,' ').trim();
 if(p.endsWith('?')&&shortEnough(p))return p;
 return 'Was schlägst du zu diesem Punkt vor?';
}
function correctionState(s){const o=oralState();o.rtCorrections ||= {};return o.rtCorrections[s.part]||''}
function stage3(){return Math.max(0,Math.min(5,Number(oralState().rtStage3)||0))}
function cardText(i){const d=TEST.SPEAKING.part2,slide=d.slides[i];return {theme:oralTheme()?.title||'',slide:i+1,title:slide?.title||'',instruction:slide?.text||'',text:oralState().slides.find(x=>x.slide===i+1)?.text||''}}
function cardOpening(i){
 const labels=['Stelle bitte dein Thema vor.','Welche persönlichen Erfahrungen hast du mit diesem Thema?','Wie ist die Situation in deinem Heimatland?','Welche Vor- und Nachteile gibt es? Was meinst du dazu?','Bitte beende deine Präsentation und bedanke dich.'];
 const t=oralTheme()?.title||'';
 if(i===0){const q='Dein Thema ist „'+t+'“. Bitte beginne.';if(shortEnough(q))return q}
 return i===3?'Welche Vor- und Nachteile gibt es? Nenne auch deine Meinung.':labels[i]||'Bitte sprich über diese Folie.';
}
function planResult(s,draft){
 try{
  const x=JSON.parse(draft),reply=String(x.reply||'').trim();
  if(!shortEnough(reply))return null;
  const correction=typeof x.correction==='string'?x.correction.trim():'';if(correction&&(!shortEnough(correction)||!reply.includes(correction)))return null;
  if(s.part===1){if(!['stay','next','done'].includes(x.card)||correction&&x.card!=='stay'||x.card==='done'&&P.slide!==4||x.card==='next'&&P.slide===4)return null;return {reply,correction,card:x.card};}
  if(s.part===2){const p=stage3();if(!Number.isInteger(x.stage)||x.stage<p||x.stage>Math.min(p+1,5)||correction&&x.stage!==p)return null;return {reply,correction,stage:x.stage};}
  const p=currentPoint(),n=taskPoints().length;
  if(!Number.isInteger(x.point)||x.point<p||x.point>Math.min(p+1,n))return null;
  if(x.point===n&&reply.includes('?')||correction&&x.point!==p)return null;
  return {reply,point:x.point,correction};
 }catch{return null}
}
function lockTeacher(s){
 if(live!==s)return;s.teacherTalking=true;s.stream?.getAudioTracks().forEach(t=>t.enabled=false);clearTimeout(s.unlock);s.unlock=setTimeout(()=>fail(s,'Glasovni odgovor nije stigao. Pokušaj ponovo.'),45000);refresh();
}
function speakShort(s,t,nextPoint,options={}){
 if(live!==s)return;
 if(!shortEnough(t))t=simpleFallback(s);
 const o=oralState();if(s.part===0&&Number.isInteger(nextPoint))o.rtPoint=nextPoint;if(s.part===2&&Number.isInteger(options.stage))o.rtStage3=options.stage;if(Object.hasOwn(options,'correction')){o.rtCorrections ||= {};o.rtCorrections[s.part]=options.correction||'';}s.afterCard=options.card||'';s.replay=!!options.replay;s.planned=t;s.planning=false;lockTeacher(s);
 send(s,{type:'response.create',response:{conversation:'none',metadata:{demaxSpeech:'1'},output_modalities:['audio'],input:[],instructions:'Lies ausschließlich den folgenden deutschen Text genau und vollständig vor. Wort für Wort, nichts hinzufügen, nichts beantworten, danach sofort schweigen. Sprich mit klarer, kräftiger und gut hörbarer Stimme, langsam und deutlich. TEXT: '+JSON.stringify(t)}});
}
function planShort(s,retry=false){
 if(live!==s||closing||(!retry&&s.planning))return;
 s.planning=true;lockTeacher(s);
 const p=currentPoint(),points=taskPoints();
 const state=s.part===0?' Aktueller Punkt (0-basiert): '+p+'. Punkte: '+JSON.stringify(points)+'. Bleibe bei Punkt '+p+' solange die letzte Schülerantwort keine klare gemeinsame Entscheidung enthält. Bei Punkt 0 sind Tag UND Uhrzeit erforderlich, wenn die Aufgabe danach fragt. Nur wenn der aktuelle Punkt vollständig geklärt ist, darfst du zum unmittelbar nächsten Punkt wechseln. Bei Unklarheit oder Korrektur bleibe beim aktuellen Punkt. Index '+points.length+' bedeutet fertig: nur nach Klärung aller Punkte kurz loben und abschließen. Gib den Index des Punktes an, auf den sich deine nächste Antwort bezieht.':'';
 const correction=correctionState(s);
 const practice=correction?' Der noch offene Korrektursatz ist '+JSON.stringify(correction)+'. Prüfe die vollständige letzte Schülerantwort. Wenn der Satz korrekt oder sinngleich gesprochen wurde und Zusätze korrekt sind, setze correction auf "" und fahre normal fort. Wenn nur der Zusatz fehlerhaft ist, gib als correction ausschließlich den korrigierten Zusatz an. Wenn die Wiederholung falsch ist, korrigiere knapp und bitte nochmals um Wiederholung.':' Wenn die letzte Antwort einen echten wichtigen Grammatikfehler enthält, bleibe beim Punkt und gib einen kurzen vollständigen korrigierten Satz als correction an. Wenn kein wichtiger Fehler vorliegt, correction ist "".';
 const card=s.part===1?' Aktuelle Folie: '+JSON.stringify(cardText(P.slide))+'. Prüfe ihren Auftrag und den tatsächlichen Beitrag. Bei Fehler oder fehlendem Inhalt card="stay" und konkrete kurze Rückmeldung. Wenn die Aufgabe erfüllt ist card="next" (Folie 1–4), oder card="done" (Folie 5). Formuliere bei next nur eine kurze positive Rückmeldung; die nächste Folie wird automatisch angesagt. Bei done kurze ehrliche Rückmeldung.':'';
 const p3=s.part===2?' Aktuelle Phase '+stage3()+'. Phasen: 0=erste Frage zur eigenen Präsentation, 1=zweite passende Frage zur eigenen Präsentation, 2=ein kurzer eigener Beitrag zum anderen Thema als Partner UND Aufforderung zur Rückmeldung, 3=Rückmeldung des Lernenden anerkennen und um seine Frage bitten, 4=Frage des Lernenden beantworten, 5=freundlicher Abschluss. Beginne ohne Schülerantwort mit einer konkreten Frage in Phase 0. Nur nach sinnvoller Schülerantwort zur nächsten Phase; bei Korrektur in derselben Phase bleiben. In Phase 2 müssen eine eigene konkrete Aussage und eine Frage nach der Meinung des Lernenden enthalten sein. Wenn der Lernende in Phase 2 bereits eine Rückmeldung und eine Frage gegeben hat, beantworte seine Frage in Phase 3 statt sie erneut zu verlangen. Wenn du die Frage in Phase 4 beantwortet hast, schließe automatisch freundlich ab.':'';
 const format=s.part===0?'Gib genau ein JSON-Objekt zurück: {"point":0,"reply":"Kurze deutsche Antwort.","correction":""}. Ersetze point durch den richtigen Index.':s.part===1?'Gib genau ein JSON-Objekt zurück: {"card":"stay","reply":"Kurze deutsche Antwort.","correction":""}.':'Gib genau ein JSON-Objekt zurück: {"stage":0,"reply":"Kurze deutsche Antwort.","correction":""}. Ersetze stage durch den richtigen Index.';
 send(s,{type:'response.create',response:{conversation:'none',metadata:{demaxPlan:retry?'retry':'first'},output_modalities:['text'],input:[],instructions:instructions(s.part)+state+card+p3+practice+' '+format+' Keine Markdown-Zeichen. Nur die Antwort im reply-Feld, maximal 16 Wörter und zwei vollständige kurze Sätze, höchstens eine Frage. A1-B1-Wortschatz. Keine langen Nebensätze. Reagiere konkret auf die letzte Antwort. Wenn correction nicht leer ist, muss reply genau diesen korrigierten Satz und die Bitte „Bitte wiederhole das.“ enthalten. Bei richtigem Beitrag kurze Anerkennung, bei Abschluss nur verdientes Lob. '+(retry?'Der vorige Entwurf war ungültig. Verwende höchstens 12 Wörter und gültiges JSON.':'')}});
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
function unlock(s){if(live!==s)return;const wasReplay=s.replay;s.teacherTalking=false;s.ready=true;s.replay=false;s.stream.getAudioTracks().forEach(t=>t.enabled=!s.muted&&!closing);notice='Razgovor uživo · govori prirodno.';refresh();if(s.part===2&&stage3()===4&&!correctionState(s)&&!wasReplay){oralState().rtStage3=5;speakShort(s,'Vielen Dank für das Gespräch. Übe weiter!');return}if(s.part===1&&s.afterCard==='next'){s.afterCard='';if(P.slide<4){P.slide++;refresh();speakShort(s,cardOpening(P.slide));return}}else if(s.part===1&&s.afterCard==='done'){s.afterCard='';void finish();return}for(const t of s.translations.splice(0)){send(s,{type:'response.create',response:{conversation:'none',metadata:{demaxTranslation:t.id},output_modalities:['text'],input:[],instructions:'Translate this German text into Serbian Latin script. Return only the translation: '+JSON.stringify(t.text)}})}}
async function start(){
 if(!active()||live||closing)return;
 if(P.part===1&&P.theme===null)return;
 const s={owner:P,part:P.part,abort:new AbortController(),pending:new Set(),slides:new Map(),ready:false,muted:false,planning:false,planned:'',teacherTalking:true,translations:[],speaking:false,configured:false,seen:new Set()};live=s;try{const C=window.AudioContext||window.webkitAudioContext;if(C){s.audioContext=new C();s.audioContext.resume().catch(()=>{})}}catch{}notice='Povezivanje sa profesorkom…';oralStopVoice();oralStopRecognition();refresh();
 s.connectTimer=setTimeout(()=>fail(s,'Povezivanje traje predugo. Pokušaj ponovo.'),35000);
 try{
 if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection)throw Error('Pregledač ne podržava mikrofon ili WebRTC.');
 s.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
 if(live!==s){s.stream.getTracks().forEach(t=>t.stop());return}
 s.pc=new RTCPeerConnection();s.audio=document.createElement('audio');s.audio.autoplay=true;s.audio.volume=1;s.audio.muted=false;s.audio.playsInline=true;s.audio.style.display='none';document.body.append(s.audio);
 s.pc.ontrack=e=>{if(live===s){const stream=e.streams[0]||new MediaStream([e.track]);s.audio.srcObject=stream;try{const ctx=s.audioContext;if(ctx?.state==='running'){const source=ctx.createMediaStreamSource(stream),gain=ctx.createGain(),limiter=ctx.createDynamicsCompressor(),output=ctx.createMediaStreamDestination();gain.gain.value=1.5;limiter.threshold.value=-6;limiter.ratio.value=4;source.connect(gain).connect(limiter).connect(output);s.audio.srcObject=output.stream;s.audioNodes=[source,gain,limiter,output]}}catch{}s.audio.play().catch(()=>{notice='Pritisni Slušaj za reprodukciju.';refresh()})}};
 s.stream.getAudioTracks().forEach(t=>{t.enabled=false;s.pc.addTrack(t,s.stream)});
 s.dc=s.pc.createDataChannel('oai-events');
 s.dc.onopen=()=>{if(live!==s)return;send(s,{type:'session.update',session:{type:'realtime',instructions:instructions(s.part)+' Beende jeden Satz vollständig, sprich das letzte Wort vollständig aus.',max_output_tokens:1200,audio:{output:{speed:0.85},input:{turn_detection:{type:'semantic_vad',eagerness:'low',create_response:false,interrupt_response:false}}}}})};
 s.dc.onmessage=e=>{
  if(live!==s)return;let v;try{v=JSON.parse(e.data)}catch{return}
  if(v.type==='session.updated'&&!s.configured){s.configured=true;clearTimeout(s.connectTimer);s.deadline=setTimeout(()=>{if(live===s){stop('Probno vreme je isteklo. Sačuvan je primljeni transkript.');refresh()}},Math.min(300,TEST.SPEAKING.durations[s.part]+60)*1000);if(s.part===1)speakShort(s,cardOpening(P.slide));else if(s.part===0&&TEST.id==='01'&&!oralState().history[0].length){const openings=['Wir wollen ihn im Krankenhaus besuchen. Wann hast du Zeit?','Unser Kursteilnehmer liegt im Krankenhaus. Wann können wir ihn besuchen?','Wir möchten unseren Kursteilnehmer besuchen. Welcher Tag passt dir?','Hast du diese Woche Zeit für einen Besuch im Krankenhaus?'];speakShort(s,openings[Math.floor(Math.random()*openings.length)])}else planShort(s);}
  if(v.type==='input_audio_buffer.speech_started'){s.speaking=true;if(v.item_id)s.slides.set(v.item_id,P.slide+1);refresh()}
  if(v.type==='input_audio_buffer.speech_stopped'){s.speaking=false;refresh()}
  if(v.type==='input_audio_buffer.committed'){if(v.item_id){s.pending.add(v.item_id);if(!s.slides.has(v.item_id))s.slides.set(v.item_id,P.slide+1)}refresh()}
  if(v.type==='conversation.item.input_audio_transcription.completed'){s.pending.delete(v.item_id);if(!s.seen.has(v.item_id)){s.seen.add(v.item_id);append(s,'student',v.transcript,s.slides.get(v.item_id));if(!closing&&String(v.transcript||'').trim()&&((s.part===1&&correctionState(s))||(s.part!==1&&(s.part!==0||currentPoint()<taskPoints().length)&&(s.part!==2||stage3()<5))))planShort(s)}refresh()}
  if(v.type==='conversation.item.input_audio_transcription.failed'){s.pending.delete(v.item_id);notice='Deo govora nije prepoznat. Ponovi ga.';refresh()}
  if(v.type==='response.output_audio_transcript.done'){const actual=String(v.transcript||'').trim();if(actual&&!s.replay){append(s,'teacher',shortEnough(actual)?actual:(s.planned||simpleFallback(s)));const h=oralState().history[s.part];if(h.at(-1)?.role==='teacher')h.at(-1).rawText=actual;}}
  if(v.type==='response.created'&&v.response?.metadata?.demaxTranslation===undefined&&v.response?.metadata?.demaxPlan===undefined){clearTimeout(s.unlock);s.teacherTalking=true;s.stream.getAudioTracks().forEach(t=>t.enabled=false);refresh()}
  if(v.type==='output_audio_buffer.started'){clearTimeout(s.unlock);s.teacherTalking=true;s.stream.getAudioTracks().forEach(t=>t.enabled=false);refresh()}
  if(v.type==='output_audio_buffer.stopped'&&!s.planning){clearTimeout(s.unlock);s.unlock=setTimeout(()=>unlock(s),400)}
  if(v.type==='response.done'){
   const r=v.response||{},key=r.metadata?.demaxTranslation,plan=r.metadata?.demaxPlan;
   if(plan!==undefined){const draft=(r.output||[]).flatMap(x=>x.content||[]).map(x=>x.text||'').join('').trim();const valid=r.status==='completed'?planResult(s,draft):null;if(valid){speakShort(s,valid.reply,valid.point,valid)}else if(plan==='first'){planShort(s,true)}else{speakShort(s,simpleFallback(s))}return;}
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
oralEnterPart=function(){stop('Pritisni mikrofon za razgovor uživo.');const o=oralState();o.draft='';o.normalized='';o.answerSr='';o.assessment='';o.voiceHint='';o.status='';o.reviewing=false;o.practiceIndex=null;o.practiceMessage='';o.topicMessage='';P.slide=0;renderSpeaking();if(P.part!==1||P.theme!==null)void start()};
resetSpeaking=function(){stop();secret='';legacy.reset()};
oralReview=function(){if(active()&&P.part===1&&live&&!live.teacherTalking){if(P.slide<4){goSpeakingSlide(P.slide+1);return}if(!cardText(4).text.trim()){speakShort(live,cardOpening(4));return}planShort(live);return}return active()?finish():legacy.review()};
goSpeakingSlide=function(i){if(live&&(live.speaking||live.pending.size||live.teacherTalking||closing)){notice='Sačekaj da se govor sačuva pre promene slajda.';refresh();return}if(active()&&P.part===1&&i===P.slide+1&&i<5&&live){if(!cardText(P.slide).text.trim()){speakShort(live,cardOpening(P.slide));return}planShort(live);return}if(active()&&P.part===1&&i<P.slide&&live){P.slide=i;refresh();speakShort(live,cardOpening(i));return}return legacy.slide(i)};
chooseSpeakingTheme=function(i){legacy.theme(i);if(active()&&P.part===1&&P.theme!==null&&!live)void start()};
oralListen=function(i){if(active()&&live?.ready){if(live.teacherTalking)return;live.audioContext?.resume().catch(()=>{});live.audio?.play().catch(()=>{});const t=oralState().history[P.part][i]?.text;if(t)speakShort(live,t,undefined,{replay:true});return}return legacy.listen(i)};
oralChatHTML=function(){const h=oralState().history[P.part];if(!h.some(x=>x.role==='teacher'))return '<section class="v12-prof"><div class="v12-role">Profesorka · Audio Voice</div><div class="v12-prof-text">Profesorka započinje razgovor čim uključiš mikrofon.</div></section>';return legacy.chat()};
oralComposer=function(){
 if(!active())return legacy.composer();
 const o=oralState(),s=live,last=[...o.history[P.part]].reverse().find(x=>x.role==='student'&&(P.part!==1||x.slide===P.slide+1)),on=!!(s?.ready&&!s.muted&&!s.teacherTalking),locked=closing||!!(s&&(!s.ready||s.teacherTalking));
 return '<section class="v12-student '+(on?'voice-active':'')+'"><div class="voice-top"><b>Tvoj odgovor</b><span class="voice-state">'+(s?.teacherTalking?'Profesorka govori…':s?.speaking?'● Slušam te':s&&!s.ready?'Povezivanje…':'')+'</span></div><div class="v12-student-text" lang="de">'+esc(last?.text||'Pritisni mikrofon i odgovori na nemačkom…')+'</div>'+(notice.startsWith('Greška')||notice.startsWith('API:')||notice.startsWith('Povezivanje traje')||notice.startsWith('Poslednji govor')||notice.startsWith('WebRTC')?'<small class="voice-hint">'+esc(notice)+'</small>':'')+'</section><div class="v12-control"><button class="v14-dialog-btn" onclick="sound();oralOpenHistory()">Ceo dijalog</button><div class="v12-mic-wrap"><button class="v12-mic '+(on?'recording':'')+'" onclick="sound();demaxRTToggle()" '+(locked?'disabled':'')+' aria-label="'+(on?'Zaustavi mikrofon':'Pokreni mikrofon')+'">'+(on?'<span class="v12-stop"></span>':'<svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>')+'</button><small>'+(on?'Prestani':'Govori')+'</small></div><button class="v12-right" onclick="sound();'+(P.part===1&&P.slide<4?'goSpeakingSlide(P.slide+1)':'oralReview()')+'" '+(closing||s?.teacherTalking?'disabled':'')+'>'+(P.part===1?(P.slide<4?'Slajd ›':'Završi prezentaciju'):'Završi dijalog')+'</button></div>';
};
const rtStyle=document.createElement('style');rtStyle.textContent='#shell .v20-task-title span{background:linear-gradient(135deg,#e64c51,#b71932)!important;color:white!important;font-size:11px!important;padding:4px 8px!important;border-radius:7px!important;box-shadow:none!important;min-height:0!important}';document.head.append(rtStyle);
renderSpeaking=function(){if(live&&(!active()||live.owner!==P||live.part!==P.part))stop();const result=legacy.render();if(active()&&P.part===2){const t=$('main').querySelector('.oral-topic');if(t&&!t.querySelector('button')){const b=document.createElement('button');b.textContent='Postavka ›';b.className='v12-translate';b.onclick=()=>{sound();oralOpenTask()};t.append(' ',b)}}return result};
window.addEventListener('pagehide',()=>{stop();secret=''});
})();
