(function(){
const t=window.DEMAX_TEST;if(!t?.nativeReview)return;
const url=p=>'tests-02-16/assets/pages/'+t.id+'-'+String(p).padStart(2,'0')+'.webp';
const issue=p=>t.nativeReview.issues.some(i=>i.part===p);
const ranges={L1:[2],L2a:[3],L2b:[4],L3:[5],L4:[7],L5:[8]};
function crop(page,box=[.07,.105,.93,.95]){
 const [x,y,r,b]=box;const wrap=document.createElement('div');wrap.className='native-crop';wrap.style.aspectRatio=((r-x)*1042/((b-y)*1389)).toFixed(5);
 const img=document.createElement('img');img.src=url(page);img.alt='Originalni odlomak zadatka';img.loading='lazy';img.style.left=(-x/(r-x)*100)+'%';img.style.top=(-y/(b-y)*100)+'%';img.style.width=(100/(r-x))+'%';img.style.height=(100/(b-y))+'%';wrap.append(img);return wrap
}
function reference(parent,label,pages,opened=false,boxes=null){
 if(!parent)return;const d=document.createElement('details');d.className='native-reference';d.open=opened;const s=document.createElement('summary');s.textContent=label;d.append(s);
 const note=document.createElement('p');note.textContent='Proveri tačan tekst prema originalu; odgovore izaberi u interaktivnom testu.';d.append(note);
 pages.forEach((p,i)=>{d.append(crop(p,boxes?.[i]));const a=document.createElement('a');a.href=url(p);a.target='_blank';a.rel='noopener';a.className='native-open';a.textContent='Uvećaj originalni odlomak ↗';d.append(a)});
 parent.prepend(d);return d
}
function inject(){
 const m=document.getElementById('main');if(!m)return;
 if(m.classList.contains('test-cover')){
   const c=m.querySelector('.test-cover-wrap');if(c&&!c.querySelector('.native-note')){const n=document.createElement('p');n.className='native-note';n.textContent='PRO · probna digitalizacija. Tekst još nije potpuno redigovan; originalni odlomci su dostupni za proveru.';c.append(n)}return
 }
 if(m.classList.contains('exam-sheet')){
  const c=pages[S.screen];if(!c)return;const key=c.i===1?(c.j===0?'L2a':'L2b'):'L'+(c.i+1);
  const src=m.querySelector('.layout>.source'),q=m.querySelector('.layout>.questions');
  if(!q?.querySelector('.native-reference'))reference(q,'Original zadataka · provera',ranges[key]||[1],issue(key));
  if(src&&!src.querySelector('.native-reference')){
    if(key==='L3'){src.querySelector('.adgrid')?.remove();reference(src,'Originalni oglasi a–j',[5,6],true,[[.07,.69,.94,.95],[.07,.10,.94,.95]])}
    else if(key==='L4'){src.querySelector('.letters-list')?.remove();reference(src,'Originalna mišljenja',[7],true)}
    else reference(src,'Originalni tekst · provera',[key==='L1'?1:key==='L5'?8:key==='L2a'?3:4],false);
  }
  return
 }
 if(m.classList.contains('hearing-sheet')){
   const q=document.getElementById('hearContent');if(q&&!q.querySelector('.native-reference'))reference(q,'Original zadataka · Hören '+(H.part+1),[9+H.part],issue('H'+(H.part+1)));return
 }
 if(m.classList.contains('writing-sheet')){
   const q=document.getElementById('writePrompt');if(q&&!q.querySelector('.native-reference'))reference(q,'Proveri originalnu postavku',[13],false);return
 }
 if(m.classList.contains('speaking-sheet')&&!m.querySelector('.native-reference')){
   const q=m.querySelector('.sp-intro')||m.firstElementChild;if(q)reference(q,'Originalni zadaci za Sprechen',[14,15,16],false)
 }
}
function wrap(original){return function(...args){const r=original.apply(this,args);inject();return r}}
render=wrap(render);renderHearing=wrap(renderHearing);renderWriting=wrap(renderWriting);renderSpeaking=wrap(renderSpeaking);
libraryReturn=function(){sound();setTimeout(()=>location.href='index.html?v=31',145)};
const m=document.getElementById('main');let scheduled=false;
new MutationObserver(()=>{if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;inject()})}}).observe(m,{childList:true,subtree:true});
inject();
})();