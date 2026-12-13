const TEST=window.DEMAX_TEST;
const USE_PAPER=!!TEST.paperPages&&!TEST.nativeSourceLayout;

const DATA=TEST.DATA;
const TRANSLATIONS=TEST.TRANSLATIONS;
const pages=DATA.flatMap((p,i)=>p.articles.map((a,j)=>({p,a,i,j})));
const questions=pages.flatMap(x=>x.a.qs.map(q=>({q,part:x.i})));
const $=id=>document.getElementById(id);
const key='demax-b1-engine-'+TEST.id;
function freshState(){return {screen:-2,answers:{},name:'',end:0,finished:false,font:12,readFont:null,tab:'questions',translation:false}}
let S=freshState();
// A reload or a newly opened link always starts an independent attempt.
try{localStorage.removeItem(key)}catch(e){}
function save(){} // state remains in this open page only
window.addEventListener('pageshow',e=>{if(e.persisted){resetHearing();resetSpeaking();W=newWriting();if($('dialog').open)$('dialog').close();S=freshState();render()}});
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function count(){return Object.keys(S.answers).length}
function info(q,part){return part===2?{n:q[0],text:q[1],opts:[],correct:q[2],why:q[3]}:{n:q[0],text:q[1],opts:q.slice(2,-2),correct:String(q[q.length-2]),why:q[q.length-1]}}
function right(q,part){let x=info(q,part);return S.answers[x.n]===x.correct}
function clock(){if(P.active){speakingClock();return}if(W.active){if(!W.done)writingClock();return}if(H.active){if(!H.done)hearingClock();return}let t=S.end?Math.max(0,Math.ceil((S.end-Date.now())/1000)):3900;if(S.finished&&S.remaining!=null)t=S.remaining;let tm=$('timer');if(tm){tm.textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');tm.classList.toggle('urgent',t<300&&!S.finished);}if(S.end&&!S.finished&&t===0)finish(true)}
setInterval(clock,500);
let audioCtx;
function sound(type='nav'){try{let C=window.AudioContext||window.webkitAudioContext;if(!C)return;let c=audioCtx||(audioCtx=new C());if(c.state==='suspended')c.resume().catch(()=>{});let t=c.currentTime;let tones=type==='answer'?[740,990]:[520,670];tones.forEach((hz,k)=>{let o=c.createOscillator(),g=c.createGain(),at=t+k*.048;o.type='sine';o.frequency.setValueAtTime(hz,at);g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.07,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+.08);o.connect(g);g.connect(c.destination);o.start(at);o.stop(at+.085)})}catch(e){}}
function setAnswer(n,v){if(S.finished)return; if(v!==''&&S.answers[n]===String(v))v='';if(v==='')delete S.answers[n];else S.answers[n]=String(v);save();sound('answer');let el=document.getElementById('q'+n);if(el)el.querySelectorAll('.choice').forEach(b=>{let selected=b.dataset.value===String(v);b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected))});update();if(pages[S.screen]?.i===2){document.querySelectorAll('select.match').forEach(sel=>Array.from(sel.options).forEach(op=>{op.disabled=op.value!==''&&op.value!=='0'&&Object.entries(S.answers).some(([k,x])=>Number(k)>=13&&Number(k)<=19&&Number(k)!==Number(sel.dataset.n)&&x===op.value)}));document.querySelectorAll('.ad').forEach(ad=>ad.classList.toggle('used',Object.values(S.answers).includes(ad.dataset.ad)))}}
function update(){updateOverallProgress();document.querySelectorAll('[data-part]').forEach(b=>{let qs=questions.filter(x=>x.part===Number(b.dataset.part));b.classList.toggle('partdone',qs.every(x=>S.answers[x.q[0]]!=null))});document.querySelectorAll('[data-jump]').forEach(b=>b.classList.toggle('done',S.answers[b.dataset.jump]!=null))}
function go(n,tab='questions'){sound();S.screen=n;S.tab=tab;save();render()}
function start(){libraryMark('selected');S.font=12;S.name=$('name')?.value.trim()||S.name||'';if(S.end&&!S.finished){go(Number.isInteger(S.resumeScreen)?S.resumeScreen:0);return}S.end=Date.now()+3900000;S.finished=false;S.answers={};go(0)}
function backStep(){let m=$('main');if(m.classList.contains('tasks-only')){setExamView(false);return}if(m.scrollTop>25){sound();m.scrollTop=0;return}if(S.screen>0){go(S.screen-1);return}S.resumeScreen=0;go(-1)}
function nextStep(){if(S.screen<pages.length-1){go(S.screen+1);return}sound();let d=$('dialog');d.innerHTML='<h2>Lesen → Hören</h2><p>Odgovoreno: <b>'+count()+' / 30</b>.</p><p>Završi Lesen i pogledaj rezultat. Zatim možeš preći na Hören.</p><div class="actions"><button class="dialogbtn neutral" onclick="document.getElementById(\'dialog\').close()">Nazad</button><button class="dialogbtn next" onclick="finish(false)">Rezultat Lesen</button></div>';d.showModal()}
function setFont(d){
 sound();let m=$('main');
 if(m.classList.contains('part-one')&&m.classList.contains('text-only')){
  let source=m.querySelector('.layout>.source'),current=S.readFont??parseFloat(source?.style.getPropertyValue('--fit-font'));
  if(!Number.isFinite(current))current=S.font;
  S.readFont=Math.min(28,Math.max(7,current+d));
 }else{S.font=Math.min(25,Math.max(12,S.font+d));document.documentElement.style.setProperty('--font',S.font+'px')}
 save();refreshSheetSize()
}
function setExamView(tasks,animate=true){
 let m=$('main');if(!m.classList.contains('exam-sheet'))return;
 if(animate)sound();
 m.classList.toggle('tasks-only',tasks);m.classList.toggle('text-only',!tasks);
 $('viewTasks')?.setAttribute('aria-pressed',String(tasks));$('viewText')?.setAttribute('aria-pressed',String(!tasks));
 S.tab=tasks?'questions':m.classList.contains('part-three')?'ads':'text';save();m.scrollTop=0;
 let l=m.querySelector('.layout');if(l){l.scrollTop=0;if(animate){l.classList.remove('sheet-reveal');void l.offsetWidth;l.classList.add('sheet-reveal')}}
 let s=m.querySelector('.source');if(s)s.scrollTop=0;
 refreshSheetSize();
}
function toggleTasks(){setExamView(!$('main').classList.contains('tasks-only'))}
function example(a){return a.example?'<div class="example"><b>Beispiel 0</b>'+esc(a.example.split(/\s*—\s*/)[0])+'</div>':''}
function question(q,part){let x=info(q,part),html='<div class="question" id="q'+x.n+'"><div class="qhead"><span class="num">'+x.n+'</span><span>'+esc(x.text)+'</span></div>';if(part===2){let val=S.answers[x.n];html+='<button class="ad-picker '+(val!=null?'chosen':'')+'" data-picker="'+x.n+'" onclick="openAdPicker('+x.n+')" aria-label="Izaberi oglas za zadatak '+x.n+'"><span class="ad-value">'+(val==null?'Oglas':esc(val))+'</span><span class="ad-arrow">▼</span></button>'}else{html+='<div class="options '+(x.opts.length===2?'two':'')+'">'+x.opts.map((v,i)=>'<button class="choice '+(S.answers[x.n]===String(i)?'selected':'')+'" aria-pressed="'+(S.answers[x.n]===String(i))+'" data-value="'+i+'" onclick="setAnswer('+x.n+',\''+i+'\')">'+(x.opts.length===3&&!USE_PAPER?'<span class="letter">'+String.fromCharCode(97+i)+'</span>':'')+'<span>'+esc(v)+'</span></button>').join('')+'</div>'}return html+'</div>'}


const HEARING_DATA=TEST.HEARING_DATA;
const HEARING_PARTS=TEST.HEARING_PARTS;
function newHearing(){return {active:false,done:false,part:0,answers:{},end:0,font:12,translation:false,clip:0,source:'',files:{},positions:{},audio:null,autoTimer:null,autoAllowed:false}}
let H=newHearing();
function hearTime(t){t=Math.max(0,Math.floor(Number(t)||0));return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
function cancelHearingAutoplay(){clearTimeout(H.autoTimer);H.autoTimer=null;H.autoAllowed=false}
function stopHearing(){cancelHearingAutoplay();if(H.audio){let a=H.audio;a.pause();H.positions[H.part+':'+H.clip]=a.currentTime||0;a.onloadedmetadata=null;a.onerror=null;H.audio=null;a.removeAttribute('src');a.load()}}
function resetHearing(){stopHearing();Object.values(H.files).forEach(v=>URL.revokeObjectURL(v));H=newHearing()}
function startHearing(){
 sound();if(H.done){H.active=true;renderHearingResult();return}
 H.active=true;if(!H.end)H.end=Date.now()+2400000;
 renderHearing(true)
}
function hearingClock(){let tm=$('timer');if(!tm)return;let rem=Math.max(0,Math.ceil((H.end-Date.now())/1000));tm.textContent=hearTime(rem);tm.classList.toggle('urgent',rem<300&&!H.done);if(!H.done&&H.end&&rem===0)finishHearing()}
function hearingQuestion(q){
 const [n,txt,opts,key,sr,trs]=q;let two=opts.length===2,speaker=n>=23;
 return '<div class="question" id="hq'+n+'"><div class="qhead"><span class="num">'+n+'</span><span>'+esc(txt)+(H.translation?'<small class="hear-sr">'+esc(sr)+'</small>':'')+'</span></div><div class="options '+(two?'two':speaker?'speaker-options':'')+'">'+opts.map((v,k)=>'<button class="choice '+(H.answers[n]===k?'selected':'')+'" aria-pressed="'+(H.answers[n]===k)+'" data-hvalue="'+k+'" onclick="hearAnswer('+n+','+k+')">'+(!two&&!USE_PAPER?'<span class="letter">'+String.fromCharCode(97+k)+'</span>':'')+'<span>'+esc(v)+(H.translation&&!speaker?'<small class="hear-sr">'+esc(two?(k===0?'Tačno':'Netačno'):(trs?.[k]||''))+'</small>':'')+'</span></button>').join('')+'</div></div>'
}
function hearingQuestions(){
 let p=HEARING_PARTS[H.part],qs=HEARING_DATA.filter(q=>q[0]>=p.from&&q[0]<=p.to);
 if(USE_PAPER)return paperMarkup([9+H.part])+'<section class="paper-answers" id="paperAnswers"><h2>Odgovori · Teil '+(H.part+1)+'</h2>'+qs.map(hearingQuestion).join('')+'</section>';
 let ex=TEST.hearingExamples[H.part]||'';
 let instruction=esc(p.instruction).replace(/\b(zweimal|einmal)\b/g,'<strong class="hear-frequency">$1</strong>');
 let groups=H.part===0?Array.from({length:5},(_,i)=>'<section class="hear-text-group" aria-label="Text '+(i+1)+'"><h3 class="text-heading"><span>Text '+(i+1)+'</span><span class="hear-frequency">Text zweimal · 1. / 2. Hören</span></h3>'+qs.slice(i*2,i*2+2).map(hearingQuestion).join('')+'</section>').join(''):qs.map(hearingQuestion).join('');
 return '<div class="hear-instruction" lang="de">'+instruction+(p.context?'<br><i>'+esc(p.context)+'</i>':'')+(H.translation?'<small class="hear-sr">'+esc(p.sr)+'</small>':'')+'</div>'+ex+groups
}
function hearAnswer(n,k){
 if(H.done)return;sound('answer');if(H.answers[n]===k)delete H.answers[n];else H.answers[n]=k;
 $('hq'+n)?.querySelectorAll('.choice').forEach(b=>{let on=H.answers[n]===Number(b.dataset.hvalue);b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))});updateOverallProgress()
}
function hearTranslate(){if(USE_PAPER){$('paperAnswers')?.scrollIntoView({block:'start'});return}sound();H.translation=!H.translation;let el=$('hearContent'),y=el.scrollTop;el.innerHTML=hearingQuestions();el.scrollTop=y;$('hearTranslate').setAttribute('aria-pressed',String(H.translation));requestAnimationFrame(fitHearingFour)}
function fitHearingFour(){if(USE_PAPER)return;
 const m=$('main'),el=$('hearContent');if(!el||!m.classList.contains('hear-part-4'))return;
 let size=H.font;el.style.setProperty('--hear-fit',size+'px');
 while(el.scrollHeight>el.clientHeight+1&&size>8.5){size-=.25;el.style.setProperty('--hear-fit',size+'px')}
 if(el.scrollHeight<=el.clientHeight+1)el.scrollTop=0;
}
function hearFont(delta){if(USE_PAPER){paperZoomBy(delta*15);return}sound();H.font=Math.max(10,Math.min(25,H.font+delta));document.documentElement.style.setProperty('--font',H.font+'px');requestAnimationFrame(fitHearingFour)}
window.addEventListener('resize',()=>requestAnimationFrame(fitHearingFour),{passive:true});
window.visualViewport?.addEventListener('resize',()=>requestAnimationFrame(fitHearingFour),{passive:true});
function renderHearing(auto=false){
 stopHearing();let m=$('main'),f=$('footer'),tools=$('tools');tools.classList.add('hidden');f.classList.remove('focus-footer');f.classList.add('exam-footer');m.className='main hearing-sheet hear-part-'+(H.part+1)+' enter'+(USE_PAPER?' paper-hearing':'');
 document.documentElement.style.setProperty('--font',H.font+'px');let p=HEARING_PARTS[H.part];
 m.innerHTML='<div class="hearing-nav">'+HEARING_PARTS.map((x,i)=>'<button class="'+(H.part===i?'active':'')+'" onclick="goHearing('+i+')">Teil '+(i+1)+'</button>').join('')+'</div><div class="hearing-heading"><h1>Hören · Teil '+(H.part+1)+'</h1><span class="hear-repeat">'+(p.repeat==='2×'?'Text zweimal':'Text einmal')+'</span><span id="timer" class="timer">40:00</span></div><div class="hearing-player"><div class="hear-line"><button id="hearPlay" class="hear-play" onclick="toggleHearingAudio()">▶ Slušaj</button><button class="hear-skip" onclick="seekHearing(-10)">−10 s</button><input type="range" min="0" max="1000" value="0" id="hearSeek" class="hear-seek" aria-label="Pozicija snimka" oninput="scrubHearing(this.value)"><button class="hear-skip" onclick="seekHearing(10)">+10 s</button><span id="hearPosition" class="hear-clock">00:00 / 00:00</span></div><div class="hear-line"><span id="hearClip" class="hear-small"></span><button class="hear-source-button" onclick="document.getElementById(\'hearFile\').click()">Učitaj snimak</button><input id="hearFile" class="hear-audio-file" type="file" accept="audio/*,.mp3" multiple onchange="useHearingFiles(this.files)"></div><div id="hearStatus" class="hear-status">Učitavanje snimka…</div><audio id="hearAudio" preload="metadata" playsinline></audio></div><div class="hearing-content" id="hearContent">'+hearingQuestions()+'</div>';
 f.innerHTML='<div class="left-controls"><button class="btn back" onclick="backHearing()">‹ Nazad</button><button id="hearTranslate" class="translate-key" aria-pressed="'+H.translation+'" onclick="hearTranslate()">Prevod</button></div><button class="font-key" onclick="hearFont(-1)">A−</button><button class="font-key" onclick="hearFont(1)">A+</button><button class="btn next" onclick="nextHearing()">Dalje ›</button>';
 H.audio=$('hearAudio');let a=H.audio;
 a.addEventListener('timeupdate',syncHearingAudio);a.addEventListener('durationchange',syncHearingAudio);a.addEventListener('play',syncHearingAudio);a.addEventListener('pause',syncHearingAudio);a.addEventListener('ended',hearingEnded);
 loadHearingAudio(auto,false,0);if(USE_PAPER){mountPaper();const tr=$('hearTranslate');if(tr){tr.textContent='Odgovori';tr.setAttribute('aria-label','Idi na odgovore');}}hearingClock();updateOverallProgress();requestAnimationFrame(fitHearingFour)
}
function loadHearingAudio(auto,official=false,startAt=0){
 cancelHearingAutoplay();H.autoAllowed=auto;
 let a=H.audio,part=H.part,clip=H.clip,p=HEARING_PARTS[part],status=$('hearStatus');if(!a)return;
 let local=H.files[part];a.closest('.hearing-player')?.classList.remove('audio-error');
 H.source=local?'file':official?'official':'repo';
 let src=local||(!official?TEST.audioFiles[part]:(TEST.audioFallbackBase?TEST.audioFallbackBase+p.clips[clip]+(TEST.audioFallbackExtension||'.mp4'):''));
 $('hearClip').textContent=official&&p.clips.length>1?(clip===0?'Beispiel':'Text '+clip)+' · '+p.repeat:'Teil '+(part+1)+' · '+p.repeat;
 status.textContent=local?'Tvoj MP3 snimak':official?'Audio-sekvenca model-testa':'Učitavanje originalnog snimka…';
 a.onloadedmetadata=()=>{if(H.audio!==a)return;let pos=H.positions[part+':'+clip]||0;if(pos>0&&pos<a.duration)a.currentTime=pos;syncHearingAudio()};
 a.onerror=()=>{if(H.audio!==a)return;if(H.source==='repo'&&!H.files[part]&&TEST.audioFallbackBase){delete H.positions[part+':'+clip];loadHearingAudio(H.autoAllowed,true,startAt);return}a.closest('.hearing-player')?.classList.add('audio-error');status.textContent='Snimak nije dostupan.';syncHearingAudio()};
 a.src=src;a.load();
 if(auto){const play=()=>{H.autoTimer=null;if(H.audio!==a||!H.autoAllowed)return;a.play().catch(()=>{if(H.audio===a&&$('hearStatus'))$('hearStatus').textContent='Pritisni Slušaj za pokretanje.'})};if(startAt>Date.now())H.autoTimer=setTimeout(play,startAt-Date.now());else play()};
}
function syncHearingAudio(){let a=H.audio;if(!a||!$('hearPlay'))return;let d=Number.isFinite(a.duration)?a.duration:0;$('hearPlay').textContent=a.paused?'▶ Slušaj':'Ⅱ Pauza';$('hearPosition').textContent=hearTime(a.currentTime)+' / '+hearTime(d);$('hearSeek').value=d?Math.round(a.currentTime/d*1000):0;if(d)a.closest('.hearing-player')?.classList.remove('audio-error')}
function toggleHearingAudio(){let a=H.audio;if(!a)return;cancelHearingAutoplay();if(a.paused){a.play().catch(()=>{if(a.error){a.closest('.hearing-player')?.classList.add('audio-error');$('hearStatus').textContent='Snimak nije dostupan.'}})}else a.pause()}
function seekHearing(s){let a=H.audio;if(a&&Number.isFinite(a.duration))a.currentTime=Math.max(0,Math.min(a.duration,a.currentTime+s))}
function scrubHearing(v){let a=H.audio;if(a&&Number.isFinite(a.duration))a.currentTime=a.duration*Number(v)/1000}
function useHearingFiles(files){
 if(!files?.length)return;let a=H.audio;if(a)a.pause();
 let chosen=Array.from(files),changed=false;
 chosen.forEach((file,i)=>{let match=file.name.match(/(?:HV|Teil)[\s_-]*([1-4])/i);let part=match?Number(match[1])-1:chosen.length===1?H.part:i;if(part<0||part>3)return;if(H.files[part])URL.revokeObjectURL(H.files[part]);H.files[part]=URL.createObjectURL(file);Object.keys(H.positions).filter(k=>k.startsWith(part+':')).forEach(k=>delete H.positions[k]);if(part===H.part)changed=true});
 if(changed){H.clip=0;loadHearingAudio(true)}else if($('hearStatus'))$('hearStatus').textContent='MP3 snimci su učitani za naredne delove.'
}
function hearingEnded(){
 let p=HEARING_PARTS[H.part];
 if(H.source==='official'&&H.clip<p.clips.length-1){delete H.positions[H.part+':'+H.clip];H.clip++;loadHearingAudio(true,true);return}
 if(H.part<3){goHearing(H.part+1);return}
 if($('hearStatus'))$('hearStatus').textContent='Slušanje završeno. Proveri odgovore i pritisni Dalje.'
}
function goHearing(i){if(i<0||i>3||H.done)return;stopHearing();H.part=i;H.clip=0;renderHearing(true)}
function backHearing(){if(H.part>0){goHearing(H.part-1);return}stopHearing();H.active=false;if(S.finished){render();return}S.screen=-2;render()}
function nextHearing(){if(H.part<3){goHearing(H.part+1);return}sound();let d=$('dialog');d.innerHTML='<h2>Završi Hören?</h2><p>Odgovoreno: '+Object.keys(H.answers).length+' / 30</p><div class="actions"><button class="dialogbtn neutral" onclick="document.getElementById(\'dialog\').close()">Nazad</button><button class="dialogbtn next" onclick="finishHearing()">Rezultat</button></div>';d.showModal()}
function finishHearing(){if(H.done)return;stopHearing();H.done=true;if($('dialog').open)$('dialog').close();renderHearingResult()}
function renderHearingResult(){if(HEARING_DATA.some(q=>!Number.isInteger(q[3]))){let m=$('main');m.className='main enter';$('tools').classList.add('hidden');$('footer').classList.remove('exam-footer');m.innerHTML='<div class="full"><div class="card"><h2>Hören završen</h2><p>Odgovoreno: '+Object.keys(H.answers).length+' / 30</p><p>Ključ rešenja još nije potvrđen; bodovi nisu izračunati.</p></div>'+HEARING_DATA.map(q=>'<div class="card review"><h3>'+q[0]+'. '+esc(q[1])+'</h3><p>Tvoj odgovor: '+esc(q[2][H.answers[q[0]]]||'Nije odgovoreno')+'</p></div>').join('')+'</div>';$('footer').innerHTML='<button class="btn back" onclick="returnFromHearing()">‹ Nazad</button><button class="btn next" onclick="repeatHearing()">Ponovi Hören</button><button class="btn next" onclick="startWriting()">Schreiben ›</button>';$('footer').classList.add('write-result-footer');updateOverallProgress();return}let score=HEARING_DATA.filter(q=>H.answers[q[0]]===q[3]).length,percent=Math.round(score*100/30),m=$('main');m.className='main enter';$('tools').classList.add('hidden');$('footer').classList.remove('exam-footer');m.innerHTML='<div class="full"><div class="card"><div class="eyebrow" style="text-align:center;color:#315787">DE-MAX TUTIN · HÖREN</div><div class="resultscore">'+score+'<small>/30</small></div><div class="status '+(score>=18?'':'fail')+'">'+(score>=18?'Bestanden':'Nicht bestanden')+' · '+percent+'%</div></div><div class="card"><h2>Rezultat po delovima</h2>'+HEARING_PARTS.map((p,i)=>'<div class="row"><span>Teil '+(i+1)+'</span><span>'+HEARING_DATA.filter(q=>q[0]>=p.from&&q[0]<=p.to&&H.answers[q[0]]===q[3]).length+'/'+(p.to-p.from+1)+'</span></div>').join('')+'</div><h2>Rešenja</h2>'+HEARING_DATA.map(q=>'<div class="card review '+(H.answers[q[0]]===q[3]?'':'wrong')+'"><h3>'+q[0]+'. '+esc(q[1])+'</h3><p>Tvoj odgovor: '+esc(q[2][H.answers[q[0]]]||'Nije odgovoreno')+'</p><p class="right">Tačan odgovor: '+esc(q[2][q[3]])+'</p></div>').join('')+'</div>';$('footer').innerHTML='<button class="btn back" onclick="returnFromHearing()">‹ Nazad</button><button class="btn next" onclick="repeatHearing()">Ponovi Hören</button><button class="btn next" onclick="startWriting()">Schreiben ›</button>';$('footer').classList.add('write-result-footer');updateOverallProgress()}
function returnFromHearing(){$('footer').classList.remove('write-result-footer');stopHearing();H.active=false;S.screen=-2;if(S.finished)result();else render()}
function repeatHearing(){$('footer').classList.remove('write-result-footer');const files=H.files;H.files={};resetHearing();H.files=files;startHearing()}

const COVER_LOGO='data:image/webp;base64,UklGRq4HAABXRUJQVlA4IKIHAADQIQCdASpwAHAAPtVepU4oJSMiKncNEQAaiWwAyu473F9pPFWSU1m+R/pvUbtpf2e9QH7aeth6JP+Lvj/oAeXP7J37ucHrbEIzlw/8i/IeOPkmOn3OKtSax5Z/n/Mf/4MNrJ//VMLGB32juk3x01EiBD9YcW5Cn3KkIRxug8EeL0qmS1fSNe2mQlHZG57xp1/9M/6GmgYb0j7RuXvevP6ebH/96pYwftVfgKHVqExXIpWyqM5r1W6Ia5TPsrESH0gHE2B52jG018NRPY9GS4o/ZbZVgO8ZOOJtzOsJy7WiuoFNc8tUa/OU0Nkx6bef/f9bdYGpaiQN/LaUJ+BuDADmfLYipWGMy1sw0mqWYunRD82nl2WGdAAA/vsNDbX4UoJ+DThMS6jRcYtUZqs5bWCoOl89Iwp5pXVUfayBWxt58k4yPeSAI41t2eu9qBdjVw+MSfycs6/zWNxy6/BhPnmi6Llq3Aen/PYQDRQy+aLNJqqlahx57AYsFRyagC7BVoqZPUqc7MLckxR5hA1BeDT8Cj4q6U2t5w6VhlQ1S3WZ1LQGBhaR+UNlVz6GjDuT8+L4XF5LtCF4Rc8dto/bhGDfYOvZ9IY84zaIi/x6gNcQhkAdutdxEEkyL0Xqs0P//kCMEZGrv+P4FY5xVO360QnvjKjMzQ60HAkT/oGCmJfmztaP4BE8j3d2BvQXx/o/wZjN07+TUPvCJKp5a3sJoJhwxrhCL9wrfb0mPMEi0u8uuWpp92tHaZdlrf8slCclYP69tW7948JIxZn0uqPb0biDQP/YSnD0jxbfsoEzyr4yi802tj7pDk5TsPIb6TTs7rBNObKzGyoFapucdwhC+6cL3AOSP2xuCah22an/erFa2d/14ieODv9nHRsq8GW8Odfc2VUg2xIlRLL1MQ7EKs1R948GHMCsE2hG4PB/lJCEASeZo+X49EGH8hB3VaSk2NBrqcB4ZJxDnsGGYcPZPuZibxNRjdBUIwc5LZzHlB69bdKrTmHx91zx+/sBdUBdiaeOEhod7p5r2v76UKifhUIfZ6NxrwrZpPt4hkMOYJm4KaHOPJUN4ZvcjPCYTIXkfR2fhuQRWZTHO08fpvspAIK1xAvzgTxbTt8BGJlx/XOedfex6Fl+JQd1EMhIDoss88mFjnjEHRCKXEUVSCPNhYEluCqjBjFwIt37EfMw4hnTmf3IDhWQ6Li32159Jwr4ntZOY+2wJBHTKx14bnDEddlfNaEd9zz9kP2O3gWpYuKYRZj8kJnh+ynClTdRgizLPNod9zqz35lGR/Ire4KmXAODfXr951UcD9xLjqZmZSJJhHBseLMqZtq9CAH/HivdqbpOWnenaRwAM2c1J5SW6gmKZDeAQKF7xuUmVWAzfmo/5/IKZqehEeM2k9Zvur6DN759WseiWirKLCltlHyV4ycKiYzEXraFQq41rie/8HKkBqSE5ZFp91uS6E5OtkVAr7O2UKcJkTy/qXe1K14Osu8ik8t7mokg7feySsbJRxm09vkv3QK9rPEDnmXtRNtXz+AAgvLWg3plI1Ap5ZhSV7P8+29aS01weYEmpKzBcaPh7Du0GdJ+WEviWUyAVnMEMJx5exxIx1CJtIJ1odWwsa5B9TC4lc6lrSkrcAYBfQjl+aCGRRjYj3auTkgxRX6VFF11hIUxeTHaYzWWyVdvhOFBqK7KEEQRdGpPhH7uiNrMhhKZmRgQCDWTDCzthuU9nTbdTmQRp4+QVKm0o9cW7phwL3cHeLT1vfFcWDqav/cB6OOpji74AiaGHUeo5RIS2xjeR75ewjHHKuPve3vGx3On784qE+ZtDl5PMWXrHZHeDqso0dX1YXmsLAP90FWCHnKSW7LZjVvw4i/zUTGvUmGprumySAqdouKD8h5b84LSqlJQWHilaFQyBnJEhVHnyd3bL28JiNj4wVCDeSpEdB8vQpKNNdzY5syOLW3b0f8PqTp6vOcU0o+XFeJeI57P8bUCZ3O8SJGgQC6MCni8/C4Zw5F9y1By+lZZWupZ74N+CDOpMx+2q3jSY4Vf/h5wXBdVby25IgaWh/zcD7dDOXfj/2hv2xkxvKsZkjesa94FIGSHIZFuCO1CBH7LRAwLYsqVj6cb5O+M3mUAi0m+6OFG1cWJDYWPz855z8vr830wTp0bnqDS/TgAxNXnvJNtHnxfybwAfOmwXHzp9GdFGwIF1AcCThOw+tZafW37wnT7+rxlhnPdOKXrWJ+fs18KlTSk+b9n1vI5JtzAe5lbZT8Cb4JGt9AE1ubf2PH/mCSL0KcoijwAlptcuEDeg1xiAGf7oMIsyLyeyD6VjJD77zrBCnDx7uT8rJKUfF1kTFSln0SifdMdnA3kT0W3c7LV/y3cUzl6FtZ3p3isRrysd2pYV7yaXYGSoZA+Gd2mQx7un1bjK0XPWciY1CwxWEt3yQW5P3HBQnCg3YUCVjIzCgOgvhmtI2C1s0gzGA8hMQn8H6uf+BRTOvC57uFYTHwMfgoAl3J6X2jo1pA7tSQMDMoyV6C0CXhpAMCCTMveY7BtocqR4SvxW+lLT/gGoOE5Ptqcvij2znPVUtj8EQlMaimJ2Y6XjgDrRrT0Earu4M/YcAAA';

// V12: retain only the library completion indicator, not exam answers or recordings.
const libraryStatusKey='demax-b1-library-status-v1';
const libraryFullTest=!new URLSearchParams(location.search).has('section');
function libraryMark(status){
 if(!libraryFullTest)return;
 try{const state=JSON.parse(localStorage.getItem(libraryStatusKey)||'{}');if(state[TEST.id]!==status){state[TEST.id]=status;localStorage.setItem(libraryStatusKey,JSON.stringify(state))}}catch(e){}
}
function libraryUpdate(){
 if(!libraryFullTest)return;
 const writingChecked=W.done&&W.results.every(Boolean);
 const oralChecked=!TEST.SPEAKING||(P.phase==='done'&&P.oral?.reviews?.length===3&&P.oral.reviews.every(r=>r&&('score' in r?typeof r.score==='number'&&Number.isFinite(r.score):typeof r.summary==='string'&&!!r.summary.trim()&&!/nije dostupna|nije povezana/i.test(r.summary))));
 if(S.finished&&H.done&&HEARING_DATA.every(q=>Number.isInteger(q[3]))&&writingChecked&&oralChecked)libraryMark('complete');
}
function libraryReturn(){sound();setTimeout(()=>location.href='index.html?v=45',145)}

function updateOverallProgress(){
 libraryUpdate();
 let pct=(S.finished?25:Math.min(24.9,count()/30*25))+(H.done?25:Math.min(24.9,Object.keys(H.answers).length/30*25))+(W.done?25:W.answers.filter(x=>x.trim()).length/3*24.9)+(TEST.SPEAKING?(P.phase==='done'?25:P.completed.filter(Boolean).length/3*24.9):0);if(!TEST.SPEAKING)pct=Math.min(100,pct*4/3);
 let bar=$('overallBar'),strip=$('overallStrip');if(bar)bar.style.width=pct+'%';if(strip){strip.setAttribute('aria-valuenow',String(Math.round(pct)));strip.title='Ukupan napredak testa: '+Math.round(pct)+'%'}
}
function showCover(m,f){
 m.className='main test-cover enter';
 const mods=[['Lesen','65 min','30 zadataka',''],['Hören','40 min','30 zadataka',''],['Schreiben','60 min','3 zadatka',''],['Sprechen','15 min','3 zadatka','']];
 m.innerHTML='<div class="test-cover-wrap"><div class="test-cover-hero"><img class="test-cover-logo" src="'+COVER_LOGO+'" alt="De-Max Tutin"><h1>'+esc(TEST.title)+'</h1></div><div class="test-module-list">'+mods.map(x=>'<div class="test-module"><strong>'+x[0]+'</strong><span>'+x[1]+' · '+x[2]+'</span></div>').join('')+'</div></div>';
 f.innerHTML='<button class="btn back" style="background:linear-gradient(135deg,#397fca,#205ba5);color:#fff;border-color:#205ba5;box-shadow:0 2px 6px #205ba530" onclick="libraryReturn()">‹ Biblioteka</button><button class="btn next" onclick="go(-1)">Dalje ›</button>';update();clock();
}

/* V43 – original-paper questions, shared exam controls and official scoring. */
let paperZoom=100,paperDocument=null;
function paperMarkup(nums){
 return '<section class="card paper-panel" id="paperSource"><div class="paper-caption"><b>Originalni zadaci</b><span>Pročitaj i označi odgovore ispod.</span></div>'+nums.map(n=>'<div class="paper-page" data-paper-page="'+n+'" style="--paper-width:'+paperZoom+'%;--paper-font:'+(paperZoom/100*12)+'px"><div class="paper-page-label">Strana '+n+(TEST.pdfFile?' · <a target="_blank" rel="noopener" href="'+esc(encodeURI(TEST.pdfFile))+'#page='+n+'">Otvori PDF</a>':'')+'</div><canvas hidden aria-label="Originalna strana '+n+'"></canvas><pre class="paper-fallback" lang="de">'+esc(TEST.paperPages[n]||'')+'</pre></div>').join('')+'</section>';
}
function paperZoomBy(delta){paperZoom=Math.max(75,Math.min(220,paperZoom+delta));document.querySelectorAll('.paper-page').forEach(e=>{e.style.setProperty('--paper-width',paperZoom+'%');e.style.setProperty('--paper-font',(paperZoom/100*12)+'px')});}
function mountPaper(){
 if(!TEST.pdfFile)return;
 if(!paperDocument){paperDocument=import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs').then(lib=>{lib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';return lib.getDocument({url:encodeURI(TEST.pdfFile)}).promise}).catch(()=>null)}
 const nodes=Array.from(document.querySelectorAll('.paper-page'));
 paperDocument.then(async doc=>{if(!doc||doc.numPages!==16)return;for(const node of nodes){if(!node.isConnected)continue;try{const page=await doc.getPage(Number(node.dataset.paperPage)),vp=page.getViewport({scale:1.8}),canvas=node.querySelector('canvas');if(!canvas||!node.isConnected)continue;canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;if(node.isConnected){canvas.hidden=false;node.querySelector('.paper-fallback').hidden=true}}catch(e){console.warn('Originalna strana: prikazan tekstualni rezervni prikaz.',e)}}});
}
function renderPaperReading(m,f,p,a,i,j){
 m.className='main pdf-exam enter';m.innerHTML='<div class="parthead"><h1>Lesen · '+esc(p.title)+(p.articles.length>1?' · '+(j+1)+'/2':'')+'</h1><span id="timer" class="timer">65:00</span><span class="chip">'+p.time+' Min.</span></div>'+(i===1?'<div class="part-two-nav">'+p.articles.map((art,k)=>'<button class="'+(j===k?'active':'')+'" onclick="go('+pages.findIndex(z=>z.i===i&&z.j===k)+')">Text '+(k+1)+'</button>').join('')+'</div>':'')+'<div class="paper-actions"><button class="btn neutral" onclick="document.getElementById(\'paperSource\').scrollIntoView({block:\'start\'})">Tekst / zadaci</button><button class="btn next" onclick="document.getElementById(\'paperAnswers\').scrollIntoView({block:\'start\'})">Odgovori ↓</button></div>'+paperMarkup(a.paper)+'<section id="paperAnswers" class="paper-answers"><h2>'+esc(a.title)+'</h2>'+a.qs.map(q=>question(q,i)).join('')+'</section>';
 f.classList.add('exam-footer');f.innerHTML='<button class="btn back" onclick="backStep()">‹ Nazad</button><button class="font-key" onclick="paperZoomBy(-15)">A−</button><button class="font-key" onclick="paperZoomBy(15)">A+</button><button class="btn next" onclick="nextStep()">Dalje ›</button>';mountPaper();update();clock();
}

function render(){if(P.active){renderSpeaking();return}if(W.active){W.reviewIndex!==null?showWritingCheck(W.reviewIndex):W.done?renderWritingResult():renderWriting();return}if(H.active){H.done?renderHearingResult():renderHearing(false);return}document.documentElement.style.setProperty('--font',S.font+'px');let m=$('main'),f=$('footer'),tools=$('tools');m.className='main enter';f.classList.remove('focus-footer','exam-footer');m.scrollTop=0;tools.classList.toggle('hidden',S.screen<0||S.finished);
if(S.finished){result();return}if(S.screen===-2){showCover(m,f);return}if(S.screen<0){m.classList.add('lesen-intro');m.innerHTML='<div class="intro"><div class="hero"><img class="test-cover-logo" src="'+COVER_LOGO+'" alt="De-Max Tutin"><h1>Priprema Ispita</h1><p class="level">B1 nivo</p></div><div class="tiles"><div class="tile"><strong>5</strong><small>delova</small></div><div class="tile"><strong>30</strong><small>zadataka</small></div><div class="tile"><strong>65</strong><small>minuta</small></div></div><div class="card overview">'+DATA.map(p=>'<div><b>'+p.title+' · '+p.kind+'</b><span>'+p.time+' min</span></div>').join('')+'</div></div>';f.innerHTML='<button class="btn back" onclick="go(-2)">‹ Nazad</button><button class="btn next" onclick="start()">Počni test ›</button>';update();clock();return}
let {p,a,i,j}=pages[S.screen];tools.innerHTML=DATA.map((d,k)=>'<button data-part="'+k+'" class="'+(k===i?'active':'')+'" onclick="go('+pages.findIndex(z=>z.i===k)+')">'+d.title+'</button>').join('');
if(USE_PAPER){renderPaperReading(m,f,p,a,i,j);return}
let heading='<div class="parthead"><h1>'+p.title+(p.articles.length>1?' · '+(j+1)+'/'+p.articles.length:'')+'</h1>'+'<div class="part-three-switch" role="group" aria-label="Izaberi prikaz"><button id="viewTasks" aria-pressed="false" onclick="setExamView(true)">Zadatak</button><button id="viewText" aria-pressed="false" onclick="setExamView(false)">Tekst</button></div>'+'<div id="timer" class="timer" title="Preostalo vreme">65:00</div><span class="chip">'+p.time+' Min. · '+p.kind+'</span></div>'+(i===1?'<div class="part-two-nav" aria-label="Teil 2 – Textauswahl">'+p.articles.map((article,k)=>'<button class="'+(k===j?'active':'')+'" aria-pressed="'+String(k===j)+'" onclick="go('+pages.findIndex(z=>z.i===1&&z.j===k)+')">'+(k+1)+'/2 · Aufgaben '+article.qs[0][0]+'–'+article.qs[article.qs.length-1][0]+'</button>').join('')+'</div>':'')+'<p class="instruction">'+esc(i===1?'Lesen Sie den Text aus der Presse und die Aufgaben '+a.qs[0][0]+' bis '+a.qs[a.qs.length-1][0]+' dazu. Wählen Sie bei jeder Aufgabe die richtige Lösung a, b oder c.':p.instruction)+'</p>';
if(i===3){m.className='main exam-sheet stack-sheet part-four enter';let letters='<div class="letters-list"><article class="card comment" data-comment="0"><h3>Beispiel 0 · '+esc(TEST.commentExampleName)+'</h3><div class="reading">'+esc(a.example.replace(/^[^:]+:\s*/,'').replace(/\s*—\s*(Ja|Nein)$/,''))+'</div></article>'+a.comments.map(c=>'<article class="card comment" data-comment="'+c[0]+'"><h3>'+c[0]+' · '+esc(c[1])+'</h3><div class="reading">'+esc(c[2])+'</div></article>').join('')+'</div>';
m.innerHTML=heading+'<div class="layout"><section class="card source" lang="de"><p class="sub">'+esc(a.sub)+'</p><h2>'+esc(a.title)+'</h2>'+(a.commentSource?'<pre class="native-original-layout">'+esc(a.commentSource)+'</pre>':letters)+'</section><section class="questions" lang="de"><h2>Aufgaben 20–26</h2><div class="example"><b>Beispiel</b><div class="ex-row"><span>0 · '+esc(TEST.commentExampleName)+'</span><div class="ex-options"><span class="ex-answer">Ja</span><span class="ex-answer">Nein</span></div></div></div>'+a.qs.map(q=>question(q,i)).join('')+'</section></div>'}else{
m.className='main exam-sheet enter'+(i===0?' part-one':' stack-sheet')+(i===1?' part-two':'')+(i===2?' part-three':'')+(i===4?' part-five':'');let source=(i===0?'<button class="read-zoom" onclick="openReadingZoom()">↗ Uvećaj tekst</button>':'')+(i===4?'<div class="sub">'+esc(a.sub||'')+'</div><h2>'+esc(a.title)+'</h2>':'<h2>'+esc(a.title)+'</h2><div class="sub">'+esc(a.sub||'')+'</div>')+(a.body?'<div class="reading">'+esc(a.body)+'</div>':'')+(a.adSource?'<pre class="native-original-layout">'+esc(a.adSource)+'</pre>':a.ads?'<div class="adgrid">'+a.ads.map(ad=>'<article role="button" tabindex="0" aria-label="Uvećaj oglas '+ad[0]+'" onclick="openAdZoom(this.dataset.ad)" onkeydown="adZoomKey(event,this)" data-ad="'+ad[0]+'" class="ad '+(ad[0]===TEST.adExample?'example-ad':'')+' '+(Object.values(S.answers).includes(ad[0])?'used':'')+'"><span class="num">'+ad[0]+'</span><span class="zoom-hint" aria-hidden="true">↗</span><h3>'+esc(ad[1])+'</h3><div class="reading">'+esc(ad[2])+'</div></article>').join('')+'</div>':'');
m.innerHTML=heading+'<div class="layout"><section class="card source" lang="de">'+source+'</section><section class="questions" lang="de">'+('<h2>'+(i===4?esc(TEST.partFiveLabel||'')+' · ':'')+'Aufgaben '+a.qs[0][0]+'–'+a.qs[a.qs.length-1][0]+'</h2>')+example(a)+a.qs.map(q=>question(q,i)).join('')+'</section></div>'}
f.classList.add('exam-footer');f.innerHTML='<div class="left-controls"><button class="btn back" onclick="backStep()">‹ Nazad</button><button class="translate-key" aria-pressed="false" onclick="openTranslation()">Prevod</button></div><button class="font-key" onclick="setFont(-1)" aria-label="Smanji slova">A−</button><button class="font-key" onclick="setFont(1)" aria-label="Povećaj slova">A+</button><button class="btn next" onclick="nextStep()">Dalje ›</button>';
setExamView(S.tab!=='text'&&S.tab!=='ads',false);update();clock();applyTranslation();refreshSheetSize()}



function fitTextView(m){
 const source=m.querySelector('.layout>.source');if(!source)return;
 source.classList.remove('fits-screen','text-filled','preview-ads');source.style.removeProperty('--fit-font');source.querySelector('.ad-preview-note')?.remove();
 if(!m.classList.contains('text-only'))return;
 if(m.classList.contains('part-five')||m.classList.contains('part-four'))return;
 if(m.classList.contains('part-three')){
  let note=document.createElement('p');note.className='ad-preview-note';note.textContent='Skroluj za sve oglase · Pritisni oglas za uvećanje.';source.querySelector('.adgrid')?.before(note);
  return;
 }
 if(m.classList.contains('part-one')&&S.readFont!=null){
  source.style.setProperty('--fit-font',S.readFont+'px');
  if(source.scrollHeight<=source.clientHeight+1)source.classList.add('fits-screen');
  return;
 }
 source.scrollTop=0;
 // Respect larger manual font settings. At the default size, find the largest
 // font that fits the actual viewport without changing the content or width.
 let ads=m.classList.contains('part-three'),one=m.classList.contains('part-one'),size=ads?Math.min(S.font,11):S.font,minimum=one?7:ads?7:(S.font>12?S.font:8.5);
 source.style.setProperty('--fit-font',size+'px');
 for(let k=0;k<80&&source.scrollHeight>source.clientHeight+1&&size>minimum;k++){
  size=Math.max(minimum,size-.25);source.style.setProperty('--fit-font',size+'px');
 }
 if(source.scrollHeight<=source.clientHeight+1){source.classList.add('fits-screen','text-filled');if(source.scrollHeight>source.clientHeight+1)source.classList.remove('fits-screen','text-filled')}
 if(ads){let note=document.createElement('p');note.className='ad-preview-note';note.textContent='Pritisni oglas za uvećanje.';source.querySelector('.adgrid')?.before(note);if(source.scrollHeight>source.clientHeight+1){source.classList.remove('fits-screen','text-filled');source.classList.add('preview-ads')}}
}
function refreshSheetSize(){
 let m=$('main');if(!m)return;let p=m.querySelector('.parthead'),q=m.querySelector('.layout>.questions'),l=m.querySelector('.layout');
 m.style.setProperty('--sheet-height',m.clientHeight+'px');m.style.setProperty('--heading-height',(p?p.offsetHeight:34)+'px');
 if(!q||!l)return;
 fitTextView(m);
 if(m.classList.contains('text-only'))return;
 q.style.removeProperty('zoom');q.style.removeProperty('width');q.style.removeProperty('max-width');q.style.setProperty('--answer-fit','0px');q.style.removeProperty('--qfit');
 let only=m.classList.contains('tasks-only'),style=getComputedStyle(m),pad=(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0),ph=p?p.offsetHeight+(parseFloat(getComputedStyle(p).marginBottom)||0):0;
 let subnav=m.querySelector('.part-two-nav'),navHeight=subnav?subnav.offsetHeight+(parseFloat(getComputedStyle(subnav).marginBottom)||0):0;
 let available=Math.max(0,only?l.clientHeight-2:m.clientHeight-pad-ph-navHeight-3);
 if((only||m.classList.contains('part-five')||m.classList.contains('part-two'))&&(m.classList.contains('part-three')||m.classList.contains('part-five')||m.classList.contains('part-two'))&&available){
  let size=S.font===12?((m.classList.contains('part-five')||m.classList.contains('part-two'))?10.5:11):S.font,min=S.font===12?8.5:S.font;
  q.style.setProperty('--qfit',size+'px');
  for(let k=0;k<16&&q.getBoundingClientRect().height>available+1&&size>min;k++){size=Math.max(min,size-.25);q.style.setProperty('--qfit',size+'px')}
  if(only)l.scrollTop=0;
 }
 if(available&&(only||innerWidth<800||m.classList.contains('stack-sheet')))q.style.setProperty('--answer-fit',Math.floor(available)+'px');
}
window.addEventListener('resize',refreshSheetSize,{passive:true});window.visualViewport?.addEventListener('resize',refreshSheetSize,{passive:true});
function srNode(t){let n=document.createElement('span');n.className='inline-sr';n.lang='sr-Latn';n.textContent=t;return n}
function afterSr(el,t){if(el&&t)el.after(srNode(t))}
function insideSr(el,t){if(el&&t)el.append(srNode(t))}
function openTranslation(){if(S.screen<0||S.finished)return;sound();S.translation=!S.translation;applyTranslation();refreshSheetSize()}
function applyTranslation(){
 let m=$('main'),cur=pages[S.screen],tr=TRANSLATIONS[S.screen];if(!m||!cur||!tr)return;
 let btn=document.querySelector('.translate-key');if(btn){btn.setAttribute('aria-pressed',String(!!S.translation));btn.textContent='Prevod'}
 m.querySelectorAll('.inline-sr').forEach(n=>n.remove());
 let bodyEl=cur.a.body?m.querySelector('.layout>.source>.reading'):null;
 if(bodyEl)bodyEl.textContent=cur.a.body;
 if(!S.translation)return;
 const instructions=TEST.readingInstructions;
 insideSr(m.querySelector('.instruction'),cur.i===1?'Pročitajte tekst iz štampe i zadatke '+cur.a.qs[0][0]+'–'+cur.a.qs[cur.a.qs.length-1][0]+'. Izaberite tačan odgovor a, b ili c.':instructions[cur.i]);
 const source=m.querySelector('.layout>.source')||m.querySelector('.full>.source');
 if(source){afterSr(source.querySelector('h2'),tr.title);afterSr(source.querySelector('.sub'),tr.sub)}
 if(bodyEl&&tr.body){
  const de=cur.a.body.split(/\n\n/),sr=tr.body.split(/\n\n/);
  if(de.length===sr.length){bodyEl.replaceChildren();de.forEach((v,k)=>{let wrap=document.createElement('div');wrap.className='bilingual-paragraph';let p=document.createElement('p');p.className='de-paragraph';p.textContent=v;wrap.append(p,srNode(sr[k]));bodyEl.append(wrap)})}
  else afterSr(bodyEl,tr.body);
 }
 if(tr.ads)tr.ads.forEach(ad=>{let el=m.querySelector('[data-ad="'+ad[0]+'"]');if(el){afterSr(el.querySelector('h3'),ad[1]);afterSr(el.querySelector('.reading'),ad[2])}});
 if(tr.comments)tr.comments.forEach(c=>{let el=m.querySelector('[data-comment="'+c[0]+'"]');if(el)afterSr(el.querySelector('.reading'),c[2])});
 for(const q of tr.qs){let el=$('q'+q[0]);if(!el)continue;insideSr(el.querySelector('.qhead>span:last-child'),q[1]);if(q.length>2)el.querySelectorAll('.choice').forEach((b,k)=>insideSr(b.querySelector('span:last-child'),q[k+2]));}
 if(cur.i===0||cur.i===3){m.querySelectorAll('.choice').forEach(b=>{let span=b.querySelector('span:last-child');if(span)insideSr(span,cur.i===0?(b.dataset.value==='0'?'Tačno':'Netačno'):(b.dataset.value==='0'?'Da':'Ne'))})}
 const examples=TEST.readingExamples;
 if(cur.i===3){insideSr(m.querySelector('.example'),'Primer: '+TEST.commentExampleName);afterSr(m.querySelector('[data-comment="0"] .reading'),examples[S.screen]?.replace(/ — (Da|Ne)\.$/,''))}else if(examples[S.screen])insideSr(m.querySelector('.example'),examples[S.screen].split(/\s*—\s*/)[0]);
}


function changeReadingZoom(delta){sound();let d=$('dialog'),size=parseFloat(d.style.getPropertyValue('--zoom-font'))||16;d.style.setProperty('--zoom-font',Math.max(10,Math.min(32,size+delta))+'px')}
function openReadingZoom(){
 const a=pages[S.screen]?.a,tr=TRANSLATIONS[S.screen],d=$('dialog');if(!a?.body||d.open)return;sound();d.classList.add('ad-zoom-dialog','reading-zoom-dialog');
 d.style.setProperty('--zoom-font',Math.max(16,S.readFont||S.font)+'px');
 d.innerHTML='<div class="ad-zoom-head"><h2>Tekst</h2><div class="reading-controls"><button onclick="changeReadingZoom(-1)" aria-label="Smanji tekst">A−</button><button onclick="changeReadingZoom(1)" aria-label="Uvećaj tekst">A+</button><button class="zoom-close" onclick="closeAdZoom()">Zatvori ✕</button></div></div><h3 class="ad-zoom-title" lang="de">'+esc(a.title)+'</h3><div class="ad-zoom-body" lang="de">'+esc(a.body)+'</div>'+(S.translation&&tr?.body?'<div class="reading-translation" lang="sr-Latn">'+esc(tr.body)+'</div>':'');
 d.addEventListener('close',()=>{d.classList.remove('ad-zoom-dialog','reading-zoom-dialog');d.style.removeProperty('--zoom-font')},{once:true});d.showModal()
}
function adZoomKey(e,el){if(e.key==='Enter'||e.key===' '){e.preventDefault();openAdZoom(el.dataset.ad)}}
function openAdZoom(letter){
 const a=pages[S.screen]?.a,ad=a?.ads?.find(x=>x[0]===letter);if(!ad)return;
 sound();const d=$('dialog');if(d.open)return;const tr=TRANSLATIONS[S.screen]?.ads?.find(x=>x[0]===letter);
 d.classList.add('ad-zoom-dialog');
 d.innerHTML='<div class="ad-zoom-head"><h2>Oglas '+esc(letter)+'</h2><button onclick="closeAdZoom()">Zatvori ✕</button></div><h3 class="ad-zoom-title">'+esc(ad[1])+'</h3><div class="ad-zoom-body">'+esc(ad[2])+'</div>'+(S.translation&&tr?'<div class="inline-sr"><b>'+esc(tr[1])+'</b>\n'+esc(tr[2])+'</div>':'');
 d.addEventListener('close',()=>d.classList.remove('ad-zoom-dialog'),{once:true});d.showModal();
}
function closeAdZoom(){sound();$('dialog').close()}

document.addEventListener('click',e=>{
 const el=e.target.closest?.('button:not(:disabled),.ad[role="button"]');
 if(!el||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 el.classList.remove('ui-tap');void el.offsetWidth;el.classList.add('ui-tap');
 // An independent overlay survives navigation even when the clicked DOM button is replaced.
 const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
 const g=document.createElement('div');g.className='ui-press-glow';g.setAttribute('aria-hidden','true');
 Object.assign(g.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',borderRadius:getComputedStyle(el).borderRadius});
 g.style.setProperty('--rx',(e.detail?Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)):50)+'%');
 g.style.setProperty('--ry',(e.detail?Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100)):50)+'%');
 document.body.append(g);setTimeout(()=>g.remove(),520);
},{capture:true});
document.addEventListener('animationend',e=>{if(e.animationName==='v22Press')e.target.classList.remove('ui-tap')});
function refreshAdPickers(){document.querySelectorAll('[data-picker]').forEach(b=>{let v=S.answers[b.dataset.picker];b.classList.toggle('chosen',v!=null);b.querySelector('.ad-value').textContent=v==null?'Oglas':v})}
function openAdPicker(n){
 if(S.finished)return;sound();let item=questions.find(x=>x.q[0]===n);if(!item||item.part!==2)return;
 let d=$('dialog'),chosen=S.answers[n],letters=DATA[2].articles.flatMap(a=>(a.ads||[]).map(ad=>ad[0]));
 let used=v=>v===TEST.adExample||Object.entries(S.answers).some(([k,a])=>Number(k)>=13&&Number(k)<=19&&Number(k)!==n&&a===v);
 d.innerHTML='<h2 class="ad-dialog-title">Zadatak '+n+' · Izaberi oglas</h2><p class="ad-dialog-question">'+esc(item.q[1])+'</p><div class="ad-dialog-grid">'+letters.map(v=>'<button type="button" class="'+(chosen===v?'selected':'')+'" '+(used(v)?'disabled':'')+' onclick="chooseAd('+n+',\''+v+'\')">'+v+'</button>').join('')+'<button class="zero '+(chosen==='0'?'selected':'')+'" onclick="chooseAd('+n+',\'0\')">0 – nema odgovarajućeg oglasa</button></div><p class="ad-dialog-note">'+((USE_PAPER||!TEST.adExample)?'Oglas iz primera nemoj koristiti.':('Oglas '+esc(TEST.adExample)+' je upotrebljen u primeru.'))+' Svaki oglas možeš izabrati samo jednom.</p><div class="actions"><button class="dialogbtn ad-back" onclick="document.getElementById(\'dialog\').close()">Nazad</button><button class="dialogbtn ad-clear" onclick="chooseAd('+n+',\'\')">Obriši izbor</button></div>';d.showModal()
}
function chooseAd(n,v){if(v===TEST.adExample)return;if((v!==''&&v!=='0'&&Object.entries(S.answers).some(([k,a])=>Number(k)>=13&&Number(k)<=19&&Number(k)!==n&&a===v)))return;setAnswer(n,v);refreshAdPickers();$('dialog').close()}
function overview(){if(S.screen<0||S.finished)return;sound();let d=$('dialog');d.innerHTML='<h2>Pregled zadataka</h2><p class="note">Zeleno = odgovoreno. Izaberi broj da se vratiš na zadatak.</p><div class="jump">'+questions.map(x=>'<button data-jump="'+x.q[0]+'" onclick="jump('+x.q[0]+')">'+x.q[0]+'</button>').join('')+'</div><div class="actions"><button class="dialogbtn neutral" onclick="document.getElementById(\'dialog\').close()">Zatvori</button><button class="dialogbtn next" onclick="document.getElementById(\'dialog\').close();confirmFinish()">Završi test</button></div>';d.showModal();update()}
function jump(n){$('dialog').close();let idx=pages.findIndex(x=>x.a.qs.some(q=>q[0]===n));go(idx,'questions');if(!$('main').classList.contains('tasks-only'))setExamView(true,false);document.getElementById('q'+n)?.scrollIntoView({block:'nearest'})}
function confirmFinish(){sound();let d=$('dialog');d.innerHTML='<h2>Završiti test?</h2><p>Odgovoreno: <b>'+count()+' / 30</b>. '+(count()<30?'Neodgovoreni zadaci računaju se kao netačni.':'Svi zadaci su odgovoreni.')+'</p><div class="actions"><button class="dialogbtn neutral" onclick="document.getElementById(\'dialog\').close()">Nastavi</button><button class="dialogbtn next" onclick="finish(false)">Završi</button></div>';d.showModal()}
function finish(auto){if(S.finished)return;S.remaining=Math.max(0,Math.ceil((S.end-Date.now())/1000));S.finished=true;S.auto=auto;if($('dialog').open)$('dialog').close();save();render()}
function result(){let total=questions.filter(x=>right(x.q,x.part)).length,percent=Math.round(total/30*100),pass=total>=18;let m=$('main');m.innerHTML='<div class="full"><div class="card"><div class="eyebrow" style="color:#315787;text-align:center">DE-MAX TUTIN · ERGEBNIS</div><div class="resultscore">'+total+'<small>/30</small></div><div class="status '+(pass?'':'fail')+'">'+(pass?'Bestanden · Položen modul':'Nicht bestanden · Modul nije položen')+' · '+percent+'%</div><p style="text-align:center" class="note">'+esc(S.name)+(S.name?' · ':'')+'Prag: 18/30 (60%)'+(S.auto?' · Vreme isteklo':'')+'</p><div class="progress" style="background:#e1e8f2"><div style="width:'+percent+'%;background:#148866"></div></div></div><div class="card"><h2>Rezultat po delovima</h2>'+DATA.map((p,i)=>{let arr=questions.filter(x=>x.part===i);return '<div class="row"><span>'+p.title+' · '+p.kind+'</span><span>'+arr.filter(x=>right(x.q,i)).length+'/'+arr.length+'</span></div>'}).join('')+'</div><h2>Rešenja i objašnjenja</h2>'+questions.map(({q,part})=>{let x=info(q,part),ok=right(q,part),v=S.answers[x.n];let label=v==null?'Nije odgovoreno':part===2?v:x.opts[Number(v)];let correct=part===2?x.correct:x.opts[Number(x.correct)];return '<div class="card review '+(ok?'':'wrong')+'"><h3>'+x.n+'. '+esc(x.text)+'</h3><p class="'+(ok?'right':'wrongtext')+'">Tvoj odgovor: '+esc(label)+'</p><p class="right">Tačan odgovor: '+esc(correct)+'</p><p>'+esc(x.why)+'</p></div>'}).join('')+'</div>';$('footer').innerHTML='<button class="btn neutral" onclick="restart()">Ponovi test</button><button class="btn next" onclick="startHearing()">Hören ›</button>';update();clock()}
function restart(){let d=$('dialog');d.innerHTML='<h2>Novi pokušaj?</h2><p>Prethodni rezultat biće obrisan.</p><div class="actions"><button class="dialogbtn neutral" onclick="document.getElementById(\'dialog\').close()">Odustani</button><button class="dialogbtn next" onclick="reset()">Ponovi</button></div>';d.showModal()}
function reset(){$('dialog').close();resetHearing();resetSpeaking();W=newWriting();S=freshState();save();render()}

const WRITING_TASKS=TEST.WRITING_TASKS;
const WRITING_SR=TEST.WRITING_SR;
function newWriting(){return {active:false,done:false,part:0,end:0,answers:['','',''],submitted:[false,false,false],results:[null,null,null],errors:['','',''],pending:[null,null,null],reviewIndex:null,busy:false,font:12,editorFont:16,translation:false}}
let W=newWriting();
let writeFocusBase=0,writeKeyboardSeen=false,writeFocus=false;
function fitWritingPrompt(){
 const m=$('main'),p=$('writePrompt');if(!p||!m.classList.contains('writing-sheet')||m.classList.contains('writing-focus'))return;
 p.style.removeProperty('--write-prompt-fit');
 if(!matchMedia('(max-width:799px)').matches)return;
 let size=W.font;
 p.style.setProperty('--write-prompt-fit',size+'px');
 while(p.scrollHeight>p.clientHeight+1&&size>9){size-=.25;p.style.setProperty('--write-prompt-fit',size+'px')}
 p.scrollTop=0;
}
function closeQuickWritingPrompt(){const p=$('writeQuickPrompt'),b=$('writeQuickButton');if(p)p.hidden=true;if(b){b.setAttribute('aria-expanded','false');b.textContent='Postavka ▾'}}
function toggleQuickWritingPrompt(){if(!writeFocus||W.done)return;sound();const p=$('writeQuickPrompt'),b=$('writeQuickButton');if(!p||!b)return;if(!p.hidden){closeQuickWritingPrompt();return}p.innerHTML=writingPrompt();p.hidden=false;p.scrollTop=0;b.setAttribute('aria-expanded','true');b.textContent='Postavka ▴'}
function writeViewportHeight(){return Math.round(window.visualViewport?.height||window.innerHeight)}
function openWritingFocus(){
 if(!W.active||W.done||W.submitted[W.part]||writeFocus)return;
 writeFocus=true;writeKeyboardSeen=false;writeFocusBase=writeViewportHeight();
 $('main').classList.add('writing-focus');
 refreshWritingViewport();
}
function closeWritingFocus(blur=true){
 if(!writeFocus)return;closeQuickWritingPrompt();writeFocus=false;writeKeyboardSeen=false;
 if(blur)$('writeAnswer')?.blur();
 $('main')?.classList.remove('writing-focus');$('shell')?.style.removeProperty('--write-visible-height');
 requestAnimationFrame(fitWritingPrompt);
}
function refreshWritingViewport(){
 if(!writeFocus||!W.active||W.done||!$('main')?.classList.contains('writing-focus'))return;
 const h=writeViewportHeight();
 if(matchMedia('(max-width:799px)').matches){
  if(writeFocusBase-h>105)writeKeyboardSeen=true;
  if(writeKeyboardSeen&&writeFocusBase-h<60){closeWritingFocus();return}
  $('shell').style.setProperty('--write-visible-height',h+'px');
 }
}
window.addEventListener('resize',()=>{if(writeFocus)refreshWritingViewport();else if(W.active&&!W.done)requestAnimationFrame(fitWritingPrompt)},{passive:true});
window.visualViewport?.addEventListener('resize',()=>{if(writeFocus)refreshWritingViewport();else if(W.active&&!W.done)requestAnimationFrame(fitWritingPrompt)},{passive:true});

function writingWords(value){return (String(value).match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)||[]).length}
function startWriting(){if(!H.done)return;stopHearing();H.active=false;W.active=true;if(!W.end)W.end=Date.now()+3600000;if(W.done)renderWritingResult();else renderWriting();sound()}
function writingClock(){const rem=Math.max(0,Math.ceil((W.end-Date.now())/1000));const timer=$('timer');if(timer){timer.textContent=hearTime(rem);timer.classList.toggle('urgent',rem<300)}if(W.end&&rem===0&&!W.done)finishWriting()}
function writingPrompt(){const i=W.part,t=WRITING_TASKS[i];let situation=t.displaySituation||t.s;
return '<h2>'+esc(t.title)+'</h2><p>'+esc(situation)+'</p>'+(i===1?'<div class="write-guest"><strong>Gästebuch · '+esc(TEST.writingGuestLabel||t.to||'')+'</strong>'+esc(t.email)+'</div><p>'+esc(t.q[0])+'</p>':i===0?'<ul>'+t.q.map(q=>'<li>'+esc(q)+'</li>').join('')+'</ul><p>Schreiben Sie eine E-Mail (circa 80 Wörter).<br>Schreiben Sie etwas zu allen drei Punkten.<br>Achten Sie auf den Textaufbau (Anrede, Einleitung, Reihenfolge der Inhaltspunkte, Schluss).</p>':'<p>'+esc(t.q[0])+'</p><p>Schreiben Sie eine E-Mail (circa 40 Wörter).<br>Vergessen Sie nicht die Anrede und den Gruß am Schluss.</p>')+(W.translation?'<div class="write-translation">'+esc(WRITING_SR[i])+'</div>':'')}
function updateWritingCount(){let i=W.part,t=WRITING_TASKS[i],n=writingWords(W.answers[i]),c=$('writeCount');if(c){c.textContent=n+' / '+t.words+' reči';c.classList.toggle('valid',n>=t.words/2)}document.querySelectorAll('[data-write-part]').forEach(b=>{const j=Number(b.dataset.writePart);b.classList.toggle('filled',!!W.answers[j].trim());b.classList.toggle('submitted',W.submitted[j]);b.textContent='Aufgabe '+(j+1)+(W.submitted[j]?' ✓':'')});document.querySelectorAll('[data-write-mail]').forEach(b=>{const j=Number(b.dataset.writeMail);b.classList.toggle('filled',!!W.answers[j].trim());b.classList.toggle('submitted',W.submitted[j]);b.textContent='Mail '+(j+1)+(W.submitted[j]?' ✓':'')});updateOverallProgress()}
function saveWritingInput(){if(!W.done&&$('writeAnswer')){const i=W.part,area=$('writeAnswer');if(W.submitted[i]){area.value=W.answers[i];return}const value=area.value;if(W.answers[i]!==value){W.answers[i]=value;W.results[i]=null;W.errors[i]=''}updateWritingCount();updateWritingCheckButton()}}
function writingFont(delta){sound();W.editorFont=Math.max(12,Math.min(28,W.editorFont+delta));document.documentElement.style.setProperty('--write-font',W.editorFont+'px')}
function toggleWritingTranslation(){if(W.done)return;sound();saveWritingInput();closeWritingFocus();W.translation=!W.translation;const p=$('writePrompt'),b=$('writeTranslate');if(p)p.innerHTML=writingPrompt();if(b)b.setAttribute('aria-pressed',String(W.translation));requestAnimationFrame(fitWritingPrompt)}
function updateWritingCheckButton(){const b=$('writeCheck');if(!b)return;b.disabled=!W.answers[W.part].trim()||!!W.pending[W.part];b.textContent=W.pending[W.part]?'Provera…':W.results[W.part]?'Rezultat':W.submitted[W.part]?'Proveri opet':'Provera'}
function showWritingCheck(i){
 if(!W.active||i<0||i>2)return;
 W.reviewIndex=i;
 const m=$('main'),f=$('footer'),t=WRITING_TASKS[i];
 $('tools').classList.add('hidden');m.className='main writing-review-page enter';
 f.classList.remove('exam-footer','focus-footer');f.classList.add('write-result-footer','review-page-footer');
 m.innerHTML='<div class="write-review-top"><span>Schreiben · Aufgabe '+(i+1)+'</span><span id="timer" class="timer">60:00</span></div><div class="write-review-body">'+writingReview(i)+'</div>';
 m.scrollTop=0;
 const next=nextUncheckedWriting(i),complete=W.results.every(Boolean);
 f.innerHTML='<button class="btn back" onclick="returnToWritingReview()">‹ Nazad</button>'+(!W.done&&!W.results[i]&&!W.pending[i]?'<button class="btn next" onclick="retryWritingReview()">Ponovi proveru</button>':'')+(W.done?'<button class="btn next" onclick="returnToWritingReview()">Ukupan rezultat</button>':complete?'<button class="btn next" onclick="finishWriting()">Ukupan rezultat ›</button>':next!==-1?'<button class="btn next" onclick="goWriting('+next+')">Sledeći mejl ›</button>':'');
 writingClock();
}
function nextUncheckedWriting(i){for(let offset=1;offset<3;offset++){const j=(i+offset)%3;if(!W.results[j])return j}return -1}
function returnToWritingReview(){sound();W.reviewIndex=null;$('footer').classList.remove('review-page-footer');if(W.done)renderWritingResult();else renderWriting()}
async function checkWritingTask(){
 if(W.done)return;saveWritingInput();const attempt=W,i=W.part;if(!W.answers[i].trim())return;sound();closeWritingFocus();$('writeAnswer')?.blur();
 W.submitted[i]=true;const job=W.results[i]?null:requestWritingGrade(i);showWritingCheck(i);
 if(job)await job;if(W===attempt&&W.active&&!W.done&&W.reviewIndex===i)showWritingCheck(i);
}
async function retryWritingReview(){const attempt=W,i=W.reviewIndex;if(i===null||W.done)return;const job=requestWritingGrade(i);showWritingCheck(i);await job;if(W===attempt&&W.active&&!W.done&&W.reviewIndex===i)showWritingCheck(i)}
function quickWritingMail(i){
 if(!W.active||W.done||i<0||i>2)return;
 // Always open the full task overview, including when the current mail is tapped.
 goWriting(i);
}
function goWriting(i){if(W.done||i<0||i>2)return;saveWritingInput();closeWritingFocus();W.part=i;sound();renderWriting()}
function renderWriting(){W.reviewIndex=null;closeWritingFocus();$('footer').classList.remove('review-page-footer');const m=$('main'),f=$('footer'),t=WRITING_TASKS[W.part];$('tools').classList.add('hidden');m.className='main writing-sheet enter';m.scrollTop=0;f.classList.remove('focus-footer','write-result-footer');f.classList.add('exam-footer');document.documentElement.style.setProperty('--font',W.font+'px');document.documentElement.style.setProperty('--write-font',W.editorFont+'px');
m.innerHTML='<div class="write-nav">'+WRITING_TASKS.map((x,i)=>'<button data-write-part="'+i+'" class="'+(W.part===i?'active':'')+'" onclick="goWriting('+i+')">Aufgabe '+(i+1)+'</button>').join('')+'</div><div class="write-heading"><h1 id="writeHeading">Schreiben · Aufgabe '+(W.part+1)+'</h1><span id="writeChip" class="write-chip">'+t.minutes+' min · '+t.words+' Wörter</span><span id="timer" class="timer">60:00</span></div><div class="write-work"><section class="write-panel"><div class="write-panel-title">SITUATION / POSTAVKA</div><div id="writePrompt" class="write-prompt" lang="de">'+writingPrompt()+'</div></section><section class="write-panel"><div class="write-panel-title"><span id="writeEditorTitle">'+(W.part===1?'Meine Meinung':'Meine E-Mail')+'</span><div class="write-quick-controls">'+WRITING_TASKS.map((_,i)=>'<button type="button" class="write-mail-tab '+(W.part===i?'active':'')+'" data-write-mail="'+i+'" aria-pressed="'+(W.part===i)+'" onpointerdown="event.preventDefault()" onclick="quickWritingMail('+i+')">Mail '+(i+1)+'</button>').join('')+'<button type="button" id="writeQuickButton" class="write-quick-button" aria-expanded="false" aria-controls="writeQuickPrompt" onpointerdown="event.preventDefault()" onclick="toggleQuickWritingPrompt()">Postavka ▾</button></div></div><div id="writeQuickPrompt" class="write-quick-prompt" lang="de" hidden></div><div class="write-edit"><textarea id="writeAnswer" lang="de" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="Schreiben Sie hier …" aria-label="Napiši odgovor na nemačkom" onfocus="openWritingFocus()" oninput="saveWritingInput()"></textarea><div id="writeCount" class="write-count"></div></div></section></div>';
$('writeAnswer').value=W.answers[W.part];if(W.submitted[W.part]){$('writeAnswer').readOnly=true;$('writeAnswer').classList.add('write-locked-answer');$('writeAnswer').setAttribute('aria-label','Predati odgovor – zaključano');$('writeEditorTitle').insertAdjacentHTML('afterend','<span class="write-locked-label">🔒 Zaključano</span>')}f.innerHTML='<button class="btn back" onclick="backWriting()">‹ Nazad</button><button id="writeTranslate" class="translate-key" aria-pressed="'+W.translation+'" onclick="toggleWritingTranslation()">Prevod</button><button class="font-key" onclick="writingFont(-1)">A−</button><button class="font-key" onclick="writingFont(1)">A+</button><button id="writeCheck" class="btn write-check-key" onclick="checkWritingTask()">Provera</button><button id="writeNext" class="btn next" onclick="nextWriting()">'+(W.part===2?'Završi':'Dalje ›')+'</button>';updateWritingCount();updateWritingCheckButton();writingClock();requestAnimationFrame(fitWritingPrompt)}
function backWriting(){if(writeFocus){saveWritingInput();closeWritingFocus();sound();return}if(W.part>0){goWriting(W.part-1);return}saveWritingInput();W.active=false;H.active=true;renderHearingResult()}
function nextWriting(){if(writeFocus){saveWritingInput();closeWritingFocus();sound();return}if(W.part<2){goWriting(W.part+1);return}confirmWriting()}
function confirmWriting(){saveWritingInput();if(W.results.every(Boolean)){finishWriting();return}const d=$('dialog');if(W.answers.some(x=>!x.trim())){d.innerHTML='<h2>Schreiben nije završen</h2><p>Prvo napiši sva tri mejla. Već predati odgovori ostaju zaključani.</p><div class="actions"><button class="dialogbtn next" onclick="document.getElementById(\'dialog\').close()">Nastavi</button></div>';d.showModal();return}d.innerHTML='<h2>Završi Schreiben?</h2><p>Napisano: '+W.answers.filter(x=>x.trim()).length+' / 3 zadatka. Nakon predaje sva tri teksta biće ocenjena.</p><div class="actions"><button class="dialogbtn neutral" onclick="document.getElementById(\'dialog\').close()">Nastavi</button><button class="dialogbtn next" onclick="finishWriting()">Predaj test</button></div>';d.showModal()}
function finishWriting(){if(W.done)return;saveWritingInput();closeWritingFocus();W.reviewIndex=null;W.done=true;W.submitted=[true,true,true];if($('dialog').open)$('dialog').close();$('writeAnswer')?.blur();renderWritingResult();gradeWriting()}
function requestWritingGrade(i){
 const attempt=W,t=WRITING_TASKS[i],answer=W.answers[i];
 if(attempt.results[i])return Promise.resolve(attempt.results[i]);
 if(attempt.pending[i])return attempt.pending[i];
 attempt.submitted[i]=true;
 if(!answer.trim()){attempt.results[i]={score:0,maxScore:t.max,empty:true};return Promise.resolve()}
 attempt.errors[i]='';
 const job=(async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),85000);
 try{const r=await fetch('https://b1osdgoethemejl.nemackidemax13.workers.dev/api/check-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({testId:TEST.id,aufgabe:i+1,taskNumber:t.number,title:t.title,situation:t.s,sourceComment:t.email,recipient:t.to,questions:t.q,answer}),signal:controller.signal});const data=await r.json();if(!r.ok)throw Error(data.error||'HTTP '+r.status);if(data.mode!=='ai'||data.verificationVersion!=='demax-b1-writing-v1'||data.aufgabe!==i+1||data.maxScore!==t.max||!Number.isFinite(data.score)||!Array.isArray(data.rubric)||data.rubric.length!==4)throw Error('Worker nije vratio očekivani B1 rezultat.');if(W===attempt&&attempt.answers[i]===answer)attempt.results[i]=data}
 catch(e){if(W===attempt&&attempt.answers[i]===answer)attempt.errors[i]=e.name==='AbortError'?'Provera nije odgovorila na vreme.':String(e.message||e)}
 finally{clearTimeout(timer)}
 })();attempt.pending[i]=job;job.finally(()=>{if(attempt.pending[i]===job)attempt.pending[i]=null;if(W===attempt&&W.active&&!W.done)updateWritingCheckButton()});return job
}
async function gradeWriting(){if(W.busy)return;const attempt=W;W.busy=true;renderWritingResult();
for(let i=0;i<3;i++){if(W!==attempt)return;const pending=W.pending[i];if(pending)await pending;if(W!==attempt)return;if(!W.results[i])await requestWritingGrade(i);if(W!==attempt)return;if(W.active)renderWritingResult()}
if(W!==attempt)return;W.busy=false;if(W.active)renderWritingResult()}
function writingComparisonTokens(a,b){
 const x=String(a||'').match(/\s+|[^\s]+/gu)||[];
 const y=String(b||'').match(/\s+|[^\s]+/gu)||[];
 if(x.length*y.length>85000)return {old:[{text:String(a),changed:false}],fixed:[{text:String(b),changed:false}]};
 const dp=Array.from({length:x.length+1},()=>new Uint16Array(y.length+1));
 for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)
  dp[i][j]=x[i]===y[j]?1+dp[i+1][j+1]:Math.max(dp[i+1][j],dp[i][j+1]);
 const old=[],fixed=[];
 function add(arr,txt,changed){
  if(!txt)return;
  const last=arr[arr.length-1];
  if(last&&last.changed===changed)last.text+=txt;
  else arr.push({text:txt,changed});
 }
 let i=0,j=0;
 while(i<x.length||j<y.length){
  if(i<x.length&&j<y.length&&x[i]===y[j]){
   add(old,x[i],false);add(fixed,y[j],false);i++;j++;
  }else if(i<x.length&&(j>=y.length||dp[i+1][j]>=dp[i][j+1])){
   add(old,x[i],!/^\s+$/u.test(x[i]));i++;
  }else{
   add(fixed,y[j],!/^\s+$/u.test(y[j]));j++;
  }
 }
 return {old,fixed};
}

function writingMarkedText(parts,cls){return parts.map(p=>p.changed?'<mark class="'+cls+'">'+esc(p.text)+'</mark>':esc(p.text)).join('')}
function writingReview(i){
 const r=W.results[i],t=WRITING_TASKS[i],answer=W.answers[i],n=writingWords(answer);
 let head='<section class="wr-head"><h3>REZULTAT PROVERE · B1</h3><p class="wr-task">Aufgabe '+(i+1)+' · '+esc(t.title)+'</p>';
 if(!r){return '<article class="wr-root">'+head+'<div class="wr-pending">'+(W.pending[i]?'<span class="wr-spinner" aria-hidden="true"></span><strong>Provera u toku…</strong>':'<strong>'+esc(W.errors[i]||'Čeka na proveru')+'</strong>')+'</div><p>Napisano: '+n+' reči</p></section><section class="wr-section"><h4>TVOJ TEKST</h4><div class="wr-email">'+esc(answer)+'</div></section></article>'}
 const score=Math.max(0,Math.min(t.max,Number(r.score)||0));
 head+='<div class="wr-score-celebration"><div class="wr-score-ring" style="--score:'+Math.round(score/t.max*100)+'%;--ring-color:'+(score/t.max>=.6?'#38d9a9':'#f5ba64')+'"><div><strong>'+score+'</strong><small>/ '+t.max+'</small></div></div><div class="wr-score-caption"><b>Ostvareni bodovi</b><span>Napisano: '+n+' reči</span><span>'+Math.round(score/t.max*100)+'% zadatka</span></div></div><div class="wr-earned">Ostvario si '+score+' / '+t.max+' bodova.</div></section>';
 if(r.empty)return '<article class="wr-root">'+head+'<section class="wr-section"><p>Nema odgovora.</p></section></article>';
 const names=['Ispunjenost zadatka','Povezanost teksta','Vokabular','Gramatičke strukture'];
 const corrected=String(r.correctedText??answer),compare=writingComparisonTokens(answer,corrected);
 let html='<article class="wr-root">'+head+'<section class="wr-section"><h4>KRITERIJUMI OCENJIVANJA</h4>'+ (r.rubric||[]).map((item,j)=>'<div class="wr-criterion"><div class="wr-criterion-head"><b>'+esc(names[j]||item.name)+'</b><span>'+esc(String(item.score))+'/'+esc(String(item.max))+'</span></div><p>'+esc(item.commentSr||'')+'</p></div>').join('')+'</section>';
 html+='<p class="wr-guide">Crveno označava greške, zeleno ispravke.</p><section class="wr-section wr-original"><h4>1. '+(i===1?'TVOJE MIŠLJENJE':'TVOJ MEJL')+'</h4><div class="wr-email" lang="de">'+writingMarkedText(compare.old,'wr-error')+'</div></section>';
 html+='<section class="wr-section wr-corrected"><h4>2. ISPRAVLJENA VERZIJA</h4><div class="wr-email" lang="de">'+writingMarkedText(compare.fixed,'wr-fixed')+'</div><details class="wr-translation"><summary>🇷🇸 PREVOD NA SRPSKOM</summary><div>'+esc(r.translationSr||'Prevod nije dostupan.')+'</div></details></section>';
 const notes=Array.isArray(r.sentenceFeedback)?r.sentenceFeedback.filter(x=>x&&typeof x.original==='string'&&typeof x.corrected==='string'&&x.original!==x.corrected):[];
 html+='<section class="wr-section"><h4>3. NAJVAŽNIJE GREŠKE</h4>'+(notes.length?notes.slice(0,5).map((x,j)=>'<div class="wr-issue"><h5>ISPRAVKA '+(j+1)+'</h5><div class="wr-issue-wrong"><b>Napisao:</b><div>'+esc(x.original)+'</div></div><div class="wr-issue-right"><b>Ispravljeno:</b><div>'+esc(x.corrected)+'</div></div><p>'+esc(x.explanationSr||'')+'</p></div>').join(''):'<p>Nema izdvojenih rečeničnih ispravki.</p>')+'</section>';
 html+='<section class="wr-section"><h4>4. ISPUNJENOST ZADATKA</h4><div class="wr-content-feedback">'+esc(r.contentFeedback||'')+'</div></section><section class="wr-section"><h4>5. SAVET ZA VEŽBANJE</h4><p class="wr-tip">'+esc(r.feedback||'')+'</p></section></article>';
 return html
}
function renderWritingResult(){W.reviewIndex=null;$('footer').classList.remove('review-page-footer');const m=$('main'),f=$('footer'),old=m.classList.contains('writing-result')?m.scrollTop:0;const complete=W.results.every(Boolean),score=Math.round(W.results.reduce((n,r)=>n+(r?.score||0),0));m.className='main writing-result enter';$('tools').classList.add('hidden');f.classList.remove('exam-footer','focus-footer');f.classList.add('write-result-footer');m.innerHTML='<div class="full"><div class="card"><div class="eyebrow" style="text-align:center;color:#205caf">DE-MAX TUTIN · SCHREIBEN</div>'+(complete?'<div class="resultscore">'+score+'<small>/100</small></div><div class="status '+(score>=60?'':'fail')+'">'+(score>=60?'Bestanden':'Nicht bestanden')+'</div>':'<h2 style="text-align:center">'+(W.busy?'Provera u toku…':'Provera nije kompletna')+'</h2><p class="note" style="text-align:center">Ocenjeno: '+W.results.filter(Boolean).length+' / 3</p>')+'</div>'+WRITING_TASKS.map((t,i)=>'<div class="card wr-summary-row"><div><h3>Aufgabe '+(i+1)+'</h3><p class="note">'+esc(t.title)+'</p><strong>'+ (W.results[i]?esc(String(W.results[i].score))+' / '+t.max+' bodova':esc(W.errors[i]||'Provera u toku…'))+'</strong></div>'+(W.results[i]?'<button class="btn next" onclick="showWritingCheck('+i+')">Ispravka ›</button>':'')+'</div>').join('')+'</div>';m.scrollTop=old;f.innerHTML='<button class="btn back" onclick="leaveWriting()">‹ Nazad</button>'+(!complete&&!W.busy?'<button class="btn next" onclick="gradeWriting()">Ponovi proveru</button>':complete?'<button class="btn mail-repeat" onclick="restartWriting()">Ponovi mejl</button>'+(TEST.SPEAKING?'<button class="btn next" onclick="startSpeaking()">Sprechen ›</button>':''):'<button class="btn neutral" disabled>Provera u toku</button>');updateOverallProgress()}
function leaveWriting(){W.active=false;H.active=true;renderHearingResult()}
function restartWriting(){if(!W.done||W.busy||!W.results.every(Boolean))return;resetSpeaking();W=newWriting();startWriting()}


/* Shared oral exam module; each test supplies its own SPEAKING data. */
function newSpeaking(){return {active:false,phase:'intro',part:0,theme:null,slide:0,translation:true,font:13,notes:{},completed:[false,false,false],end:0,recordings:[null,null,null],recorder:null,stream:null,recording:false,requesting:false,stopping:false,error:'',recordStart:0,recordPromise:null}}
let P=newSpeaking();
function resetSpeaking(){const old=P;P=newSpeaking();$('footer')?.classList.remove('speaking-footer');if(old.recorder&&old.recorder.state!=='inactive'){try{old.recorder.stop()}catch(e){}}old.stream?.getTracks().forEach(t=>t.stop());old.recordings.forEach(r=>{if(r?.url)URL.revokeObjectURL(r.url)})}
function startSpeaking(){if(!TEST.SPEAKING||!W.done||!W.results.every(Boolean))return;W.active=false;W.reviewIndex=null;H.active=false;P.active=true;sound();renderSpeaking()}
function leaveSpeaking(){if(P.recording||P.requesting||P.stopping)return;P.active=false;$('footer').classList.remove('speaking-footer');W.active=true;renderWritingResult()}
function speakingClock(){if(!P.active)return;const t=$('speakTimer');if(t){const remaining=P.end?Math.ceil((P.end-Date.now())/1000):P.phase==='intro'?900:0;t.textContent=remaining<0&&P.phase==='talk'?'+'+hearTime(-remaining):hearTime(Math.max(0,remaining));t.classList.toggle('urgent',!!P.end&&remaining<30)}const r=$('speakRecordTime');if(r&&P.recording)r.textContent=hearTime((Date.now()-P.recordStart)/1000);if(P.phase==='prep'&&P.end&&Date.now()>=P.end){P.phase='ready';P.end=0;renderSpeaking()}}
function speakingNotesKey(){return P.part===1?'theme-'+P.theme+'-slide-'+P.slide:'teil-'+P.part}
function saveSpeakingNotes(value){if(P.phase==='prep')P.notes[speakingNotesKey()]=value}
function startSpeakingPrep(){P.phase='prep';P.end=Date.now()+(TEST.SPEAKING.prepMinutes||15)*60000;P.part=0;P.slide=0;sound();renderSpeaking()}
function chooseSpeakingTheme(i){if(P.phase==='talk'||P.phase==='done'||i<0||i>=TEST.SPEAKING.part2.themes.length)return;P.theme=i;P.slide=0;sound();renderSpeaking()}
function goSpeakingPart(i){if(P.phase!=='prep'&&P.phase!=='ready')return;P.part=i;P.slide=0;sound();renderSpeaking()}
function goSpeakingSlide(i){if(i<0||i>=TEST.SPEAKING.part2.slides.length)return;P.slide=i;sound();renderSpeaking()}
function toggleSpeakingTranslation(){P.translation=!P.translation;sound();renderSpeaking()}
function speakingFont(delta){P.font=Math.max(10,Math.min(21,P.font+delta));$('main').style.setProperty('--speak-font',P.font+'px')}
function beginSpeaking(){if(P.theme===null){P.part=1;P.error='Prvo izaberi temu za prezentaciju.';renderSpeaking();return}P.error='';P.phase='talk';P.part=0;P.slide=0;P.end=Date.now()+TEST.SPEAKING.durations[0]*1000;sound();renderSpeaking()}
function confirmSpeakingStart(){if(P.theme===null){P.part=1;P.error='Prvo izaberi temu za prezentaciju.';renderSpeaking();return}const d=$('dialog');d.innerHTML='<h2>Počni usmeni?</h2><p>Priprema se završava. Zabeleške ostaju dostupne, a vreme govora počinje.</p><div class="actions"><button class="dialogbtn neutral" onclick="document.getElementById(\'dialog\').close()">Nazad</button><button class="dialogbtn next" onclick="document.getElementById(\'dialog\').close();beginSpeaking()">Počni</button></div>';d.showModal()}
function speakingPartTitle(i){return ['Gemeinsam etwas planen','Ein Thema präsentieren','Über ein Thema sprechen'][i]}
function speakingThemes(){const themes=TEST.SPEAKING.part2.themes;return '<div class="sp-themes">'+themes.map((t,i)=>'<button class="sp-theme '+(P.theme===i?'active':'')+'" onclick="chooseSpeakingTheme('+i+')"><span>Thema '+(i+1)+'</span><strong>'+esc(t.title)+'</strong>'+(P.translation?'<small>'+esc(t.sr)+'</small>':'')+'</button>').join('')+'</div>'}
function speakingTask(){const data=TEST.SPEAKING;if(P.part===0){const t=data.part1;return '<section class="sp-task"><h2>'+esc(t.title)+'</h2><p>'+esc(t.situation)+'</p><p class="sp-instruction">'+esc(t.instruction)+'</p><div class="sp-points">'+t.points.map((x,i)=>'<div><span>'+ (i+1)+'</span><b>'+esc(x)+'</b></div>').join('')+'</div>'+(P.translation?'<p class="sp-translation">'+esc(t.sr)+'</p>':'')+'</section>'}
 if(P.part===1){const p=data.part2;if(P.theme===null)return '<section class="sp-task"><h2>Wählen Sie ein Thema aus.</h2><p>'+esc(p.instruction)+'</p>'+speakingThemes()+'</section>';const t=p.themes[P.theme],slide=p.slides[P.slide];return '<section class="sp-task">'+(P.phase==='talk'?'':speakingThemes())+'<div class="sp-slides">'+p.slides.map((_,i)=>'<button class="'+(P.slide===i?'active':'')+'" onclick="goSpeakingSlide('+i+')">Folie '+(i+1)+'</button>').join('')+'</div><div class="sp-slide '+(P.theme===0?'orange':'blue')+'"><small>Folie '+(P.slide+1)+' / 5</small><h3>'+esc(t.title)+'</h3>'+(P.slide===0?'<p class="sp-quote">'+esc(t.quote)+'</p>':'')+'<h2>'+esc(P.slide===2?t.home:slide.title)+'</h2><p>'+esc(slide.text)+'</p></div>'+(P.translation?'<p class="sp-translation">'+esc(t.sr)+' · '+esc(slide.sr)+'</p>':'')+'</section>'}
 const t=data.part3;return '<section class="sp-task"><h2>'+esc(t.title)+'</h2><div class="sp-points"><div><span>1</span><div><b>Nach Ihrer Präsentation:</b><p>'+esc(t.afterOwn)+'</p></div></div><div><span>2</span><div><b>Nach der Präsentation Ihrer Partnerin/Ihres Partners:</b>'+t.afterPartner.map(x=>'<p>'+esc(x)+'</p>').join('')+'</div></div></div>'+(P.translation?'<p class="sp-translation">'+esc(t.sr)+'</p>':'')+'</section>'
}
function speakingRecordPanel(){const r=P.recordings[P.part];return '<section class="sp-record"><div class="sp-record-row"><button class="sp-mic '+(P.recording?'recording':'')+'" onclick="toggleSpeakingRecording()" '+(P.requesting||P.stopping?'disabled':'')+'>'+(P.requesting?'Mikrofon…':P.stopping?'Čuvanje…':P.recording?'■ Zaustavi snimanje':'● Snimi govor')+'</button><span id="speakRecordTime">'+(P.recording?hearTime((Date.now()-P.recordStart)/1000):r?hearTime(r.seconds):'00:00')+'</span></div>'+(r&&!P.recording?'<audio controls preload="metadata" src="'+esc(r.url)+'"></audio>':'')+'<small>Snimak ostaje u ovoj sesiji. AI partner i ocenjivanje još nisu povezani.</small></section>'}
async function toggleSpeakingRecording(){
 if(P.phase!=='talk'||P.requesting||P.stopping)return;if(P.recording){await stopSpeakingRecording();return}
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){P.error='Snimanje nije podržano u ovom pregledaču. Otvori test direktno u podržanom pregledaču.';renderSpeaking();return}
 const attempt=P,part=P.part;P.requesting=true;P.error='';renderSpeaking();
 try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});if(P!==attempt||!P.active||P.phase!=='talk'||P.part!==part){stream.getTracks().forEach(t=>t.stop());return}
 const recorder=new MediaRecorder(stream),chunks=[];P.stream=stream;P.recorder=recorder;recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};P.recordPromise=new Promise(resolve=>{recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());if(P===attempt){if(chunks.length){const blob=new Blob(chunks,{type:recorder.mimeType||chunks[0].type||'audio/webm'});if(P.recordings[part]?.url)URL.revokeObjectURL(P.recordings[part].url);P.recordings[part]={blob,url:URL.createObjectURL(blob),seconds:Math.max(1,Math.round((Date.now()-P.recordStart)/1000))}}P.recording=false;P.stopping=false;P.stream=null;P.recorder=null;P.recordPromise=null;if(P.active)renderSpeaking()}resolve()}});recorder.start();P.recordStart=Date.now();P.recording=true
 }catch(e){attempt.stream?.getTracks().forEach(t=>t.stop());attempt.stream=null;attempt.recorder=null;attempt.recordPromise=null;attempt.error='Mikrofon nije dostupan. Dozvoli pristup mikrofonu ili nastavi bez snimanja.'}
 finally{attempt.requesting=false;if(P===attempt&&P.active)renderSpeaking()}
}
async function stopSpeakingRecording(){if(!P.recording||!P.recorder)return;const promise=P.recordPromise;P.stopping=true;try{if(P.recorder.state!=='inactive')P.recorder.stop()}catch(e){P.stopping=false;P.recording=false;P.stream?.getTracks().forEach(t=>t.stop());return}if(promise)await promise}
async function nextSpeaking(){if(P.phase!=='talk'||P.requesting||P.stopping)return;const attempt=P;await stopSpeakingRecording();if(P!==attempt||!P.active||P.phase!=='talk')return;P.completed[P.part]=true;if(P.part===2){P.phase='done';P.end=0}else{P.part++;P.slide=0;P.end=Date.now()+TEST.SPEAKING.durations[P.part]*1000}P.error='';sound();renderSpeaking()}
function repeatSpeaking(){if(P.phase!=='done')return;resetSpeaking();startSpeaking()}
function renderSpeaking(){
 const m=$('main'),f=$('footer'),data=TEST.SPEAKING;if(!data)return;
 $('tools').classList.add('hidden');m.className='main speaking-sheet enter';m.style.setProperty('--speak-font',P.font+'px');m.scrollTop=0;f.classList.remove('exam-footer','focus-footer','review-page-footer');f.classList.add('write-result-footer','speaking-footer');
 const btn=(label,fn,cls='next',disabled=false)=>'<button class="btn '+cls+'" onclick="'+fn+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 if(P.phase==='intro'){m.innerHTML='<div class="sp-intro"><div class="sp-hero"><span>DE-MAX TUTIN · B1</span><h1>SPRECHEN</h1><p>15 Minuten · für zwei Teilnehmende</p></div><div class="sp-info"><b>Vorbereitung: '+data.prepMinutes+' Minuten</b><p>Sie bereiten sich allein vor und dürfen Notizen machen. In der Prüfung sollen Sie frei sprechen.</p></div>'+data.durations.map((t,i)=>'<div class="sp-part-card"><span>Teil '+(i+1)+'</span><strong>'+speakingPartTitle(i)+'</strong><small>ca. '+(t/60)+' Min.</small></div>').join('')+'<p class="sp-note">Samostalno vežbanje ili rad sa partnerom. Mikrofon je opcioni; AI razgovor i ocena biće dodati kasnije.</p></div>';f.innerHTML=btn('‹ Nazad','leaveSpeaking()','back')+btn('Priprema ›','startSpeakingPrep()');}
 else if(P.phase==='done'){m.innerHTML='<div class="full"><div class="card sp-hero"><span>DE-MAX TUTIN · B1</span><h1>Sprechen završeno ✓</h1><p>3 / 3 delova</p><p lang="de"><b>Gut gemacht! Vielen Dank für deine Teilnahme. Weiter so!</b></p><p>Bravo, završio/la si sva tri dela usmenog ispita!</p></div><div class="card"><b>AI ocena još nije dostupna.</b><p>Možeš preslušati svoje snimke.</p></div>'+P.recordings.map((r,i)=>'<div class="card sp-final-record"><h3>Teil '+(i+1)+' · '+speakingPartTitle(i)+'</h3>'+(r?'<audio controls preload="metadata" src="'+esc(r.url)+'"></audio>':'<p>Nema snimka.</p>')+'</div>').join('')+'</div>';f.innerHTML=btn('‹ Schreiben','leaveSpeaking()','back')+btn('Ponovi Sprechen','repeatSpeaking()','neutral')+btn('Biblioteka','location.href=\'index.html\'');}
 else{const preparing=P.phase==='prep'||P.phase==='ready',time=P.phase==='prep'?'Priprema':P.phase==='ready'?'Priprema završena':'Teil '+(P.part+1);
 const notes=P.notes[speakingNotesKey()]||'';
 m.innerHTML='<div class="sp-heading"><strong>Sprechen · '+time+'</strong><span id="speakTimer" class="timer">00:00</span></div><div class="sp-nav">'+data.durations.map((_,i)=>'<button class="'+(P.part===i?'active':'')+'" onclick="goSpeakingPart('+i+')" '+(preparing?'':'disabled')+'>Teil '+(i+1)+(P.completed[i]?' ✓':'')+'</button>').join('')+'</div><div class="sp-subhead"><b>'+speakingPartTitle(P.part)+'</b><span>ca. '+data.durations[P.part]/60+' Min.</span></div>'+(P.error?'<div class="sp-error">'+esc(P.error)+'</div>':'')+'<div class="sp-work">'+speakingTask()+(preparing?'<section class="sp-notes"><label for="spNotes">Meine Notizen</label><textarea id="spNotes" '+(P.phase==='ready'||(P.part===1&&P.theme===null)?'readonly':'')+' oninput="saveSpeakingNotes(this.value)" placeholder="Stichpunkte …">'+esc(notes)+'</textarea></section>':(notes?'<details class="sp-notes-read"><summary>Meine Notizen</summary><p>'+esc(notes)+'</p></details>':'')+speakingRecordPanel())+'</div>';
 f.innerHTML=btn(P.translation?'Prevod ✓':'Prevod','toggleSpeakingTranslation()','sp-translate')+btn('A−','speakingFont(-1)','sp-font')+btn('A+','speakingFont(1)','sp-font')+(preparing?btn('Počni usmeni ›',P.phase==='ready'?'beginSpeaking()':'confirmSpeakingStart()'):btn(P.part===2?'Završi':'Dalje ›','nextSpeaking()','next',P.requesting||P.stopping));
 }
 speakingClock();updateOverallProgress()
}


/* V6 — B1 oral exam frontend; separate future Worker contract. */
const spOldTask=speakingTask,spOldRender=renderSpeaking,spOldReset=resetSpeaking;
function oralState(){return P.oral||(P.oral={history:[[],[],[]],slides:[],reviews:[null,null,null],draft:'',busy:false,listening:false,recognizer:null,status:'',reviewing:false,translation:false,practiceIndex:null,practiced:{},practiceMessage:'',topicMessage:'',normalized:'',normalizing:false,voiceHint:'',voiceToken:0,voiceTimer:null,voiceStopping:false,answerSr:'',assessment:'',elapsed:[0,0,0],over:[false,false,false]})}
function oralEndpoint(){return String(window.DEMAX_SPEAKING_WORKER||TEST.speakingWorker||'').trim()}
function oralTheme(){return TEST.SPEAKING.part2.themes[P.theme]||null}
const oralExamRules="Führe eine realistische B1-Prüfung auf Deutsch mit verständlichem A1–B1-Wortschatz. Teil 1: Beginne immer selbst mit einem konkreten, natürlichen Satz zur gegebenen Situation und einer Frage. Spiele danach den Gesprächspartner: reagiere auf den Inhalt, mache eigene Vorschläge, frage nach und arbeite alle vier Stichpunkte ab, ohne sie mechanisch abzufragen oder bereits geklärte Punkte zu wiederholen. Lass den Lernenden selbst sprechen und Fragen stellen. Teil 2: Lass die Präsentation selbstständig vortragen. Teil 3: Stelle passende Rückfragen zur tatsächlichen Präsentation, jeweils nur eine. Keine erfundenen Fakten, keine Lösungen vorsagen, keine laufenden Grammatiklektionen. Schließe nach vollständiger Bearbeitung freundlich und ermutigend ab. Bei der Spracherkennung: Beachte ä, ö, ü, ß, deutsche Großschreibung, A1–B1-Wörter und mögliche Erkennungsfehler. Nutze Alternativen nur bei plausibler Übereinstimmung; erfinde keine Wörter und ändere keine Aussage. assessmentText bewahrt die tatsächliche Grammatik des Lernenden, correctedText enthält nur die getrennte Korrektur. Beurteile keine Aussprache allein anhand des Transkripts. Wenn der Lernende einen korrigierten Satz richtig wiederholt und danach weitere Sätze oder Antworten hinzufügt, ist die Wiederholung erfolgreich. Akzeptiere auch grammatisch richtige sinngleiche Varianten, ignoriere harmlose Füllwörter und Zeichensetzung. Reagiere inhaltlich auf den gesamten Beitrag, korrigiere nur tatsächliche neue Fehler. Verlange niemals erneut die bereits richtig gesprochene Wiederholung. Nach einem Wiederholungsversuch höchstens einmal kurz korrigieren, dann das Gespräch fortsetzen; keine Wiederholungsschleifen. In practice darf die Zielphrase mitten im längeren Beitrag vorkommen; bewerte den Zusatz getrennt und erhalte ihn vollständig.";
/* V25 — accept a successful correction even with additional speech. */
function oralRepeatWords(text){return String(text||'').normalize('NFC').toLocaleLowerCase('de-DE').match(/[\p{L}\p{N}]+/gu)||[]}
function oralContainsRepeat(target,spoken){
 const a=oralRepeatWords(target),b=oralRepeatWords(spoken);
 if(!a.length||b.length<a.length)return false;
 return b.some((_,i)=>a.every((w,j)=>b[i+j]===w))
}
function oralRepeatRequest(reply){return /(?:wiederhol\w*|wiederhole\w*|sprich\s+(?:mir\s+)?nach|sag\w*\s+(?:das|den Satz|bitte)\s+(?:bitte\s+)?(?:noch einmal|noch mal)|versuch\w*\s+(?:es\s+)?(?:bitte\s+)?(?:noch einmal|noch mal|erneut)|(?:noch einmal|noch mal)\s+(?:sagen|sprechen))/iu.test(String(reply||''))}
function oralRepeatTarget(turn){
 if(!turn)return '';
 const c=turn.correction;
 const target=typeof c==='object'&&c?(c.corrected||c.correctedText||c.correctedSentence||c.target||c.sentence||c.replacement):typeof c==='string'?c:'';
 if(typeof target==='string'&&target.trim())return target.trim();
 const quoted=[...String(turn.text||'').matchAll(/[„“"»«]([^„“"»«]+)[„“"»«]/gu)].map(m=>m[1].trim());
 return oralRepeatRequest(turn.text)&&quoted.length?quoted.at(-1):''
}
function oralRepeatPending(turn){
 if(!turn||turn.repeatResolved)return false;
 const status=String(turn.repeatStatus||'');
 return oralRepeatRequest(turn.text)||/^(pending|retry|required|repeat|needs_repeat|awaiting_repeat|incorrect|failed)$/i.test(status)
}
function oralRepeatFallback(part,history,accepted){
 const head=accepted?'Sehr gut, das war richtig! ':'Danke für deine Antwort. ';
 const sr=accepted?'Odlično, to je bilo tačno! ':'Hvala na odgovoru. ';
 const full=history.map(x=>x.text||'').join(' ');
 if(part===0&&TEST.id==='01'&&/Krankenhaus/i.test(TEST.SPEAKING.part1.title)){
  const qs=[
   [/wann|uhrzeit|samstag|sonntag|montag|dienstag|mittwoch|donnerstag|freitag|nachmittag/i,'Wann wollen wir ihn besuchen?','Kada želimo da ga posetimo?'],
   [/hinkommen|hinfahren|bus|bahn|auto|taxi|zu fuß|fahren wir/i,'Wie wollen wir zum Krankenhaus kommen?','Kako želimo da stignemo do bolnice?'],
   [/mitnehmen|mitbringen|geschenk|blumen|schokolade|obst/i,'Was könnten wir ihm mitbringen?','Šta bismo mogli da mu ponesemo?'],
   [/helfen|abholen|einkaufen|unterstützen/i,'Wie können wir ihm nach dem Krankenhausaufenthalt helfen?','Kako mu možemo pomoći nakon boravka u bolnici?']
  ];
  const q=qs.find(x=>!x[0].test(full));
  if(q)return {reply:head+q[1],replySr:sr+q[2]};
  return {reply:head+'Hast du noch einen Vorschlag, oder können wir unseren Plan zusammenfassen?',replySr:sr+'Imaš li još neki predlog ili možemo da sumiramo naš plan?'};
 }
 return part===0?{reply:head+'Was schlägst du noch für unseren gemeinsamen Plan vor?',replySr:sr+'Šta još predlažeš za naš zajednički plan?'}:{reply:head+'Kannst du noch ein Beispiel dazu nennen?',replySr:sr+'Možeš li navesti još jedan primer?'}
}

function oralPrompt(part){const d=TEST.SPEAKING;return part===0?{...d.part1,instruction:d.part1.instruction+"\n"+oralExamRules,examinerRules:oralExamRules}:part===1?{theme:oralTheme(),slides:d.part2.slides,examinerRules:oralExamRules}:{theme:oralTheme(),task:d.part3,examinerRules:oralExamRules}}
function oralLocalOpening(part){const t=TEST.SPEAKING.part1;if(part===0&&TEST.id==='01'&&/Krankenhaus/i.test(t.title))return {reply:"Hallo! Du hast bestimmt gehört, dass unser Kursteilnehmer einen Unfall hatte und im Krankenhaus liegt. Wir möchten ihn diese Woche besuchen. Wann hast du Zeit?",replySr:"Zdravo! Sigurno si čuo da je naš polaznik kursa imao nezgodu i da je u bolnici. Želimo da ga posetimo ove nedelje. Kada imaš vremena?"};return null}
function oralRecognitionHints(rec){
 const Phrase=window.SpeechRecognitionPhrase;
 if(!Phrase||!("phrases" in rec))return;
 try{const p=TEST.SPEAKING.part1;const context=P.part===0?[p.title,...p.points].join(" "):oralTheme()?.title||"";
 const words=["möchte","möchten","können","könnte","müssen","müsste","würde","für","über","schön","später","früh","Grüße","heißen","Straße","groß","Vorschläge","Gespräch","Prüfung","natürlich","persönlich","nächste Woche",...context.match(/[\p{L}]{4,}/gu)||[]];
 if(P.part===0&&/Krankenhaus/i.test(p.title))words.push("Krankenhaus","besuchen","mitbringen","abholen","einkaufen","Geschenk","Unfall","Uhrzeit","Nachmittag","Teilnehmer","Deutschkursteilnehmer");
 rec.phrases=[...new Set(words)].slice(0,65).map(w=>new Phrase(w,1.5));}catch(e){}
}
function oralRecognitionText(t){return String(t||'').normalize('NFC').trim()}

function oralSpeak(text){if(!text||!window.speechSynthesis)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='de-DE';u.rate=.96;const voice=speechSynthesis.getVoices().find(x=>x.lang==='de-DE');if(voice)u.voice=voice;speechSynthesis.speak(u)}catch(e){}}
function oralStopVoice(){try{window.speechSynthesis?.cancel()}catch(e){}}
function oralStopRecognition(){let o=P.oral;if(!o)return;o.voiceToken++;clearTimeout(o.voiceTimer);o.listening=false;o.voiceStopping=false;const r=o.recognizer;o.recognizer=null;if(r)try{r.abort()}catch(e){}}
resetSpeaking=function(){oralStopVoice();oralStopRecognition();spOldReset()};
function oralDemo(part,n){const d=TEST.SPEAKING,theme=oralTheme()?.title||'das Thema';if(part===0){let points=d.part1.points.filter(x=>x.trim()!=='…');return n===0?'Hallo! Wir sollen gemeinsam etwas planen. '+(points[0]||'Was schlägst du vor?'):n<points.length?'Und was meinst du dazu: '+points[n]:n===points.length?'Hast du noch einen Vorschlag?':'Vielen Dank. Lass uns zusammenfassen, was wir vereinbart haben.'}
return ['Vielen Dank für deine Präsentation über „'+theme+'“. Was ist deine persönliche Meinung dazu?','Kannst du ein konkretes Beispiel aus deinem Alltag nennen?','Welche Vor- oder Nachteile sind für dich besonders wichtig?','Was würdest du anderen empfehlen?'][Math.min(n,3)]}
async function oralRequest(action,part,extra={}){const url=oralEndpoint();if(!url)return null;let o=oralState();let res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,level:'B1',testId:TEST.id,part:part+1,task:oralPrompt(part),theme:oralTheme(),history:o.history[part],presentation:o.slides,historyByPart:o.history,language:'de',feedbackLanguage:'sr',examinerRules:oralExamRules,speechRecognition:{locale:'de-DE',preserveLearnerGrammar:true,alternatives:(action==='turn'||action==='normalize'||action==='practice')?(o.voiceAlternatives||[]):[]},...extra}),signal:AbortSignal.timeout?AbortSignal.timeout(45000):undefined});if(!res.ok)throw Error('Worker: '+res.status);return await res.json()}
async function oralTeacher(){
 const attempt=P,o=oralState(),part=P.part;
 if(o.busy||o.listening||o.normalizing||part===1)return;
 o.busy=true;o.status='';renderSpeaking();
 try{
  const history=o.history[part],last=history.at(-1),prev=last?.role==='student'?history.slice(0,-1).reverse().find(x=>x.role==='teacher'):null;
  const repeating=oralRepeatPending(prev),target=repeating?oralRepeatTarget(prev):'',raw=last?.rawText||last?.text||'';
  const accepted=!!(repeating&&target&&oralContainsRepeat(target,raw));
  const n=history.filter(x=>x.role==='student').length;
  let reply,result;const localOpening=!history.length?oralLocalOpening(part):null;
  if(localOpening){result=localOpening;reply=result.reply}
  else if(oralEndpoint()){
   const payload=last?.role==='student'&&last.pendingVoice?{text:raw}:!history.length?{opening:true}:{};
   if(repeating){
    payload.repetition={target,acceptedLocally:accepted,completeAnswer:raw,allowAdditionalAnswer:true,continueDialogue:true,noFurtherRepeat:true};
    payload.task={...oralPrompt(part),instruction:(oralPrompt(part).instruction||'')+'\\nDer letzte Beitrag ist ein Wiederholungsversuch mit möglicherweise zusätzlicher Antwort. Anerkennen, gesamte Antwort berücksichtigen und zum nächsten natürlichen Gesprächsschritt übergehen. KEINE erneute Wiederholungsaufforderung.'};
   }
   result=await oralRequest('turn',part,payload);
   if(P!==attempt||!P.active||P.part!==part)return;
   if(repeating&&oralRepeatRequest(result?.reply)){
    try{
     const next=await oralRequest('turn',part,{...payload,history:history.map(x=>x===prev?{role:'teacher',text:target||'Danke. Bitte antworte auf die Gesprächsfrage.',repeatResolved:true}:x),repetition:{...payload.repetition,forceContinue:true},task:{...payload.task,instruction:payload.task.instruction+'\\nDie Korrekturphase ist beendet. Antworte auf den Inhalt des vollständigen letzten Beitrags, ohne eine Wiederholung zu verlangen. Stelle eine passende nächste Frage.'}});
     if(P!==attempt||!P.active||P.part!==part)return;
     if(typeof next?.reply==='string'&&next.reply.trim()&&!oralRepeatRequest(next.reply))result={...result,...next,correction:next.correction||result.correction};
    }catch(e){}
   }
   if(repeating&&oralRepeatRequest(result?.reply)){const fallback=oralRepeatFallback(part,history,accepted);result={...result,...fallback,repeatStatus:accepted?'accepted':'resolved'}}
   reply=result?.reply;
   if(typeof reply!=='string'||!reply.trim())throw Error('Nedostaje odgovor profesora.');
  }else reply=repeating?oralRepeatFallback(part,history,accepted).reply:oralDemo(part,n);
  if(P!==attempt||!P.active||P.part!==part)return;
  if(repeating&&prev){
   prev.repeatResolved=true;
   if(last?.role==='student')last.repetition={target,acceptedLocally:accepted,completeAnswer:raw};
  }
  if(last?.role==='student'&&last.pendingVoice){
   if(typeof result?.assessmentText==='string'&&result.assessmentText.trim())last.text=result.assessmentText;
   if(typeof result?.correctedText==='string'&&result.correctedText.trim())last.normalized=result.correctedText;
   if(typeof result?.correctedTextSr==='string')last.translationSr=result.correctedTextSr;
   if(repeating&&oralRepeatWords(raw).length>oralRepeatWords(target).length&&target){
    const rawCount=oralRepeatWords(raw).length;
    if(oralRepeatWords(last.text).length<rawCount-1)last.text=raw;
    if(oralRepeatWords(last.normalized).length<rawCount-1){last.normalized=last.text;last.translationSr=''}
   }
   delete last.pendingVoice;
  }
  if(last?.role==='student'){if(!await oralWaitNext(attempt,part,o))return}
  o.animateNewQuestion=true;
  history.push({role:'teacher',text:reply,translationSr:result?.replySr||'',...(result?.correction?{correction:result.correction}:{}),...(result?.repeatStatus?{repeatStatus:result.repeatStatus}:{}),...(repeating?{repeatResolved:true}:{})});
  oralSpeak(reply);
 }catch(e){if(P===attempt)o.status='Profesor nije dostupan. Pokušaj ponovo.'}
 finally{if(P===attempt){o.nextQuestionAt=0;o.busy=false;if(P.active)renderSpeaking()}}
}
function oralEnterPart(){let o=oralState();o.draft='';o.normalized='';o.answerSr='';o.assessment='';o.voiceHint='';o.status='';o.reviewing=false;o.practiceIndex=null;o.practiceMessage='';o.topicMessage='';P.slide=0;renderSpeaking();if(P.part!==1&&!o.history[P.part].length)oralTeacher()}
beginSpeaking=function(){if($('dialog').open)$('dialog').close();P.error='';P.phase='talk';P.part=0;P.end=Date.now()+TEST.SPEAKING.durations[0]*1000;sound();oralEnterPart()};
confirmSpeakingStart=function(){beginSpeaking()};
chooseSpeakingTheme=function(i){if(P.phase==='done'||i<0||i>=TEST.SPEAKING.part2.themes.length)return;if(P.phase==='talk'&&(P.part!==1||oralState().slides.length))return;P.theme=i;P.slide=0;sound();renderSpeaking()};
goSpeakingSlide=async function(i){const o=oralState();if(i<0||i>=TEST.SPEAKING.part2.slides.length||o.listening||o.busy)return;if(P.phase==='talk'&&P.part===1&&o.draft.trim()){const segment=oralSavePresentation();if(await oralCheckTopic(segment))return}o.topicMessage='';P.slide=i;sound();renderSpeaking()};
function oralInput(v){oralState().draft=v}

/* One explicit microphone session; browser restarts are internal, never send answers. */
function oralVoicePaint(text){const el=$('oralLiveText');if(el){el.textContent=text||'Pritisni mikrofon i govori na nemačkom…';el.scrollTop=el.scrollHeight}}
function oralMic(){
 const o=oralState();if(o.busy||o.normalizing||o.voiceStopping)return;
 if(!o.listening&&!o.reviewing&&P.part!==1&&o.history[P.part].at(-1)?.pendingVoice){oralTeacher();return}
 if(o.listening){o.voiceStopping=true;clearTimeout(o.voiceTimer);if(o.recognizer){try{o.recognizer.stop()}catch(e){oralFinishVoice(o,P,o.voiceToken)}}else oralFinishVoice(o,P,o.voiceToken);renderSpeaking();return}
 const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Rec){o.voiceHint='Ovaj pregledač ne podržava prepoznavanje govora. Otvori test u Chrome-u na Androidu.';renderSpeaking();return}
 oralStopVoice();const attempt=P,token=++o.voiceToken;o.normalized='';o.answerSr='';o.assessment='';o.voiceHint='';o.status='';o.voiceAlternatives=[];o.listening=true;o.voiceStopping=false;renderSpeaking();let failures=0;
 function active(){return P===attempt&&P.phase==='talk'&&o.voiceToken===token&&o.listening}
 function launch(){if(!active())return;if(o.voiceStopping){oralFinishVoice(o,attempt,token);return}
  const rec=new Rec();o.recognizer=rec;rec.lang='de-DE';rec.continuous=true;rec.interimResults=true;rec.maxAlternatives=3;oralRecognitionHints(rec);let finals=new Map(),alternatives=new Map(),interim='',fatal='',committed=false;
  function finalText(){return oralMerge([...finals.entries()].sort((a,b)=>a[0]-b[0]).map(x=>x[1]))}
  function commit(){if(committed)return;committed=true;let t=finalText();if(interim.trim())t=oralMerge([t,interim]);if(t)o.draft=oralMerge([o.draft,t]);o.voiceAlternatives=[...(o.voiceAlternatives||[]),...alternatives.values()].slice(-24)}
  rec.onresult=e=>{if(!active()||o.recognizer!==rec)return;failures=0;let partial=[];for(let i=0;i<e.results.length;i++){const item=e.results[i],t=oralRecognitionText(item[0]?.transcript);if(item.isFinal){finals.set(i,t);const choices=Array.from({length:Math.min(item.length,3)},(_,k)=>({text:oralRecognitionText(item[k]?.transcript),confidence:typeof item[k]?.confidence==='number'?item[k].confidence:null})).filter(x=>x.text);if(choices.length>1)alternatives.set(i,choices)}else partial.push(t)}interim=oralMerge(partial);oralVoicePaint(oralMerge([o.draft,finalText(),interim]))};
  rec.onerror=e=>{if(!active())return;const k=e.error;if(['not-allowed','service-not-allowed','audio-capture','language-not-supported'].includes(k)){fatal=k;o.voiceHint='Mikrofon nije dostupan. Proveri dozvolu za mikrofon i pokušaj ponovo.'}else if(k!=='no-speech'&&k!=='aborted'){failures++;if(failures>=4){fatal=k;o.voiceHint='Prepoznavanje govora je prekinuto zbog veze. Sačuvan je prepoznati tekst.'}}};
  rec.onend=()=>{if(!active()||o.recognizer!==rec)return;commit();o.recognizer=null;if(o.voiceStopping||fatal){oralFinishVoice(o,attempt,token,!!o.voiceStopping);return}oralVoicePaint(o.draft);o.voiceTimer=setTimeout(launch,failures?Math.min(1500,400*failures):220)};
  try{rec.start()}catch(e){o.recognizer=null;if(++failures>=4){o.voiceHint='Mikrofon nije pokrenut. Pokušaj ponovo.';oralFinishVoice(o,attempt,token,false)}else o.voiceTimer=setTimeout(launch,500)}
 }
 launch()
}

async function oralFinishVoice(o,attempt,token,submit=true){
 if(P!==attempt||o.voiceToken!==token)return;
 o.voiceToken++;o.listening=false;o.voiceStopping=false;o.recognizer=null;clearTimeout(o.voiceTimer);
 if(!o.draft.trim()){if(!o.voiceHint)o.voiceHint='Govor nije prepoznat. Pokušaj ponovo.';renderSpeaking();return}
 if(!submit){renderSpeaking();return}
 if(o.reviewing){await oralPracticeSubmit();return}
 if(P.part!==1){
  const raw=o.draft.trim();o.history[P.part].push({role:'student',text:raw,rawText:raw,normalized:raw,translationSr:'',pendingVoice:true});
  o.draft='';o.normalized='';o.answerSr='';o.assessment='';o.voiceHint='';
  await oralTeacher();return
 }
 o.normalizing=true;renderSpeaking();const raw=o.draft;
 try{if(oralEndpoint()){const r=await oralRequest('normalize',1,{text:raw});if(P===attempt&&o.draft===raw&&typeof r?.correctedText==='string'){o.normalized=r.correctedText;o.answerSr=r.correctedTextSr||'';o.assessment=r.assessmentText||raw}}}
 catch(e){if(P===attempt)o.voiceHint='Jezička obrada nije dostupna. Sačuvan je prepoznat govor.'}
 finally{if(P===attempt)o.normalizing=false}
 if(P!==attempt)return;const segment=oralSavePresentation();renderSpeaking();await oralCheckTopic(segment)
}
function oralClearVoice(){const o=oralState();if(o.listening||o.busy||o.normalizing)return;o.draft='';o.normalized='';o.assessment='';o.answerSr='';o.voiceHint='';renderSpeaking()}
function oralSavePresentation(){let o=oralState(),t=(o.assessment||o.draft).trim();if(!t)return;let old=o.slides.find(x=>x.slide===P.slide+1);if(old)old.text+=' '+t;else o.slides.push({slide:P.slide+1,text:t});o.history[1].push({role:'student',slide:P.slide+1,text:t,rawText:o.draft,normalized:o.normalized||o.draft,translationSr:o.answerSr});o.draft='';o.normalized='';o.answerSr='';o.assessment='';o.voiceHint='';return {slide:P.slide+1,text:t}}
async function oralSend(){let o=oralState();if(o.busy||o.listening||o.normalizing||!o.draft.trim())return;if(o.reviewing){await oralPracticeSubmit();return}if(P.part===1){const segment=oralSavePresentation();await oralCheckTopic(segment);renderSpeaking();return}o.history[P.part].push({role:'student',text:(o.assessment||o.draft).trim(),rawText:o.draft,normalized:o.normalized||o.draft,translationSr:o.answerSr});o.draft='';o.normalized='';o.answerSr='';o.assessment='';o.voiceHint='';await oralTeacher()}
async function oralReview(){const attempt=P,o=oralState(),part=P.part;if(o.busy||o.listening||o.normalizing)return;if(part===1){if(P.theme===null){o.status='Izaberi temu.';renderSpeaking();return}oralSavePresentation()}else if(o.draft.trim()){o.history[part].push({role:'student',text:(o.assessment||o.draft).trim(),rawText:o.draft,normalized:o.normalized||o.draft,translationSr:o.answerSr});o.draft='';o.normalized='';o.answerSr='';o.assessment=''}if(!o.history[part].some(x=>x.role==='student')){o.status='Prvo izgovori svoj odgovor.';renderSpeaking();return}oralStopVoice();oralRecordTime();o.busy=true;o.status='';renderSpeaking();try{if(oralEndpoint()){const result=await oralRequest('review',part,{elapsedSeconds:o.elapsed[part],limitSeconds:TEST.SPEAKING.durations[part]});if(!result?.review||typeof result.review!=='object')throw Error('Nedostaje analiza.');o.reviews[part]=result.review}else o.reviews[part]=null;o.reviewing=true;o.practiceIndex=null;o.practiceMessage='';o.draft='';o.normalized='';o.answerSr='';o.assessment='';P.end=0}catch(e){if(P===attempt)o.status='Analiza nije dostupna. Pokušaj ponovo.'}finally{if(P===attempt){o.busy=false;renderSpeaking()}}}
function oralAdvance(){const o=oralState();if(!o.reviewing||o.busy||o.listening||o.normalizing)return;oralStopVoice();o.practiceIndex=null;o.draft='';P.completed[P.part]=true;if(P.part===2){P.phase='done';P.end=0;o.reviewing=false;renderSpeaking();oralSpeak('Vielen Dank! Gut gemacht, du hast alle drei Teile der mündlichen Prüfung abgeschlossen. Weiter so!');return}P.part++;P.end=Date.now()+TEST.SPEAKING.durations[P.part]*1000;oralEnterPart()}
function oralListen(i){if(oralState().listening)return;oralSpeak(oralState().history[P.part][i]?.text)}
function oralSerbianVoice(text){if(!text||!window.speechSynthesis)return false;const voices=speechSynthesis.getVoices(),voice=voices.find(v=>/^sr(-|_|$)/i.test(v.lang));if(!voice)return false;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=voice.lang;u.voice=voice;u.rate=.95;speechSynthesis.speak(u);return true}catch(e){return false}}
function oralTranslate(i){const el=$('oralSr'+i),x=oralState().history[P.part][i];if(!el||!x)return;el.hidden=!el.hidden;x.hideTranslation=el.hidden;const btn=$('v18TeacherTranslation');if(btn)btn.setAttribute('aria-expanded',String(!el.hidden))}
function oralReviewHTML(part){const o=oralState(),r=o.reviews[part],h=o.history[part].filter(x=>x.role==='student');let out='<div class="oral-review"><h2>Teil '+(part+1)+' · Analiza</h2>';if(o.over[part])out+='<div class="sp-error">Vreme: '+hearTime(o.elapsed[part])+'. Na ispitu vodi računa o vremenu — za ovaj deo predviđeno je oko '+TEST.SPEAKING.durations[part]/60+' minuta.</div>';if(!r)out+='<div class="oral-notice">AI analiza još nije povezana. Ispod je zabeležen govor, bez automatske ocene ili izmišljenih ispravki.</div>';else{if(r.summary)out+='<p>'+esc(r.summary)+'</p>';if(Array.isArray(r.corrections))out+=r.corrections.map((c,i)=>'<div class="oral-correction"><div class="wr-issue-wrong">'+esc(c.original)+'</div><div class="wr-issue-right">'+esc(c.corrected)+'</div><p>'+esc(c.explanation||'')+'</p>'+(c.correctedSr&&P.phase==='talk'&&o.reviewing&&part===P.part?'<button class="oral-listen" style="background:#fff6cf;color:#70520c;border-color:#e4ce7e" onclick="oralPracticeTranslate('+i+')">Prevod 🇷🇸</button><div id="oralCorrectionSr'+i+'" '+(P.translation?'':'hidden')+' style="margin:4px 0;padding:5px;background:#fff9e4;border-radius:6px">'+esc(c.correctedSr)+'<small id="oralCorrectionSrStatus'+i+'" style="display:block;font-size:10px;color:#657a91"></small></div>':'')+(P.phase==='talk'&&o.reviewing&&part===P.part?'<button class="oral-listen" onclick="oralPracticeStart('+i+')" '+(o.busy||o.listening?'disabled':'')+'>'+(o.practiced[part+':'+i]?'✓ Ponovljeno · vežbaj opet':'🔊 Poslušaj i ponovi')+'</button>':'')+'</div>').join('');if(r.correctedText)out+='<h3>Ispravljen govor</h3><p class="wr-issue-right">'+esc(r.correctedText)+'</p>';if(Array.isArray(r.tips))out+='<h3>Smernice</h3>'+r.tips.map(t=>'<p>'+esc(t)+'</p>').join('')}out+='<h3>Tvoji odgovori</h3>'+h.map(x=>'<p class="oral-transcript">'+(x.slide?'Folie '+x.slide+' · ':'')+esc(x.text)+'</p>').join('');return out+'</div>'}

function oralMerge(parts){
 const norm=t=>t.toLocaleLowerCase('de-DE').replace(/[.,!?;:„“"()]/g,'');
 let out=[];
 for(const p of parts){let w=String(p||'').trim().split(/\s+/).filter(Boolean);if(!w.length)continue;
  const a=out.map(norm),b=w.map(norm);
  if(a.length&&b.length>=a.length&&a.every((x,i)=>x===b[i])){out=w;continue}
  if(b.length&&b.length<=a.length&&b.every((x,i)=>x===a[i]))continue;
  let overlap=Math.min(a.length,b.length);while(overlap&& !a.slice(-overlap).every((x,i)=>x===b[i]))overlap--;
  out.push(...w.slice(overlap));
 }
 return out.join(' ')
}
function oralRecordTime(){if(P.phase!=='talk'||!P.end||oralState().reviewing)return;const o=oralState(),limit=TEST.SPEAKING.durations[P.part];o.elapsed[P.part]=Math.max(0,Math.ceil((Date.now()-(P.end-limit*1000))/1000));o.over[P.part]=o.elapsed[P.part]>limit}
function oralChatHTML(){const o=oralState(),h=o.history[P.part],i=h.findLastIndex?h.findLastIndex(x=>x.role==='teacher'):h.map(x=>x.role).lastIndexOf('teacher'),x=h[i];return '<section class="v12-prof '+(o.animateNewQuestion?'v16-new-question':'')+'">'+(x?'<div class="v12-role">Profesor</div><div class="v12-prof-text">'+esc(x.text)+'</div><div class="v12-inline"><button class="v12-listen" onclick="sound();oralListen('+i+')" '+(o.listening?'disabled':'')+'>🔊 Slušaj</button>'+(x.translationSr?'<button id="v18TeacherTranslation" class="v12-translate" aria-expanded="'+(!x.hideTranslation)+'" onclick="oralTranslate('+i+')">Prevod</button>':'')+'</div>'+(x.translationSr?'<div id="oralSr'+i+'" class="v12-trans" '+(x.hideTranslation?'hidden':'')+'>'+esc(x.translationSr)+'</div>':''):'<div class="v12-role">Profesor</div><div class="v12-prof-text">Profesor započinje razgovor prema postavci zadatka.</div><button class="v12-listen" onclick="oralTeacher()" '+(o.busy||o.listening?'disabled':'')+' >Pokreni razgovor ponovo</button>')+(o.busy&&!o.nextQuestionAt?'<small class="oral-wait">Profesor priprema odgovor…</small>':'')+'</section>'}
function oralStudentTranslation(){const el=$('v12StudentSr'),o=oralState();if(!el)return;el.hidden=!el.hidden;const last=[...o.history[P.part]].reverse().find(x=>x.role==='student'&&(P.part!==1||x.slide===P.slide+1));if(last)last.hideTranslation=el.hidden;const btn=$('v18StudentTranslation');if(btn)btn.setAttribute('aria-expanded',String(!el.hidden))}
function oralOpenTask(){const dialog=$('dialog');if(!dialog||dialog.open)return;dialog.classList.add('v13-task-dialog');dialog.innerHTML='<div class="v13-task-title"><b>Postavka i tačke zadatka</b><button class="v13-task-close" aria-label="Zatvori" onclick="document.getElementById(\'dialog\').close()">×</button></div><div class="v13-task-scroll">'+speakingTask()+'</div><button class="v13-task-close-bottom" onclick="document.getElementById(\'dialog\').close()">Nazad na razgovor</button>';dialog.addEventListener('close',()=>{dialog.classList.remove('v13-task-dialog')},{once:true});dialog.showModal()}

function oralOpenHistory(){
 const dialog=$('dialog'),o=oralState(),part=P.part;if(!dialog||dialog.open)return;
 dialog.classList.add('v13-task-dialog','v14-history-dialog');
 const rows=o.history[part].map((x,i)=>{
  const teacher=x.role==='teacher',shown=teacher?x.text:(x.normalized||x.text);
  return '<article class="v14-history-card '+(teacher?'teacher':'student')+'"><b>'+(teacher?'Profesor':'Tvoj odgovor')+(x.slide?' · Slajd '+x.slide:'')+'</b><p lang="de">'+esc(shown||'')+'</p><div class="v12-inline">'+(teacher?'<button class="v12-listen" onclick="sound();oralListen('+i+')" '+(o.listening?'disabled':'')+'>🔊 Slušaj</button>':'')+(x.translationSr?'<button class="v12-translate" onclick="oralHistoryTranslation('+i+')">Prevod</button>':'')+'</div>'+(x.translationSr?'<div id="v14HistorySr'+i+'" class="v12-trans" '+(x.hideTranslation?'hidden':'')+'>'+esc(x.translationSr)+'</div>':'')+'</article>'
 }).join('');
 dialog.innerHTML='<div class="v13-task-title"><b>Ceo dijalog · Teil '+(part+1)+'</b><button class="v13-task-close" aria-label="Zatvori" onclick="document.getElementById(\'dialog\').close()">×</button></div><div class="v13-task-scroll v14-history-list">'+(rows||'<p class="note">Razgovor još nije započet.</p>')+'</div><button class="v13-task-close-bottom" onclick="document.getElementById(\'dialog\').close()">Nazad na razgovor</button>';
 dialog.addEventListener('close',()=>dialog.classList.remove('v13-task-dialog','v14-history-dialog'),{once:true});dialog.showModal()
}
function oralHistoryTranslation(i){const el=$('v14HistorySr'+i),x=oralState().history[P.part][i];if(el&&x){el.hidden=!el.hidden;x.hideTranslation=el.hidden}}

function oralComposer(){const o=oralState(),locked=o.busy||o.normalizing||o.voiceStopping,canSend=!locked&&!o.listening&&!!o.draft.trim(),last=[...o.history[P.part]].reverse().find(x=>x.role==='student'&&(P.part!==1||x.slide===P.slide+1)),showLast=!o.draft&&!o.listening&&!o.reviewing&&(P.part===1||o.history[P.part].at(-1)?.role==='student'),shown=o.normalized||o.draft||(showLast?(last?.normalized||last?.text):'')||'Pritisni mikrofon i odgovori na nemačkom…',sr=o.answerSr||(showLast?last?.translationSr:'')||'';return '<section class="v12-student '+(o.listening?'voice-active':'')+(o.animateNewQuestion&&!o.reviewing?' v16-new-answer':'')+'"><div class="voice-top"><b>'+(o.reviewing?'Ponovi rečenicu':'Tvoj odgovor')+'</b><span class="voice-state">'+(o.voiceStopping?'Završavam…':o.listening?'● Slušam te':o.normalizing?'Prepoznajem govor…':'')+'</span></div><div id="oralLiveText" class="v12-student-text" lang="de" aria-label="Prepoznat govor">'+esc(shown)+'</div>'+(sr&&!o.listening?'<button id="v18StudentTranslation" class="v12-translate" aria-expanded="'+(!last?.hideTranslation)+'" onclick="oralStudentTranslation()">Prevod</button><div id="v12StudentSr" class="v12-trans" '+(last?.hideTranslation?'hidden':'')+'>'+esc(sr)+'</div>':'')+(o.voiceHint?'<small class="voice-hint">'+esc(o.voiceHint)+'</small>':'')+'</section><div class="v12-control"><button class="v14-dialog-btn" onclick="sound();oralOpenHistory()">Ceo dijalog</button><div class="v12-mic-wrap"><button class="v12-mic '+(o.listening?'recording':'')+'" onclick="sound(oralState().listening?\'answer\':\'nav\');oralMic()" '+(locked?'disabled':'')+' aria-label="'+(o.listening?'Zaustavi mikrofon':'Pokreni mikrofon')+'">'+(o.listening?'<span class="v12-stop"></span>':'<svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/></svg>')+'</button><small>'+(o.listening?'Prestani':'Govori')+'</small></div><button class="v12-right" onclick="sound(\'answer\');'+(o.reviewing?'oralClearVoice()':P.part===1?'goSpeakingSlide(P.slide+1)':'oralReview()')+'" '+(locked||o.listening||(P.part===1&&!o.reviewing&&P.slide===4)?'disabled':'')+'>'+(o.reviewing?'Ponovo':P.part===1?'Slajd ›':'Završi dijalog')+'</button></div>'}

speakingTask=function(){if(P.part===1&&P.theme===null){return '<section class="sp-task"><h2>Wählen Sie ein Thema aus.</h2><p>Sie sollen ein aktuelles Thema präsentieren.</p>'+speakingThemes()+'</section>'}return spOldTask()};
function oralFit(){const m=$('main');if(!m?.classList.contains('oral-prep'))return;const task=m.querySelector('.sp-task'),work=m.querySelector('.sp-work');if(!task||!work)return;let f=P.font;task.style.setProperty('--speak-font',f+'px');while(task.scrollHeight>work.clientHeight+1&&f>7){f-=.25;task.style.setProperty('--speak-font',f+'px')}if(task.scrollHeight>work.clientHeight+1)work.classList.add('oral-overflow');else work.classList.remove('oral-overflow')}
speakingFont=function(delta){P.font=Math.max(10,Math.min(21,P.font+delta));$('main').style.setProperty('--speak-font',P.font+'px');oralFit()};
window.addEventListener('resize',oralFit);
renderSpeaking=function(){
 const m=$('main'),f=$('footer'),d=TEST.SPEAKING;if(!d)return;
 if(P.phase==='intro'){spOldRender();m.classList.add('oral-intro');let note=m.querySelector('.sp-note');if(note)note.textContent='Profesor · Razgovor, prezentacija i pitanja. Priprema traje 15 minuta.';return}
 if(P.phase==='done'){m.className='main speaking-sheet oral-finished enter';$('tools').classList.add('hidden');f.className='footer write-result-footer speaking-footer';m.innerHTML='<div class="sp-hero"><span>DE-MAX TUTIN · B1</span><h1>Sprechen završeno ✓</h1><p>3 / 3 delova</p></div>'+[0,1,2].map(i=>'<details class="oral-final-card" '+(i===2?'open':'')+'><summary>Teil '+(i+1)+' · '+speakingPartTitle(i)+'</summary>'+oralReviewHTML(i)+'</details>').join('');f.innerHTML='<button class="btn back" onclick="leaveSpeaking()">‹ Schreiben</button><button class="btn next" onclick="repeatSpeaking()">Ponovi Sprechen</button><button class="btn next" onclick="libraryReturn()">Biblioteka</button>';updateOverallProgress();return}
 const prep=P.phase==='prep'||P.phase==='ready',o=oralState(),part=P.part,btn=(label,fn,cls='next',disabled=false)=>'<button class="btn '+cls+'" onclick="'+fn+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
 $('tools').classList.add('hidden');m.className='main speaking-sheet enter '+(prep?'oral-prep':'oral-live');m.style.setProperty('--speak-font',P.font+'px');m.scrollTop=0;f.className='footer write-result-footer speaking-footer';
 const header='<div class="sp-heading v21-speaking-head"><span class="v21-prep-label">'+(prep?'Priprema':'')+'</span><span id="speakTimer" class="timer">00:00</span><strong class="v21-part-label">'+esc(speakingPartTitle(part))+'</strong></div><div class="sp-nav">'+d.durations.map((_,i)=>'<button class="'+(part===i?'active':'')+'" onclick="goSpeakingPart('+i+')" '+(prep?'':'disabled')+'>Teil '+(i+1)+(P.completed[i]?' ✓':'')+'</button>').join('')+'</div>';
 if(prep){m.innerHTML=header+'<div class="sp-work">'+speakingTask()+'</div>';f.innerHTML=btn('Prevod','toggleSpeakingTranslation()','sp-translate')+btn('A−','speakingFont(-1)','sp-font')+btn('A+','speakingFont(1)','sp-font')+btn('Počni usmeni ›','beginSpeaking()');requestAnimationFrame(oralFit)}
 else if(o.reviewing){m.innerHTML=header+'<div class="oral-review-scroll">'+oralReviewHTML(part)+'</div>'+oralPracticeHTML();f.innerHTML=btn(part===2?'Završi usmeni':'Teil '+(part+2)+' ›','oralAdvance()','next',o.busy||o.listening)}
 else{let status=(o.status?'<div class="sp-error">'+esc(o.status)+'</div>':'')+(!oralEndpoint()?'<div class="oral-notice">Probni režim · AI Worker nije povezan.</div>':'');let body;if(part===1&&P.theme===null){body=speakingTask();f.innerHTML=btn('Izaberi temu','void(0)','neutral',true)}else{if(part===1){body='<div class="oral-presentation">'+(o.topicMessage?'<div class="sp-error">'+esc(o.topicMessage)+'</div>':'')+speakingTask()+'<div class="v18-slide-meta"><small class="oral-count">Sačuvano kartica: '+o.slides.length+' / 5</small><button class="v12-translate" aria-expanded="'+P.translation+'" onclick="toggleSpeakingTranslation()">Prevod slajda</button></div></div>'+oralComposer();f.innerHTML=btn('‹ Slajd','goSpeakingSlide(P.slide-1)','slide-key',P.slide===0||o.listening||o.busy||o.normalizing)+btn('Slajd ›','goSpeakingSlide(P.slide+1)','slide-key',P.slide===4||o.listening||o.busy||o.normalizing)+btn('Analiza','oralReview()','next',o.busy||o.listening)}else{let detail=part===0?oralPinnedPoints():'<div class="oral-topic">'+esc(oralTheme()?.title||'')+'</div>';body=detail+(o.status&&!o.busy&&!o.normalizing?'<button class="v12-listen" onclick="oralTeacher()" '+(o.listening?'disabled':'')+'>Ponovi zahtev</button>':'')+'<div class="v13-flow">'+oralChatHTML()+oralComposer()+'</div>';f.innerHTML=''}}m.classList.toggle('voice-presentation',part===1&&P.theme!==null);m.innerHTML=header+status+body;let flow=m.querySelector('.v13-flow'),control=flow?.querySelector('.v12-control');if(control){f.classList.add('v20-dialog-footer');f.replaceChildren(control);if(o.nextQuestionAt)m.insertAdjacentHTML('beforeend',oralNextProgressHTML(o));}o.animateNewQuestion=false;let chat=$('oralChat');if(chat)chat.scrollTop=chat.scrollHeight}
 speakingClock();updateOverallProgress()
};

/* V9 — guided correction and repetition */
async function oralCheckTopic(segment){if(!segment||!oralEndpoint())return false;const attempt=P,o=oralState();o.busy=true;o.topicMessage='';renderSpeaking();try{const result=await oralRequest('check',1,{segment});if(P!==attempt)return false;if(result?.offTopic&&result.reply){o.topicMessage=String(result.reply);oralSpeak(o.topicMessage);return true}return false}catch(e){if(P===attempt)o.topicMessage='Provera teme trenutno nije dostupna. Nastavi prezentaciju.';return false}finally{if(P===attempt){o.busy=false;renderSpeaking()}}}
function oralPracticeStart(i){const o=oralState(),c=o.reviews[P.part]?.corrections?.[i];if(!o.reviewing||!c||o.busy||o.listening)return;o.practiceIndex=i;o.normalized='';o.voiceHint='';o.practiceMessage='Ponovi ispravljenu rečenicu.';o.draft='';renderSpeaking();oralSpeak(c.corrected)}
function oralPracticeTranslate(i){const el=$('oralCorrectionSr'+i);if(el)el.hidden=!el.hidden}
function oralPracticeListen(){const o=oralState();oralSpeak(o.reviews[P.part]?.corrections?.[o.practiceIndex]?.corrected)}
function oralPracticeClose(){const o=oralState();if(o.busy||o.listening)return;oralStopVoice();o.practiceIndex=null;o.practiceMessage='';o.draft='';renderSpeaking()}
async function oralPracticeSubmit(){
 const attempt=P,o=oralState(),i=o.practiceIndex,part=P.part,c=o.reviews[part]?.corrections?.[i];
 if(!c||o.busy||o.listening||!o.draft.trim())return;
 const text=o.draft.trim(),localAccepted=oralContainsRepeat(c.corrected,text);
 o.busy=true;o.practiceMessage='Provera ponavljanja…';renderSpeaking();
 try{
  const result=await oralRequest('practice',part,{practice:{target:c.corrected,attempt:text,allowAdditionalAnswer:true,acceptContainedTarget:true,acceptedLocally:localAccepted,correctAdditionalAnswer:true},task:{...oralPrompt(part),instruction:(oralPrompt(part).instruction||'')+'\\nAkzeptiere den korrekten Zielsatz auch als Teil einer längeren Antwort. Bewerte zusätzliche Sätze getrennt und korrigiere nur echte neue Fehler.'}});
  if(P!==attempt)return;
  if(typeof result?.accepted!=='boolean'&&!localAccepted)throw Error('Neispravan odgovor');
  const ok=localAccepted||result?.accepted===true;
  o.practiceMessage=ok?'Bravo! Rečenica je prihvaćena.':(result?.reply||'Pokušaj ponovo.');
  if(ok){
   o.practiced[part+':'+i]=true;
   const corrected=typeof result?.correctedText==='string'?result.correctedText:'';
   o.practiceAttempts??={};o.practiceAttempts[part+':'+i]={text,corrected,accepted:true};
   if(corrected&&oralRepeatWords(corrected).length>=oralRepeatWords(text).length-1)o.practiceMessage+=' '+corrected;
   o.draft='';o.normalized='';o.practiceIndex=null;
   oralSpeak('Sehr gut! Das war richtig. Weiter so!');
  }else oralSpeak(result?.reply);
 }catch(e){
  if(P===attempt){
   if(localAccepted){o.practiced[part+':'+i]=true;o.practiceAttempts??={};o.practiceAttempts[part+':'+i]={text,accepted:true};o.practiceMessage='Bravo! Rečenica je prihvaćena. Dodatna jezička obrada nije dostupna.';o.draft='';o.practiceIndex=null;oralSpeak('Sehr gut!')}
   else o.practiceMessage='Provera nije dostupna. Pokušaj ponovo.';
  }
 }finally{if(P===attempt){o.busy=false;renderSpeaking()}}
}
function oralPracticeHTML(){const o=oralState(),c=o.reviews[P.part]?.corrections?.[o.practiceIndex];if(!c)return o.practiceMessage?'<p class="oral-notice" role="status">'+esc(o.practiceMessage)+'</p>':'';return '<div class="oral-compose"><div class="wr-issue-right">'+esc(c.corrected)+'</div><p class="oral-notice">'+esc(o.practiceMessage)+'</p><div class="oral-compose-row"><button class="oral-listen" onclick="oralPracticeListen()" '+(o.busy||o.listening?'disabled':'')+'>🔊 Slušaj rečenicu</button><button class="oral-listen" onclick="oralPracticeClose()" '+(o.busy||o.listening?'disabled':'')+'>Zatvori vežbu</button></div></div>'+oralComposer()}

/* V11 full-screen writing assessment — follows real pending state, not an artificial timer. */
function writingLoadingScreen(count,total){
 return '<div class="mail-check-screen" role="status" aria-live="polite"><div class="mail-check-orbit"><span class="mail-check-icon">✉</span><i></i><i></i><i></i></div><div class="mail-check-brand">DE-MAX TUTIN · B1</div><h1>Provera tvog mejla</h1><p>Analiza sadržaja, gramatike, vokabulara i bodovanja.</p><div class="mail-check-progress"><span></span></div><div class="mail-check-label">'+(total>1?'Ocenjeno '+count+' / '+total+' zadatka':'Provera u toku…')+'</div><div class="mail-check-chips"><span>Sadržaj</span><span>Gramatika</span><span>Bodovi</span></div></div>'
}
const oldShowWritingCheckV11=showWritingCheck,oldRenderWritingResultV11=renderWritingResult;
showWritingCheck=function(i){oldShowWritingCheckV11(i);if(W.active&&W.reviewIndex===i&&W.pending[i]&&!W.results[i])$('main').insertAdjacentHTML('beforeend',writingLoadingScreen(0,1))};
renderWritingResult=function(){oldRenderWritingResultV11();if(W.active&&W.busy&&!W.results.every(Boolean))$('main').insertAdjacentHTML('beforeend',writingLoadingScreen(W.results.filter(Boolean).length,3))};

/* V20 — persistent exam prompts and one bottom dialogue toolbar. */
function oralPinnedPoints(){
 const t=TEST.SPEAKING.part1;
 const points=t.points.filter(x=>String(x).trim()&&!/^[.…\s]+$/.test(String(x)));
 return '<section class="v20-pinned-points" aria-label="Tačke zadatka"><button class="v20-task-title" aria-label="Otvori postavku zadatka" onclick="oralOpenTask()"><b>'+esc(t.title)+'</b><span>Postavka ›</span></button><div class="v20-points-grid">'+points.map((x,i)=>'<div lang="de"><span>'+(i+1)+'.</span><b>'+esc(x)+'</b></div>').join('')+'</div></section>';
}

const v20LayoutStyle=document.createElement('style');v20LayoutStyle.textContent="\n#shell .v20-pinned-points{flex:none;display:flex;flex-direction:column;gap:4px;background:#fff;border:1px solid #cbdcf1;border-radius:10px;padding:5px 7px;color:#24476d}\n#shell .v20-task-title{display:flex;align-items:center;justify-content:space-between;gap:7px;border:0;background:none;padding:0;text-align:left;color:#205caf;font-size:11px;line-height:1.2}\n#shell .v20-task-title span{flex:none;font-weight:800;color:#205caf}\n#shell .v20-points-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px 5px}\n#shell .v20-points-grid>div{display:flex;align-items:flex-start;gap:4px;border-radius:6px;background:#edf4ff;padding:4px 5px;font-size:clamp(10px,2.9vw,13px);line-height:1.2;overflow-wrap:anywhere}\n#shell .v20-points-grid>div span{color:#205caf;font-weight:900;flex:none}\n#shell .footer.v20-dialog-footer{padding:3px 7px max(4px,env(safe-area-inset-bottom));display:flex;flex:none}\n#shell .v20-dialog-footer .v12-control{width:100%;max-width:none;margin:0;box-sizing:border-box;padding:3px 6px;border:0;background:transparent;grid-template-columns:minmax(0,1fr) 52px minmax(0,1fr);gap:8px}\n#shell .v20-dialog-footer .v12-control>button{min-height:35px;border-radius:9px;font-size:12px}\n#shell .v20-dialog-footer .v12-right{background:linear-gradient(135deg,#24bd79,#098354);color:#fff}\n#shell .v20-dialog-footer .v12-mic{width:43px;height:43px}\n#shell .v20-dialog-footer .v12-mic svg{width:24px;height:24px}\n#shell .v20-dialog-footer .v12-mic-wrap{gap:2px}\n#shell .v20-dialog-footer .v12-mic-wrap small{font-size:9px;line-height:1.1}\n@media(max-height:480px){#shell .v20-pinned-points{padding:3px 5px;gap:2px}#shell .v20-points-grid>div{padding:2px 4px;font-size:10px}#shell .v20-dialog-footer .v12-mic{width:35px;height:35px}#shell .v20-dialog-footer .v12-control>button{min-height:28px}}\n";document.head.append(v20LayoutStyle);
v20LayoutStyle.textContent+="\n#shell .sp-heading.v21-speaking-head{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:4px;min-height:25px}\n#shell .v21-speaking-head .timer{grid-column:2;justify-self:center;font-size:19px;line-height:1.1;color:#c51f39;font-weight:900;font-variant-numeric:tabular-nums}\n#shell .v21-speaking-head .v21-part-label{grid-column:3;text-align:right;justify-self:end;max-width:100%;font-size:clamp(9px,2.7vw,12px);line-height:1.15;color:#205caf;overflow-wrap:break-word}\n#shell .v21-prep-label{font-size:10px;font-weight:800;color:#205caf}\n#shell .oral-live{gap:4px}\n#shell .oral-live .v20-pinned-points{margin-top:0}\n#shell .footer.v20-dialog-footer{padding:2px 6px max(3px,env(safe-area-inset-bottom))}\n#shell .v20-dialog-footer .v12-control{padding:2px 3px;grid-template-columns:minmax(0,1fr) 43px minmax(0,1fr);gap:6px}\n#shell .v20-dialog-footer .v12-control>button{min-height:29px;font-size:11px;padding:3px 5px;border-radius:8px}\n#shell .v20-dialog-footer .v12-mic{width:36px;height:36px}\n#shell .v20-dialog-footer .v12-mic svg{width:21px;height:21px}\n#shell .v20-dialog-footer .v12-mic-wrap{gap:1px}\n#shell .v20-dialog-footer .v12-mic-wrap small{font-size:8px}\n#shell .voice-presentation .v12-control{padding:3px 5px;grid-template-columns:minmax(0,1fr) 43px minmax(0,1fr);gap:5px}\n#shell .voice-presentation .v12-control>button{min-height:29px;font-size:11px}\n#shell .voice-presentation .v12-mic{width:36px;height:36px}\n#shell .voice-presentation .v12-mic svg{width:21px;height:21px}\n@media(max-height:480px){#shell .v21-speaking-head .timer{font-size:16px}#shell .v20-dialog-footer .v12-mic,#shell .voice-presentation .v12-mic{width:32px;height:32px}#shell .v20-dialog-footer .v12-control>button{min-height:26px}}\n";

/* V17 — keep the recognized answer visible for ten seconds before the next teacher turn. */
function oralToggleAllTranslations(){
 const o=oralState(),live=$('oralLiveText'),visible=live?.textContent;
 P.translation=!P.translation;renderSpeaking();
 if(o.listening&&visible&&$('oralLiveText'))$('oralLiveText').textContent=visible;
}
function oralNextProgressHTML(o){
 const remaining=Math.max(0,o.nextQuestionAt-Date.now()),pct=Math.max(0,Math.min(100,100*(1-remaining/10000)));
 return '<div class="v17-next-progress" id="v17NextProgress"><div class="v17-next-caption"><span>Sledeće pitanje</span><strong id="v17NextSeconds">'+Math.ceil(remaining/1000)+' s</strong></div><div class="v17-next-track" role="progressbar" aria-label="Vreme do sledećeg pitanja" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(pct)+'"><span id="v17NextFill" style="width:'+pct+'%"></span></div></div>'
}
function oralNextProgressUpdate(o){
 const remaining=Math.max(0,o.nextQuestionAt-Date.now()),pct=Math.max(0,Math.min(100,100*(1-remaining/10000)));
 const seconds=$('v17NextSeconds'),fill=$('v17NextFill');if(seconds)seconds.textContent=Math.ceil(remaining/1000)+' s';if(fill){fill.style.width=pct+'%';fill.parentElement.setAttribute('aria-valuenow',Math.round(pct))}
}
async function oralWaitNext(attempt,part,o){
 o.nextQuestionAt=Date.now()+10000;renderSpeaking();
 while(P===attempt&&P.active&&P.part===part&&P.phase==='talk'&&!o.reviewing){
  oralNextProgressUpdate(o);
  if(Date.now()>=o.nextQuestionAt){o.nextQuestionAt=0;return true}
  await new Promise(resolve=>setTimeout(resolve,60));
 }
 o.nextQuestionAt=0;return false
}

/* V23 — modern oral intro and visible task button */
v20LayoutStyle.textContent+="\n#shell .v20-task-title{cursor:pointer;gap:6px}\n#shell .v20-task-title>span{display:inline-flex;align-items:center;justify-content:center;border:1px solid #1e65b4;border-radius:7px;background:linear-gradient(135deg,#2c80db,#205caf);color:#fff;padding:5px 8px;box-shadow:0 2px 5px #205caf25;font-size:11px;line-height:1.15;white-space:nowrap}\n#shell .v20-task-title:active>span{transform:scale(.96)}\n#shell .v20-task-title:focus-visible{outline:2px solid #205caf;outline-offset:2px;border-radius:7px}\n#shell .main.oral-intro{background:linear-gradient(180deg,#f0f5fd,#f8faff)}\n#shell .main.oral-intro>.sp-intro{grid-template-rows:minmax(min-content,1.5fr) minmax(min-content,1.12fr) repeat(3,minmax(min-content,.68fr)) minmax(17px,auto);gap:8px}\n#shell .main.oral-intro .sp-hero{position:relative;overflow:hidden;isolation:isolate;background:linear-gradient(125deg,#12386e 0%,#205eb0 75%,#287ac8 100%);border-radius:15px;box-shadow:0 6px 15px #164b7a26}\n#shell .main.oral-intro .sp-hero:before,#shell .main.oral-intro .sp-hero:after{content:\"\";position:absolute;z-index:-1;border:1px solid #ffffff28;border-radius:50%;width:180px;height:180px;right:-65px;top:-88px;pointer-events:none}\n#shell .main.oral-intro .sp-hero:after{width:245px;height:245px;right:-98px;top:-120px}\n#shell .main.oral-intro .sp-hero span{letter-spacing:1.2px;font-weight:800}\n#shell .main.oral-intro .sp-hero h1{letter-spacing:.6px;margin:4px 0}\n#shell .main.oral-intro .sp-info,#shell .main.oral-intro .sp-part-card{border-radius:12px;border:1px solid #d7e3f2;box-shadow:0 3px 10px #153c6d09;background:#fff}\n#shell .main.oral-intro .sp-info{border-left:4px solid #3983d8;padding-left:11px}\n#shell .main.oral-intro .sp-info>b{color:#194b86}\n#shell .main.oral-intro .sp-part-card{grid-template-columns:auto minmax(0,1fr) auto;gap:8px;padding:7px 9px}\n#shell .main.oral-intro .sp-part-card>span{background:#fceaf0;color:#b92342;border:1px solid #f3d5df;border-radius:7px;padding:6px 7px;white-space:nowrap;font-size:11px}\n#shell .main.oral-intro .sp-part-card>strong{font-size:clamp(11px,3.3vw,14px);line-height:1.25;color:#193c63}\n#shell .main.oral-intro .sp-part-card>small{font-size:10px;background:#edf4ff;border-radius:12px;padding:4px 6px;color:#45688e}\n#shell .main.oral-intro .sp-note{align-self:center;margin:0;text-align:center;white-space:nowrap;font-size:clamp(7px,2.05vw,10px);line-height:1.25;color:#5c708e;letter-spacing:-.05px}\n@media(max-width:350px){#shell .main.oral-intro .sp-note{font-size:7px}#shell .main.oral-intro .sp-part-card{gap:5px;padding:5px 6px}#shell .main.oral-intro .sp-part-card>span{padding:4px 5px}}\n@media(max-height:480px){#shell .main.oral-intro>.sp-intro{gap:4px}#shell .main.oral-intro .sp-part-card{padding:3px 6px}#shell .main.oral-intro .sp-part-card>span{padding:3px 5px}}\n";
/* V24 — audible dialogue controls and larger microphone */
v20LayoutStyle.textContent+="\n#shell .v20-dialog-footer .v12-control,#shell .voice-presentation .v12-control{grid-template-columns:minmax(0,1fr) 55px minmax(0,1fr);gap:8px}\n#shell .v20-dialog-footer .v12-mic,#shell .voice-presentation .v12-mic{width:46px;height:46px;transition:transform .12s ease;cursor:pointer}\n#shell .v20-dialog-footer .v12-mic svg,#shell .voice-presentation .v12-mic svg{width:26px;height:26px}\n#shell .v12-mic .v12-stop{width:19px;height:19px}\n#shell .v12-mic-wrap small,#shell .v20-dialog-footer .v12-mic-wrap small{font-size:10px;line-height:1.15}\n#shell .oral-live .v12-listen{min-height:28px;padding:5px 10px;font-size:11px;cursor:pointer}\n#shell .v20-dialog-footer .v14-dialog-btn,#shell .v20-dialog-footer .v12-right{position:relative;isolation:isolate;overflow:hidden;cursor:pointer;transition:transform .12s ease,filter .12s ease;box-shadow:0 3px 9px #205caf25}\n#shell .v20-dialog-footer .v14-dialog-btn::after,#shell .v20-dialog-footer .v12-right::after{content:\"\";position:absolute;pointer-events:none;top:-40%;bottom:-40%;width:35%;left:-55%;transform:skewX(-24deg);background:linear-gradient(90deg,transparent,#ffffff55,transparent);animation:v16Shine 3.8s ease-in-out infinite}\n#shell .v20-dialog-footer .v12-right::after{animation-delay:1.5s}\n#shell .v20-dialog-footer button:disabled::after{animation:none}\n#shell .v12-mic:not(:disabled):active,#shell .v20-dialog-footer .v14-dialog-btn:not(:disabled):active,#shell .v20-dialog-footer .v12-right:not(:disabled):active,#shell .v12-listen:not(:disabled):active{transform:scale(.94);filter:brightness(1.14)}\n@media(max-height:480px){#shell .v20-dialog-footer .v12-control,#shell .voice-presentation .v12-control{grid-template-columns:minmax(0,1fr) 46px minmax(0,1fr);gap:5px}#shell .v20-dialog-footer .v12-mic,#shell .voice-presentation .v12-mic{width:39px;height:39px}}\n@media(prefers-reduced-motion:reduce){#shell .v20-dialog-footer .v14-dialog-btn::after,#shell .v20-dialog-footer .v12-right::after{animation:none}}\n";
render();

const nativeLayoutStyle=document.createElement('style');nativeLayoutStyle.textContent='.native-original-layout{white-space:pre;overflow:auto;max-width:100%;font-family:monospace;font-size:var(--font,16px);line-height:1.5;margin:0;padding:12px;background:#fff;color:#172033}';document.head.appendChild(nativeLayoutStyle);
