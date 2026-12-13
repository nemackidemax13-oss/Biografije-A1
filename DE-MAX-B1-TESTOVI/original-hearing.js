
// Original B1 practice audio: browser speech, not recordings from another exam.
(function(){
if(!window.DEMAX_TEST?.hearingScripts)return;
const originalLoad=loadHearingAudio, originalStop=stopHearing, originalToggle=toggleHearingAudio, originalSync=syncHearingAudio, originalSeek=seekHearing, originalScrub=scrubHearing;
let mode=false,playing=false,paused=false,run=0,pos=0,queue=[],timer=null;
function clearSpeech(){run++;clearTimeout(timer);playing=false;paused=false;if(window.speechSynthesis)window.speechSynthesis.cancel();}
function voiceFor(kind){const list=speechSynthesis.getVoices().filter(v=>/^de[-_]/i.test(v.lang));const pattern=kind==='f'?/katja|anna|hedda|female|amala|vicki|petra|marlene/i:/conrad|stefan|markus|male|hans|klaus|yannick/i;return list.find(v=>pattern.test(v.name))||list[kind==='f'&&list.length>1?1:0];}
function ui(msg){if(!$('hearPlay'))return;$('hearPlay').textContent=playing&&!paused?'Ⅱ Pauza':paused?'▶ Nastavi':'▶ Slušaj';$('hearPosition').textContent=Math.min(pos+1,queue.length)+' / '+queue.length;$('hearSeek').value=queue.length?Math.round(pos/queue.length*1000):0;if(msg)$('hearStatus').textContent=msg;}
function advance(token){if(token!==run||!mode||!playing||paused)return;if(pos>=queue.length){playing=false;ui('Slušanje završeno. Proveri odgovore i pritisni Dalje.');return;}const entry=queue[pos];if(entry[0]===''){timer=setTimeout(()=>{if(token===run){pos++;advance(token)}},entry[1]);return;}const u=new SpeechSynthesisUtterance(entry[0]);u.lang='de-DE';u.rate=.88;const v=voiceFor(entry[1]);if(v)u.voice=v;u.onend=()=>{if(token!==run)return;pos++;ui();timer=setTimeout(()=>advance(token),500)};u.onerror=e=>{if(token!==run)return;playing=false;paused=false;ui('Glas nije dostupan: '+e.error+'. Proveri nemački glas u Chrome-u ili Edge-u.');};speechSynthesis.speak(u);ui('Originalni DE-MAX tekst · nemački glas pregledača');}
stopHearing=function(){clearSpeech();mode=false;return originalStop()};
loadHearingAudio=function(auto,official=false,startAt=0){
 if(H.files[H.part]){clearSpeech();mode=false;return originalLoad(auto,official,startAt);}
 clearSpeech();mode=true;pos=0;H.source='tts';const p=HEARING_PARTS[H.part],src=TEST.hearingScripts[H.part];queue=[];
 if(H.part===0){for(const line of src)queue.push(line,['',4000],line,['',6000]);}
 else{queue.push(...src);if(p.repeat==='2×')queue.push(['',5000],...src);}
 const player=$('hearPlay')?.closest('.hearing-player');
 player?.querySelectorAll('.hear-skip').forEach(b=>b.disabled=true);if($('hearSeek'))$('hearSeek').disabled=true;
 $('hearClip').textContent='Teil '+(H.part+1)+' · '+p.repeat;
 ui(window.speechSynthesis?'Pritisni Slušaj. Demo koristi nemački glas pregledača.':'Pregledač ne podržava izgovor. Možeš učitati svoj originalni MP3.');
};
syncHearingAudio=function(){if(mode){ui();return;}return originalSync()};
toggleHearingAudio=function(){if(!mode)return originalToggle();if(!window.speechSynthesis)return;
 if(playing&&!paused){paused=true;clearTimeout(timer);speechSynthesis.pause();ui('Pauza');return;}
 if(playing&&paused){paused=false;if(speechSynthesis.paused){speechSynthesis.resume();if(!speechSynthesis.speaking)advance(run)}else advance(run);ui();return;}
 clearSpeech();pos=0;playing=true;advance(run);
};
seekHearing=function(s){if(!mode)return originalSeek(s)};
scrubHearing=function(v){if(!mode)return originalScrub(v)};
})();
