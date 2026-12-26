/* Noxchiyn Mott — logique de l'application
   Données : window.NM_DATA (dict.js), window.NM_PHRASES (phrases.js) */
"use strict";

/* ---------- protections ---------- */
// anti-clickjacking : si le site est chargé dans une iframe d'un autre domaine, on s'en échappe
try{ if(window.top!==window.self) window.top.location=window.self.location; }catch(e){}

/* ---------- utilitaires ---------- */
// Normalisation : minuscules + toutes les variantes de palotchka -> ӏ
// йурт, йетт, йалта (écriture de 2020) = юрт, етт, ялта (écriture du livre de 1991) : au début d'un mot seulement
const BOOK_LET={"у":"ю","а":"я","е":"е"}, BOOK_RE=/(^|[^а-яӏ])й([уае])/g;
const bookSpell=s=>(s||"").replace(/(^|[^а-яёӏӀIi1])([йЙ])([уае])/gi,(m,p,y,v)=>{ const x=BOOK_LET[v.toLowerCase()]; return x?p+(y==="Й"?x.toUpperCase():x):m; });
function norm(s){
  return (s||"").toLowerCase()
    .replace(/[Ӏ1|]/g,"ӏ").replace(/i(?=[а-яёӏ])/g,"ӏ")
    .replace(/ё/g,"е").replace(BOOK_RE,(m,p,v)=>p+BOOK_LET[v]).replace(/\s+/g," ").trim();
}
function normFr(s){ // pour chercher côté fr/en/ru : minuscules + accents pliés
  return (s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"")
    .replace(/œ/g,"oe").replace(/\s+/g," ").trim();
}
const isCyr = s => /[а-яёӏ]/i.test(s);

// Translittération cyrillique -> latin (pratique)
const TRANSLIT = [["аь","ä"],["оь","ö"],["уь","ü"],["гӏ","gh"],["кх","q"],["къ","q'"],["кӏ","k'"],
["пӏ","p'"],["тӏ","t'"],["хь","h'"],["хӏ","h"],["цӏ","ts'"],["чӏ","ch'"],["ц","ts"],["ч","ch"],
["ш","sh"],["щ","sch"],["ж","zh"],["х","kh"],["ю","yu"],["я","ya"],["е","e"],["ъ","ʺ"],["ь",""],
["а","a"],["б","b"],["в","v"],["г","g"],["д","d"],["з","z"],["и","i"],["й","y"],["к","k"],["л","l"],
["м","m"],["н","n"],["о","o"],["п","p"],["р","r"],["с","s"],["т","t"],["у","u"],["ф","f"],["ы","y"],
["э","e"],["ӏ","ʼ"]];
function translit(s){
  s=(s||"").toLowerCase().replace(/[Ӏ]/g,"ӏ");
  let out="",i=0;
  while(i<s.length){
    let hit=null;
    for(const [c,l] of TRANSLIT){ if(s.startsWith(c,i)){hit=l;i+=c.length;break;} }
    if(hit===null){out+=s[i];i++;} else out+=hit;
  }
  return out;
}
// Saisie en lettres latines (sans clavier tchétchène) -> cyrillique
const LAT2CYR=[["ts'","цӏ"],["ch'","чӏ"],["q'","къ"],["k'","кӏ"],["p'","пӏ"],["t'","тӏ"],["h'","хь"],
["gh","гӏ"],["kh","х"],["ts","ц"],["ch","ч"],["sh","ш"],["zh","ж"],["yu","ю"],["ya","я"],
["ae","аь"],["oe","оь"],["ue","уь"],["ä","аь"],["ö","оь"],["ü","уь"],["q","кх"],["a","а"],["b","б"],
["v","в"],["w","в"],["g","г"],["d","д"],["e","е"],["z","з"],["i","и"],["j","й"],["y","й"],["k","к"],
["l","л"],["m","м"],["n","н"],["o","о"],["p","п"],["r","р"],["s","с"],["t","т"],["u","у"],["f","ф"],
["x","х"],["c","ц"],["'","ӏ"],["ʼ","ӏ"]];
function lat2cyrVariants(w){
  // « h » seul est ambigu (хӏ, х ou хь) : on essaie les combinaisons (au plus 27)
  w=w.toLowerCase(); let opts=[""];
  for(let i=0;i<w.length;){
    let hit=null;
    for(const [l,c] of LAT2CYR){ if(w.startsWith(l,i)){hit=[c];i+=l.length;break;} }
    if(!hit){ if(w[i]==="h"){hit=["хӏ","х","хь"];i++;} else {hit=[w[i]];i++;} }
    const nx=[]; for(const o of opts) for(const h of hit){ if(nx.length<27) nx.push(o+h); }
    opts=nx;
  }
  return opts;
}
function latToCe(q){
  // convertit chaque mot ; garde la variante qui existe dans le dictionnaire
  const ws=q.trim().split(/\s+/).filter(Boolean); let found=0;
  const out=ws.map(w=>{
    const core=w.replace(/^[^a-zäöü'ʼ]+|[^a-zäöü'ʼ]+$/gi,""), tail=w.slice(w.indexOf(core)+core.length);
    if(!core) return w;
    const vs=lat2cyrVariants(core);
    const ok=vs.find(v=>idxCe.has(norm(v)));
    if(ok){ found++; return ok+tail; }
    return vs[0]+tail;
  });
  return {text:out.join(" "),found:found,n:ws.length};
}
const esc = s => (s||"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

/* ---------- index de recherche ---------- */
// une seule écriture, celle du livre de 1991 ; les fiches « orthographe d'avant 2020 de… » ne servent plus
// sens français des verbes, écrits pour le site (data/verbes-fr.js) : avant les autres
const FRV=Object.entries(window.NM_FRV||{}).flatMap(([c,f])=>f.split(";").map(x=>({c,p:"verb",f:x,s:"frv"})));
const W = FRV.concat(NM_DATA.wikt).filter(e=>!/(pré|Pre)-2020/.test((e.f||"")+(e.e||""))), R = NM_DATA.ru;
for(const L of [W,R]) for(const e of L) if(e.s!=="officiel"&&e.r!=="йот"&&/й[уае]/i.test(e.c)) e.c=e.c==="йукь"?"юкъ":bookSpell(e.c);
const POS={ // nature du mot, dans la langue de l'interface
 fr:{noun:"nom",adj:"adj.",verb:"verbe",adv:"adv.",pron:"pron.",num:"nombre",conj:"conj.",intj:"interj.",particle:"part.",phrase:"expr.",name:"nom propre",suffix:"suffixe",prefix:"préfixe",postp:"postposition"},
 ru:{noun:"сущ.",adj:"прил.",verb:"глагол",adv:"нареч.",pron:"мест.",num:"числ.",conj:"союз",intj:"межд.",particle:"частица",phrase:"выражение",name:"имя собств.",suffix:"суффикс",prefix:"приставка",postp:"послелог"},
 en:{noun:"noun",adj:"adj.",verb:"verb",adv:"adv.",pron:"pron.",num:"number",conj:"conj.",intj:"interj.",particle:"particle",phrase:"phrase",name:"proper noun",suffix:"suffix",prefix:"prefix",postp:"postposition"}};
// langue des textes d'aide : celle de l'interface, le russe pour l'interface tchétchène
const uiL=()=>CURLANG==="ce"?"ru":CURLANG;
const lgTag=(l,t)=>`<span class="lg">${l.toUpperCase()}</span> ${esc(t)}`;
const phrTr=(p,l)=>p[l&&l!=="ce"?l:uiL()]||p.fr;
const idxCe=new Map(), idxFr=new Map(), idxEn=new Map(), idxRu=new Map();
function addIdx(map,key,ref){ key=key.trim(); if(!key)return;
  if(!map.has(key)) map.set(key,[]); map.get(key).push(ref); }
function tokens(s){ return (s||"").split(/[,;/]| ou /).map(t=>t.replace(/\(.*?\)/g,"").trim()).filter(Boolean); }
W.forEach((e,i)=>{ const ref={t:"w",i};
  addIdx(idxCe,norm(e.c),ref);
  tokens(e.f).forEach(t=>addIdx(idxFr,normFr(t),ref));
  tokens(e.e).forEach(t=>addIdx(idxEn,normFr(t),ref));
  if(e.r) tokens(e.r).forEach(t=>addIdx(idxRu,normFr(t),ref)); // gloses du Wiktionary russe
});
R.forEach((e,i)=>{ const ref={t:"r",i};
  addIdx(idxCe,norm(e.c),ref);
  tokens(e.r).forEach(t=>addIdx(idxRu,normFr(t),ref));
});

function lookup(q,lang){
  // retourne {exact:[], partial:[]} de refs
  const map={ce:idxCe,fr:idxFr,en:idxEn,ru:idxRu}[lang];
  const nq=(lang==="ce")?norm(q):normFr(q);
  if(!nq) return {exact:[],partial:[]};
  const exact=map.get(nq)||[];
  const partial=[];
  if(nq.length>=2){
    for(const [k,refs] of map){
      if(k!==nq && (k.startsWith(nq) || (nq.length>=4 && k.includes(nq)))){
        partial.push(...refs);
        if(partial.length>60) break;
      }
    }
  }
  return {exact,partial};
}
// mots-outils ignorés dans le mot à mot (ils polluaient les résultats)
const STOP_FR=new Set("le la les l un une des de du d en y ce cet cette ces se sa son ses mon ma mes ton ta tes notre nos votre vos leur leurs je tu il elle on nous vous ils elles me te lui ne pas plus que qui quoi dont ou et mais donc or ni car a au aux dans pour par sur sous avec sans est es suis sommes etes sont etait etais serai sera ai as avons avez ont avait aura tres trop peu si comme vais vas va allons allez vont aller fais fait faisons faites font faire veux veut voulons voulez veulent vouloir peux peut pouvons pouvez peuvent dois doit devons devez doivent quand quel quelle quels quelles dire dis dit chez cela quelqu quelque".split(" "));
const STOP_EN=new Set("the a an to of in on at is are am was were be been do does did and or but not no i you he she it we they me him her us them my your his its our their this that these those go going goes went want wants need needs say says said what when someone somebody".split(" "));
const STOP_RU=new Set("и в на не с к у о а же бы ли что как это я ты он она оно мы вы они мой твой его ее наш ваш их за из по до от для при иду идет хочу хочет надо нужно если когда кто-то сказать говорить".split(" "));
function isStop(w,lang){const x=normFr(w);
  return lang==="fr"?STOP_FR.has(x):lang==="en"?STOP_EN.has(x):lang==="ru"?STOP_RU.has(x):false;}

/* ---------- classes nominales (в/й/б/д) ---------- */
// code Wiktionary : 1re lettre = classe du singulier, 2e = classe du pluriel
const CLS_LET={v:{p:"в-",c:"ву"},j:{p:"й-",c:"ю"},b:{p:"б-",c:"бу"},d:{p:"д-",c:"ду"}};
function classInfo(k){
  if(!k) return null;
  const s=String(k).toLowerCase();
  const m=s.match(/^([vjbd])/); if(!m) return null;
  const sg=CLS_LET[m[1]];
  const p=s.match(/^[vjbd]([vjbd])/);
  return {sg:sg, pl:p?CLS_LET[p[1]]:null, code:s};
}

// accord affiché à côté d'un mot : « ду », « ву / ю »… ds : entrées du mot (refData). "" si inconnu.
// Wiktionary d'abord, sinon data/classes.js. Seulement dans le résultat d'un mot traduit : ni phrases, ni dictionnaire, ni textes du site.
const NM_CLS=window.NM_CLS||{};
function accord(ce,ds){
  if(/[ ,]/.test(String(ce).trim())) return "";   // un mot seul uniquement
  const fix=(window.NM_CLS_FIX||{})[norm(ce)]; if(fix) return fix;   // corrigé par l'auteur : passe avant Wiktionary
  const set=new Set();
  for(const d of ds||[]) for(const k of String(d.cls_n||"").split("/")){ const ci=classInfo(k.trim()); if(ci) set.add(ci.sg.c); }
  return set.size?["ву","ю","бу","ду"].filter(x=>set.has(x)).join(" / "):(NM_CLS[norm(ce)]||"");
}
// ---- noms avec article ou au pluriel : « la vache », « les vaches » -> dictionnaire, pas Google ----
const NM_PLU=window.NM_PLU||{};               // pluriels du livre de 1991 : {"етт":"хьелий ду"}
let PLU_REV=null;
const pluralOf=ce=>{ const p=(NM_PLU[norm(ce)]||"").split(" "); return p[1]?{ce:p[0].replace(/ӏ/g,"Ӏ"),cl:p[1]}:null; };
// formes possibles au singulier, dans l'ordre d'essai
function singulars(w,lang){
  const o=[];
  if(lang==="fr"){
    if(w==="yeux") return ["œil"];
    if(/aux$/.test(w)) o.push(w.slice(0,-1),w.slice(0,-3)+"al",w.slice(0,-3)+"ail");
    else if(/[sx]$/.test(w)) o.push(w.slice(0,-1));
  }else if(lang==="en"){
    const irr={men:"man",women:"woman",children:"child",feet:"foot",teeth:"tooth",mice:"mouse",people:"person"}[w];
    if(irr) return [irr];
    if(/ies$/.test(w)) o.push(w.slice(0,-3)+"y");
    if(/ves$/.test(w)) o.push(w.slice(0,-3)+"f",w.slice(0,-3)+"fe");
    if(/s$/.test(w)&&!/ss$/.test(w)) o.push(w.slice(0,-1));
    if(/es$/.test(w)) o.push(w.slice(0,-2));
  }
  return o;
}
function nounQuery(q,src){
  if(src!=="fr"&&src!=="en") return null;
  const s=q.trim().toLowerCase().replace(/[.!?]+$/,"").trim();
  const m=s.match(src==="fr"?/^(?:(les|des) |(le |la |une? |l['’]))?([a-zà-ÿœ-]+)$/:/^(?:()(the |an? ))?([a-z-]+)$/);
  if(!m) return null;
  // le mot donné par le plus de fiches d'abord (стаг avant совдегар pour « homme »)
  const rank=l=>{ const n=new Map(); for(const r of l){ const k=norm(refData(r).ce).split(",")[0].trim(); n.set(k,(n.get(k)||0)+1); }
    return l.map((r,i)=>[r,n.get(norm(refData(r).ce))||0,i]).sort((x,y)=>y[1]-x[1]||x[2]-y[2]).map(x=>x[0])
      .filter(r=>{ const e=W[r.i]; return !/[\s,\/]/.test(e.c.trim())&&!/^[^,;]*\/[^,;]* d['e]/.test(e.f||""); }); };   // « homme/femme d'affaires » n'est pas « homme »
  const nouns=w=>rank(dedupe([...lookup(w,src).exact,...(src==="fr"?["le ","la ","l'","l’"].flatMap(a=>lookup(a+w,src).exact):[])])
    .filter(r=>{ const e=r.t==="w"?W[r.i]:null; return e&&!/^(verb|adj|adv|pron|conj|name)/.test(e.p||""); }));
  const art=m[1]||m[2], w=m[3];
  if(!m[1]&&art){ const n=nouns(w).filter(r=>refData(r).pos||NM_PLU[norm(refData(r).ce)]); if(n.length) return {refs:n,plural:false}; if(src==="fr") return null; }
  const own=lookup(w,src).exact;
  if(!art&&own.length){                       // mot seul, sans article : même ordre, si toutes les fiches sont des noms
    if(own.some(r=>r.t!=="w"||/^(verb|adj|adv|pron|conj|num|intj|particle|postp|phrase|name)/.test(W[r.i].p||""))) return null;
    const n=nouns(w).map(r=>r.i), keep=own.filter(r=>n.includes(r.i)||/[\s,]/.test(W[r.i].c.trim()));
    const at=r=>{ const i=n.indexOf(r.i); return i<0?1e6:i; };
    return n.length?{refs:keep.map((r,i)=>[r,i]).sort((x,y)=>at(x[0])-at(y[0])||x[1]-y[1]).map(x=>x[0]),plural:false}:null;
  }
  for(const g of singulars(w,src)){
    const n=nouns(g).filter(r=>pluralOf(refData(r).ce)); if(n.length) return {refs:n,plural:true};
  }
  return null;
}
function renderPlurals(refs,ruTxt){
  const g=new Map();
  for(const r of refs){ const d=refData(r),k=norm(d.ce); if(!g.has(k)) g.set(k,d.ce); }
  const nat=[],same=[]; for(const c of g.values()) (isRuSame(c,ruTxt)?same:nat).push(c);
  for(const c of same){ const alt=RU_ALT.get(ruKey(c)); if(alt&&pluralOf(alt)&&!g.has(norm(alt))){ g.set(norm(alt),alt); nat.unshift(alt); } }
  const row=c=>{ const p=pluralOf(c); return `<div class="sense nm-ceword"><span class="ce nm-word">${esc(p.ce)}</span> <span class="ce nm-acc">(${p.cl})</span> <span class="lat">${esc(translit(p.ce))}</span>`
    +`<span class="hint nm-plu"> ${T("pluOf")} <span class="ce">${esc(c)}</span></span></div>`; };
  const L=[...nat,...same].slice(0,6), last=L.filter(c=>same.includes(c));
  return {html:`<div class="senses">${L.map(row).join("")}${last.length?ruNote():""}</div>`,first:pluralOf(L[0]).ce,all:L.map(c=>pluralOf(c).ce).join(" / ")};
}
// tchétchène -> autre langue : хьелий -> fiche de етт
function singularRefs(q){
  if(!PLU_REV){ PLU_REV=new Map(); for(const k in NM_PLU){ const p=NM_PLU[k].split(" ")[0]; if(!PLU_REV.has(p)) PLU_REV.set(p,[]); PLU_REV.get(p).push(k); } }
  const s=(PLU_REV.get(norm(q))||[]).filter(k=>idxCe.has(k));
  return s.length===1?{ce:s[0],refs:dedupe(idxCe.get(s[0]))}:null;
}
// ---- formes des verbes (livre de 1991) : воьду -> ваха ----
const NM_VRB=window.NM_VRB||{}, VRB_T=["vPres","vPast","vPast","vGer","vFut","vForm"];
let VRB_REV=null;
// ваха, яха, даха, баха : « aller » (воьду, вахана) ou « vivre » (веха, ваьхна) selon la conjugaison
const VRB_GO=/^(ваха|яха|даха|баха)$/, GO_FR=/\b(aller|partir|va|go|leave)\b|идти|ехать|пойти|поехать|уйти|уехать|сходить|съездить/i, LIVE_FR=/\b(vivre|habiter|demeurer|live|dwell)\b|жить|прожи|обитать/i;
function vrbInit(){
  if(VRB_REV) return;
  VRB_REV=new Map();
  for(const inf in NM_VRB){ const [head,...L]=NM_VRB[inf].split("|");
    for(const c of L){ const f=c.split(","), go=f[0].endsWith("ьду"), live=/^(в|й|д|б)?е?ха$/.test(f[0]);
      f.slice(0,6).forEach((w,i)=>{ if(!w||w===inf) return;
        if(!VRB_REV.has(w)) VRB_REV.set(w,[]);
        const l=VRB_REV.get(w), ce=f[6]||inf;
        if(!l.some(x=>x.ce===ce)) l.push({ce,head:f[6]||head||inf,t:VRB_T[i],go,live}); }); } }
}
// forme conjuguée -> [{ce : infinitif, t : temps, refs : fiches}]
function verbForms(q){
  vrbInit();
  return (VRB_REV.get(norm(q))||[]).map(x=>{
    let refs=dedupe(idxCe.get(x.head)||[]);
    if(VRB_GO.test(x.head)&&(x.go||x.live)){ const re=x.go?GO_FR:LIVE_FR; let k=refs.filter(r=>{ const d=refData(r); return re.test(d.fr+" "+d.ru+" "+d.en); });
      if(!k.length) k=dedupe(["даха","ваха","яха"].flatMap(w=>idxCe.get(w)||[])).filter(r=>{ const d=refData(r); return re.test(d.fr+" "+d.ru+" "+d.en); });
      refs=k; }
    return {ce:x.ce,t:x.t,refs}; }).filter(x=>x.refs.length).slice(0,3);
}
// ---- formes des noms (data/noms.js) : юьртахь -> юрт ----
const NOM_C=["cGen","cDat","cErg","cAll","cIns","cMat","cCmp","cLoc"];
let NOM_REV=null, NOM_OF=null;
function nomInit(){
  if(NOM_REV) return;
  NOM_REV=new Map(); NOM_OF=new Map();
  const P=window.NM_NOM||{};
  for(const m in P){ const cells=m.split("|").map(h=>h.split(",").map(c=>c?c.split("/"):[]));
    for(const k of P[m].split(" ")){
      const full=cells.map(h=>h.map(c=>c.map(x=>k.slice(0,k.length-parseInt(x[0],36))+x.slice(1))));
      NOM_OF.set(k,full);
      full.forEach((h,pl)=>h.forEach((c,i)=>c.forEach(w=>{
        if(!NOM_REV.has(w)) NOM_REV.set(w,[]);
        const l=NOM_REV.get(w), o=l.find(x=>x.ce===k&&x.pl===pl);
        if(o) o.cs.push(NOM_C[i]); else l.push({ce:k,pl,cs:[NOM_C[i]]}); }))); } }
}
// forme d'un nom -> [{ce : forme de base, cs : cas, pl, refs}]
function nounForms(q){
  nomInit();
  return (NOM_REV.get(norm(q))||[]).map(x=>{ const all=dedupe(idxCe.get(x.ce)||[]), nv=all.filter(r=>!refData(r).frv);
    return {...x,refs:nv.length?nv:all}; }).filter(x=>x.refs.length).slice(0,3);
}
// « юьртахь : « dans… », nom юрт »
const formLabel=x=>x.cs?x.cs.map(T).join(" / ")+(x.pl?", "+T("cPl"):"")+", "+T("nOf"):T(x.t)+", "+T("vOf");
function nounTable(ce){
  nomInit(); const f=NOM_OF.get(norm(ce)); if(!f) return "";
  const rows=f.map((h,pl)=>{ const s=h.map((c,i)=>c.length?`${T(NOM_C[i])} <span class="ce">${esc(c.join(" / "))}</span>`:"").filter(Boolean).join(" · "); return s?(pl?T("cPl")+" : ":"")+s:""; }).filter(Boolean);
  return rows.length?`<p class="hint" style="margin:6px 0 0"><b class="ce">${esc(ce)}</b> : ${rows.join("<br>")}</p>`:"";
}
// mot tchétchène connu : fiche, pluriel ou forme de verbe
function knownCe(w){ const k=norm(w); if(idxCe.has(k)) return true; vrbInit(); if(VRB_REV.has(k)) return true; nomInit(); if(NOM_REV.has(k)) return true; singularRefs(k); return PLU_REV.has(k); }
// « présent : воьду · passé : вахана », dans « Plus de détails »
function verbTable(ce){
  const v=NM_VRB[norm(ce)]; if(!v) return "";
  const rows=v.split("|").slice(1).map(c=>{ const f=c.split(","); if(f[6]) return "";
    return [["vPres",f[0]],["vPast",f[1]],["vPast",f[2]],["vFut",f[4]]].filter(x=>x[1]).map(([t,w])=>`${T(t)} <span class="ce">${esc(w)}</span>`).join(" · "); }).filter(Boolean);
  return rows.length?`<p class="hint" style="margin:6px 0 0"><b class="ce">${esc(ce)}</b> : ${rows.join("<br>")}</p>`:"";
}
const accordHtml=(ce,ds)=>{ const a=accord(ce,ds); return a?` <span class="ce nm-acc">(${a})</span>`:""; };

const SRC_LBL={"frv":"Noxchiyn Mott","tchetchene.free.fr":"tchetchene.free.fr","waynakh":"Waynakh","ling073":"LING073",
  "ruwikt":"Wiktionary (ru)","diasporaTR":"diaspora TR"};
function cleanG(s,head){
  s=(s||"").replace(/МФА:\s*\[[^\]]*\]\s*/g,"").replace(/Для улучшения этой статьи.*$/,"")
    .replace(/\s*\*\s*/g," ").replace(/\s+/g," ").trim();
  if(head&&s.toLowerCase().startsWith(head.toLowerCase()+" ")) s=s.slice(head.length+1);
  return s;
}
function refData(ref){
  if(ref.t==="w"){ const e=W[ref.i];
    return {ce:e.c,fr:cleanG(e.f,e.c),en:cleanG(e.e,e.c),ru:cleanG(e.r,e.c),tr:e.t||"",cls_n:e.k||"",pos:(e.p==="unknown"||e.p==="character")?"":((POS[uiL()]||POS.fr)[e.p]||e.p),
      src:e.s?(SRC_LBL[e.s]||e.s):"Wiktionary",
      cls:(!e.s||e.s==="ruwikt")?"b-high":"b-mid",v:e.v,frv:e.s==="frv"}; }
  const e=R[ref.i];
  return {ce:e.c,fr:"",en:"",ru:cleanG(e.r,e.c),tr:"",cls_n:e.k||"",pos:"",src:e.s||"Matsiev",cls:"b-high"};
}
function entryHtml(d,dst){
  let tr=[];
  if(d.fr) tr.push(esc(d.fr));
  if(d.ru && (dst==="ru"||!d.fr)) tr.push('<span class="lg">RU</span> '+esc(d.ru));
  else if(d.ru) tr.push('<span class="lat">ru : '+esc(d.ru)+"</span>");
  if(d.en && dst==="en") tr.unshift(esc(d.en));
  else if(d.en && !d.fr) tr.push('<span class="lat">en : '+esc(d.en)+"</span>");
  if(d.v) tr.push('<span class="lat">variante de '+esc(d.v)+"</span>");
  return `<div class="entry"><span class="ce">${esc(d.ce)}</span>
    <span class="lat">${esc(translit(d.ce))}</span>
    ${d.pos?`<span class="pos">${esc(d.pos)}</span>`:""}
    <span class="tr">${tr.join(" · ")}</span></div>`;
}
function dedupe(refs){
  const seen=new Set(), out=[];
  for(const r of refs){ const k=r.t+r.i; if(!seen.has(k)){seen.add(k);out.push(r);} }
  return out;
}
// affichage groupé : un mot tchétchène = une carte, avec TOUS ses sens et leur définition
function renderGrouped(refs,dst){
  const L=dst==="ce"?uiL():dst;               // langue des sens affichés
  const groups=new Map();
  for(const r of refs){ const d=refData(r);
    if(!groups.has(d.ce)) groups.set(d.ce,[]);
    groups.get(d.ce).push(d); }
  let html="";
  for(const [ce,senses] of groups){
    html+=`<div class="entry"><span class="ce">${esc(ce)}</span><span class="lat">${esc(translit(ce))}</span><div class="senses">`;
    const seen=new Set();
    for(const d of senses.slice(0,7)){
      const own=d[L]||"", key=own?normFr(own)+"|"+(L==="ru"?"":d.ru||""):[d.fr,d.en,d.ru].join("|");
      if(seen.has(key)) continue; seen.add(key);
      let tr=[];
      if(own){ tr.push(esc(own)); if(L!=="ru"&&d.ru) tr.push(`<span class="lat">${lgTag("ru",d.ru)}</span>`); }
      else{ // pas de sens dans cette langue : traduction automatique ajoutée ensuite (fillRuGloss), original étiqueté
        const from=["ru","fr","en"].find(k=>d[k]);
        if(from) tr.push(`<span class="ru-tr" data-sl="${from}" data-tl="${L}" data-ru="${esc(d[from])}"></span><span class="lat">${lgTag(from,d[from])}</span>`);
      }
      if(d.tr) tr.push(`<span class="lat">${lgTag("tr",d.tr)}</span>`);
      if(d.v) tr.push(`<span class="lat">${T("variantOf")} ${esc(d.v)}</span>`);
      const ci=classInfo(d.cls_n);
      html+=`<div class="sense" data-t="${esc(own)}">${d.pos?`<span class="pos">${esc(d.pos)}</span> `:""}${ci?`<span class="pos">cl. ${esc(ci.sg.p)}</span> `:""}${tr.join(" · ")}</div>`;
    }
    html+=`</div></div>`;
  }
  return html;
}

/* ---------- sens russes du dictionnaire traduits en français / anglais (via Google) ---------- */
const RU_GL=new Map();
async function fillRuGloss(root){
  if(!root||!root.querySelectorAll) return;
  const spans=[...root.querySelectorAll(".ru-tr:not([data-done])")].slice(0,40);
  const by={};
  for(const s of spans){ s.dataset.done="1"; const k=(s.dataset.sl||"ru")+">"+s.dataset.tl; (by[k]=by[k]||[]).push(s); }
  for(const [pair,list] of Object.entries(by)){
    const [sl,tl]=pair.split(">"), key=r=>pair+"|"+r;
    const need=[...new Set(list.map(s=>s.dataset.ru))].filter(r=>!RU_GL.has(key(r)));
    for(let i=0;i<need.length;){
      const batch=[]; let len=0;
      while(i<need.length&&(batch.length===0||len+need[i].length<1200)){ batch.push(need[i]); len+=need[i].length+1; i++; }
      try{
        const res=await gtx(sl,tl,batch.join("\n"));
        const lines=res.split(/\n/).map(x=>x.trim());
        if(lines.length===batch.length) batch.forEach((r,k)=>{ if(lines[k]) RU_GL.set(key(r),lines[k]); });
        else for(const r of batch.slice(0,8)){ const t=await gtx(sl,tl,r).catch(()=>""); if(t) RU_GL.set(key(r),t); }
      }catch(e){ break; }   // hors ligne : on garde le sens russe seul
    }
    for(const s of list){ const v=RU_GL.get(key(s.dataset.ru));
      if(!v) continue;
      // doublon : même sens déjà affiché pour ce mot -> on masque la ligne
      const box=s.closest(".senses"), sense=s.closest(".sense"), nv=normFr(v.replace(/\(.*?\)/g,"")).replace(/[.!?]+$/,"").trim();
      if(box&&sense){
        const known=new Set();
        for(const o of box.querySelectorAll(".sense")){ if(o===sense||o.hidden) continue;
          const g=o.querySelector(".ru-tr"); const t=g?(g.dataset.v||""):(o.dataset.t||"");
          t.split(/[,;·]/).forEach(x=>known.add(normFr(x.replace(/\(.*?\)/g,"")).replace(/[.!?]+$/,"").trim())); }
        if(known.has(nv)){ sense.hidden=true; continue; }
      }
      s.dataset.v=v;
      if(s.dataset.short){ s.innerHTML=esc(v)+` <span class="nm-auto" title="${esc(T(s.dataset.sl==="ru"?"autoSense":"cardMT"))}">≈</span>`; }
      else s.innerHTML=`${esc(v)} <span class="nm-auto" title="${esc(T("cardMT"))}">≈</span> · `; }
  }
}

/* ---------- mots tchétchènes identiques au mot russe (emprunts) ---------- */
const ruKey=s=>(s||"").toLowerCase().replace(/\u0301/g,"").replace(/ё/g,"е").replace(/[^а-яӏӀ-]+/g," ").trim();
// mots partagés venus de l'arabe, du persan ou du turc : ce ne sont pas des emprunts au russe
const NOT_RU=new Set("аллах ислам имам сунна халиф халифат наиб шейх коран хадис шариат тейп базар хан шах бей бай адат".split(" "));
// mot russe -> autre mot tchétchène de même sens. Paires tirées du dictionnaire et choisies une par une :
// un choix automatique donnerait des contresens (стол « table » -> пхьор « souper »).
const RU_ALT=new Map("алфавит:абат анализ:таллам активист:жигархо ашуг:илланча базис:лард букварь:абат вариант:кеп вахтер:хехо вертолет:беркема вентилятор:мохтухург выключатель:дӀаяйоург выставка:гойтийла генерал:инарла гигиена:уьнахцӀано гражданин:бахархо группа:тоба дезертир:деддарг дефект:айп диалог:къамел дисциплина:низам диспут:къовсам договор:чӀагӀам контракт:чӀагӀам доктор:лор заповедник:лардойла защита:лардар защитник:лардархо июнь:мангал-бутт император:паччахь инициатор:дӀадолийнарг инструктор:хьехамхо инструмент:гӀирс искусство:исбаьхьалла итог:жамӀ издательство:арахоьцийла канат:муш картон:мужалт квартира:петар коллега:накъост коллекционер:гулдархо коммерсант:совдегар компаньон:накъост корабль:кема король:паччахь купец:совдегар курьер:хьадалча книга:жайна летчик:кеманхо пилот:кеманхо магазин:туька максимум:лаккхара минимум:лаххара маляр:басарча мастер:пхьар материал:коьчал художник:исбаьхьалча мораль:гӀиллакх моряк:хӀордахо матрос:хӀордахо монарх:паччахь нефть:мехкадаьтта организатор:вовшахтохархо оратор:къамелча поезд:цӀерпошт патруль:гӀарол педагог:хьехархо учитель:хьехархо учительница:хьехархо ученик:дешархо писатель:яздархо писательница:яздархо перевод:гоч пример:масал приказ:омра природа:Ӏалам приз:совгӀат сувенир:совгӀат провокатор:питанхо пограничник:дозанхо повар:кхачанхо поэт:илланча пресса:зорба район:кӀошт ремесленник:пхьар свеча:чӀурам словарь:дошам символ:билгало эмблема:билгало специалист:говзанча стих:байт талант:похӀма треугольник:кхосаберг творчество:кхолларалла туалет:хьаштагӀа форма:кеп фундамент:лард центр:юкъ цифра:терахь шахтер:кӀорабаккхархо шеф:куьйгалхо шофер:лелорхо эпоха:зама эра:зама эксперимент:зер юмор:забар юморист:забарча магнит:мисарболат образ:васт орган:меже партнер:накъост система:къепе совет:кхеташо справка:хаам сигнал:хаам".split(" ").map(x=>x.split(":")));
// sens russes connus d'un mot tchétchène (noms de lieux exclus)
function ruSenses(w){
  const out=new Set();
  for(const ref of idxCe.get(norm(w))||[]){
    const e=ref.t==="w"?W[ref.i]:R[ref.i];
    if(e.s==="toponyme"||e.s==="officiel") continue;
    tokens(cleanG(e.r)).forEach(t=>out.add(ruKey(t)));
  }
  return out;
}
// même écriture ET même sens que le mot russe. ruTxt : traduction russe de la demande, si on l'a.
// (да « père » s'écrit comme le russe да « oui » : sens différent, donc pas signalé)
function isRuSame(w,ruTxt){
  const k=ruKey(w);
  if(k.length<3||/[\sӏ]/.test(k)||NOT_RU.has(k)) return false;
  return ruSenses(w).has(k)||(!!ruTxt&&ruKey(ruTxt)===k);
}
// mots d'une phrase identiques au russe
function ruSameInText(text,ruTxt){
  const ruW=new Set(ruKey(ruTxt).split(" ").filter(Boolean)), out=[], seen=new Set();
  // le mot doit aussi être dans la traduction russe (à la terminaison près) : évite « сан » (mon) pris pour сан « dignité »
  const inRu=k=>!ruW.size?k.length>=5:ruW.has(k)||(k.length>=5&&[...ruW].some(r=>r.startsWith(k.slice(0,-1))));
  const re=/[а-яёӏ-]+/gi; let m;
  while((m=re.exec(text))){
    const w=m[0], k=ruKey(w);
    const start=!/[^\s«"(—-]/.test(text.slice(0,m.index).split(/[.!?…\n]/).pop());
    if(seen.has(k)||(!start&&/^[А-ЯЁӀ]/.test(w))) continue;     // majuscule en milieu de phrase : nom propre
    if((isRuSame(w)&&inRu(k))||(!start&&k.length>=4&&!NOT_RU.has(k)&&ruW.has(k)&&!idxCe.has(norm(w)))){ seen.add(k); out.push(w.toLowerCase()); }
  }
  return out;
}
const ruNote=()=>`<p class="nm-runote">${ic("info")}${T("ruSame")}</p>`;
// ---- phrases : mot tchétchène à la place du mot identique au russe, avec l'accord refait ----
// formes sûres en plus de la forme de base (dictionnaire de 1991 : жайна, д. -но, д. т. -ш)
const RU_ALT_FORMS={"книгаш":"жайнаш","книгано":"жайнано"};
const CLS_PRE=/^(дӏа|схьа|хьала|охьа|тӏе|чу|ара|юкъа|кӏел|хьалха)(?=[вйбдюяе])/;
let AGR_VOC=null, AGR_NOUN=null;
function agrInit(){
  if(AGR_VOC) return;
  AGR_VOC=new Set(); AGR_NOUN=new Set();
  const add=c=>norm(c).split(/[^а-яӏ-]+/).forEach(t=>t&&AGR_VOC.add(t));
  W.forEach(e=>{ add(e.c); if(e.p==="noun"||e.p==="name") AGR_NOUN.add(norm(e.c)); });
  R.forEach(e=>add(e.c));
  // un mot qui est aussi verbe ou adjectif peut s'accorder (ю « est » est aussi un nom)
  W.forEach(e=>{ if(e.s!=="frv"&&/^(verb|adj)/.test(e.p||"")) AGR_NOUN.delete(norm(e.c)); });
  "ву ю бу ду вац яц бац дац".split(" ").forEach(w=>{ AGR_NOUN.delete(w); AGR_VOC.add(w); });
}
// même mot dans une autre classe : ю -> ду, елла -> делла, дӏаелира -> дӏаделира. "" si ce n'est pas un mot connu
function reClass(tok,from,to){
  agrInit();
  const t=norm(tok), pre=(t.match(CLS_PRE)||[""])[0], x=t.slice(pre.length);
  if(!pre&&AGR_NOUN.has(t)) return "";
  const L={"ву":"в","ю":"й","бу":"б","ду":"д"}, a=L[from], b=L[to];
  let rest="";
  if(a==="й"){ if(x[0]==="й") rest=x.slice(1); else if(x[0]==="ю") rest="у"+x.slice(1); else if(x[0]==="я") rest="а"+x.slice(1); else if(x[0]==="е") rest=x; }
  else if(x[0]===a) rest=x.slice(1);
  if(!/^[аоуеиэ]/.test(rest)) return "";
  const y=b==="й"?({"у":"ю","а":"я","е":"е","э":"е"}[rest[0]]?{"у":"ю","а":"я","е":"е","э":"е"}[rest[0]]+rest.slice(1):"й"+rest):b+rest;
  if(!AGR_VOC.has(y)&&!AGR_VOC.has(pre+y)) return "";
  const res=tok.slice(0,pre.length)+y;
  return !pre&&/^[А-ЯЁӀ]/.test(tok)?res[0].toUpperCase()+res.slice(1):res;
}
function nativeSwap(text,ruTxt){
  const list=new Set(ruSameInText(text,ruTxt).map(ruKey)), subs=[];
  const parts=text.split(/([^а-яёА-ЯЁӏӀ-]+)/);   // indices pairs : mots ; impairs : séparateurs
  for(let i=0;i<parts.length;i+=2){
    const w=parts[i], k=ruKey(w), base=RU_ALT_FORMS[k]?k.replace(/(ш|но)$/,""):k;
    const alt=RU_ALT_FORMS[k]||(list.has(k)?RU_ALT.get(k):"");
    if(!alt) continue;
    const ds=c=>(idxCe.get(norm(c))||[]).map(refData);
    const to=accord(RU_ALT.get(base)||alt,ds(RU_ALT.get(base)||alt));
    let from=accord(base,ds(base));
    if(!from&&to==="ву / ю") from=to;                          // personne : l'accord suit la personne, il ne change pas
    if(!from){                                                 // sinon, l'accord que Google a mis dans la phrase
      const c=new Set(parts.map(x=>norm(x).replace(/ац$/,"у").replace("яц","ю")).filter(x=>/^(ю|бу|ду)$/.test(x)));
      if(c.size===1) from=[...c][0];
    }
    if(!from||!to) continue;                                   // accord inconnu : on ne touche pas à la phrase
    if(from!==to){
      if(/\//.test(from+to)) { if(!from.split(" / ").some(x=>to.split(" / ").includes(x))) continue; }
      else{
        // accord : mots de la même proposition, après le nom ou juste avant lui
        let a=i,b=i;
        while(a>=2&&i-a<4&&!/[,.;:!?]/.test(parts[a-1])) a-=2;
        while(b+2<parts.length&&!/[,.;:!?]/.test(parts[b+1])) b+=2;
        for(let j=a;j<=b;j+=2){
          if(j===i||!parts[j]) continue;
          if(j+2<parts.length&&j+2!==i&&AGR_VOC&&AGR_NOUN.has(norm(parts[j+2]))) continue;   // se rapporte à un autre nom
          const n=reClass(parts[j],from,to); if(n) parts[j]=n;
        }
      }
    }
    parts[i]=/^[А-ЯЁӀ]/.test(w)?alt[0].toUpperCase()+alt.slice(1):alt;
    subs.push([w.toLowerCase(),alt]);
  }
  return {text:parts.join(""),subs};
}
const swapNote=subs=>subs.length?`<p class="hint">${T("ruSwap")} ${subs.map(([a,b])=>`<span class="ce">${esc(a)}</span> → <span class="ce">${esc(b)}</span>`).join(", ")}</p>`:"";
// phrase simple « le/la/mon NOM est ADJECTIF » : si Google a mis un autre nom que celui du dictionnaire
// (сту « bœuf » pour « vache »), on refait la phrase avec le bon nom et son accord
async function fixSimple(text,q,src){
  if(src!=="fr") return text;
  const m=q.trim().match(/^(le |la |l['’]|mon |ma |ton |ta )([a-zà-ÿœ-]+) est ([a-zà-ÿœ-]+)\s*\.?$/i);
  if(!m) return text;
  try{
    const one=async w=>norm((await gtx("fr","ce",w)).trim().replace(/[.,!?;:]+$/,""));
    const n=await one(m[2]);
    if(n.length<3||/\s/.test(n)||norm(text).split(/[^а-яӏ-]+/).some(t=>t.slice(0,3)===n.slice(0,3))) return text;
    const ds=(idxCe.get(n)||[]).map(refData), cl=accord(n,ds);
    if(!/^(ю|бу|ду)$/.test(cl)||!ds.some(d=>W.some(e=>e.p==="noun"&&norm(e.c)===n))) return text;
    let a=await one(m[3]); if(!a||/\s/.test(a)||!idxCe.has(a)) return text;
    if(/^д/.test(a)&&cl!=="ду") a=reClass(a,"ду",cl)||a;
    const p=/^m/i.test(m[1])?"сан ":/^t/i.test(m[1])?"хьан ":"";
    const out=(p+n+" "+a+" "+cl).replace(/ӏ/g,"Ӏ");
    return out[0].toUpperCase()+out.slice(1)+".";
  }catch(e){ return text; }
}
// « grand » pour une personne : лекха = grand de taille, воккха / йоккха / баккхий = âgé, aîné
const GRAND_PERS=/(^|[^a-zà-ÿ])(je|tu|il|elle|ils|elles|nous|vous|on|frères?|sœurs?|soeurs?|pères?|mères?|fils|filles?|hommes?|femmes?|garçons?|enfants?|amis?|amies?|oncles?|tantes?|cousins?|cousines?|maris?|voisins?|voisines?)(?![a-zà-ÿ])/i;
function grandAge(text,q,src){
  if(src!=="fr"||!/(^|[^a-zà-ÿ])grande?s?(?![a-zà-ÿ-])/i.test(q)||!GRAND_PERS.test(q)) return "";
  const A={"ву":"воккха","ю":"йоккха","бу":"баккхий"};
  const re=/лекха(\s+)(ву|ю|бу)(?![а-яёӏӀ])/i;
  return re.test(text)?text.replace(re,(m,sp,c)=>A[c.toLowerCase()]+sp+c):"";
}
function ruNotePhrase(list){
  if(!list.length) return "";
  return `<p class="nm-runote">${ic("info")}${T("ruSameList")} `+list.slice(0,12).map(w=>{ const alt=RU_ALT.get(ruKey(w));
    return `<span class="ce">${esc(w)}</span>`+(alt?` (→ <span class="ce">${esc(alt)}</span>)`:""); }).join(", ")+`</p>`;
}
// liste de mots tchétchènes : mot(s) tchétchène(s) d'abord, mot identique au russe ensuite, avec la note.
// items : [{ce,cls_n}] ; ruFirst : ne pas faire passer devant les mots dont le sens n'est pas vérifié (demande en russe)
function renderCeWords(items,ruTxt,unsure){
  const same=[],nat=[],have=new Set(items.map(d=>norm(d.ce)));
  for(const d of items) (isRuSame(d.ce,ruTxt)?same:nat).push(d);
  const alts=[];
  for(const d of same){ const alt=RU_ALT.get(ruKey(d.ce)); if(!alt) continue;
    const i=nat.findIndex(x=>norm(x.ce)===norm(alt));
    if(i>=0) alts.push(nat.splice(i,1)[0]);
    else if(!have.has(norm(alt))){ have.add(norm(alt));
      const c=(idxCe.get(norm(alt))||[]).map(refData).find(x=>x.cls_n); alts.push({ce:alt,cls_n:c?c.cls_n:""}); }
  }
  const row=d=>{
    return `<div class="sense nm-ceword"><span class="ce nm-word">${esc(d.ce)}</span>${accordHtml(d.ce,(idxCe.get(norm(d.ce))||[]).map(refData))} <span class="lat">${esc(translit(d.ce))}</span>`
      +`</div>`; };
  const s=same.slice(0,2), room=6-s.length;
  const before=(unsure&&s.length?alts:[...alts,...nat]).slice(0,room);
  const after=(unsure&&s.length?nat:[]).slice(0,room-before.length);
  const all=[...before,...s,...after];
  return {html:`<div class="senses">`+before.map(row).join("")+s.map(row).join("")+(s.length?ruNote():"")+after.map(row).join("")+`</div>`,
    first:all[0]?all[0].ce:"", all:all.map(d=>d.ce+(s.includes(d)?" (= russe)":"")).join(" / "), same:s.length, alts:alts.length};
}

/* ---------- MT en ligne : pivot russe + correction anti-russe ---------- */
async function gtx(sl,tl,q){
  const r=await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(q)}`);
  if(!r.ok) throw new Error("gtx "+r.status);
  const j=await r.json();
  return (j[0]||[]).map(x=>x&&x[0]||"").join("").trim();
}
// pronoms/particules russes fréquents -> tchétchène (attestés dans notre dictionnaire)
const RU_MINI={"я":"со","ты":"хьо","он":"иза","она":"иза","мы":"вай","вы":"шу","они":"уьш","это":"хӏара","кто":"мила","что":"хӏун"};
let RU_TOK=null;
function ruTokenMap(){
  if(RU_TOK) return RU_TOK;
  RU_TOK=new Map();
  R.forEach((e,i)=>{
    e.r.toLowerCase().split(/[^а-яё-]+/).forEach(w=>{
      if(w.length>2){ if(!RU_TOK.has(w)) RU_TOK.set(w,[]);
        const a=RU_TOK.get(w); if(a.length<8) a.push(i); }
    });
  });
  return RU_TOK;
}
// équivalent tchétchène d'un mot russe (dictionnaire Matsiev) ; null si inconnu
function ruLookup(w){
  if(RU_MINI[w]) return {c:RU_MINI[w],s:"dico"};
  // correspondance EXACTE uniquement : couper la fin d'un mot inconnu pour chercher
  // une racine russe créait des faux positifs sur des mots tchétchènes conjugués
  // (ex. карийча « si tu trouves » -> confondu avec le russe карий « marron »)
  const arr=ruTokenMap().get(w); if(!arr) return null;
  let best=null,bs=2;
  for(const i of arr){ const e=R[i], r=e.r.toLowerCase();
    let s=0;
    if(r===w) s+=5;                      // l'entrée russe est exactement ce mot
    const cw=e.c.split(/\s+/).length;
    s+=(cw===1?3:cw===2?1:0);            // côté tchétchène court = plus sûr
    if(s>bs){bs=s;best=e;}
  }
  return best;
}
// analyse une sortie MT vers le tchétchène : mots russes non traduits -> substitution.
// Règle : si le mot figure dans le dictionnaire tchétchène (emprunts au russe inclus), on le garde ;
// sinon, s'il est identifié comme russe, on lui substitue l'équivalent du dictionnaire.
function analyzeCe(text){
  const parts=text.split(/([^а-яёА-ЯЁӏӀ-]+)/);
  let leaks=0, unknown=0; const subs=[]; const out=[];
  for(const w of parts){
    if(!/[а-яё]/i.test(w)){
      if(/[a-z]{2,}/i.test(w)) unknown+=2; // mot resté en alphabet latin : pas du tchétchène
      out.push(w);continue;
    }
    if(knownCe(w)){out.push(w);continue;}
    const hit=ruLookup(w.toLowerCase());
    if(hit){leaks++;subs.push({ru:w,ce:hit.c,src:hit.s==="dico"?"dictionnaire":hit.s});out.push(hit.c);}
    else {unknown++;out.push(w);}
  }
  return {leaks,unknown,subs,text:out.join("")};
}
// lettres/digraphes propres au tchétchène : si un mot en contient, il n'est PAS russe
const CE_MARKS=/[ӏӀ]|аь|оь|уь|хь|хӏ|гӏ|къ|кх|цӏ|чӏ|кӏ|пӏ|тӏ/i;
// filet en ligne : les mots russes restants sont retraduits UN PAR UN (ru->ce mot isolé,
// bien plus fiable que la phrase entière), max 6 mots
async function fixLeaksOnline(ana){
  const parts=ana.text.split(/([^а-яёА-ЯЁӏӀ-]+)/);
  let n=0;
  for(let i=0;i<parts.length&&n<6;i++){
    const w=parts[i];
    if(!/[а-яё]/i.test(w)||w.length<4) continue;   // trop court = trop risqué
    if(CE_MARKS.test(w)) continue;                  // contient une lettre tchétchène : pas du russe
    if(knownCe(w)) continue;
    if(ruLookup(w.toLowerCase())) continue; // déjà substitué par le dictionnaire
    // ne retraduire que les mots EXACTEMENT confirmés russes par notre corpus
    // (jamais par racine tronquée : faux positifs sur les mots tchétchènes conjugués)
    const lw=w.toLowerCase();
    if(!ruTokenMap().has(lw)) continue;
    try{
      const t=await gtx("ru","ce",w.toLowerCase());
      // n'accepter la substitution QUE si le résultat est un mot vérifié de notre dictionnaire
      if(t&&norm(t)!==norm(w.toLowerCase())&&idxCe.has(norm(t))){
        ana.subs.push({ru:w,ce:t,src:"MT mot"});
        parts[i]=t; n++;
      }
    }catch(e){break;}
  }
  // si la phrase contenait des fuites russes, les pronoms russes en majuscule
  // (Я, Ты…) sont aussi des fuites, même si le mot existe en tchétchène (ex. « я » = ou)
  if(ana.subs.length){
    for(let i=0;i<parts.length;i++){
      const w=parts[i], lw=w.toLowerCase();
      if(RU_MINI[lw]&&/^[А-ЯЁ]/.test(w)){
        ana.subs.push({ru:w,ce:RU_MINI[lw],src:"dico"});
        parts[i]=RU_MINI[lw];
      }
    }
  }
  ana.text=parts.join("");
  return ana;
}

/* ---------- signalement de mauvaise traduction ---------- */
let lastTrans=null;
const NM_DEBUG=/[?&]debug=1/.test(location.search);
async function sendReport(payload){
  const email=(window.NM_REPORT_EMAIL||"");
  if(!email) throw new Error("no-email");
  const r=await fetch("https://formsubmit.co/ajax/"+encodeURIComponent(email),{
    method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},
    body:JSON.stringify(payload)});
  const j=await r.json().catch(()=>({}));
  if(!(j&&(j.success===true||j.success==="true"))) throw new Error((j&&j.message)||"fail");
}
// icône du jeu défini en haut de index.html
function ic(n){ return `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`; }
function reportBtns(box){
  // deux boutons, un même formulaire dans la page (remarque + e-mail facultatif pour pouvoir répondre)
  const mk=(kind,cls)=>{ const b=document.createElement("button"); b.type="button";
    b.className="copy-btn "+cls; b.innerHTML=ic(kind==="sugg"?"bulb":"flag")+esc(T(kind==="sugg"?"suggBtn":"reportBtn"));
    b.addEventListener("click",()=>open(kind)); box.appendChild(b); return b; };
  const btns=[mk("sugg","sugg-btn"),mk("bad","report-btn")];
  const show=v=>btns.forEach(b=>{b.hidden=!v;});
  function open(kind){
    if(!lastTrans||box.querySelector(".report-form")) return;
    const sugg=kind==="sugg";
    const snap={...lastTrans};                       // la traduction concernée, figée au moment du clic
    const f=document.createElement("form"); f.className="report-form";
    f.innerHTML=`<label>${T(sugg?"suggAsk":"reportAsk")}<textarea rows="${sugg?5:4}" maxlength="3000" name="note"${sugg?` placeholder="${esc(T("suggPh"))}"`:""}></textarea></label>
      <label>${T("reportMail")}<input type="email" name="mail" maxlength="200" autocomplete="email" placeholder="${T("phMail")}"></label>
      <div class="report-actions"><button type="submit" class="copy-btn ${sugg?"sugg-btn":"report-btn"}">${T("reportSend")}</button>
      <button type="button" class="copy-btn report-cancel">${T("reportCancel")}</button></div>
      <p class="hint report-status"></p>`;
    box.appendChild(f); show(false); f.querySelector("textarea").focus();
    f.querySelector(".report-cancel").addEventListener("click",()=>{ f.remove(); show(true); });
    f.addEventListener("submit",async ev=>{
      ev.preventDefault();
      const note=f.note.value.trim(), mail=f.mail.value.trim();
      const st=f.querySelector(".report-status"), sb=f.querySelector("button[type=submit]");
      if(sugg&&!note){ st.textContent=T("suggEmpty"); f.note.focus(); return; }
      if(mail&&!f.mail.checkValidity()){ st.textContent=T("reportMailBad"); return; }
      sb.disabled=true; st.textContent=T("reportSending");
      const payload={_subject:sugg?"Noxchiyn Mott — suggestion d'amélioration":"Noxchiyn Mott — mauvaise traduction signalée",_template:"box",
        "Type":sugg?"Suggestion d'amélioration":"Mauvaise traduction",
        "Texte saisi":snap.q, "De":snap.src, "Vers":snap.dst,
        "Traduction affichée":snap.out||"(non disponible)",
        "Remarque / bonne traduction":note||"(aucune)",
        "E-mail de la personne":mail||"(non fourni)",
        "Page":location.href, "Date":new Date().toLocaleString("fr-CH")};
      if(mail){ payload.email=mail; payload._replyto=mail; }   // « Répondre » dans la boîte mail renvoie à la personne
      try{ await sendReport(payload); f.innerHTML=`<p class="hint">${ic("check")} ${T(sugg?"suggOk":"reportOk")}</p>`; }
      catch(e){ st.textContent=T("reportErr"); sb.disabled=false; }
    });
  }
}

/* ---------- bouton copier ---------- */
function copyBtn(text){
  const b=document.createElement("button");
  b.className="copy-btn"; b.innerHTML=ic("copy")+esc(T("copy")); b.title=T("copy");
  b.addEventListener("click",()=>{
    const done=()=>{b.innerHTML=ic("check")+esc(T("copied")); setTimeout(()=>{b.innerHTML=ic("copy")+esc(T("copy"));},1600);};
    const fallback=()=>{const ta=document.createElement("textarea");ta.value=text;
      document.body.appendChild(ta);ta.select();
      try{document.execCommand("copy");done();}catch(e){} ta.remove();};
    if(navigator.clipboard&&navigator.clipboard.writeText)
      navigator.clipboard.writeText(text).then(done,fallback);
    else fallback();
  });
  return b;
}

/* ---------- onglets ---------- */
document.querySelectorAll("#tabs button[data-tab]").forEach(b=>{
  b.addEventListener("click",()=>{
    document.querySelectorAll("#tabs button[data-tab]").forEach(x=>x.classList.remove("active"));
    document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));
    b.classList.add("active");
    document.getElementById("tab-"+b.dataset.tab).classList.add("active");
  });
});

/* ---------- clavier virtuel ---------- */
// Rangée tchétchène (toujours visible) + clavier cyrillique complet dépliable (⌨)
const KEYS=["ӏ","аь","оь","уь","гӏ","кх","къ","кӏ","пӏ","тӏ","хь","хӏ","цӏ","чӏ"];
const ROWS=[
 ["й","ц","у","к","е","н","г","ш","щ","з","х","ъ"],
 ["ф","ы","в","а","п","р","о","л","д","ж","э"],
 ["я","ч","с","м","и","т","ь","б","ю","ё"]];
// le clavier est construit avant le chargement des textes : titres posés ensuite par applyLang
function tSafe(k){ try{ return T(k); }catch(e){ return ""; } }
function buildKbd(el,target){
  el.innerHTML=`<button type="button" class="kbd-toggle" title="${tSafe("tKbdFull")}">${ic("keyboard")}</button>`
   +KEYS.map(k=>`<button type="button" data-k="${k}">${k}</button>`).join("")
   +`<div class="kbd-full" hidden>`
   +ROWS.map(r=>`<div class="kbd-row">`+r.map(k=>`<button type="button" data-k="${k}">${k}</button>`).join("")+`</div>`).join("")
   +`<div class="kbd-row"><button type="button" data-a="shift" title="${tSafe("tCaps")}">${ic("shift")}</button>
     <button type="button" data-k=" " class="kbd-space">espace</button>
     <button type="button" data-a="bksp" title="${tSafe("tBksp")}">${ic("bksp")}</button></div></div>`;
  let shift=false;
  el.addEventListener("click",ev=>{
    const b=ev.target.closest("button"); if(!b)return;
    if(b.classList.contains("kbd-toggle")){
      const f=el.querySelector(".kbd-full"); f.hidden=!f.hidden;
      b.classList.toggle("on",!f.hidden); return;
    }
    const t=document.getElementById(target);
    if(b.dataset.a==="shift"){
      shift=!shift; b.classList.toggle("on",shift);
      el.querySelectorAll("[data-k]").forEach(x=>{
        if(x.dataset.k.trim()) x.textContent=shift?x.dataset.k.toUpperCase():x.dataset.k;});
      return;
    }
    const s=t.selectionStart??t.value.length, e=t.selectionEnd??t.value.length;
    if(b.dataset.a==="bksp"){
      if(s===e&&s>0){t.value=t.value.slice(0,s-1)+t.value.slice(e);t.selectionStart=t.selectionEnd=s-1;}
      else{t.value=t.value.slice(0,s)+t.value.slice(e);t.selectionStart=t.selectionEnd=s;}
    }else{
      let k=b.dataset.k; if(shift&&k.trim()) k=k.toUpperCase();
      t.value=t.value.slice(0,s)+k+t.value.slice(e);
      t.selectionStart=t.selectionEnd=s+k.length;
    }
    t.focus(); t.dispatchEvent(new Event("input"));
  });
}
buildKbd(document.getElementById("kbd"),"trad-in");
buildKbd(document.getElementById("kbd2"),"dico-q");
if(document.getElementById("kbd3")) buildKbd(document.getElementById("kbd3"),"imp-text");

/* ---------- traducteur ---------- */
const $=id=>document.getElementById(id);
$("swap").addEventListener("click",()=>{
  const a=$("src-lang"),b=$("dst-lang"); const v=a.value; a.value=b.value; b.value=v;
});
$("btn-trad").addEventListener("click",doTranslate);
$("trad-in").addEventListener("keydown",e=>{ if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();doTranslate();} });

function dictSection(q,src,dst){
  // recherche dictionnaire pour un mot/une expression courte
  const r=lookup(q,src);
  let refs=dedupe([...r.exact,...r.partial]);
  // filtre : si cible fr -> privilégier entrées avec fr ; ru -> avec ru
  const score=ref=>{ const d=refData(ref);
    let s=r.exact.includes(ref)?100:0;
    if(dst==="fr"&&d.fr)s+=10; if(dst==="ru"&&d.ru)s+=10; if(dst==="en"&&d.en)s+=10;
    if(src==="ce"&&d.fr)s+=5;
    return -s; };
  refs.sort((a,b)=>score(a)-score(b));
  return refs.slice(0,30);
}
function wordsOf(s,ce){ return (ce?norm(s):normFr(s)).split(/[^a-z0-9а-яёӏ]+/).filter(Boolean); }
function phraseMatches(q,src){
  const ce=(src==="ce"), qw=wordsOf(q,ce);
  if(qw.join("").length<2) return [];
  // mots entiers seulement : « хи » ne doit plus trouver « вехийла »
  const key=" "+qw.join(" ")+" ";
  let res=NM_PHRASES.filter(p=>(" "+wordsOf(ce?p.ce:p.fr,ce).join(" ")+" ").includes(key));
  // sinon : correspondance par mots porteurs de sens ("comment tu t'appelles" ~ "comment t'appelles-tu ?")
  if(!res.length&&src!=="ce"){
    const cw=qw.filter(w=>w.length>2&&!STOP_FR.has(w));
    if(cw.length) res=NM_PHRASES.filter(p=>{const pf=new Set(wordsOf(p.fr+" "+(p.k||""),false));return cw.every(w=>pf.has(w));});
  }
  return res.slice(0,10);
}
async function doTranslate(){
  let q=$("trad-in").value.trim();
  let src=$("src-lang").value, dst=$("dst-lang").value;
  // auto-détection : si le script du texte ne correspond pas à la langue source choisie
  const hasCyr=isCyr(q);
  let latRead="";
  if(q&&!hasCyr){ // tchétchène tapé en lettres latines ?
    const cv=latToCe(q);
    const frHit=dedupe(lookup(q,"fr").exact).length||dedupe(lookup(q,"en").exact).length||phraseMatches(q,"fr").length;
    if(src==="ce"&&cv.found&&cv.found*2>=cv.n){ q=cv.text; latRead=cv.text; }
    else if((src==="fr"||src==="en")&&!frHit&&cv.n<=3&&cv.found===cv.n){ q=cv.text; latRead=cv.text; src="ce"; $("src-lang").value="ce"; }
  }
  if(q&&!hasCyr&&!latRead&&(src==="ce"||src==="ru")){
    src=(dedupe(lookup(q,"en").exact).length>dedupe(lookup(q,"fr").exact).length)?"en":"fr";
    $("src-lang").value=src;
  }else if(q&&hasCyr&&(src==="fr"||src==="en")){
    src="ce"; $("src-lang").value=src;
  }
  if(dst===src){ dst=(src==="ce")?"fr":"ce"; $("dst-lang").value=dst; }
  if(q) histAdd("nm_h_trad",{q:q.slice(0,120),s:src,d:dst});
  const out=$("trad-out"); out.innerHTML="";
  if(!q) return;
  const words=q.split(/\s+/);
  lastTrans={q:q,src:src,dst:dst,out:""};
  // ===== 1. résultat principal : court =====
  const main=document.createElement("div"); main.className="card nm-main"; out.appendChild(main);
  if(latRead) main.insertAdjacentHTML("beforeend",`<p class="hint" style="margin-top:0">${T("latRead")} <span class="ce">${esc(latRead)}</span></p>`);
  let exact=dedupe(lookup(q,src).exact);              // mot exact seulement (pas de mots « qui commencent pareil »)
  const phEx=phraseExact(q,src==="ce"?"ce":"fr");       // expression identique à la saisie
  let copyText="", shown="";
  const nq=(!phEx.length||exact.length)&&dst==="ce"?nounQuery(q,src):null;   // « la vache », « les vaches »
  const sg=!exact.length&&!phEx.length&&src==="ce"?singularRefs(q):null;                          // « хьелий »
  const vf0=src==="ce"&&!phEx.length&&!sg?[...verbForms(q),...nounForms(q)].slice(0,4):[], vf=exact.length?[]:vf0;                               // « воьду »
  if(nq&&!nq.plural) exact=nq.refs;
  if(sg) exact=sg.refs;
  if(nq&&nq.plural){
    const r=renderPlurals(nq.refs,await ruOfQuery(nq.refs,q,src)); main.insertAdjacentHTML("beforeend",r.html); copyText=r.first; shown=r.all;
    exact=nq.refs;
  }else if(vf.length){
    for(const x of vf){
      const r=renderMain(x.refs,src,dst,"");
      main.insertAdjacentHTML("beforeend",`<p class="hint" style="margin-top:0"><span class="ce">${esc(q)}</span> : ${formLabel(x)} <span class="ce">${esc(x.ce)}</span></p>`+r.html); if(!copyText) copyText=r.first;
    }
    exact=vf.flatMap(x=>x.refs);
  }else if(exact.length){
    if(sg) main.insertAdjacentHTML("beforeend",`<p class="hint" style="margin-top:0"><span class="ce">${esc(q)}</span> : ${T("pluOf")} <span class="ce">${esc(sg.ce)}</span></p>`);
    const r=renderMain(exact,src,dst,dst==="ce"?await ruOfQuery(exact,q,src):""); main.insertAdjacentHTML("beforeend",r.html); copyText=r.first; shown=r.all||"";
  }else if(phEx.length){
    main.insertAdjacentHTML("beforeend",phEx.slice(0,3).map(p=>(src==="ce")
      ?`<p class="nm-big">${esc(phrTr(p,dst))}</p>`
      :`<p class="nm-big ce">${esc(p.ce)}</p><p class="lat">${esc(translit(p.ce))}</p>`).join(""));
    copyText=src==="ce"?phrTr(phEx[0],dst):phEx[0].ce;
    if(src!=="ce") main.insertAdjacentHTML("beforeend",ruNotePhrase(ruSameInText(phEx.slice(0,3).map(p=>p.ce).join(". "),"")));
  }else{
    main.insertAdjacentHTML("beforeend",`<p class="hint">${T("mtQuery")}</p>`);
    try{ const mt=await machineTranslate(q,src,dst);
      main.innerHTML=(latRead?`<p class="hint" style="margin-top:0">${T("latRead")} <span class="ce">${esc(latRead)}</span></p>`:"")
        +mt.html+(mt.fromDict?"":`<p class="hint nm-src">${T("cardMT")}</p>`);
      copyText=mt.text; shown=mt.all||"";
    }catch(e){
      const gl=`https://translate.google.com/?sl=${src}&tl=${dst}&text=${encodeURIComponent(q)}`;
      main.innerHTML=`<p class="hint">${T("mtOffline")} <a href="${gl}" target="_blank" rel="noopener noreferrer">${T("mtOpen")}</a></p>`;
    }
  }
  lastTrans.out=shown||copyText||"";
  const act=document.createElement("div"); act.className="nm-actions";
  if(copyText) act.appendChild(copyBtn(copyText));
  reportBtns(act); main.appendChild(act);
  fillRuGloss(main);
  // ===== 2. plus de détails (fermé par défaut) =====
  const det=document.createElement("details"); det.className="nm-more";
  det.innerHTML=`<summary>${T("moreDetails")}</summary>`;
  let more="";
  const ph=phraseMatches(q,src==="ce"?"ce":"fr");
  if(ph.length) more+=`<div class="card"><h2>${T("cardExpr")}</h2>`+ph.map(p=>`<div class="entry"><span class="ce">${esc(p.ce)}</span><span class="lat">${esc(translit(p.ce))}</span><span class="tr">${esc(phrTr(p,dst))}</span></div>`).join("")+`</div>`;
  if(exact.length) more+=`<div class="card"><h2>${T("cardDict")}</h2>`+renderGrouped(exact.slice(0,30),dst)+`</div>`;
  const vt=[...new Set(exact.map(r=>refData(r).ce))].slice(0,6).map(verbTable).join("")||vf.map(x=>verbTable(x.ce)).join("");
  // mot du dictionnaire qui est aussi une forme de verbe : « хаьа » (sans doute) = présent de хаа (savoir)
  if(exact.length&&!vf.length) for(const x of vf0.filter(x=>!exact.some(r=>norm(refData(r).ce)===norm(x.ce)))){
    const gl=k=>[...new Set(x.refs.map(r=>refData(r)[k]).filter(Boolean))].slice(0,2).join(", ");
    const g=(dst==="fr"||dst==="en"?gl(dst):"")||gl("ru");
    main.insertAdjacentHTML("beforeend",`<p class="hint"><span class="ce">${esc(q)}</span> : ${formLabel(x)} <span class="ce">${esc(x.ce)}</span>${g?" ("+esc(g)+")":""}</p>`); }
  const nt=[...new Set(exact.map(r=>refData(r)).filter(d=>!d.frv).map(d=>d.ce))].slice(0,2).map(nounTable).join("");
  if(nt) more=`<div class="card"><h2>${T("nCard")}</h2>${nt}</div>`+more;
  if(vt) more=`<div class="card"><h2>${T("vCard")}</h2>${vt}</div>`+more;
  if(words.length>1&&words.length<=12){
    let rows="";
    for(const w of words){
      if(isStop(w,src)) continue;
      const rs=dedupe(lookup(w,src).exact).slice(0,4);
      if(rs.length) rows+=`<p class="hint" style="margin:8px 0 0"><b>${esc(w)}</b></p>`+renderGrouped(rs,dst);
    }
    if(rows) more+=`<div class="card"><h2>${T("cardWbw")}</h2>${rows}</div>`;
  }
  if(more){ det.insertAdjacentHTML("beforeend",more); out.appendChild(det); fillRuGloss(det); }
  if(dst==="ce"&&(src==="fr"||src==="en")&&words.length>1&&words.length<=8){
    const near=await nearExprCard(q,src,dst);
    if(near){ if(!det.parentNode) out.appendChild(det); det.appendChild(near); fillRuGloss(near); }
  }
}
// en-tête + sens numérotés, dans la langue demandée seulement
function renderMain(refs,src,dst,ruTxt){
  let ds=refs.map(refData);
  if(src==="ce"){
    if(dst==="ru"||dst==="en"){ const o=ds.filter(d=>!d.frv); if(o.length) ds=o; }
    const head=ds.find(d=>d.pos||d.cls_n)||ds[0];
    const tl=(dst==="ru"||dst==="en")?dst:"fr";
    const direct=[],auto=[],seen=new Set();
    for(const d of ds){
      const t=tl==="ru"?d.ru:tl==="en"?d.en:d.fr;
      if(t){ const k=normFr(t); if(!seen.has(k)){ seen.add(k); direct.push(t); } continue; }
      if(ds.some(x=>x.frv)&&(!d.ru||/(ть|ти|чь|ся|сь|давай)(?![а-я])/i.test(d.ru))) continue;   // sens français écrits pour le site : pas de Google en plus pour le verbe, mais on garde le nom (дашо = or)
      const from=(tl!=="ru"&&d.ru)?["ru",d.ru]:(tl==="fr"&&d.en)?["en",d.en]:(tl!=="fr"&&d.fr)?["fr",d.fr]:(tl==="ru"&&d.en)?["en",d.en]:null;
      if(from&&!seen.has("§"+from[1])){ seen.add("§"+from[1]); auto.push(from); }
    }
    let h=`<div class="nm-head"><span class="ce nm-word">${esc(head.ce)}</span>${accordHtml(head.ce,ds)}<span class="lat">${esc(translit(head.ce))}</span>`
      +`${head.pos?`<span class="pos">${esc(head.pos)}</span>`:""}</div><div class="senses">`;
    for(const t of direct.slice(0,8)) h+=`<div class="sense" data-t="${esc(t)}">${esc(t)}</div>`;
    for(const [sl,t] of auto.slice(0,Math.max(0,8-direct.length)))
      h+=`<div class="sense"><span class="ru-tr" data-short="1" data-sl="${sl}" data-tl="${tl}" data-ru="${esc(t)}"><span class="lat">${lgTag(sl,t)}</span></span></div>`;
    h+=`</div>`;
    return {html:h,first:direct[0]||head.ce};
  }
  // fr/en/ru -> tchétchène : les mots tchétchènes correspondants
  const groups=new Map();
  for(const d of ds){ const k=norm(d.ce); if(!groups.has(k)) groups.set(k,d); }
  return renderCeWords([...groups.values()],ruTxt,src==="ru");
}
// traduction russe de la demande, seulement si un mot trouvé n'a aucun sens russe dans le dictionnaire
async function ruOfQuery(refs,q,src){
  if(src==="ru") return q;
  if(src==="ce") return "";
  const need=refs.map(refData).some(d=>{ const k=ruKey(d.ce); return k.length>=3&&!/[\sӏ]/.test(k)&&!CE_MARKS.test(d.ce)&&!ruSenses(d.ce).size; });
  if(!need) return "";
  return Promise.race([gtx(src,"ru",q).catch(()=>""),new Promise(r=>setTimeout(()=>r(""),2500))]);
}
function phraseExact(q,src){
  const ce=(src==="ce"), key=wordsOf(q,ce).join(" ");
  if(!key) return [];
  return NM_PHRASES.filter(p=>wordsOf(ce?p.ce:p.fr.replace(/\(.*?\)/g,""),ce).join(" ")===key);
}
// traduction automatique (Google) : directe + pivot russe, corrigée par le dictionnaire
// phrases corrigées par l'auteur du site : elles passent avant Google
// --- Règles de grammaire appliquées aux phrases de Google (Komen, Molochieva, Nichols) ---
const COP_F={"ву":"ю","вац":"яц","вара":"яра","вацара":"яцара","вуй":"юй","вий":"юй","варий":"ярий","вуьйций":"юьйций"};
const TOK=/([^а-яёА-ЯЁӏӀ-]+)/;
// « en train de » : si l'auxiliaire s'accorde avec celui qui agit, celui-ci reste au cas de base (кӏант … доьшуш ву, pas кӏанта)
const ERG_PRO={"ас":"со","ахь":"хьо","цо":"иза","оха":"тхо","аша":"шу","цара":"уьш"};
function fixErgProg(text){
  if(/[.,;:!?«»"-]\s*[а-яёӏ]/i.test(text)) return text;            // une seule proposition
  nomInit();
  const p=text.split(TOK), w=p.map(norm);
  if(w.length>17) return text;
  const c=w.findIndex((x,i)=>/^(ву|ю|бу|вара|яра|бара|вац|яц|бац)$/.test(x)&&/^[^вйбюяе].*(уш|аш|еш|иш)$/.test(w[i-2]||""));
  if(c<4) return text;
  const g=w[c-2]; if(!/^д/.test(g)) return text;                  // le verbe suit un objet « ду » : l'auxiliaire en ву/ю/бу suit donc le sujet
  let i=0; if(/^(сан|хьан|цуьнан|тхан|вайн|шун|церан|и|хӏара|шен)$/.test(w[0])) i=2;
  if(i>=c-2) return text;
  const inv=ERG_PRO[w[i]]||((NOM_REV.get(w[i])||[]).find(x=>!x.pl&&x.cs.includes(NOM_C[2]))||{}).ce;
  if(!inv||inv===w[i]) return text;
  const up=/^[А-ЯЁӀ]/.test(p[i]), n=inv.replace(/ӏ/g,"Ӏ");
  p[i]=up?n[0].toUpperCase()+n.slice(1):n;
  return p.join("");
}
// vache : Google met « cheval » (говр) ou « bœuf » (сту)
const VACHE={"говр":["етт","ю"],"говра":["етт","ю"],"сту":["етт","ду"],"говро":["атто","ю"],"стуно":["атто","ду"],"говраш":["хьелий","ю"],"стерчий":["хьелий","ду"]};
function fixVache(text,q,src){
  if(src!=="fr"||!/(^|[^a-zà-ÿ])vaches?(?![a-zà-ÿ-])/i.test(q)||/cheva|jument|b(œ|oe)uf|taureau/i.test(q)) return text;
  const p=text.split(TOK), i=p.findIndex(t=>Object.hasOwn(VACHE,norm(t)));
  if(i<0) return text;
  const [ce,from]=VACHE[norm(p[i])], up=/^[А-ЯЁӀ]/.test(p[i]), to=ce==="хьелий"?"ду":"бу";
  p[i]=up?ce[0].toUpperCase()+ce.slice(1):ce;
  if(ce!=="атто"&&from!==to) for(let j=0;j<p.length;j++) if(j!==i){
    const t=norm(p[j]), k={"ю":{"ю":to,"яц":to[0]+"ац","яра":to[0]+"ара"},"ду":{"ду":to,"дац":to[0]+"ац","дара":to[0]+"ара"}}[from][t];
    const n=k||(j>i&&reClass(p[j],from,to)); if(n) p[j]=/^[А-ЯЁӀ]/.test(p[j])?n[0].toUpperCase()+n.slice(1):n; }
  return p.join("");
}
// clé : Google met кочар (« couronne, liasse »), l'auteur dit догӏанаш
function fixCle(text,q,src){
  if(src!=="fr"||!/(^|[^a-zà-ÿ-])cl(é|ef)s?(?![a-zà-ÿ-])/i.test(q)) return text;
  const p=text.split(TOK), i=p.findIndex(t=>/^(кочар|кочарш|кӏиллош)$/.test(norm(t)));
  if(i<0) return text;
  const n=/cl(é|ef)s/i.test(q)?"догӀанаш":"догӀа", was=norm(p[i]);
  p[i]=/^[А-ЯЁӀ]/.test(p[i])?n[0].toUpperCase()+n.slice(1):n;
  if(was==="кӏиллош") for(let j=i+1;j<p.length;j++){ const x=reClass(p[j],"ю","ду"); if(x) p[j]=x; }
  return p.join("");
}
// « je / tu » : Google répond toujours comme pour un homme. Renvoie la même phrase pour une femme, "" si rien ne change.
let MALE=null;
function feminine(text){
  agrInit();
  if(!MALE) MALE=new Set("стаг ваша да дада кӏант доттагӏ накъост лулахо воккхастаг деда къонах божарий вежарий эла везачу аллахӏ дела".split(" "));
  const p=text.split(TOK), w=p.map(norm);
  if(p.length>30||w.includes("со")===w.includes("хьо")||w.some(x=>MALE.has(x)||NM_CLS[x]==="ву"&&!/^(дукха|юьртара|веза)$/.test(x))||w.includes("иза")) return "";
  let ch=false;
  for(let i=0;i<p.length;i++){
    const x=w[i]; let n="";
    if(COP_F[x]) n=COP_F[x];
    else if(/^(кӏад|шел|мац|мад)велла/.test(x)) n=p[i].replace(/велла/i,"ъелла");
    else if(!/^(вай|вайн|вон|вуно|ворхӏ)$/.test(x)) n=reClass(p[i],"ву","ю");
    if(n&&n!==p[i]){ p[i]=/^[А-ЯЁӀ]/.test(p[i])?n[0].toUpperCase()+n.slice(1):n; ch=true; }
  }
  // un mot en в- resté tel quel : on ne montre pas une phrase à moitié accordée
  if(p.some(t=>/^(дӏа|схьа|хьала|охьа|тӏе|чу|ара)?в[аоуеи]/.test(norm(t))&&!/^(вай|вайн|вайна|вайга|вон|вуно|вовш.*)$/.test(norm(t))&&!AGR_NOUN.has(norm(t)))) return "";
  return ch?p.join(""):"";
}
// la phrase d'origine dit-elle déjà que c'est une femme ? (« je suis fatiguée », « я устала »)
function saysFem(q,src){
  if(src==="ru") return /(^|[^а-яё])(я|ты)(?![а-яё])/i.test(q)&&/[а-яё]{2,}(ла|лась)(?![а-яё])/i.test(q);
  if(src!=="fr") return false;
  const m=q.toLowerCase().replace(/’/g,"'").match(/(?:^|[^a-zà-ÿ])(?:suis|j'étais|es|étais|serai|seras)\s+((?:[a-zà-ÿ'-]+\s*){1,3})/);
  if(!m) return false;
  return m[1].trim().split(/\s+/).some(x=>/(ée|[^q]ue|euse|sse|nte|onne|enne|elle|lle|[aiu]se|[ro]te|ète|ouce|euve|ive|[vtsnlrd]ie|prête|grande|froide|laide|lourde|femme|fille|mère|sœur)$/.test(x)&&!/^(elle|mademoiselle|triste|fidèle|utile|une?|que|celle|quelle|chaque|libre|jeune|venue?s)$/.test(x)||x==="venue");
}
const NM_OK={"la voiture est vieille":"Машен къена ю","j'ai un frère et deux sœurs":"Цхьа ваша а, ши йиша а ю сан",
  // test des 27 phrases (26 décembre 2026)
  "ma sœur cuisine très bien":"Сан йишас чӀогӀа дика яа хӀума йо","j'ai perdu mes clés au marché":"Базарахь сан догӀанаш дайна","il a oublié son manteau chez nous":"Тхоьгахь шен пальто йицъелла цунна",
  "nous avons attendu le bus pendant une heure":"Цхьана сохьтехь автобусан собар деш Ӏийра тхо","ferme la porte, il fait froid":"НеӀ дӀакъовла, шийла ю вайна","je n'ai pas encore lu ce livre":"ХӀара жайна ас хӀинца а дешна дац",
  "donne à boire au cheval":"Говрана хи ло","quand la pluie s'arrêtera, nous sortirons":"ДогӀа сецча, арадовлур ду вай","celui qui travaille ne reste pas affamé":"Къахьоьгуш верг меца Ӏийр вац"};
async function machineTranslate(q,src,dst){
  const okKey=q.trim().toLowerCase().replace(/’/g,"'").replace(/\s*[.!]+$/,"");
  if(src==="fr"&&dst==="ce"&&Object.hasOwn(NM_OK,okKey)){ const t=NM_OK[okKey]+(/[.!]\s*$/.test(q)?".":"");
    return {text:t,fromDict:true,html:`<p class="nm-big ce">${esc(t)}</p><p class="lat">${esc(translit(t))}</p>`}; }
  let qmt=q.length>1800?q.slice(0,1800):q; // limite de l'API
  // Google répond autrement sans majuscule ni point (« la vache est noire » donnait « cheval ») : on les ajoute pour lui
  const noEnd=/\s/.test(qmt.trim())&&!/[.!?…:;,]$/.test(qmt.trim());
  if(src!=="ce"&&noEnd){ qmt=qmt.trim(); qmt=qmt[0].toUpperCase()+qmt.slice(1)+"."; }
  const direct=await gtx(src,dst,qmt).catch(()=>null);
  let pivot=null, ruTxt=src==="ru"?qmt:"";
  if(src!=="ru"&&dst!=="ru"){ try{ ruTxt=await gtx(src,"ru",qmt); pivot=await gtx("ru",dst,ruTxt); }catch(e){} }
  if(!direct&&!pivot) throw new Error("aucune réponse");
  if(dst==="ce"){
    const cands=[direct,pivot].filter(Boolean).map(t=>[t,analyzeCe(t)]);
    // la version qui contient le MOINS de mots étrangers au dictionnaire tchétchène
    cands.sort((a,b)=>(a[1].leaks+a[1].unknown)-(b[1].leaks+b[1].unknown));
    const ana=await fixLeaksOnline(cands[0][1]);
    ana.text=(await enforceDict(ana.text,q,src)).replace(/\s+([.,!?;:…])/g,"$1");
    ana.text=await fixSimple(ana.text,q,src);
    ana.text=fixCle(fixVache(fixErgProg(ana.text),q,src),q,src);
    if(noEnd) ana.text=ana.text.replace(/\s*[.;]$/,"");
    // un seul mot, identique au russe : autre mot tchétchène d'abord s'il existe, puis la note
    const one=ana.text.replace(/[.!?…]+$/,"").trim();
    const proper=/^[А-ЯЁ]/.test(ruTxt)&&!/^[A-ZÀ-ÝА-ЯЁ]/.test(q);    // nom propre (ville, pays…)
    if(one&&!/\s/.test(one)&&!proper&&!(/^[A-ZÀ-ÝА-ЯЁ]/.test(q)&&!ruSenses(one).has(ruKey(one)))&&isRuSame(one,ruTxt.replace(/[.!?…]+$/,""))){
      const r=renderCeWords([{ce:one.toLowerCase(),cls_n:""}],ruTxt,false);
      return {text:r.first,all:r.all,html:r.html,fromDict:r.alts>0};
    }
    let subs=[];
    if(/\s/.test(one)){ const s=nativeSwap(ana.text,ruTxt); ana.text=fixErgProg(s.text); subs=s.subs; }
    // « je / tu » : forme pour une femme, seule si la phrase le dit, sinon sous la forme pour un homme
    let fem=/\s/.test(one)?feminine(ana.text):"";
    if(fem&&saysFem(q,src)){ ana.text=fem; fem=""; }
    const old=grandAge(ana.text,q,src);
    return {text:ana.text,html:(old?`<p class="hint">${T("grandSize")}</p>`:"")+`<p class="nm-big ce">${esc(ana.text)}</p><p class="lat">${esc(translit(ana.text))}</p>`
      +(old?`<p class="hint">${T("grandAge")}</p><p class="nm-big ce">${esc(old)}</p><p class="lat">${esc(translit(old))}</p>`:"")
      +(fem?`<p class="hint">${T("femForm")}</p><p class="nm-big ce">${esc(fem)}</p><p class="lat">${esc(translit(fem))}</p>`:"")
      +swapNote(subs)+(/\s/.test(one)?ruNotePhrase(ruSameInText(ana.text,ruTxt)):"")};
  }
  const m=direct||pivot;
  return {text:m,html:`<p class="nm-big">${esc(m)}</p>${isCyr(m)?`<p class="lat">${esc(translit(m))}</p>`:""}`};
}
// expressions proches du sens (fr/en -> ru -> expressions du dictionnaire Matsiev)
async function nearExprCard(q,src,dst){
  try{
    const ruQ=(await gtx(src,"ru",q.slice(0,300))).toLowerCase().replace(/[.!?…]+$/,"").trim();
    let er=lookup(ruQ,"ru");
    let rf=dedupe([...er.exact,...er.partial]).filter(r=>r.t==="r");
    if(!rf.length){
      const key=ruQ.split(/\s+/).filter(w=>!STOP_RU.has(w)).join(" ");
      if(key&&key!==ruQ){ er=lookup(key,"ru"); rf=dedupe([...er.exact,...er.partial]).filter(r=>r.t==="r"); }
    }
    const cw=ruQ.split(/\s+/).filter(w=>w.length>3&&!STOP_RU.has(w)).slice(0,4);
    for(const w of cw){
      for(const v of [w,w.slice(0,-1),w.length>5?w.slice(0,-2):null]){
        if(!v) continue;
        const e3=lookup(v,"ru");
        rf.push(...dedupe([...e3.exact,...e3.partial]).filter(r=>r.t==="r").slice(0,3));
      }
    }
    rf=dedupe(rf).slice(0,8);
    let adapted="";
    if(/^(je|j'|i)\b/i.test(q)||/^я\b/i.test(ruQ)){
      const seen=new Set();
      for(const r of rf.slice(0,5)){
        const e=R[r.i];
        if(/^хьо\s/i.test(e.c)){
          const g=e.c.replace(/^хьо/i,"со").replace(/[!?]+$/,"");
          if(seen.has(g)) continue; seen.add(g);
          adapted+=`<div class="entry"><span class="ce">${esc(g)}</span><span class="lat">${esc(translit(g))}</span><span class="tr">${T("adapted1p")}</span></div>`;
        }
      }
    }
    if(!rf.length&&!adapted) return null;
    const div=document.createElement("div"); div.className="card";
    div.innerHTML=`<h2>${T("cardNear")} <span class="hint" style="font-weight:400">(${T("viaRu")} « ${esc(ruQ)} »)</span></h2>`+adapted+renderGrouped(rf,dst);
    return div;
  }catch(e){ return null; }
}

/* ---------- dictionnaire ---------- */
/* stats retirées */
$("dico-q").addEventListener("change",()=>{
  const v=$("dico-q").value.trim();
  if(v.length>=2) histAdd("nm_h_dico",{q:v.slice(0,80)});
});
let dicoTimer=null;
$("dico-q").addEventListener("input",()=>{
  clearTimeout(dicoTimer);
  dicoTimer=setTimeout(()=>{
    const q=$("dico-q").value.trim(), out=$("dico-out");
    if(q.length<2){out.innerHTML="";return;}
    const lang=isCyr(q)?"ce":"fr";
    let refs=dedupe([...lookup(q,lang).exact,...lookup(q,lang).partial]);
    let lat="";
    if(!isCyr(q)){ // aussi en/ru, et tchétchène tapé en lettres latines
      const cv=latToCe(q);
      const ceRefs=(cv.found===cv.n)?dedupe(lookup(cv.text,"ce").exact):[];
      if(ceRefs.length) lat=cv.text;
      refs=dedupe([...ceRefs,...refs,...lookup(q,"en").exact,...lookup(q,"ru").exact,
                   ...lookup(q,"en").partial,...lookup(q,"ru").partial]);
    }
    const dl=CURLANG==="en"?"en":(CURLANG==="ru"||CURLANG==="ce")?"ru":"fr";
    out.innerHTML=refs.length
      ? (lat?`<p class="hint">${T("latRead")} <span class="ce">${esc(lat)}</span></p>`:"")+`<div class="card">`+renderGrouped(refs.slice(0,80),dl)+`</div>`
      : `<div class="empty">${T("noRes2")}</div>`;
    fillRuGloss(out);
  },200);
});

/* ---------- expressions ---------- */
function phraseRow(p){
  return `<div class="entry"><span class="ce">${esc(p.ce)}</span><span class="lat">${esc(translit(p.ce))}</span><span class="tr">${esc(phrTr(p))}</span></div>`;
}
function renderPhrases(){
  const cats=[...new Set(NM_PHRASES.map(p=>p.cat))];
  $("phrases-out").innerHTML=cats.map((c,i)=>
    `<details class="pcat"${i===0?" open":""}><summary>${esc(T("cat:"+c))}<span class="pcount">${NM_PHRASES.filter(p=>p.cat===c).length}</span></summary>`+
    NM_PHRASES.filter(p=>p.cat===c).map(phraseRow).join("")+`</details>`).join("");
}
// moteur « décrivez la situation » : correspondance par mots-clés multilingues
function situationSearch(v){
  const nv=normFr(v);
  const words=nv.split(/[^a-zà-ÿа-яёӏ-]+/i).filter(w=>w.length>2&&!STOP_FR.has(w)&&!STOP_EN.has(w)&&!STOP_RU.has(w));
  if(!words.length) return [];
  const pref=(x,y)=>{let n=0;const m=Math.min(x.length,y.length);while(n<m&&x[n]===y[n])n++;return n;};
  const scored=[];
  for(const p of NM_PHRASES){
    const hayK=normFr([p.k||"",p.ke||"",p.kr||"",p.cat].join(" "));   // mots-clés de situation
    const hayT=normFr([p.ce,p.fr,p.ru||"",p.en||""].join(" "));                          // texte de la fiche
    const toks=hayK.split(/\s+/).concat(hayT.split(/\s+/));
    let s=0,cov=0;
    for(const w of words){
      if(hayK.includes(w)){ s+=3; cov++; continue; }
      if(hayT.includes(w)){ s+=2; cov++; continue; }
      let best=0;                                                      // racines proches : « saluer » ≈ « salutation »
      for(const t of toks){ const c=pref(t,w); if(c>best) best=c; }
      if(best>=4&&best>=Math.ceil(w.length*0.6)){ s+=1; cov++; }   // « travelling » ≈ « travel »
    }
    if(s>0) scored.push([cov,s,p]);
  }
  if(!scored.length) return [];
  // priorité au nombre de mots de la question réellement couverts, puis à la force du lien
  scored.sort((a,b)=>(b[0]-a[0])||(b[1]-a[1]));
  const maxCov=scored[0][0];
  return scored.filter(x=>x[0]===maxCov).slice(0,8).map(x=>x[2]);
}
(function(){
  const q=document.getElementById("phr-q"); if(!q) return;
  let t=null;
  q.addEventListener("input",()=>{clearTimeout(t);t=setTimeout(()=>{
    const res=document.getElementById("phr-res"), v=q.value.trim();
    if(v.length<3){res.innerHTML="";return;}
    const hits=situationSearch(v);
    res.innerHTML=hits.length
      ?`<div class="card"><h2>${T("phrFound")}</h2>`+hits.map(phraseRow).join("")+`</div>`
      :`<div class="empty">${T("noRes2")}</div>`;
  },250);});
})();

/* ---------- nombres (système vigésimal) ---------- */
const NUM={0:"ноль",1:"цхьаъ",2:"шиъ",3:"кхоъ",4:"диъ",5:"пхиъ",6:"ялх",7:"ворхӏ",8:"бархӏ",9:"исс",10:"итт",
11:"цхьайтта",12:"шийтта",13:"кхойтта",14:"дейтта",15:"пхийтта",16:"ялхитта",17:"вуьрхӏитта",18:"берхӏитта",19:"ткъайоьсна",20:"ткъа"};
const ATTR={1:"цхьа",2:"ши",3:"кхо",4:"ди",5:"пхи",6:"ялх",7:"ворхӏ",8:"бархӏ",9:"исс"};
const VIG={20:"ткъа",40:"шовзткъа",60:"кхузткъа",80:"дезткъа"};
const VIG_E={20:"ткъе",40:"шовзткъе",60:"кхузткъе",80:"дезткъе"};
function num2ce(n){
  if(n<0||n>999999||!Number.isInteger(n)) return null;
  if(n<=20) return NUM[n];
  if(n<100){
    const base=Math.floor(n/20)*20, r=n-base;
    return r===0?VIG[base]:VIG_E[base]+" "+NUM[r];
  }
  if(n<1000){
    const h=Math.floor(n/100), r=n%100;
    const hw=(h===1?"бӏе":ATTR[h]+" бӏе");
    return r===0?hw:hw+" "+num2ce(r);
  }
  const t=Math.floor(n/1000), r=n%1000;
  const tw=(t===1?"эзар":(t<=9?ATTR[t]:num2ce(t))+" эзар");
  return r===0?tw:tw+" "+num2ce(r);
}
$("num-in").addEventListener("input",()=>{
  const n=parseInt($("num-in").value,10);
  const out=$("num-out");
  if(isNaN(n)){out.textContent="";return;}
  const w=num2ce(n);
  // mot, translittération et remarque : une ligne chacun
  out.innerHTML=w?`<span class="num-ce">${esc(w)}</span><span class="num-lat">${esc(translit(w))}</span>`
                 +(n>20&&!(n in NUM)?`<span class="hint">${T("numRule")}</span>`:"")
               :`<span class="hint">${T("phNum")}</span>`;
});
function renderNumTable(){
  const rows=[[1,"\u2014"],[2,"\u2014"],[3,"\u2014"],[4,"\u2014"],[5,"\u2014"],[6,"\u2014"],[7,"\u2014"],[8,"\u2014"],[9,"\u2014"],[10,"\u2014"],
   [11,"10+1"],[15,"10+5"],[19,"20\u22121"],[20,"\u2014"],[30,"20+10"],[40,"2\u00d720"],[50,"2\u00d720+10"],
   [60,"3\u00d720"],[70,"3\u00d720+10"],[80,"4\u00d720"],[90,"4\u00d720+10"],[100,"\u2014"],[200,"2\u00d7100"],[1000,"\u2014"]];
  $("num-table").innerHTML=`<table><tr><th>${T("numN")}</th><th>${T("numCE")}</th><th>${T("numTL")}</th><th>${T("numST")}</th></tr>`+
    rows.map(([n,st])=>{const w=num2ce(n);return `<tr><td>${n}</td><td><b>${esc(w)}</b></td><td>${esc(translit(w))}</td><td>${st}</td></tr>`;}).join("")+`</table>`;
}

/* ---------- grammaire (multilingue) ---------- */
const GRAM={
fr:{alpha:"Alphabet et sons particuliers",
 alphaP:"Le tchétchène s'écrit en cyrillique, avec des lettres propres. La <b>palotchka Ӏ</b> marque des consonnes éjectives ou pharyngales.",
 letter:"Lettre",pron:"Prononciation approchée",
 rows:[["аь / оь / уь","voyelles antérieures : « è », « eu » (fr. p<b>eu</b>r), « u » (fr. t<b>u</b>)"],
  ["Ӏ","consonne pharyngale sonore (comme l'arabe ʿayn ع)"],["хӀ","« h » aspiré (angl. <i>h</i>ello)"],
  ["хь","« h » pharyngal fort (arabe ح)"],["х","« kh » guttural (esp. <i>j</i>ota, all. Ba<i>ch</i>)"],
  ["гӀ","« gh », r grasseyé (arabe غ)"],["кх","« q » uvulaire (arabe ق)"],
  ["къ, кӀ, пӀ, тӀ, цӀ, чӀ","consonnes éjectives (k', p', t', ts', tch' « claquées »)"]],
 cls:"Classes nominales (accord)",
 clsP:"Chaque nom appartient à l'une de <b>6 classes</b>. Verbes et adjectifs qui s'accordent portent un préfixe de classe : <b>в-</b> (homme), <b>й-</b> (femme), <b>б-</b>, <b>д-</b>… Le verbe « être » : <span class=\"ce\">ву / ю / бу / ду</span>.",
 ex:"Exemple",sens:"Sens",
 clsRows:[["стаг ву","l'homme est (classe 1, в-)"],["зуда ю","la femme est (classe 2, й-)"],["мотт бу","la langue est (classe б-)"],["хи ду","l'eau est (classe д-)"]],
 clsN:"C'est pour cela que plusieurs expressions changent selon qu'on parle à un homme ou à une femme (ву/ю).",
 cas:"Déclinaison : 8 cas",
 casP:"Le nom se décline. Suffixes de base : génitif <span class=\"ce\">-н</span>, datif <span class=\"ce\">-на</span>, ergatif <span class=\"ce\">-о/-с</span>, instrumental <span class=\"ce\">-ца</span>, matériel <span class=\"ce\">-х</span>, comparatif <span class=\"ce\">-л</span>, locatif <span class=\"ce\">-хь/-га/-ра</span>. Exemple réel — <span class=\"ce\">москал</span> (dinde) :",
 cCase:"Cas",cSg:"Singulier",cPl:"Pluriel",
 casN:"La voyelle du radical change souvent (ex. : мотт → меттан « de la langue »). Les formes fléchies connues sont dans le dictionnaire.",
 vb:"Phrase et verbe",
 vbP:"Ordre habituel : <b>Sujet – Objet – Verbe</b> (SOV). Langue <b>ergative</b> : le sujet d'un verbe transitif prend l'ergatif (<span class=\"ce\">со</span> « je » → <span class=\"ce\">ас</span>). Ex. : <span class=\"ce\">Ас нохчийн мотт ӏамабо</span> — « J'apprends la langue tchétchène ».",
 vbP2:"Le verbe ne s'accorde pas en personne, mais en <b>classe</b> (в/й/б/д) : <span class=\"ce\">ван / ян / бан / дан</span> « faire ».",
 refs:"Références : J. Nichols (Berkeley), fiche « Le tchétchène » du CNRS-LGIDF.",
 cases:[["nominatif","nominative"],["génitif","genitive"],["datif","dative"],["ergatif","ergative"],["instrumental","instrumental"],["matériel","substantive"],["comparatif","comparative degree"],["locatif","locative"]]},
ru:{alpha:"Алфавит и особые звуки",
 alphaP:"Чеченский пишется кириллицей с особыми буквами. <b>Палочка Ӏ</b> обозначает абруптивные и фарингальные согласные.",
 letter:"Буква",pron:"Примерное произношение",
 rows:[["аь / оь / уь","гласные переднего ряда: «э», «ö» (нем. sch<b>ö</b>n), «ü» (нем. f<b>ü</b>r)"],
  ["Ӏ","звонкий фарингальный согласный (как арабский ʿайн ع)"],["хӀ","придыхательное «h» (англ. <i>h</i>ello)"],
  ["хь","сильное фарингальное «х» (араб. ح)"],["х","глубокое «х» (нем. Ba<i>ch</i>)"],
  ["гӀ","«гх», картавое «р» (араб. غ)"],["кх","увулярное «къ» (араб. ق)"],
  ["къ, кӀ, пӀ, тӀ, цӀ, чӀ","абруптивные согласные (к', п', т', ц', ч')"]],
 cls:"Именные классы (согласование)",
 clsP:"Каждое имя относится к одному из <b>6 классов</b>. Согласуемые глаголы и прилагательные получают классный префикс: <b>в-</b> (мужчина), <b>й-</b> (женщина), <b>б-</b>, <b>д-</b>… Глагол «быть»: <span class=\"ce\">ву / ю / бу / ду</span>.",
 ex:"Пример",sens:"Значение",
 clsRows:[["стаг ву","мужчина есть (класс 1, в-)"],["зуда ю","женщина есть (класс 2, й-)"],["мотт бу","язык есть (класс б-)"],["хи ду","вода есть (класс д-)"]],
 clsN:"Поэтому многие выражения меняются в зависимости от пола собеседника (ву/ю).",
 cas:"Склонение: 8 падежей",
 casP:"Имя склоняется. Базовые суффиксы: родительный <span class=\"ce\">-н</span>, дательный <span class=\"ce\">-на</span>, эргативный <span class=\"ce\">-о/-с</span>, творительный <span class=\"ce\">-ца</span>, вещественный <span class=\"ce\">-х</span>, сравнительный <span class=\"ce\">-л</span>, местный <span class=\"ce\">-хь/-га/-ра</span>. Реальный пример — <span class=\"ce\">москал</span> (индюк):",
 cCase:"Падеж",cSg:"Ед. число",cPl:"Мн. число",
 casN:"Гласная основы часто меняется (мотт → меттан «языка»). Известные словоформы есть в словаре.",
 vb:"Предложение и глагол",
 vbP:"Обычный порядок: <b>Подлежащее – Дополнение – Глагол</b> (SOV). Язык <b>эргативный</b>: субъект переходного глагола в эргативе (<span class=\"ce\">со</span> «я» → <span class=\"ce\">ас</span>). Пример: <span class=\"ce\">Ас нохчийн мотт ӏамабо</span> — «Я учу чеченский язык».",
 vbP2:"Глагол согласуется не по лицу, а по <b>классу</b> (в/й/б/д): <span class=\"ce\">ван / ян / бан / дан</span> «делать».",
 refs:"Источники: Дж. Николс (Беркли), CNRS-LGIDF «Le tchétchène».",
 cases:[["именительный","nominative"],["родительный","genitive"],["дательный","dative"],["эргативный","ergative"],["творительный","instrumental"],["вещественный","substantive"],["сравнительный","comparative degree"],["местный","locative"]]},
en:{alpha:"Alphabet and special sounds",
 alphaP:"Chechen is written in Cyrillic with extra letters. The <b>palochka Ӏ</b> marks ejective or pharyngeal consonants.",
 letter:"Letter",pron:"Approximate pronunciation",
 rows:[["аь / оь / уь","front vowels: “e”, “ö” (German sch<b>ö</b>n), “ü” (German f<b>ü</b>r)"],
  ["Ӏ","voiced pharyngeal consonant (like Arabic ʿayn ع)"],["хӀ","aspirated “h” (<i>h</i>ello)"],
  ["хь","strong pharyngeal “h” (Arabic ح)"],["х","guttural “kh” (German Ba<i>ch</i>)"],
  ["гӀ","“gh” (Arabic غ)"],["кх","uvular “q” (Arabic ق)"],
  ["къ, кӀ, пӀ, тӀ, цӀ, чӀ","ejective consonants (k', p', t', ts', ch')"]],
 cls:"Noun classes (agreement)",
 clsP:"Every noun belongs to one of <b>6 classes</b>. Agreeing verbs and adjectives take a class prefix: <b>в-</b> (man), <b>й-</b> (woman), <b>б-</b>, <b>д-</b>… The verb “to be”: <span class=\"ce\">ву / ю / бу / ду</span>.",
 ex:"Example",sens:"Meaning",
 clsRows:[["стаг ву","the man is (class 1, в-)"],["зуда ю","the woman is (class 2, й-)"],["мотт бу","the language is (class б-)"],["хи ду","the water is (class д-)"]],
 clsN:"That is why many phrases change depending on whether you address a man or a woman (ву/ю).",
 cas:"Declension: 8 cases",
 casP:"Nouns decline. Base suffixes: genitive <span class=\"ce\">-н</span>, dative <span class=\"ce\">-на</span>, ergative <span class=\"ce\">-о/-с</span>, instrumental <span class=\"ce\">-ца</span>, material <span class=\"ce\">-х</span>, comparative <span class=\"ce\">-л</span>, locative <span class=\"ce\">-хь/-га/-ра</span>. A real example — <span class=\"ce\">москал</span> (turkey):",
 cCase:"Case",cSg:"Singular",cPl:"Plural",
 casN:"The stem vowel often changes (мотт → меттан “of the language”). Known inflected forms are in the dictionary.",
 vb:"Sentence and verb",
 vbP:"Usual order: <b>Subject – Object – Verb</b> (SOV). An <b>ergative</b> language: the subject of a transitive verb takes the ergative (<span class=\"ce\">со</span> “I” → <span class=\"ce\">ас</span>). E.g. <span class=\"ce\">Ас нохчийн мотт ӏамабо</span> — “I am learning Chechen”.",
 vbP2:"The verb agrees in <b>class</b> (в/й/б/д), not person: <span class=\"ce\">ван / ян / бан / дан</span> “to do”.",
 refs:"References: J. Nichols (Berkeley), CNRS-LGIDF.",
 cases:[["nominative","nominative"],["genitive","genitive"],["dative","dative"],["ergative","ergative"],["instrumental","instrumental"],["material","substantive"],["comparative","comparative degree"],["locative","locative"]]}
};
function renderGram(){
  const g=GRAM[CURLANG]||GRAM[CURLANG==="ce"?"ru":"fr"]||GRAM.fr;
  let mrows="";
  for(const [frc,enc] of g.cases){
    const sg=W.find(e=>e.e===`${enc} singular of москал`);
    const pl=W.find(e=>e.e===`${enc} plural of москал`);
    if(sg||pl||enc==="nominative")
      mrows+=`<tr><td>${frc}</td><td class="ce">${sg?esc(sg.c):"москал"}</td><td class="ce">${pl?esc(pl.c):"—"}</td></tr>`;
  }
  $("gram-out").innerHTML=`
  <div class="card gram"><h2>${g.alpha}</h2><p>${g.alphaP}</p>
    <table><tr><th>${g.letter}</th><th>${g.pron}</th></tr>
    ${g.rows.map(r=>`<tr><td class="ce">${r[0]}</td><td>${r[1]}</td></tr>`).join("")}</table></div>
  <div class="card gram"><h2>${g.cls}</h2><p>${g.clsP}</p>
    <table><tr><th>${g.ex}</th><th>${g.sens}</th></tr>
    ${g.clsRows.map(r=>`<tr><td class="ce">${r[0]}</td><td>${r[1]}</td></tr>`).join("")}</table>
    <p class="hint">${g.clsN}</p></div>
  <div class="card gram"><h2>${g.cas}</h2><p>${g.casP}</p>
    <table><tr><th>${g.cCase}</th><th>${g.cSg}</th><th>${g.cPl}</th></tr>${mrows}</table>
    <p class="hint">${g.casN}</p></div>
  <div class="card gram"><h2>${g.vb}</h2><p>${g.vbP}</p><p>${g.vbP2}</p>
    <p class="hint">${g.refs}</p></div>`;
}

/* ---------- import de fichiers (PDF, Word, images) ---------- */
function loadScript(srcs){
  srcs=Array.isArray(srcs)?srcs:[srcs];
  return srcs.reduce((p,s)=>p.catch(()=>new Promise((res,rej)=>{
    const el=document.createElement("script");el.src=s;el.crossOrigin="anonymous";el.referrerPolicy="no-referrer";el.onload=res;el.onerror=rej;
    document.head.appendChild(el);
  })),Promise.reject()).then(()=>true,()=>false);
}
const CDN={
  pdf:"https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
  pdfWorker:"https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js",
  mammoth:["https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js",
           "https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js"],
  tesseract:["https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js",
             "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"]
};
const impStatus=m=>{$("imp-status").textContent=m;};
// nettoyage OCR pour le tchétchène : 1 / I / l / | mal reconnus -> palotchka
function cleanCe(t){
  return t.replace(/(?<=[а-яА-ЯёЁьъ])[1Il|](?=[а-яА-ЯёЁьъ])/g,"ӏ")
          .replace(/(?<=^|[\s«"(])[1I|](?=[а-яё])/gm,"Ӏ");
}
// ---------- OCR amélioré : modèles « best », variantes de prétraitement, choix par confiance ----------
const TESS_BEST="https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_best@4.1.0";
let OCR_WORKER=null, OCR_LANG=null, lastOcrConf=null;
async function getOcrWorker(lang){
  if(!window.Tesseract && !await loadScript(CDN.tesseract)) throw new Error(T("errNet").replace("{x}","OCR"));
  if(OCR_WORKER && OCR_LANG===lang) return OCR_WORKER;
  if(OCR_WORKER){ try{await OCR_WORKER.terminate();}catch(e){} OCR_WORKER=null; }
  impStatus(T("ocrModel"));
  OCR_WORKER=await Tesseract.createWorker(lang,1,{
    langPath:TESS_BEST, gzip:false,   // modèles "best" : bien plus précis que les "fast" par défaut
    logger:m=>{ if(m.status==="recognizing text") impStatus(`OCR… ${Math.round(m.progress*100)} %`); }
  });
  await OCR_WORKER.setParameters({user_defined_dpi:"300",preserve_interword_spaces:"1"});
  OCR_LANG=lang;
  return OCR_WORKER;
}
// deux variantes de prétraitement : (1) gris + contraste étiré (+ inversion auto si fond sombre),
// (2) binarisation adaptative par tuiles (robuste aux éclairages inégaux des photos)
async function preVariants(file){
  const img=await createImageBitmap(file);
  const scale=Math.min(4,Math.max(1,2400/Math.max(img.width,img.height)));
  const w=Math.round(img.width*scale), h=Math.round(img.height*scale);
  const cv=document.createElement("canvas"); cv.width=w; cv.height=h;
  const cx=cv.getContext("2d"); cx.imageSmoothingQuality="high"; cx.drawImage(img,0,0,w,h);
  const d=cx.getImageData(0,0,w,h), p=d.data;
  let min=255,max=0,sum=0;
  const g=new Float32Array(w*h);
  for(let i=0,j=0;i<p.length;i+=4,j++){const v=.299*p[i]+.587*p[i+1]+.114*p[i+2];g[j]=v;sum+=v;if(v<min)min=v;if(v>max)max=v;}
  const dark=(sum/(w*h))<110, rg=Math.max(1,max-min);
  for(let i=0,j=0;i<p.length;i+=4,j++){let v=(g[j]-min)*255/rg; if(dark)v=255-v; p[i]=p[i+1]=p[i+2]=v;}
  cx.putImageData(d,0,0);
  const cv2=document.createElement("canvas"); cv2.width=w; cv2.height=h;
  const cx2=cv2.getContext("2d"); cx2.drawImage(cv,0,0);
  const d2=cx2.getImageData(0,0,w,h), p2=d2.data, TS=32;
  for(let ty=0;ty<h;ty+=TS)for(let tx=0;tx<w;tx+=TS){
    let s=0,n=0;
    const yl=Math.min(ty+TS,h), xl=Math.min(tx+TS,w);
    for(let y=ty;y<yl;y++)for(let x=tx;x<xl;x++){s+=p2[(y*w+x)*4];n++;}
    const th=s/n-8;
    for(let y=ty;y<yl;y++)for(let x=tx;x<xl;x++){
      const k=(y*w+x)*4, v=p2[k]>th?255:0; p2[k]=p2[k+1]=p2[k+2]=v;
    }
  }
  cx2.putImageData(d2,0,0);
  return [cv,cv2];
}
async function ocrImage(src,lang){
  const wk=await getOcrWorker(lang);
  const variants=(src instanceof HTMLCanvasElement)?[src]:await preVariants(src);
  let best=null;
  for(const v of variants){
    const r=await wk.recognize(v);
    if(!best||r.data.confidence>best.data.confidence) best=r;
    if(best.data.confidence>=85) break;  // assez bon : inutile d'essayer les autres variantes
  }
  lastOcrConf=Math.round(best.data.confidence);
  return best.data.text;
}
/* ---------- correction de la sortie Google par le dictionnaire ---------- */
async function enforceDict(text,q,src){
  // Corrige la sortie Google : impose les mots vérifiés du dictionnaire et l'accord de classe du verbe suivant
  try{
    if(!text) return text;
    const words=[...new Set(q.toLowerCase().split(/[^a-zà-ÿа-яёӏ-]+/i).filter(w=>w.length>2&&!isStop(w,src)))].slice(0,4);
    let toks=text.split(/(\s+)/), changed=false;
    for(const w of words){
      const refs=dedupe(lookup(w,src).exact).filter(r=>!refData(r).frv);
      if(!refs.length) continue;
      const d=refData(refs[0]);
      if(!d.ce||d.ce.includes(" ")) continue;
      const ceL=d.ce.toLowerCase();
      if(text.toLowerCase().includes(ceL)) continue;                 // déjà correct
      const gw=((await gtx(src,"ce",w).catch(()=>""))||"").trim().split(/\s+/)[0].replace(/[.,!?;:]+$/,"");
      if(!gw||gw.length<3||gw.toLowerCase()===ceL) continue;
      if(refs.some(x=>norm(refData(x).ce)===norm(gw))) continue;     // le mot de Google est aussi au dictionnaire avec ce sens : on le garde
      agrInit(); if(CE_MARKS.test(gw)&&AGR_VOC.has(norm(gw))) continue;   // mot bien tchétchène, attesté dans les exemples (хӏора « chaque »)
      for(let i=0;i<toks.length;i++){
        const bare=toks[i].replace(/[.,!?;:]+$/,"");
        if(bare.toLowerCase()!==gw.toLowerCase()) continue;
        toks[i]=toks[i].replace(bare,d.ce); changed=true;
        const ci=classInfo(d.cls_n);
        const L=ci&&ci.sg?ci.sg.p[0]:null;                           // в / й / б / д
        if(L&&L!=="д"&&toks[i+2]){
          const nb=toks[i+2].replace(/[.,!?;:]+$/,"");
          if(/^д[аоуеия]/i.test(nb)&&nb.length<=7) toks[i+2]=toks[i+2].replace(/^д/i,L), changed=true;
        }
        break;
      }
    }
    return changed?toks.join(""):text;
  }catch(e){ return text; }
}

/* ---------- assistance dictionnaire : corrige les mots à 1 lettre près (candidat unique) ---------- */
let CE_SET=null,RU_SET=null,DEL_IDX=null;
function buildLexSets(){
  if(CE_SET) return;
  CE_SET=new Set(); RU_SET=new Set();
  const add=(s,set)=>{for(const t of String(s||"").toLowerCase().replace(/ё/g,"е").split(/[^а-яӏ-]+/)) if(t.length>2) set.add(t);};
  W.forEach(e=>add(e.c,CE_SET));
  R.forEach(e=>{add(e.c,CE_SET);add(e.r,RU_SET);});
}
function buildDelIdx(){
  if(DEL_IDX) return;
  buildLexSets(); DEL_IDX=new Map();
  for(const t of CE_SET){
    if(t.length<4||t.length>12) continue;
    for(let i=0;i<t.length;i++){
      const k=t.slice(0,i)+t.slice(i+1);
      const arr=DEL_IDX.get(k);
      if(arr){ if(arr.length<4) arr.push(t); } else DEL_IDX.set(k,[t]);
    }
  }
}
let lastFixes=null;
function ceAssist(text){
  buildDelIdx();
  const fixes=[];
  const parts=text.split(/([^а-яёА-ЯЁӏӀ-]+)/);
  for(let i=0;i<parts.length;i++){
    const w=parts[i];
    if(!/[а-яё]/i.test(w)||w.length<4||w.length>12) continue;
    const lw=norm(w);
    if(CE_SET.has(lw)||RU_SET.has(lw)) continue;
    const cands=new Set();
    (DEL_IDX.get(lw)||[]).forEach(t=>cands.add(t));               // il manque une lettre
    for(let k=0;k<lw.length;k++){
      const d=lw.slice(0,k)+lw.slice(k+1);
      if(CE_SET.has(d)) cands.add(d);                              // une lettre en trop
      (DEL_IDX.get(d)||[]).forEach(t=>{ if(t.length===lw.length) cands.add(t); }); // une lettre fausse
    }
    cands.delete(lw);
    if(cands.size===1){ const c=[...cands][0]; fixes.push(w+"\u2192"+c); parts[i]=c; }
  }
  lastFixes=fixes;
  return parts.join("");
}
/* ---------- détection de la langue du document ---------- */
function guessDocLang(t){
  buildLexSets();
  const cyr=(t.toLowerCase().replace(/ё/g,"е").match(/[а-яӏ-]{3,}/g)||[]).slice(0,300);
  if(cyr.length>=5){
    let ce=0,ru=0;
    for(const w of cyr){ if(CE_SET.has(w))ce++; if(RU_SET.has(w))ru++; }
    return ce>=ru?"ce":"ru";
  }
  return (t.match(/[a-zà-ÿ]{3,}/gi)||[]).length>=5?"fr":null;
}

function finishText(text){
  text=text.replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim();
  lastFixes=null;
  const gl=guessDocLang(text);
  if(gl&&$("imp-lang")&&$("imp-lang").value!==gl){ $("imp-lang").value=gl; }
  if($("imp-lang")&&$("imp-lang").value==="ce"){ text=cleanCe(text); text=ceAssist(text); }
  return text;
}
async function extractFile(file){
  const ext=(file.name.split(".").pop()||"").toLowerCase();
  const lang=$("imp-lang").value;
  const ocrLang=lang==="fr"?"fra":lang==="en"?"eng":"rus"; // cyrillique via modèle russe
  let text="";
  if(ext==="txt"){ text=await file.text(); }
  else if(ext==="docx"){
    if(!window.mammoth && !await loadScript(CDN.mammoth)) throw new Error(T("errNet").replace("{x}","Word"));
    const r=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});
    text=r.value;
  }
  else if(ext==="pdf"){
    if(!window.pdfjsLib && !await loadScript(CDN.pdf)) throw new Error(T("errNet").replace("{x}","PDF"));
    pdfjsLib.GlobalWorkerOptions.workerSrc=CDN.pdfWorker;
    const doc=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
    const forceOcr=false;
    if(!forceOcr){
      for(let i=1;i<=doc.numPages;i++){
        impStatus(`PDF : ${i}/${doc.numPages}…`);
        const tc=await (await doc.getPage(i)).getTextContent();
        text+=tc.items.map(it=>it.str).join(" ")+"\n";
      }
    }
    if(forceOcr || text.replace(/\s/g,"").length<20){ // PDF scanné -> OCR
      text="";
      const n=Math.min(doc.numPages,20);
      for(let i=1;i<=n;i++){
        impStatus(`OCR : ${i}/${n}…`);
        const p=await doc.getPage(i), vp=p.getViewport({scale:2});
        const cv=document.createElement("canvas");cv.width=vp.width;cv.height=vp.height;
        await p.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;
        text+=await ocrImage(cv,ocrLang)+"\n";
      }
      if(doc.numPages>20) text+="\n"+T("ocrLim20");
    }
  }
  else if(["png","jpg","jpeg","webp","bmp","gif"].includes(ext)){
    impStatus(T("impPrep"));
    text=await ocrImage(file,ocrLang);   // OCR local, gratuit
  }
  else if(ext==="doc"){ throw new Error(T("errDoc")); }
  else{ throw new Error(T("errFmt")+ext); }
  return finishText(text);
}
async function handleFile(file){
  if(!file) return;
  lastOcrConf=null;
  const prev=$("imp-prev");
  if(prev){
    if(/^image\//.test(file.type||"")){ try{prev.src=URL.createObjectURL(file);prev.hidden=false;}catch(e){} }
    else prev.hidden=true;
  }
  try{
    impStatus(T("impReading")+" « "+file.name+" »…");
    const t=await extractFile(file);
    $("imp-text").value=t;
    let msg=t?T("impDone").replace("{n}",t.length):T("impNone");
    if(lastOcrConf!=null){ msg+=" · OCR "+lastOcrConf+" %"; }
    if(lastFixes&&lastFixes.length) msg+=" · "+T("fixedN").replace("{n}",lastFixes.length)+" ("+lastFixes.slice(0,6).join(", ")+")";
    impStatus(msg);
  }catch(e){ impStatus(T("err")+(e.message||e)); }
}
(function(){
  const drop=$("drop"), fi=$("file-in");
  if(!drop) return;
  fi.addEventListener("change",()=>handleFile(fi.files[0]));
  ["dragover","dragenter"].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add("over");}));
  ["dragleave","drop"].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove("over");}));
  drop.addEventListener("drop",e=>handleFile(e.dataTransfer.files[0]));
  $("imp-trad").addEventListener("click",()=>{
    const t=$("imp-text").value.trim(); if(!t) return;
    const lang=$("imp-lang").value;
    $("trad-in").value=t;
    $("src-lang").value=lang;
    $("dst-lang").value=(lang==="ce")?"fr":"ce";
    document.querySelector('#tabs button[data-tab="trad"]').click();
    doTranslate();
  });
})();


/* ---------- langue de l'interface ---------- */
let CURLANG="fr";
const I18N={
 fr:{trad:"Traducteur",dico:"Dictionnaire",phrases:"Expressions",nombres:"Nombres",gram:"Grammaire","import":"Importer",apropos:"À propos",
  btnTrad:"Traduire",mt:"Traduction en ligne (Google) pour les phrases",
  phTrad:"Mot ou phrase…",phDico:"Chercher un mot (fr, ce, ru, en)… ex : loup, борз",
  phNum:"Entrez un nombre (0–999 999)",impTrad:"Traduire ce texte",sub:"Noxchiyn Mott · traducteur tchétchène",
  lnFr:"Français",lnCe:"Tchétchène (нохчийн)",lnRu:"Russe",lnEn:"Anglais",
  docLang:"Langue du document :",ocrForce:"forcer l'OCR (document scanné)",dropTxt:"Glissez un fichier ici",
  impHint:"Importez un PDF, Word (.docx), une image (PNG, JPG…) ou un .txt : le texte est extrait (OCR pour les scans) puis traduit. Une photo nette et cadrée donne le meilleur OCR.",
  phrasesHint:"Expressions attestées dans les manuels. Le tchétchène distingue l'interlocuteur homme (ву) et femme (ю).",
  numHint:"Le tchétchène compte en base 20 : 30 = « vingt et dix », 40 = « deux-vingts »…",
  space:"espace",cardExpr:"Expressions",cardDict:"Dictionnaire",cardWbw:"Mot à mot",
  cardNear:"Expressions proches du sens",viaRu:"via le russe",ruSame:"Identique au mot russe : probablement un emprunt, pas un mot d'origine tchétchène.",ruSwap:"Mot tchétchène mis à la place du mot russe :",cGen:"« de… »",cDat:"« à, pour… »",cErg:"celui qui fait l'action",cAll:"« vers, chez… »",cIns:"« avec… »",cMat:"« au sujet de… »",cCmp:"« plus que… »",cLoc:"« dans… »",cPl:"pluriel",nOf:"nom",nCard:"Formes du nom",vPres:"présent",vPast:"passé",vGer:"en train de",vFut:"futur",vForm:"autre forme",vOf:"verbe",vCard:"Formes du verbe",pluOf:"pluriel de",femForm:"Pour une femme :",grandSize:"« grand » de taille :",grandAge:"« grand » = âgé, aîné :",ruSameList:"Mots identiques au russe :",suggBtn:"Suggérer une amélioration",suggAsk:"Votre suggestion :",suggPh:"Proposez une meilleure traduction, un autre sens de ce mot, ou dites-nous si ce mot vient du russe et quel est le vrai mot tchétchène…",suggOk:"Merci ! Votre suggestion a été envoyée.",suggEmpty:"Écrivez d'abord votre suggestion.",projTitle:"Un projet pour notre langue",projText:"Ce traducteur est à but non lucratif. Il a été créé pour préserver notre langue et notre patrimoine. Il peut contenir des erreurs, et nous comptons sur vous pour nous les signaler : après chaque traduction, cliquez sur « Suggérer une amélioration » ou « Mauvaise traduction » pour nous envoyer vos remarques. Баркалла !",tUiLang:"Langue de l'interface",tTheme:"Thème clair / sombre",tSwap:"Inverser",tCursive:"Écriture manuscrite",tHist:"Historique",tKbdFull:"Ouvrir le clavier cyrillique complet",tCaps:"Majuscules",tBksp:"Effacer",phImp:"Le texte extrait apparaîtra ici…",phMail:"nom@exemple.com",errNet:"{x} inaccessible (internet requis)",errDoc:"Ancien format .doc non pris en charge : enregistrez le fichier en .docx",errFmt:"Format non pris en charge : ",ocrLim20:"[OCR limité aux 20 premières pages]",moreDetails:"Plus de détails",autoSense:"traduit du russe avec Google Translate",latRead:"Lu en tchétchène :",cardMT:"Traduit avec Google Translate",
  mtQuery:"Interrogation de Google Translate (directe + pivot russe)…",
  mtWarn:"⚠ Qualité limitée pour le tchétchène — vérifiez les mots importants avec le dictionnaire.",
  mtRaw:"Version brute de Google",mtOther:"Autre version",mtSubs:"✔ Mots russes laissés par Google, remplacés : ",
  mtLong:"Texte long : seuls les 1 800 premiers caractères ont été traduits.",
  mtOffline:"Service en ligne inaccessible (hors ligne ou accès bloqué).",mtOpen:"Ouvrir dans Google Translate ↗",
  mtDirect:"directe",mtPivot:"pivot russe",
  badgeMT:"MT en ligne",badgeAI:"IA",variants:"Autres possibilités",reportBtn:"Mauvaise traduction",reportAsk:"Votre remarque, ou la bonne traduction :",reportOk:"Merci ! Votre signalement a été envoyé.",reportErr:"Envoi impossible pour le moment. Réessayez plus tard.",reportSending:"Envoi…",reportMail:"Votre e-mail (facultatif — seulement si vous acceptez que je vous recontacte)",reportMailBad:"Adresse e-mail invalide.",reportSend:"Envoyer",reportCancel:"Annuler",badgeManual:"Manuel",badgeDict:"dictionnaire",badgeWord:"MT mot isolé",
  noRes:"Aucun résultat dans le dictionnaire. Essayez la traduction en ligne ou une autre orthographe (ӏ / 1, аь…).",
  noRes2:"Aucun résultat.",variantOf:"variante de",
  impReading:"Lecture de",impPrep:"Préparation de l'image…",
  impDone:"Texte extrait ({n} caractères). Relisez, corrigez si besoin, puis traduisez.",
  impNone:"Aucun texte détecté. S'il s'agit d'un scan, cochez « forcer l'OCR ».",err:"Erreur : ",ocrModel:"Téléchargement du modèle OCR…",
  "cat:Directions":"Directions","cat:À l'hôtel":"À l'hôtel","cat:À table":"À table","cat:Couleurs":"Couleurs","cat:Jours et temps":"Jours et temps","cat:Loisirs":"Loisirs","cat:Faire connaissance":"Faire connaissance","cat:Famille":"Famille","cat:Santé":"Santé","cat:Achats":"Achats","cat:Urgence":"Urgence","cat:Météo et heure":"Météo et heure","cat:Salutations":"Salutations","cat:Vœux et bénédictions":"Vœux et bénédictions","cat:Hospitalité":"Hospitalité","cat:Événements de la vie":"Événements de la vie","cat:Religion et fêtes":"Religion et fêtes","cat:Respect des aînés":"Respect des aînés","cat:Voyage":"Voyage",phrQ:"Décrivez la situation… ex : quelqu\u2019un a acheté un nouvel habit",phrFound:"Expressions pour cette situation","cat:Politesse":"Politesse","cat:Base":"Base","cat:Conversation":"Conversation","cat:Langue":"Langue","cat:Sentiments":"Sentiments",
  numRule:"Nombre composé automatiquement selon la règle du comptage par vingt.",numN:"Nombre",numCE:"Tchétchène",numTL:"Translit.",numST:"Structure",
  install:"Installer",copy:"Copier",copied:"Copié !",adapted1p:"adapté à la 1re personne (« je ») — ву pour un homme, ю pour une femme",badgeRule:"règle",histT:"Historique",histEmpty:"Aucun historique pour l\u2019instant.",histClear:"Effacer",ocrLow:"confiance faible : une photo droite, nette et bien éclairée d\u2019un texte imprimé donnera un bien meilleur résultat.",
  lblHand:"écriture manuscrite",advOpts:"Options",visNoKey:"L\u2019écriture manuscrite nécessite une clé Google Vision (gratuite, 1\u00a0000 images/mois). Créez-la sur console.cloud.google.com (API Vision \u2192 Identifiants \u2192 Clé API), puis collez-la ci-dessus : elle reste sur cet appareil.",
  fixedN:"{n} mot(s) corrigé(s) via le dictionnaire",langDet:"langue détectée",ocrAdv:"transcription améliorée (OCR avancé)",ocrLimit:"Limite atteinte.",ocrRetry:"Transcription incorrecte ? OCR avancé",ocrRetryHint:"Pour l\u2019écriture manuscrite ou les scans difficiles. {n} essai(s) restant(s) pour cette session.",ocrAdvRun:"OCR avancé en cours…",installHow:"Pour installer l\u2019application :\niPhone/iPad : Safari \u2192 bouton Partager \u2192 \u00ab Sur l\u2019\u00e9cran d\u2019accueil \u00bb.\nAndroid/PC : menu du navigateur \u2192 \u00ab Installer l\u2019application \u00bb.",
  aboutHtml:`<h2>Нохчийн мотт — Noxchiyn Mott</h2>
   <p>Ceci est un traducteur pour la langue tchétchène. Il a été créé à l'aide de l'intelligence artificielle, en se basant sur de nombreux documents et dictionnaires libres et open source trouvés en ligne.</p>
   <p>Les ressources restant limitées, la traduction peut parfois être imparfaite et des erreurs peuvent se glisser. <b>Nous avons besoin de votre aide pour l'améliorer.</b></p>
   <p>Chaque fois que vous rencontrez une mauvaise traduction, cliquez sur le bouton « Mauvaise traduction » affiché sous le résultat : cela nous envoie un petit rapport, et nous pourrons corriger.</p>
   <p>Et si vous avez des textes — livres, romans, résumés, poésies, chansons, ou tout autre document (PDF ou autre) — <a href="mailto:{MAIL}?subject=Noxchiyn%20Mott">envoyez-les-nous</a>. Nous pourrons ainsi enrichir l'outil. Ensemble, perfectionnons et préservons la langue tchétchène.</p>
   <p class="hint">Sources : Wiktionnaires (kaikki.org), dictionnaire Matsiev et corpus ouverts (arXiv:2507.12672), ressources pédagogiques. Dictionnaire disponible hors ligne · installable sur téléphone.</p>`},
 ru:{trad:"Переводчик",dico:"Словарь",phrases:"Выражения",nombres:"Числа",gram:"Грамматика","import":"Импорт",apropos:"О программе",
  btnTrad:"Перевести",mt:"Онлайн-перевод (Google) для фраз",
  phTrad:"Слово или фраза…",phDico:"Поиск слова (fr, ce, ru, en)… напр. волк, борз",
  phNum:"Введите число (0–999 999)",impTrad:"Перевести этот текст",sub:"Noxchiyn Mott · чеченский переводчик",
  lnFr:"Французский",lnCe:"Чеченский (нохчийн)",lnRu:"Русский",lnEn:"Английский",
  docLang:"Язык документа:",ocrForce:"принудительный OCR (скан)",dropTxt:"Перетащите файл сюда",
  impHint:"Импортируйте PDF, Word (.docx), изображение (PNG, JPG…) или .txt: текст извлекается (OCR для сканов) и переводится. Чёткое фото даёт лучший OCR.",
  phrasesHint:"Выражения из учебников. Чеченский различает собеседника-мужчину (ву) и женщину (ю).",
  numHint:"Чеченский счёт — двадцатеричный: 30 = «двадцать и десять», 40 = «два-двадцать»…",
  space:"пробел",cardExpr:"Выражения",cardDict:"Словарь",cardWbw:"Пословно",
  cardNear:"Близкие по смыслу выражения",viaRu:"через русский",ruSame:"Совпадает с русским словом: вероятно, заимствование, а не исконно чеченское слово.",ruSwap:"Чеченское слово вместо русского:",cGen:"родительный",cDat:"дательный",cErg:"эргативный",cAll:"местный (куда)",cIns:"творительный",cMat:"вещественный",cCmp:"сравнительный",cLoc:"местный (где)",cPl:"мн. число",nOf:"сущ.",nCard:"Формы существительного",vPres:"настоящее",vPast:"прошедшее",vGer:"деепричастие",vFut:"будущее",vForm:"другая форма",vOf:"глагол",vCard:"Формы глагола",pluOf:"мн. число от",femForm:"Для женщины:",grandSize:"«grand» = высокий ростом:",grandAge:"«grand» = старший, взрослый:",ruSameList:"Слова, совпадающие с русскими:",suggBtn:"Предложить улучшение",suggAsk:"Ваше предложение:",suggPh:"Предложите лучший перевод, другое значение этого слова или напишите, если слово пришло из русского и каково настоящее чеченское слово…",suggOk:"Спасибо! Ваше предложение отправлено.",suggEmpty:"Сначала напишите ваше предложение.",projTitle:"Проект ради нашего языка",projText:"Этот переводчик — некоммерческий проект. Он создан, чтобы сохранить наш язык и наше наследие. В нём могут быть ошибки, и мы рассчитываем на вашу помощь: после каждого перевода нажмите «Предложить улучшение» или «Плохой перевод» и отправьте нам своё замечание. Баркалла!",tUiLang:"Язык интерфейса",tTheme:"Светлая / тёмная тема",tSwap:"Поменять местами",tCursive:"Рукописный ввод",tHist:"История",tKbdFull:"Открыть полную кириллическую клавиатуру",tCaps:"Заглавные буквы",tBksp:"Стереть",phImp:"Здесь появится извлечённый текст…",phMail:"имя@пример.ru",errNet:"{x} недоступен (нужен интернет)",errDoc:"Старый формат .doc не поддерживается: сохраните файл в .docx",errFmt:"Формат не поддерживается: ",ocrLim20:"[OCR ограничен первыми 20 страницами]",moreDetails:"Подробнее",autoSense:"переведено с русского с помощью Google Translate",latRead:"Прочитано по-чеченски:",cardMT:"Переведено с помощью Google Translate",
  mtQuery:"Запрос к Google Translate (прямой + через русский)…",
  mtWarn:"⚠ Качество перевода для чеченского ограничено — проверяйте важные слова по словарю.",
  mtRaw:"Исходный вариант Google",mtOther:"Другой вариант",mtSubs:"✔ Оставленные Google русские слова заменены: ",
  mtLong:"Длинный текст: переведены только первые 1 800 знаков.",
  mtOffline:"Онлайн-сервис недоступен (нет сети или доступ заблокирован).",mtOpen:"Открыть в Google Translate ↗",
  mtDirect:"прямой",mtPivot:"через русский",
  badgeMT:"онлайн-МП",badgeAI:"ИИ",variants:"Другие варианты",reportBtn:"Плохой перевод",reportAsk:"Ваше замечание или правильный перевод:",reportOk:"Спасибо! Ваше сообщение отправлено.",reportErr:"Не удалось отправить. Попробуйте позже.",reportSending:"Отправка…",reportMail:"Ваш e-mail (необязательно — только если вы согласны, чтобы я с вами связался)",reportMailBad:"Неверный адрес e-mail.",reportSend:"Отправить",reportCancel:"Отмена",badgeManual:"Учебник",badgeDict:"словарь",badgeWord:"МП (слово)",
  noRes:"В словаре ничего не найдено. Попробуйте онлайн-перевод или другое написание (ӏ / 1, аь…).",
  noRes2:"Ничего не найдено.",variantOf:"вариант слова",
  impReading:"Чтение",impPrep:"Подготовка изображения…",
  impDone:"Текст извлечён ({n} знаков). Проверьте и переводите.",
  impNone:"Текст не обнаружен. Если это скан, включите «принудительный OCR».",err:"Ошибка: ",ocrModel:"Загрузка модели OCR…",
  "cat:Directions":"Направления","cat:À l'hôtel":"В гостинице","cat:À table":"За столом","cat:Couleurs":"Цвета","cat:Jours et temps":"Дни и время","cat:Loisirs":"Досуг","cat:Faire connaissance":"Знакомство","cat:Famille":"Семья","cat:Santé":"Здоровье","cat:Achats":"Покупки","cat:Urgence":"Срочные случаи","cat:Météo et heure":"Погода и время","cat:Salutations":"Приветствия","cat:Vœux et bénédictions":"Пожелания и благословения","cat:Hospitalité":"Гостеприимство","cat:Événements de la vie":"События жизни","cat:Religion et fêtes":"Религия и праздники","cat:Respect des aînés":"Уважение к старшим","cat:Voyage":"Дорога",phrQ:"Опишите ситуацию… напр.: человек купил обновку",phrFound:"Выражения для этой ситуации","cat:Politesse":"Вежливость","cat:Base":"Основное","cat:Conversation":"Разговор","cat:Langue":"Язык","cat:Sentiments":"Чувства",
  numRule:"Число составлено автоматически по правилу счёта двадцатками.",numN:"Число",numCE:"Чеченский",numTL:"Транслит.",numST:"Структура",
  install:"Установить",copy:"Копировать",copied:"Скопировано!",adapted1p:"адаптировано к 1-му лицу («я») — ву для мужчины, ю для женщины",badgeRule:"правило",histT:"История",histEmpty:"История пока пуста.",histClear:"Очистить",ocrLow:"низкая уверенность: прямое, чёткое и хорошо освещённое фото печатного текста даст куда лучший результат.",
  lblHand:"рукописный текст",advOpts:"Параметры",visNoKey:"Для рукописного текста нужен ключ Google Vision (бесплатно, 1\u00a0000 изображений/мес). Создайте его на console.cloud.google.com и вставьте выше: он хранится на этом устройстве.",
  fixedN:"{n} слов(а) исправлено по словарю",langDet:"обнаружен язык",ocrAdv:"распознавание улучшено (продвинутый OCR)",ocrLimit:"Лимит достигнут.",ocrRetry:"Плохо распознано? Продвинутый OCR",ocrRetryHint:"Для рукописного текста и сложных сканов. Осталось {n} попыт(ок) в этой сессии.",ocrAdvRun:"Продвинутый OCR…",installHow:"Установка приложения:\niPhone/iPad: Safari \u2192 Поделиться \u2192 \u00abНа экран \u00abДомой\u00bb\u00bb.\nAndroid/ПК: меню браузера \u2192 \u00abУстановить приложение\u00bb.",
  aboutHtml:`<h2>Нохчийн мотт — Noxchiyn Mott</h2>
   <p>Это переводчик чеченского языка. Он создан с помощью искусственного интеллекта на основе множества свободных и открытых документов и словарей, найденных в интернете.</p>
   <p>Ресурсов пока мало, поэтому перевод иногда бывает неточным и возможны ошибки. <b>Нам нужна ваша помощь, чтобы его улучшить.</b></p>
   <p>Каждый раз, когда вы видите плохой перевод, нажмите кнопку «Плохой перевод» под результатом — нам придёт небольшой отчёт, и мы сможем исправить.</p>
   <p>Если у вас есть тексты — книги, романы, пересказы, стихи, песни или любой документ (PDF и т. п.) — <a href="mailto:{MAIL}?subject=Noxchiyn%20Mott">пришлите их нам</a>. Так мы сможем развивать инструмент. Вместе сохраним и усовершенствуем чеченский язык.</p>
   <p class="hint">Источники: Викисловари (kaikki.org), словарь Мациева и открытые корпуса (arXiv:2507.12672), учебные ресурсы. Словарь доступен офлайн.</p>`},
 en:{trad:"Translator",dico:"Dictionary",phrases:"Phrases",nombres:"Numbers",gram:"Grammar","import":"Import",apropos:"About",
  btnTrad:"Translate",mt:"Online translation (Google) for sentences",
  phTrad:"Word or sentence…",phDico:"Search a word (fr, ce, ru, en)… e.g. wolf, борз",
  phNum:"Enter a number (0–999,999)",impTrad:"Translate this text",sub:"Noxchiyn Mott · Chechen translator",
  lnFr:"French",lnCe:"Chechen (нохчийн)",lnRu:"Russian",lnEn:"English",
  docLang:"Document language:",ocrForce:"force OCR (scanned)",dropTxt:"Drop a file here",
  impHint:"Import a PDF, Word (.docx), image (PNG, JPG…) or .txt: the text is extracted (OCR for scans) and translated. A sharp, well-framed photo gives the best OCR.",
  phrasesHint:"Phrases attested in textbooks. Chechen distinguishes a male (ву) and a female (ю) addressee.",
  numHint:"Chechen counts in base 20: 30 = “twenty and ten”, 40 = “two-twenties”…",
  space:"space",cardExpr:"Phrases",cardDict:"Dictionary",cardWbw:"Word by word",
  cardNear:"Expressions close in meaning",viaRu:"via Russian",ruSame:"Identical to the Russian word: probably a loanword, not a word of Chechen origin.",ruSwap:"Chechen word used instead of the Russian one:",cGen:"“of…”",cDat:"“to, for…”",cErg:"the one who acts",cAll:"“towards…”",cIns:"“with…”",cMat:"“about…”",cCmp:"“more than…”",cLoc:"“in, at…”",cPl:"plural",nOf:"noun",nCard:"Noun forms",vPres:"present",vPast:"past",vGer:"while doing",vFut:"future",vForm:"other form",vOf:"verb",vCard:"Verb forms",pluOf:"plural of",femForm:"For a woman:",grandSize:"“grand” = tall:",grandAge:"“grand” = older, grown-up:",ruSameList:"Words identical to Russian:",suggBtn:"Suggest an improvement",suggAsk:"Your suggestion:",suggPh:"Suggest a better translation, another meaning of this word, or tell us if this word comes from Russian and what the real Chechen word is…",suggOk:"Thank you! Your suggestion was sent.",suggEmpty:"Please write your suggestion first.",projTitle:"A project for our language",projText:"This translator is a non-profit project. It was created to preserve our language and our heritage. It may contain mistakes, and we count on you to report them: after each translation, click “Suggest an improvement” or “Bad translation” to send us your remarks. Баркалла!",tUiLang:"Interface language",tTheme:"Light / dark theme",tSwap:"Swap",tCursive:"Handwriting",tHist:"History",tKbdFull:"Open the full Cyrillic keyboard",tCaps:"Capital letters",tBksp:"Delete",phImp:"The extracted text will appear here…",phMail:"name@example.com",errNet:"{x} unavailable (internet required)",errDoc:"Old .doc format not supported: save the file as .docx",errFmt:"Unsupported format: ",ocrLim20:"[OCR limited to the first 20 pages]",moreDetails:"More details",autoSense:"translated from Russian with Google Translate",latRead:"Read as Chechen:",cardMT:"Translated with Google Translate",
  mtQuery:"Querying Google Translate (direct + Russian pivot)…",
  mtWarn:"⚠ Limited quality for Chechen — check important words in the dictionary.",
  mtRaw:"Google's raw version",mtOther:"Other version",mtSubs:"✔ Russian words left by Google, replaced: ",
  mtLong:"Long text: only the first 1,800 characters were translated.",
  mtOffline:"Online service unreachable (offline or blocked).",mtOpen:"Open in Google Translate ↗",
  mtDirect:"direct",mtPivot:"Russian pivot",
  badgeMT:"online MT",badgeAI:"AI",variants:"Other options",reportBtn:"Bad translation",reportAsk:"Your remark, or the correct translation:",reportOk:"Thanks! Your report was sent.",reportErr:"Could not send right now. Please try again later.",reportSending:"Sending…",reportMail:"Your e-mail (optional — only if you agree that I may contact you)",reportMailBad:"Invalid e-mail address.",reportSend:"Send",reportCancel:"Cancel",badgeManual:"Textbook",badgeDict:"dictionary",badgeWord:"MT (word)",
  noRes:"No dictionary result. Try online translation or another spelling (ӏ / 1, аь…).",
  noRes2:"No results.",variantOf:"variant of",
  impReading:"Reading",impPrep:"Preparing image…",
  impDone:"Text extracted ({n} chars). Review, then translate.",
  impNone:"No text detected. If it is a scan, enable “force OCR”.",err:"Error: ",ocrModel:"Downloading OCR model…",
  "cat:Directions":"Directions","cat:À l'hôtel":"At the hotel","cat:À table":"At the table","cat:Couleurs":"Colours","cat:Jours et temps":"Days & time","cat:Loisirs":"Leisure","cat:Faire connaissance":"Meeting people","cat:Famille":"Family","cat:Santé":"Health","cat:Achats":"Shopping","cat:Urgence":"Emergency","cat:Météo et heure":"Weather & time","cat:Salutations":"Greetings","cat:Vœux et bénédictions":"Wishes & blessings","cat:Hospitalité":"Hospitality","cat:Événements de la vie":"Life events","cat:Religion et fêtes":"Religion & holidays","cat:Respect des aînés":"Respect for elders","cat:Voyage":"Travel",phrQ:"Describe the situation… e.g. someone bought new clothes",phrFound:"Phrases for this situation","cat:Politesse":"Politeness","cat:Base":"Basics","cat:Conversation":"Conversation","cat:Langue":"Language","cat:Sentiments":"Feelings",
  numRule:"Number built automatically with the counting-by-twenties rule.",numN:"Number",numCE:"Chechen",numTL:"Translit.",numST:"Structure",
  install:"Install",copy:"Copy",copied:"Copied!",adapted1p:"adapted to 1st person (\u201cI\u201d) \u2014 ву for a man, ю for a woman",badgeRule:"rule",histT:"History",histEmpty:"No history yet.",histClear:"Clear",ocrLow:"low confidence: a straight, sharp, well-lit photo of printed text will work much better.",
  lblHand:"handwriting",advOpts:"Options",visNoKey:"Handwriting needs a Google Vision key (free, 1,000 images/month). Create it at console.cloud.google.com and paste it above: it stays on this device.",
  fixedN:"{n} word(s) corrected via the dictionary",langDet:"detected language",ocrAdv:"transcription improved (advanced OCR)",ocrLimit:"Limit reached.",ocrRetry:"Bad transcription? Advanced OCR",ocrRetryHint:"For handwriting or difficult scans. {n} attempt(s) left this session.",ocrAdvRun:"Advanced OCR…",installHow:"To install the app:\niPhone/iPad: Safari \u2192 Share \u2192 \u201cAdd to Home Screen\u201d.\nAndroid/PC: browser menu \u2192 \u201cInstall app\u201d.",
  aboutHtml:`<h2>Нохчийн мотт — Noxchiyn Mott</h2>
   <p>This is a translator for the Chechen language. It was built with the help of artificial intelligence, based on many free and open-source documents and dictionaries found online.</p>
   <p>Resources are still limited, so translations can sometimes be imperfect and mistakes may slip in. <b>We need your help to improve it.</b></p>
   <p>Whenever you see a bad translation, click the "Bad translation" button below the result: it sends us a short report so we can fix it.</p>
   <p>And if you have any texts — books, novels, summaries, poems, songs, or any document (PDF or other) — <a href="mailto:{MAIL}?subject=Noxchiyn%20Mott">send them to us</a>. Together, let's improve and preserve the Chechen language.</p>
   <p class="hint">Sources: Wiktionaries (kaikki.org), Matsiev dictionary and open corpora (arXiv:2507.12672), learning resources. Dictionary available offline.</p>`},
 ce:{trad:"Гочдар",dico:"Дошам",phrases:"Аларш",nombres:"Терахьдешнаш",gram:"Грамматика","import":"Импорт",apropos:"Лаьцна",
  btnTrad:"Гочде",mt:"Онлайн-гочдар (Google)",
  phTrad:"Дош я предложени…",phDico:"Дош лаха… (масала : борз)",
  phNum:"Терахь язде (0–999 999)",impTrad:"ХӀара йоза гочде",sub:"Нохчийн мотт · нохчийн гочдархо",
  lnFr:"Французийн",lnCe:"Нохчийн",lnRu:"Оьрсийн",lnEn:"Ингалсан",
  docLang:"Документан мотт:",cardDict:"Дошам",cardExpr:"Аларш",badgeDict:"дошам",
  "cat:Directions":"АгӀонаш","cat:À l'hôtel":"ХьешацӀа","cat:À table":"Кхача","cat:Couleurs":"Беснаш","cat:Jours et temps":"Денош а, хан а","cat:Loisirs":"Синкъерам","cat:Faire connaissance":"Вовшахкхетар","cat:Famille":"Доьзал","cat:Santé":"Могашалла","cat:Achats":"Эцар","cat:Urgence":"ГӀо","cat:Météo et heure":"Хенан хӀоттам","cat:Salutations":"Маршалла","cat:Hospitalité":"Хьошалла","cat:Voyage":"Некъ","cat:Langue":"Мотт",numCE:"Нохчийн",numN:"Терахь",
  // textes tchétchènes fournis par l'auteur du site : ne pas modifier
  suggBtn:"Тадар ала",reportBtn:"Вон перевод",projTitle:"Вайн мотт ларба болх",projText:"ХӀара гочдархо коммерцин йоцу проект ю. Вайн мотт а, вайн тӀаьхье а ларъярхьама кхоьллина ю хьара. Цу тӀехь гӀалаташ хила тарло, ткъа тхо шун гӀоьнна тӀетевжина ду: шайн гӏалат гуч даьлча а, «тадар ала» я «вон перевод» тӀе а таӀийна, хьайн комментарий дӀакхачае тхуна. Баркалла!"}
};
function T(k){
  const l=I18N[CURLANG]||{};
  if(l[k]!==undefined) return l[k];
  if(CURLANG==="ce"&&I18N.ru[k]!==undefined) return I18N.ru[k];
  return I18N.fr[k]!==undefined?I18N.fr[k]:k;
}
function applyLang(l){
  CURLANG=l;
  document.documentElement.lang=(l==="ce"?"ce":l);
  document.querySelectorAll("#tabs button[data-tab]").forEach(b=>{b.textContent=T(b.dataset.tab);});
  $("btn-trad").textContent=T("btnTrad");
  const set=(id,k)=>{const el=$(id);if(el)el.textContent=T(k);};
set("sub-title","sub");set("lbl-imp-lang","docLang");set("lbl-ocr","ocrForce");
  set("drop-text","dropTxt");set("imp-hint","impHint");set("phrases-hint","phrasesHint");set("num-hint","numHint");
  $("trad-in").placeholder=T("phTrad");
  $("dico-q").placeholder=T("phDico");
  $("num-in").placeholder=T("phNum");
  const pq=$("phr-q"); if(pq) pq.placeholder=T("phrQ");
  const it=$("imp-trad"); if(it) it.textContent=T("impTrad");
  const ins=$("lbl-install"); if(ins) ins.textContent=T("install");
  // noms des langues dans les sélecteurs
  const LN={fr:T("lnFr"),ce:T("lnCe"),ru:T("lnRu"),en:T("lnEn")};
  const petit=window.matchMedia&&window.matchMedia("(max-width:600px)").matches;   // téléphone : nom court
  ["src-lang","dst-lang","imp-lang"].forEach(id=>{
    const sel=$(id); if(!sel||!sel.options) return;
    for(const o of sel.options){ if(LN[o.value]) o.textContent=petit?LN[o.value].replace(/ *\(.*\)/,""):LN[o.value]; }
  });
  document.querySelectorAll(".kbd-space").forEach(b=>{b.textContent=T("space");});
  if(typeof renderPhrases==="function") renderPhrases();
  if(typeof renderNumTable==="function") renderNumTable();
  if(typeof renderGram==="function") renderGram();
  const ab=$("about-out"); if(ab) ab.innerHTML=T("aboutHtml").replace(/{MAIL}/g,(window.NM_REPORT_EMAIL||""));
  set("proj-title","projTitle"); set("proj-text","projText");
  // infobulles et textes d'aide
  const tt=(sel,k)=>document.querySelectorAll(sel).forEach(e=>{e.title=T(k);});
  tt("#ui-lang","tUiLang"); tt("#btn-theme","tTheme"); tt("#swap","tSwap"); tt("#btn-cursive","tCursive");
  tt("#btn-hist-t,#btn-hist-d","tHist"); tt(".kbd-toggle","tKbdFull"); tt("[data-a=shift]","tCaps"); tt("[data-a=bksp]","tBksp");
  const imt=$("imp-text"); if(imt) imt.placeholder=T("phImp");
  // résultats déjà affichés : on les refait dans la nouvelle langue
  const to=$("trad-out");
  if(to&&to.children.length&&$("trad-in").value.trim()&&typeof doTranslate==="function") doTranslate();
  for(const id of ["dico-q","phr-q","num-in"]){ const e=$(id); if(e&&e.value.trim()) e.dispatchEvent(new Event("input")); }
}
(function(){
  const sel=$("ui-lang"); if(!sel) return;
  let l=null; try{l=localStorage.getItem("nm_uilang");}catch(e){}
  if(!l){ // premier passage : détecter la langue de l'appareil
    const prefs=(navigator.languages&&navigator.languages.length?navigator.languages:[navigator.language||"fr"])
      .map(x=>String(x).toLowerCase().slice(0,2));
    l=prefs.find(c=>["ce","fr","ru","en"].includes(c))||"en";
  }
  sel.value=l;
  sel.addEventListener("change",()=>{ applyLang(sel.value);
    try{localStorage.setItem("nm_uilang",sel.value);}catch(e){} });
  // applyLang est appelé en fin de script, une fois tout défini
  window.addEventListener("DOMContentLoaded",()=>applyLang(sel.value));
  setTimeout(()=>applyLang(sel.value),0);
})();

/* ---------- historique des traductions / recherches ---------- */
function histGet(k){try{return JSON.parse(localStorage.getItem(k)||"[]");}catch(e){return [];}}
function histAdd(k,it){try{
  let h=histGet(k).filter(x=>!(x.q===it.q&&x.s===it.s&&x.d===it.d));
  h.unshift(it); if(h.length>40) h.length=40;
  localStorage.setItem(k,JSON.stringify(h));
}catch(e){}}
function histRender(key,panel,onPick){
  const h=histGet(key);
  panel.innerHTML=`<div class="card"><div class="hist-head"><h2>${T("histT")}</h2>
    <button class="copy-btn hist-clear">${ic("trash")}${T("histClear")}</button></div>`+
    (h.length?h.map((x,i)=>`<div class="hist-item" data-i="${i}"><span class="hq">${esc(x.q)}</span>${x.s?`<span class="lat">${esc(x.s)}→${esc(x.d)}</span>`:""}</div>`).join("")
             :`<div class="empty">${T("histEmpty")}</div>`)+`</div>`;
  panel.querySelector(".hist-clear").addEventListener("click",()=>{ 
    try{localStorage.removeItem(key);}catch(e){} histRender(key,panel,onPick); });
  panel.querySelectorAll(".hist-item").forEach(el=>el.addEventListener("click",()=>{ 
    panel.hidden=true; onPick(h[+el.dataset.i]); }));
}
function histWire(btnId,panelId,key,onPick){
  const b=$(btnId), p=$(panelId); if(!b||!p) return;
  b.addEventListener("click",()=>{ if(p.hidden){histRender(key,p,onPick);p.hidden=false;} else p.hidden=true; });
}
histWire("btn-hist-t","hist-t","nm_h_trad",it=>{
  $("trad-in").value=it.q;
  if(it.s)$("src-lang").value=it.s; if(it.d)$("dst-lang").value=it.d;
  doTranslate();
});
histWire("btn-hist-d","hist-d","nm_h_dico",it=>{
  const q=$("dico-q"); q.value=it.q; q.dispatchEvent(new Event("input"));
});

/* ---------- affichage manuscrit (cursive attachée) ---------- */
(function(){
  const b=$("btn-cursive"); if(!b)return;
  let on=false; try{on=localStorage.getItem("nm_cursive")==="1";}catch(e){}
  function set(v){on=v;document.body.classList.toggle("cursive",v);b.classList.toggle("on",v);
    try{localStorage.setItem("nm_cursive",v?"1":"0");}catch(e){}}
  set(on);
  b.addEventListener("click",()=>set(!on));
})();

/* ---------- thème sombre ---------- */
(function(){
  const b=$("btn-theme"); if(!b) return;
  let dark=false;
  try{
    const s=localStorage.getItem("nm_theme");
    dark = s ? s==="dark" : (window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);
  }catch(e){}
  function set(v){ dark=v;
    document.body.classList.toggle("dark",v);
    b.innerHTML=ic(v?"sun":"moon");
    // opt-out du "mode sombre forcé" des navigateurs mobiles :
    // clair = only light (interdit l'assombrissement auto), sombre = dark
    document.documentElement.style.colorScheme=v?"dark":"only light";
    const cs=document.querySelector('meta[name="color-scheme"]');
    if(cs) cs.setAttribute("content",v?"dark":"only light");
    const tc=document.querySelector('meta[name="theme-color"]');
    if(tc) tc.setAttribute("content",v?"#0c2f1d":"#0f5c33");
    try{localStorage.setItem("nm_theme",v?"dark":"light");}catch(e){}
  }
  set(dark);
  b.addEventListener("click",()=>set(!dark));
})();

/* ---------- installation (bouton « Installer ») ---------- */
(function(){
  const b=$("btn-install"); if(!b) return;
  const standalone=window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches;
  if(standalone) return; // déjà installée : pas de bouton
  b.style.display=""; // toujours visible dans un navigateur
  let deferred=null;
  window.addEventListener("beforeinstallprompt",e=>{
    e.preventDefault(); deferred=e;
  });
  b.addEventListener("click",async()=>{
    if(deferred){ deferred.prompt(); try{await deferred.userChoice;}catch(e){} deferred=null; b.style.display="none"; }
    else alert(T("installHow"));
  });
  window.addEventListener("appinstalled",()=>{b.style.display="none";});
})();

/* ---------- indicateur de défilement des onglets (mobile) ---------- */
(function(){
  const nav=document.getElementById("tabs"), wrap=nav&&nav.parentElement;
  if(!nav||!wrap||!wrap.classList.contains("tabs-wrap")) return;
  function upd(){
    const end=nav.scrollLeft+nav.clientWidth>=nav.scrollWidth-8;
    const scrollable=nav.scrollWidth>nav.clientWidth+8;
    wrap.classList.toggle("at-end",end||!scrollable);
  }
  nav.addEventListener("scroll",upd,{passive:true});
  window.addEventListener("resize",upd);
  setTimeout(upd,0); setTimeout(upd,600);
})();

/* ---------- version visible (diagnostic cache) ---------- */
(function(){const v=document.getElementById("ver"),s=document.querySelector('script[src*="app.js"]');
  const m=s&&s.getAttribute("src").match(/v=(\d+)/); if(v&&m) v.textContent="· v"+m[1];})();

/* ---------- PWA ---------- */
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  navigator.serviceWorker.register("sw.js").catch(()=>{});
}
