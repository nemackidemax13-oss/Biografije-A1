(function(g){
"use strict";
const pad=n=>String(n).padStart(2,"0");
const rawLines=s=>String(s||"").replace(/\r/g,"").split("\n");
const clean=s=>String(s||"").replace(/[\x00-\x1f\x7f-\x9f]/g," ").replace(/\s+/g," ").replace(/\s+([.,;!?])/g,"$1").trim();
const valid=s=>/[A-Za-zÄÖÜäöüß]{2,}/.test(s);
const marker=/^(?:\d{1,2}|[a-zA-Z0-9!@#~()[\]{}]{1,4}|ß|[•✗])\s+/;
function stripNum(s){
 s=clean(s).replace(/^[\[\]()□✗•]+\s*/,"");
 const m=s.match(/^(\S+)\s+(.+)$/);
 if(m&&(/^\d{1,2}$/.test(m[1])||/^(?:ß|D|O|I|l|m|fi|fl|fI|fJ|fD|ED|EI|EJ|GJ|W|fE|Et|IJ|J|B|G|CD|O|liJ|[A-Za-z0-9()[\]!~@]{1,5}[!()[\]0-9]|[a-z]{1,2}[A-Z][A-Za-z]*)$/.test(m[1])))s=m[2];
 return s.replace(/^[.\s]+(?=[A-Za-zÄÖÜ])/,"").trim();
}
function joinText(ls){return ls.map(clean).filter(Boolean).join(" ").replace(/([A-Za-zÄÖÜäöüß])-\s+([a-zäöüß])/g,"$1$2").trim()}
function useful(ls){return ls.filter(l=>valid(clean(l))&&!/^\s*(?:Teil\s*[\d~:lIJ]+|LESEN|HÖREN|SCHREIBEN|SPRECHEN|Arbeitszeit:.*|Zertifikat.*)$/i.test(clean(l)))}
function displayText(ls){
 return ls.map(l=>l.replace(/[\x00-\x1f\x7f-\x9f]/g," ").trimEnd()).filter(l=>!/\bZertifikat\s+(?:B1|Bl|81)\s+neu\b/.test(l)).join("\n").trim();
}
function groups(ls){return ls.join("\n").split(/\n\s*\n/).map(x=>x.split("\n")).filter(x=>x.some(l=>valid(l)))}
function afterInstructions(ls){
 let i=ls.findLastIndex(l=>/Wählen Sie: Sind die Aussagen|Wäh\s?len Sie: Sind|richtig oder falsch\?/i.test(l));
 if(i<0)i=ls.findLastIndex((l,k)=>k<12&&/Aufgaben 1 (?:bis|b is) 6/.test(l));
 if(i>=0)return ls.slice(i+1);
 const gs=groups(ls);return gs.slice(1).flatMap(x=>x.concat(""));
}
function sourceOne(ls){
 const body=afterInstructions(ls).filter(l=>!/^\s*(?:Senden\s+Chat|Neue E-?Mail\s+\d|Gefällt mir.*|0\s+0\s+0|An\s*:|Betreff\s*:)/i.test(l));
 const gs=groups(body);const all=gs.flatMap(x=>x.filter(l=>valid(l)));
 let title=gs[0]?.map(clean).find(x=>valid(x)&&x.length<100)||"Lesetext";
 if(!title||/[\[\]@]{2}/.test(title)||title.length>100)title="Lesetext";
 const result=gs.map(x=>joinText(x.filter(l=>valid(l)))).filter(Boolean);
 return {title,body:result.join("\n\n")};
}
function leftBefore(l,word){
 let i=l.search(word);if(i<0)return l;
 return l.slice(0,i).replace(/[\[\]()✗\s]+$/,"");
}
function tfRows(ls,expected,example){
 let arr=[],idx=[];
 for(let i=0;i<ls.length;i++){
   const l=ls[i];if(/Richtig|Rigl\W*tig|Richt[i1]g/i.test(l)&&/Falsch|FaJNh|Falsc/i.test(l)){
     let s=leftBefore(l,/Richtig|Rigl\W*tig|Richt[i1]g/i);s=stripNum(s);
     if(!valid(s)&&i>0)s=stripNum(ls[i-1]);
     if(valid(s)&&!/Sind die Aussagen|Wählen Sie/i.test(s)){arr.push(s);idx.push(i);}
   }
 }
 for(let k=0;k<arr.length;k++){
   const i=idx[k],next=idx[k+1]??Math.min(i+3,ls.length);
   let continuation=[];
   for(let j=i+1;j<next&&j<i+4;j++){
      const l=ls[j];if(!l.trim())continue;
      if(/Falsch|Richtig|Beispiel|Text\s+[1-5lI]|Zertifikat/.test(l)||/^\s*[abc0]\s/.test(l)||/\s{5,}(?:[abc0]|[(\[]\S{1,5})\s/.test(l))break;
      if(/^\s{4,}/.test(l)&&valid(l)&&!/\?/.test(l))continuation.push(l);
      else break;
   }
   if(continuation.length)arr[k]=joinText([arr[k],...continuation]);
 }
 if(arr.length===expected+1&&example)arr=arr.slice(1);
 if(arr.length!==expected)return null;
 return arr;
}
const optPattern=/(?:^| +)([abc]|0|O|[~]|W|[([{]?(?:fil|fi|fll|fI|fJ|fü|lliJ|ffi|ill|III|liJ)[)\]}]?|@[:)\]]*|[(\[]?[a-cA-C][)\]]|[[(]?[A-Za-z]{1,2}[)\]]|[✓✗]) +(?=\S)/g;
function candidates(l){
 let out=[],m;optPattern.lastIndex=0;
 while((m=optPattern.exec(l))){let pos=m.index+m[0].indexOf(m[1]);if(pos>=22&&valid(l.slice(pos+m[1].length))&&m[1].length<=6)out.push({pos,marker:m[1],end:m.index+m[0].length});}
 return out;
}
function mcRows(ls,expected,example=false){
 const hits=ls.flatMap(candidates);
 if(!hits.length)return null;
 let best=0,score=0;
 for(const h of hits){const s=hits.filter(x=>Math.abs(x.pos-h.pos)<=3).length;if(s>score){score=s;best=h.pos;}}
 let opts=[],rows=[],q="",last=null;
 for(let i=0;i<ls.length;i++){
  const l=ls[i];const hit=candidates(l).filter(h=>Math.abs(h.pos-best)<=4).sort((a,b)=>Math.abs(a.pos-best)-Math.abs(b.pos-best))[0];
  if(hit){
   const left=clean(l.slice(0,hit.pos)),right=clean(l.slice(hit.end));
   if(opts.length%3===0){
     q=stripNum(left);
     if(!valid(q)){
      for(let j=i-1;j>=0&&j>=i-2;j--){const prev=ls[j];if(!prev.trim())continue;if(!candidates(prev).some(h=>Math.abs(h.pos-best)<=4)&&prev.search(/\S/)<best&&valid(prev)&&!/Beispiel|Aufgaben|Arbeitszeit|Wählen Sie/.test(prev)){q=stripNum(prev.slice(0,best));}break;}
     }
     rows.push({q,opts:[]});
   }else if(valid(left)&&rows.length&&left.length>4&&!/^\W+$/.test(left)){rows[rows.length-1].q=joinText([rows[rows.length-1].q,left]);}
   last={row:rows[rows.length-1],index:rows[rows.length-1].opts.length};last.row.opts.push(right);opts.push(right);
  }else if(last&&l.trim()&&l.search(/\S/)>=best+2&&valid(l)&&!/Zertifikat|Teil\s+\d|Arbeitszeit/.test(l)&&l.trim().length<140){
    last.row.opts[last.index]=joinText([last.row.opts[last.index],l.slice(best)]);
  }
 }
 if(rows.length===expected+1&&example)rows=rows.slice(1);
 if(rows.length!==expected||rows.some(x=>!valid(x.q)||x.opts.length!==3||x.opts.some(y=>!valid(y)&&!/^\d/.test(y))))return null;
 return rows;
}
function splitColumns(ls){
 let left=[],right=[],both=0;
 for(const l of ls){
  if(!l.trim()){left.push("");right.push("");continue;}
  const gaps=[...l.matchAll(/ {3,}/g)].filter(m=>m.index>18&&m.index<l.length-4);
  const mid=l.length/2;
  let x=gaps.filter(m=>m.index>Math.min(30,mid*.55)&&m.index<Math.max(58,mid*1.4)).sort((a,b)=>Math.abs(a.index-mid)-Math.abs(b.index-mid))[0];
  if(x&&valid(l.slice(0,x.index))&&valid(l.slice(x.index+x[0].length))){left.push(l.slice(0,x.index));right.push(l.slice(x.index+x[0].length));both++;}
  else if(l.search(/\S/)>35){right.push(l.trim());}
  else left.push(l.trim());
 }
 return both>=3?[left,right]:[ls];
}
function articleBefore(ls){
 let i=ls.findIndex(l=>/^\s*Beispiel\s*$/.test(l));
 if(i<0)i=ls.findIndex((l,k)=>k>10&&candidates(l).length&&/^\s*(?:\d{1,2}|[A-Za-z!~()[\]]{1,5}|ß)\s+/.test(l));
 if(i<0)i=Math.round(ls.length*.63);
 let b=ls.slice(0,i);let a=b.findLastIndex(l=>/Wäh\s?len Sie|richtige Lösung a, b oder c/i.test(l));
 if(a>=0)b=b.slice(a+1);
 else b=b.slice(5);
 b=b.filter(l=>!/^\s*aus (?:einer|einem) .*$/i.test(l));
 const c=splitColumns(b);
 let body=c.map(x=>groups(x).map(joinText).filter(Boolean).join("\n\n")).join("\n\n").trim();
 if(body.length<150)body=displayText(b);
 return {title:"Pressetext",body};
}
function adRows(ls){
 let i=ls.findIndex(l=>/^\s*Beispiel\s*$/.test(l));if(i<0)i=ls.findIndex(l=>/Anzeige\s*$/.test(l));
 if(i<0)return null;
 let rows=[],current=null;
 for(const l of ls.slice(i+1)){
  if(!l.trim())continue;
  if(/^\s*(?:[a-j]|✗[a-j])\s*$/.test(l)||/^\s*[~@]\s*$/.test(l))break;
  const matches=[...l.matchAll(/\s{4,}(?:D|0|O|□|\[[A-Za-z0-9]{1,4}[J\]])\s*$/g)];
  const number=/^\s*(?:0|1[3-9])\s+/.test(l);
  const start=number||matches.length>0;
  if(start){
   if(rows.length>=8)break;
   let left=matches.length?l.slice(0,matches[0].index):l.replace(/\s{4,}[a-j]\s*$/,"");
   current=stripNum(left);rows.push(current);
  }else if(current&&/^\s{3,}/.test(l)&&valid(l)){rows[rows.length-1]=joinText([rows[rows.length-1],l]);}
 }
 if(rows.length===8)rows.shift();
 return rows.length===7?rows:null;
}
function commentsSource(ls){
 let i=ls.findIndex(l=>/^\s*(?:Leserbriefe|Kommentare)\s*$/.test(l));
 if(i<0)i=ls.findIndex((l,k)=>k>5&&/Beispiel\s+\S.{20}/.test(l));
 if(i<0)i=Math.floor(ls.length*.23);
 let source=ls.slice(i+(/^\s*(?:Leserbriefe|Kommentare)\s*$/.test(ls[i])?1:0));
 return splitColumns(source).map(x=>groups(x).map(joinText).filter(Boolean).join("\n\n")).join("\n\n");
}
function writing(ls){
 const idx=[1,2,3].map(n=>ls.findIndex(l=>new RegExp("Aufgabe\\s*"+n+"\\b","i").test(l)));
 const parts=idx.map((i,k)=>i>=0?ls.slice(i+1,k<2&&idx[k+1]>=0?idx[k+1]:ls.length):[]);
 return parts.map((p,k)=>{
   let pp=useful(p).filter(l=>!/\b(?:www\.|Gästebuch\s*$|Vergessen Sie nicht|Achten Sie auf den Textaufbau|Schreiben Sie etwas zu allen|Schreiben Sie eine E-Mail \(circa)/i.test(l));
   let bullet=pp.filter(l=>/^\s*[-–]\s+/.test(l)).map(l=>clean(l).replace(/^[-–]\s+/,""));
   let desc=pp.filter(l=>!/^\s*[-–]\s+/.test(l));
   return {title:"Aufgabe "+(k+1),s:groups(desc).map(joinText).filter(Boolean).join("\n\n"),email:"",q:bullet.length?bullet:[k===1?"Schreiben Sie Ihre Meinung (circa 80 Wörter).":k===0?"Schreiben Sie eine E-Mail zu den drei Inhaltspunkten.":"Schreiben Sie eine höfliche E-Mail (circa 40 Wörter)."],to:"",number:18,words:k===2?40:80,minutes:[20,25,15][k],max:[40,40,20][k]};
 });
}
function theme(ls){
 const common=new Map();
 for(const l of ls){
   let a=l.replace(/_+/g,"").split(/ {3,}/).map(clean).filter(x=>valid(x)&&x.length>7&&x.length<95&&!/Stellen Sie|Berichten Sie|Nennen Sie|Beenden Sie|Folie|Aufgabe|Teil [23]|Zertifikat|Präsentation|Erfahrungen|Beispiele|Heimatland|ABSCHLUSS|VOR- UND NACHTEILE|MEINUNG/i.test(x));
   for(const s of a){common.set(s,(common.get(s)||0)+1);}
 }
 let hit=[...common.entries()].sort((a,b)=>b[1]-a[1])[0];return hit?.[0]||"Thema – siehe Aufgabenstellung";
}
function speak(ls,otherA,otherB,template){
 let i=ls.findIndex(l=>/Gemeinsam etwas planen/i.test(l)),j=ls.findIndex(l=>/Sprechen Sie über die Punkte/i.test(l));
 let sit=joinText(useful(ls.slice(i+1,j<0?Math.min(i+6,ls.length):j)));
 let pts=ls.filter(l=>/^\s*[-–]\s+/.test(l)).map(l=>clean(l).replace(/^[-–]\s+/,"")).filter(l=>valid(l));
 return {...template,part1:{...template.part1,title:"Gemeinsam etwas planen",situation:sit||"Lesen Sie die Original-Aufgabenstellung.",points:pts.length>=3?pts:["Vorschläge machen","Zeit und Ort","Aufgaben verteilen","Gemeinsam entscheiden"],sr:""},part2:{...template.part2,themes:[{title:theme(otherA),quote:"",sr:"",home:"Situation in meinem Heimatland"},{title:theme(otherB),quote:"",sr:"",home:"Situation in meinem Heimatland"}]},part3:{...template.part3,sr:""}};
}
function make(id,raw,keys,template){
 const n=Number(id),L=raw.map(rawLines),issue=[],source={};
 const fallback=(part,pages,reason)=>{issue.push({part,reason,pages});source[part]=pages;};
 const optKey=(k,opts)=>opts.map(x=>x.toLowerCase()).indexOf(k.toLowerCase());
 const row=(q,n,opts,key,why="")=>[n,q,...opts,optKey(key,opts)>=0?optKey(key,opts):"abc".indexOf(key),why||"Lösung laut Lösungsschlüssel."];
 const rkey=keys[n].Lesen,hkey=keys[n].Hören;
 const rtf=(qs,start,len,part,pg)=>{if(!qs){fallback(part,pg,"Aussagen aus der Vorlage nicht sicher getrennt");qs=Array.from({length:len},(_,k)=>"Aufgabe "+(start+k)+" – siehe Originalaufgabe");}return qs.map((q,k)=>row(q,start+k,["Richtig","Falsch"],rkey[start+k-1]));};
 const rmc=(qs,start,len,part,pg)=>{if(!qs){fallback(part,pg,"Antworttexte aus der Vorlage nicht sicher getrennt");qs=Array.from({length:len},(_,k)=>({q:"Aufgabe "+(start+k)+" – siehe Originalaufgabe",opts:["a","b","c"]}));}return qs.map((q,k)=>row(q.q,start+k,q.opts,rkey[start+k-1]));};
 const data=[];
 const p1=sourceOne(L[0]);data.push({title:"Teil 1",time:10,kind:"Richtig / Falsch",instruction:"Lesen Sie den Text und die Aufgaben 1 bis 6. Entscheiden Sie: Richtig oder Falsch?",articles:[{...p1,sub:"Lesetext",qs:rtf(tfRows(L[1],6,true),1,6,"L1",[1,2])}]});
 const ex=L[2].findIndex(l=>/^\s*Beispiel\s*$/i.test(l)); const q7=(ex>=0?mcRows(L[2].slice(ex),3,true):null)||mcRows(L[2],3,true),q10=mcRows(L[3],3,false);
 data.push({title:"Teil 2",time:20,kind:"a, b oder c",instruction:"Lesen Sie die Pressetexte und wählen Sie a, b oder c.",articles:[{...articleBefore(L[2]),sub:"Text 1",qs:rmc(q7,7,3,"L2a",[3])},{...articleBefore(L[3]),sub:"Text 2",qs:rmc(q10,10,3,"L2b",[4])}]});
 let aq=adRows(L[4]);
 if(!aq){aq=Array.from({length:7},(_,i)=>"Situation "+(i+13)+" – siehe Originalaufgabe");fallback("L3",[5,6],"Situationen aus Vorlage nicht sicher getrennt");}
 else fallback("L3",[5,6],"Anzeigen enthalten grafische Elemente; Original zur Zuordnung verwenden");
 data.push({title:"Teil 3",time:10,kind:"Anzeigen zuordnen",instruction:"Ordnen Sie den Situationen 13 bis 19 die passenden Anzeigen a bis j zu. Wenn keine passt, wählen Sie 0.",articles:[{title:"Anzeigen",sub:"Anzeigen a–j",body:"",ads:"abcdefghij".split("").map(c=>[c,"Anzeige "+c,"Originalanzeige im Ausschnitt"]),qs:aq.map((q,i)=>[13+i,q,rkey[12+i],"Lösung laut Lösungsschlüssel."])}]});
 fallback("L4",[7],"Leserbriefe und Namen müssen mit Vorlage abgeglichen werden");
 const ci=commentsSource(L[6]);data.push({title:"Teil 4",time:15,kind:"Ja / Nein",instruction:clean(L[6].find(l=>/Wählen Sie: Ist die Person|Wählen Sie: Würde/i.test(l))||"Lesen Sie die Meinungen und entscheiden Sie: Ja oder Nein."),articles:[{title:"Leserbriefe",sub:"Meinungen zum Thema",example:"",comments:[[20,"Leserbriefe – Originalreihenfolge",ci]],qs:Array.from({length:7},(_,k)=>row("Person "+(20+k),20+k,["Ja","Nein"],rkey[19+k]))}]});
 const q27=mcRows(L[7],4,false);let qstart=L[7].findIndex(l=>candidates(l).length);let last=L[7].findLastIndex(l=>candidates(l).length);
 const b5=last>=0?splitColumns(L[7].slice(last+1)).map(x=>groups(x).map(joinText).filter(Boolean).join("\n\n")).join("\n\n"):displayText(L[7]);
 data.push({title:"Teil 5",time:10,kind:"a, b oder c",instruction:"Lesen Sie den Text und wählen Sie bei den Aufgaben 27 bis 30 a, b oder c.",articles:[{title:"Informationen",sub:"Lesetext",body:b5,qs:rmc(q27,27,4,"L5",[8])}]});
 let H=[];
 function hq(n,q,opts){return [n,q,opts,["richtig","falsch"].includes(hkey[n-1])?["richtig","falsch"].indexOf(hkey[n-1]):"abc".indexOf(hkey[n-1]),"",[]]}
 let h1=L[8];let marks=[];for(let i=0;i<h1.length;i++)if(/^\s*Text\s*[1-5lI]\s*$/.test(h1[i]))marks.push(i);
 if(marks.length!==5)fallback("H1",[9],"Hörtexte 1–5 nicht sicher getrennt");
 for(let k=0;k<5;k++){
  let n1=2*k+1,block=marks.length===5?h1.slice(marks[k]+1,marks[k+1]??h1.length):[];
  let tf=tfRows(block,1,false),mc=mcRows(block,1,false);
  if(!tf||!mc){if(!issue.some(x=>x.part==="H1"))fallback("H1",[9],"Einzelne Antworttexte nicht sicher getrennt");}
  H.push(hq(n1,tf?.[0]||"Aufgabe "+n1+" – siehe Originalaufgabe",["Richtig","Falsch"]));
  H.push(hq(n1+1,mc?.[0]?.q||"Aufgabe "+(n1+1)+" – siehe Originalaufgabe",mc?.[0]?.opts||["a","b","c"]));
 }
 let h2=mcRows(L[9],5,false);if(!h2)fallback("H2",[10],"Antworttexte nicht sicher getrennt");
 for(let k=0;k<5;k++)H.push(hq(11+k,h2?.[k]?.q||"Aufgabe "+(11+k)+" – siehe Originalaufgabe",h2?.[k]?.opts||["a","b","c"]));
 let h3=tfRows(L[10],7,false);if(!h3)fallback("H3",[11],"Aussagen nicht sicher getrennt");
 for(let k=0;k<7;k++)H.push(hq(16+k,h3?.[k]||"Aufgabe "+(16+k)+" – siehe Originalaufgabe",["Richtig","Falsch"]));
 fallback("H4",[12],"Sprecherzuordnung mit Original abgleichen");
 const h4rows=L[11].map(l=>l.replace(/\s{4,}(?:[abcO0□]|[[(][^ ]{1,5})\s.*$/,"")).map(stripNum).filter(l=>valid(l)&&/^.{12,}$/.test(l)&&!/Aufgaben|Wählen Sie|Sie hören|Beispiel|Teil 4|Moderator|Arbeitszeit|Zertifikat|richtig oder/i.test(l)); for(let k=0;k<8;k++)H.push(hq(23+k,"Aussage "+(23+k)+" – siehe Originalaufgabe",["a","b","c"]));
 const wp=writing(L[12]);fallback("W",[13],"Schreibaufgaben aus Vorlage automatisch übertragen");
 const sp=speak(L[13],L[14],L[15],template.SPEAKING);fallback("S",[14,15,16],"Handschriftliche Stichpunkte und Themen mit Original abgleichen");
 const translations=data.flatMap(p=>p.articles.map(a=>({title:"Prevod još nije pripremljen",sub:"",body:"",qs:[],ads:[],comments:[]})));
 return {id,title:"Test "+n,schemaVersion:1,audioFiles:Array.from({length:4},(_,i)=>"tests-02-16/assets/audio/"+pad((n-2)*4+i+1)+".mp3"),audioFallbackBase:"",audioFallbackExtension:"",adExample:"",commentExampleName:"Beispiel",commentExampleAnswer:"",partFiveLabel:"Informationen",writingGuestLabel:"Gästebuch",DATA:data,TRANSLATIONS:translations,HEARING_DATA:H,HEARING_PARTS:template.HEARING_PARTS.map((p,i)=>({...p,context:"",clips:[i],sr:""})),WRITING_TASKS:wp,WRITING_SR:["Prevod još nije pripremljen.","Prevod još nije pripremljen.","Prevod još nije pripremljen."],hearingExamples:["","","",""],readingExamples:{},readingInstructions:template.readingInstructions,SPEAKING:sp,nativeReview:{issues:issue,source}};
}
g.DemaxNativeConvert={make,mcRows,tfRows,sourceOne,adRows};
})(typeof window!=="undefined"?window:this);