/* Décor des saisons : change tout seul, chaque année, d'après la date de l'appareil.
   Hiver : décembre à février. Printemps : mars à mai. Été : juin à août. Automne : septembre à novembre.
   Pour voir une saison à l'avance : ajouter ?saison=printemps (ete, automne, hiver) à l'adresse du site.
   Pour enlever le décor : retirer la ligne « saisons.js » de index.html et de sw.js. */
(function(){
  const header=document.querySelector("header"), logo=document.querySelector(".logo");
  if(!header||!logo) return;
  const NOMS=["hiver","printemps","ete","automne"];
  const voulu=new URLSearchParams(location.search).get("saison");
  const saison=NOMS.includes(voulu)?voulu:NOMS[Math.floor((new Date().getMonth()+1)%12/3)];

  /* ---------- petits dessins ---------- */
  const svg=(w,h,p,etire)=>`url('data:image/svg+xml;utf8,${(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"${etire?' preserveAspectRatio="none"':""}>${p}</svg>`).replace(/#/g,"%23")}')`;
  const pile=(d,fill,edge)=>`<path d="${d}Z" fill="${fill}"/><path d="${d}" fill="none" stroke="${edge}" stroke-width="1.2" stroke-linecap="round"/>`;
  const collines=(a,b,da,db)=>svg(1200,70,`<path d="${da||"M0 40C150 12 300 14 450 34S760 58 900 34S1100 18 1200 40V70H0Z"}" fill="${a}"/><path d="${db||"M0 56C180 38 330 62 520 52S820 30 980 50S1140 62 1200 56V70H0Z"}" fill="${b}"/>`,true);
  // brins d'herbe : liste de [x, hauteur, penchant]
  const herbe=(l,base,c,w)=>`<path d="${l.map(([x,h,p])=>`M${x} ${base}Q${x} ${base-h*.6} ${x+p} ${base-h}`).join("")}" fill="none" stroke="${c}" stroke-width="${w||1.3}" stroke-linecap="round"/>`;
  const fleur=(x,y,r,c,coeur)=>{ let s=""; for(let i=0;i<5;i++){ const a=i*1.2566-1.57; s+=`<circle cx="${(x+Math.cos(a)*r*.62).toFixed(1)}" cy="${(y+Math.sin(a)*r*.62).toFixed(1)}" r="${(r*.5).toFixed(1)}"/>`; } return `<g fill="${c}">${s}</g><circle cx="${x}" cy="${y}" r="${(r*.36).toFixed(1)}" fill="${coeur}"/>`; };
  const feuille=(x,y,t,a,c)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${t})"><path d="M0-5C3.2-3 3.6 1.4 0 5C-3.6 1.4-3.2-3 0-5Z" fill="${c}"/><path d="M0-3V6.6" stroke="#00000040" stroke-width=".7" fill="none"/></g>`;
  const epi=(x,base,h,p,tige,c)=>`<path d="M${x} ${base}Q${x} ${base-h*.6} ${x+p} ${base-h}" fill="none" stroke="${tige}" stroke-width="1"/><g fill="${c}" transform="translate(${x+p} ${base-h}) rotate(${p*6})"><ellipse cy="-1" rx="1.1" ry="2"/><ellipse cx="-1.5" cy="1.6" rx="1" ry="1.9"/><ellipse cx="1.5" cy="1.6" rx="1" ry="1.9"/><ellipse cx="-1.4" cy="4.6" rx=".9" ry="1.7"/><ellipse cx="1.4" cy="4.6" rx=".9" ry="1.7"/></g>`;

  /* ---------- les quatre saisons ----------
     g, d : coins du cadre ; b : bouton Traduire ; sol : collines en bas de page ; bord : motif répété en bas
     tour : ajout sur la tour ; page / tete : couleurs de ce qui vole, sur la page et dans l'en-tête */
  const S={
    hiver(n){
      const f=n?"#dfe9ee":"#f1f7fa", e=n?"#dfe9ee":"#a9c3d0";
      return {g:svg(170,17,pile("M1 15C10 14 14 8 26 8C36 8 38 3 52 3C68 3 72 9 86 9C98 9 104 12 118 12C136 12 150 14 168 15",f,e)),
        d:svg(118,17,pile("M1 15C18 14 26 11 40 11C52 11 56 5 70 5C84 5 88 10 98 11C106 12 110 14 117 15",f,e)),
        b:svg(54,19,pile("M2 8C5 7 8 3 15 3C22 3 24 5 31 4.5C38 4 43 6 50 8C52 11 48 13 46 11C43 9.5 41 15 37 14.5C33 14 34 10.5 30 10.5C26 10.5 26 13 22 12.5C18 12 18 17 14 16.5C10 16 11 11 8 11C5 11 1 12 2 8",f,e)),
        sol:n?collines("#1c2a2b","#26383a"):collines("#dfeaf0","#f6fafc")};
    },
    printemps(n){
      const v=n?"#4d8a57":"#7fb27a", r=n?"#d99aac":"#eba6b8", w=n?"#e6dfe2":"#ffffff", o="#e0b43c", w2=n?"#b9a3d6":"#b79ddb";
      const fl=(x,y,t,c)=>(c===w&&!n?fleur(x,y,t+.7,"#c9d6cb","#c9d6cb"):"")+fleur(x,y,t,c,o);
      return {g:svg(170,17,herbe([[4,5,-2],[9,8,1],[14,10,-2],[20,7,2],[27,11,1],[33,8,-2],[40,10,2],[47,6,-1],[55,9,2],[62,6,-2],[70,7,1],[79,5,2],[88,6,-1],[98,4,1],[109,4,-1],[121,3,1]],17,v)+fl(15,6,3.4,r)+fl(37,7.5,3,w)+fl(58,8,2.8,w2)+fl(84,11.5,2.3,r)),
        d:svg(118,17,herbe([[8,3,1],[20,4,-1],[31,5,1],[42,6,-2],[52,8,1],[60,7,2],[68,10,-1],[76,8,2],[85,11,-2],[92,7,1],[100,8,2],[108,5,-1],[114,4,1]],17,v)+fl(50,9,2.6,w)+fl(74,6.5,3.2,r)+fl(98,8.5,2.8,w2)),
        b:svg(54,19,feuille(8,8,.85,-70,"#8cc07f")+feuille(33,8.5,.75,75,"#8cc07f")+fleur(15,7.5,4.6,"#f3b7c6",o)+fleur(26,8,3.7,"#ffffff",o)),
        sol:n?collines("#15261b","#1b3323"):collines("#e0eeda","#cfe5c6"),
        bord:svg(260,34,herbe([[6,8,2],[22,12,-2],[31,9,2],[58,7,-1],[77,13,2],[84,9,-2],[112,8,1],[139,11,-2],[147,14,1],[176,8,2],[203,12,-1],[211,8,2],[239,10,-2]],34,v)+fl(24,18,3.4,r)+fl(80,17,3.2,w)+fl(146,16,3.5,w2)+fl(205,19,3.3,r)+fl(240,22,2.8,w)),
        tour:'<path fill="#8cc07f" d="M4 47C7 43 12 43.6 15 41.6C18 40.2 20 42.4 24 42.6C28 42.6 31 40 34 41.8C37 43.4 41 43 44 47Z"/>'+fleur(9.5,41.6,3,"#f3b7c6",o)+fleur(16.5,40.6,2.4,"#ffffff",o)+fleur(37.5,41.2,3,"#f3b7c6",o),
        page:n?["#b47a8b","#a98f9b"]:["#e79db1","#efb9c6"], tete:["#f8d3dc","#ffffff"]};
    },
    ete(n){
      const v=n?"#7d8f45":"#a3b45c", c=n?"#c9a648":"#d8ab3a", t=n?"#8f8a48":"#b0a552", p=n?"#c9574c":"#d9584a";
      const cq=(x,y,r)=>`<path d="M${x} ${y}V${y+12}" stroke="${v}" stroke-width="1"/><g fill="${p}"><circle cx="${x-r*.5}" cy="${y}" r="${r*.75}"/><circle cx="${x+r*.5}" cy="${y}" r="${r*.75}"/><circle cx="${x}" cy="${y-r*.45}" r="${r*.7}"/></g><circle cx="${x}" cy="${y}" r="${r*.32}" fill="#2b2320"/>`;
      return {g:svg(170,17,herbe([[4,5,-2],[11,8,2],[24,9,-2],[35,8,2],[46,9,-1],[58,7,2],[69,6,-2],[82,5,1],[95,4,-1],[110,4,1]],17,v)+epi(17,17,11,2,t,c)+epi(29,17,12,-2,t,c)+cq(42,7,3)+epi(52,17,10,2,t,c)+epi(75,17,8,2,t,c)),
        d:svg(118,17,herbe([[10,3,1],[24,4,-1],[38,6,1],[50,7,-2],[63,8,2],[78,9,-2],[90,8,1],[102,7,2],[112,5,-1]],17,v)+epi(57,17,10,-2,t,c)+cq(71,8,2.8)+epi(84,17,12,2,t,c)+epi(97,17,10,2,t,c)),
        b:svg(54,19,'<g transform="translate(16 8)"><path d="M6.4-1.6L8.6-3.6M6.8-.4L9.4-1.2" stroke="#2b2320" stroke-width=".9" fill="none" stroke-linecap="round"/><circle cx="5.4" cy="-.2" r="2.3" fill="#2b2320"/><path d="M-6 1.6C-6-3.4-2.6-5.4.4-5.4S6 -2.8 6 1.6Z" fill="#d9473c"/><path d="M-6 1.6H6" stroke="#2b2320" stroke-width="1"/><circle cx="-2.6" cy="-1.4" r="1.1" fill="#2b2320"/><circle cx="1.2" cy="-3" r="1.1" fill="#2b2320"/><circle cx="2.4" cy="0" r="1" fill="#2b2320"/></g>'),
        // montagnes du Caucase en été, avec des prés dorés devant
        sol:collines(n?"#1b2a22":"#dbe6d6",n?"#2b331b":"#ebe3b4","M0 44L90 22L150 34L260 6L340 28L420 16L540 42L660 20L740 32L850 4L950 30L1040 14L1200 42V70H0Z"),
        bord:svg(260,34,herbe([[8,9,2],[26,11,-2],[49,8,1],[66,12,2],[98,9,-2],[121,11,2],[158,8,-1],[181,12,2],[214,9,-2],[246,10,1]],34,v)+epi(17,34,17,2,t,c)+epi(38,34,14,-2,t,c)+cq(58,20,3.4)+epi(88,34,18,2,t,c)+epi(110,34,14,-2,t,c)+epi(140,34,17,2,t,c)+cq(168,21,3.2)+epi(196,34,16,-2,t,c)+epi(229,34,18,2,t,c)),
        tour:'<path fill="#d9cd74" d="M4 47C7 43 12 43.6 15 42C18 40.8 20 42.4 24 42.6C28 42.6 31 40.6 34 42C37 43.4 41 43 44 47Z"/>',
        derriere:'<circle cx="35.5" cy="12" r="7.5" fill="#f0c64a"/><circle cx="35.5" cy="12" r="10.5" fill="#f0c64a" opacity=".25"/>',
        page:n?["#e8d06a"]:["#b59a3c","#a9a468"], tete:n?["#f3df8a"]:["#fff1bf","#ffffff"]};
    },
    automne(n){
      const c=n?["#b9652c","#c4933a","#94432c","#a87a34"]:["#d27a34","#dfa640","#b24f31","#c98f3a"];
      const tas=l=>l.map(([x,y,t,a],i)=>feuille(x,y,t,a,c[i%4])).join("");
      return {g:svg(170,17,tas([[8,14,.8,70],[17,11.5,1,-60],[27,13,1,80],[24,8.5,.9,20],[37,10.5,1,-75],[46,13,1,60],[43,7.5,.8,-30],[56,12.5,.95,95],[66,13.5,.9,-70],[79,14,.8,80],[96,14.4,.75,-85],[122,14.6,.7,85]])),
        d:svg(118,17,tas([[14,14.6,.7,-85],[36,14.2,.8,80],[50,13.4,.9,-70],[60,11.5,.95,60],[70,13.2,1,95],[67,8.5,.85,-25],[79,10.8,1,-65],[89,13,.95,75],[100,13.8,.85,-80],[110,14.4,.7,85]])),
        b:svg(54,19,feuille(11,8.5,1,-65,"#e08a3c")+feuille(22,7.5,1.1,60,"#e9b64c")+feuille(32,9.5,.85,-80,"#c65a38")),
        sol:n?collines("#241d15","#32261a"):collines("#f3e6cf","#ecd7b0"),
        bord:svg(260,34,tas([[12,24,1,75],[34,21,1.1,-60],[47,25,.9,85],[78,23,1,-75],[96,25,.9,70],[121,20,1.1,50],[133,24,1,-80],[166,25,.9,80],[188,22,1.1,-55],[201,25,.9,85],[232,23,1,65],[250,25,.8,-80]])),
        tour:'<path fill="#c98a3f" d="M5 47C8 44 12 44.4 15 43C18 42 20 43.2 24 43.4C28 43.4 31 41.8 34 43C37 44.2 40 44 43 47Z"/>'+feuille(9,42.6,.75,-65,"#e08a3c")+feuille(15.5,41,.8,55,"#e9b64c")+feuille(33,41,.8,-50,"#e08a3c")+feuille(39.5,42.8,.7,70,"#d9653c")+feuille(29.5,8.6,.6,65,"#e9b64c"),
        page:c, tete:["#e9b64c","#e08a3c","#f0cf86"]};
    }
  };
  const clair=S[saison](false), nuit=S[saison](true), neige=saison==="hiver";
  const vars=s=>`--dec-g:${s.g};--dec-d:${s.d};--dec-b:${s.b};--dec-sol:${s.sol};--dec-bord:${s.bord||"none"};`;
  const st=document.createElement("style");
  st.textContent=`
body{${vars(clair)}position:relative;min-height:100vh}
body.dark{${vars(nuit)}}
body::after{content:"";position:absolute;z-index:-1;left:0;right:0;bottom:0;height:70px;pointer-events:none;background:var(--dec-bord) left bottom repeat-x,var(--dec-sol) center bottom/100% 100% no-repeat}
header{position:relative}
header>.brand,header>.tabs-wrap{position:relative;z-index:1}
.logo{${neige?"color:#8db79f;":""}overflow:visible}
.panel{position:relative}
.panel::before{content:"";position:absolute;left:12px;right:12px;top:${neige?-15:-16}px;height:17px;pointer-events:none;background:var(--dec-g) left bottom no-repeat,var(--dec-d) right bottom no-repeat}
#btn-trad{position:relative}
#btn-trad::before{content:"";position:absolute;left:6px;top:-8px;width:54px;height:19px;pointer-events:none;background:var(--dec-b) no-repeat}
footer{padding-bottom:88px}
.decor{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.decor.page{position:fixed;z-index:-1}`;
  document.head.appendChild(st);
  if(neige) logo.insertAdjacentHTML("beforeend",'<g fill="#fff"><path d="M24 -1C25.4 .8 26.6 2.6 27.6 4.8C28.8 5.6 28.8 7.4 27.8 7.8C26.8 8.1 26.4 6.8 25.5 6.8C24.6 6.8 24.5 8.4 23.5 8.4C22.5 8.4 22.6 6.9 21.8 6.9C21 6.9 20.8 7.9 20.1 7.6C19.1 7.2 19.3 5.6 20.4 4.8C21.4 2.6 22.6 .8 24 -1Z"/><path d="M16 11.6C15.7 9.4 17.4 8.2 19.2 8.6C20.6 7.8 22.4 8.6 24 8.6C25.8 8.6 27.4 7.8 28.8 8.6C30.8 8.2 32.3 9.6 32 11.8C31.6 13.6 30 13.2 29.6 12C28.5 11.2 28 14.2 26.8 13.9C25.6 13.6 26 11.8 24.8 11.8C23.4 11.8 23.2 13 22 12.7C21 12.5 20.8 15 19.6 14.7C18.5 14.4 18.9 12.4 17.9 12.6C17.1 13.2 16.2 12.8 16 11.6Z"/><path d="M4 47C6 43.6 10 43.8 12 41.6C14.4 38.6 18.4 39 20 41.4C21.4 43 26 43.2 28 41.6C30.4 39 34 39.6 35.8 42C38.4 43 42 43.8 44 47Z"/></g>');
  else{ if(clair.derriere) logo.insertAdjacentHTML("afterbegin",clair.derriere); logo.insertAdjacentHTML("beforeend",clair.tour); }

  /* ---------- ce qui vole : flocons, pétales, graines et lucioles, feuilles ---------- */
  const mk=(cls,to)=>{ const c=document.createElement("canvas"); c.className="decor "+cls; c.setAttribute("aria-hidden","true"); to.prepend(c); return c; };
  const cp=mk("page",document.body), ch=mk("tete",header);
  const gp=cp.getContext("2d"), gh=ch.getContext("2d");
  const fixe=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;   // réglage « moins d'animations » : tout reste immobile
  const rnd=(a,b)=>a+Math.random()*(b-a);
  // densité, tailles, vitesses (négatif : monte), balancement ; gros = part des grandes formes
  const V={hiver:{q:1,gros:.38,R:[3.6,6.4],r:[1.2,2.6],v:[24,40],w:[16,30],sw:[6,20],da:.5},
    printemps:{q:.6,gros:.75,R:[3,5],r:[1.6,2.4],v:[18,32],w:[16,26],sw:[14,38],da:.9},
    ete:{q:.55,gros:.5,R:[4,6.2],r:[1,1.9],v:[-16,-8],w:[-14,-5],sw:[14,40],da:.15},
    automne:{q:.55,gros:.85,R:[4.5,7.5],r:[2.4,3.4],v:[26,44],w:[22,34],sw:[18,46],da:1.1}}[saison];
  const monte=saison==="ete";
  let W=0,H=0,hh=0,k=1,sombre=false,fl=[];
  function make(any){
    const gros=Math.random()<V.gros;
    return {x:rnd(0,W),y:any?rnd(0,H):monte?H+rnd(8,30):rnd(-30,-8),r:gros?rnd(...V.R):rnd(...V.r),gros,
      v:gros?rnd(...V.v):rnd(...V.w),sw:rnd(...V.sw),f:rnd(.25,.7),p:rnd(0,6.28),a:rnd(0,6.28),da:rnd(-V.da,V.da),o:rnd(.55,.95),c:Math.floor(rnd(0,12))};
  }
  function size(){
    const w=document.documentElement.clientWidth, h=window.innerHeight, w0=W;
    k=Math.min(window.devicePixelRatio||1,1.5); W=w; H=h; hh=header.offsetHeight;
    cp.width=W*k; cp.height=H*k; ch.width=W*k; ch.height=hh*k;
    const n=Math.round(V.q*Math.max(34,Math.min(100,W*H/12000)));
    if(w0) for(const s of fl) s.x*=W/w0;
    while(fl.length<n) fl.push(make(true));
    fl.length=n;
  }
  const point=(g,x,y,r)=>{ g.beginPath(); g.arc(x,y,r,0,6.29); g.fill(); };
  const formes={
    hiver(g,s,x,y){
      if(!s.gros) return point(g,x,y,s.r);
      g.beginPath();
      for(let i=0;i<6;i++){
        const a=s.a+i*Math.PI/3, c=Math.cos(a), d=Math.sin(a), r=s.r;
        g.moveTo(x,y); g.lineTo(x+c*r,y+d*r);
        for(const t of [-.8,.8]){ g.moveTo(x+c*r*.55,y+d*r*.55); g.lineTo(x+c*r*.55+Math.cos(a+t)*r*.36,y+d*r*.55+Math.sin(a+t)*r*.36); }
      }
      g.stroke();
    },
    printemps(g,s,x,y){   // pétale qui tourne sur lui-même
      const r=s.r; g.save(); g.translate(x,y); g.rotate(s.a); g.scale(1,.45+.55*Math.abs(Math.cos(s.p*2)));
      g.beginPath(); g.moveTo(-r,0); g.bezierCurveTo(-r*.5,-r,r*.7,-r*.9,r,-r*.2); g.lineTo(r*.75,0); g.lineTo(r,r*.2); g.bezierCurveTo(r*.7,r*.9,-r*.5,r,-r,0); g.fill(); g.restore();
    },
    ete(g,s,x,y){
      if(sombre){          // la nuit : lucioles
        const b=.25+.75*Math.pow(Math.sin(s.p*2.4),2), o=g.globalAlpha, r=s.gros?1.9:1.3;
        g.globalAlpha=Math.min(1,o*b*.35); point(g,x,y,r*3.4); g.globalAlpha=Math.min(1,o*b*1.5); point(g,x,y,r); return;
      }
      if(!s.gros) return point(g,x,y,s.r);
      const r=s.r, a=Math.sin(s.p)*.35;       // le jour : graines de pissenlit
      g.save(); g.translate(x,y); g.rotate(a); g.lineWidth=.9; g.beginPath(); g.moveTo(0,r); g.lineTo(0,-r*.2);
      for(let i=-2;i<=2;i++){ g.moveTo(0,-r*.2); g.lineTo(Math.sin(i*.5)*r,-r*.2-Math.cos(i*.5)*r*.95); }
      g.stroke(); point(g,0,r,.9); g.restore();
    },
    automne(g,s,x,y){
      const r=s.r; g.save(); g.translate(x,y); g.rotate(s.a); g.scale(.35+.65*Math.abs(Math.cos(s.p*1.7)),1);
      g.beginPath(); g.moveTo(0,-r); g.bezierCurveTo(r*.7,-r*.6,r*.75,r*.3,0,r); g.bezierCurveTo(-r*.75,r*.3,-r*.7,-r*.6,0,-r); g.fill();
      g.beginPath(); g.moveTo(0,r*.6); g.lineTo(0,r*1.45); g.stroke(); g.restore();
    }
  }[saison];
  const COUL=neige?{jour:["#9db9c9"],nuit:["#b9cbd3"],tj:["#ffffff"],tn:["#ffffff"]}:{jour:clair.page,nuit:nuit.page,tj:clair.tete,tn:nuit.tete};
  const forceNuit=saison==="hiver"?.5:saison==="ete"?.95:.6;
  function une(g,s,x,y,coul,force){
    g.globalAlpha=s.o*force; g.fillStyle=g.strokeStyle=coul[s.c%coul.length]; formes(g,s,x,y);
  }
  function draw(){
    const top=header.getBoundingClientRect().top, bot=top+hh; sombre=document.body.classList.contains("dark");
    for(const g of [gp,gh]){ g.setTransform(k,0,0,k,0,0); g.clearRect(0,0,W,H); g.lineWidth=1.1; g.lineCap="round"; }
    const cP=sombre?COUL.nuit:COUL.jour, cT=sombre?COUL.tn:COUL.tj, fP=sombre?forceNuit:.75;
    for(const s of fl){
      const x=s.x+Math.sin(s.p)*s.sw;
      if(s.y<bot+8) une(gh,s,x,s.y-top,cT,.85);
      if(s.y>bot-8) une(gp,s,x,s.y,cP,fP);
    }
  }
  let last=0;
  function tick(t){
    requestAnimationFrame(tick);
    if(t-last<40) return;                                  // environ 20 images par seconde, pour ménager la batterie
    const dt=Math.min(.1,(t-last)/1000); last=t;
    for(let i=0;i<fl.length;i++){ const s=fl[i];
      s.y+=s.v*dt; s.p+=s.f*dt; s.a+=s.da*dt;
      if(monte?s.y<-14:s.y>H+12) fl[i]=make(false); }
    draw();
  }
  size(); draw();
  window.addEventListener("resize",()=>{ size(); draw(); });
  if(window.ResizeObserver) new ResizeObserver(()=>{ if(header.offsetHeight!==hh){ size(); draw(); } }).observe(header);
  if(fixe) window.addEventListener("scroll",draw,{passive:true}); else requestAnimationFrame(tick);
})();
