/* Décor d'hiver : flocons qui tombent et un peu de neige posée.
   Actif du 1er décembre à fin février, puis disparaît tout seul.
   Pour l'enlever tout de suite : retirer la ligne « hiver.js » de index.html. */
(function(){
  const m=new Date().getMonth();
  if(m!==11&&m!==0&&m!==1) return;
  const header=document.querySelector("header"), logo=document.querySelector(".logo");
  if(!header||!logo) return;

  /* ---------- neige posée ---------- */
  const svg=(w,h,p)=>`url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${p}</svg>')`;
  const pile=(d,fill,edge)=>`<path d="${d}Z" fill="%23${fill}"/><path d="${d}" fill="none" stroke="%23${edge}" stroke-width="1.2" stroke-linecap="round"/>`;
  const L="M1 15C10 14 14 8 26 8C36 8 38 3 52 3C68 3 72 9 86 9C98 9 104 12 118 12C136 12 150 14 168 15";
  const R="M1 15C18 14 26 11 40 11C52 11 56 5 70 5C84 5 88 10 98 11C106 12 110 14 117 15";
  const B="M2 8C5 7 8 3 15 3C22 3 24 5 31 4.5C38 4 43 6 50 8C52 11 48 13 46 11C43 9.5 41 15 37 14.5C33 14 34 10.5 30 10.5C26 10.5 26 13 22 12.5C18 12 18 17 14 16.5C10 16 11 11 8 11C5 11 1 12 2 8";
  const caps=(fill,edge)=>`--snow-l:${svg(170,17,pile(L,fill,edge))};--snow-r:${svg(118,17,pile(R,fill,edge))};--snow-b:${svg(54,19,pile(B,fill,edge))};`;
  const drift=(a,b)=>svg(1200,70,`<path d="M0 40C150 12 300 14 450 34S760 58 900 34S1100 18 1200 40V70H0Z" fill="%23${a}"/><path d="M0 56C180 38 330 62 520 52S820 30 980 50S1140 62 1200 56V70H0Z" fill="%23${b}"/>`);
  const st=document.createElement("style");
  st.textContent=`
body{${caps("f1f7fa","a9c3d0")}--drift:${drift("dfeaf0","f6fafc")}}
body{position:relative;min-height:100vh}
body::after{content:"";position:absolute;z-index:-1;left:0;right:0;bottom:0;height:70px;pointer-events:none;background:var(--drift) center bottom/100% 100% no-repeat}
body.dark{${caps("dfe9ee","dfe9ee")}--drift:${drift("1c2a2b","26383a")}}
header{position:relative}
header>.brand,header>.tabs-wrap{position:relative;z-index:1}
.logo{color:#8db79f;overflow:visible}
.panel{position:relative}
.panel::before{content:"";position:absolute;left:12px;right:12px;top:-15px;height:17px;pointer-events:none;background:var(--snow-l) left bottom no-repeat,var(--snow-r) right bottom no-repeat}
#btn-trad{position:relative}
#btn-trad::before{content:"";position:absolute;left:6px;top:-8px;width:54px;height:19px;pointer-events:none;background:var(--snow-b) no-repeat}
footer{padding-bottom:88px}
.snow{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.snow.page{position:fixed;z-index:-1}`;
  document.head.appendChild(st);
  // sur la tour : le toit, la corniche et le pied
  logo.insertAdjacentHTML("beforeend",'<g fill="#fff"><path d="M24 -1C25.4 .8 26.6 2.6 27.6 4.8C28.8 5.6 28.8 7.4 27.8 7.8C26.8 8.1 26.4 6.8 25.5 6.8C24.6 6.8 24.5 8.4 23.5 8.4C22.5 8.4 22.6 6.9 21.8 6.9C21 6.9 20.8 7.9 20.1 7.6C19.1 7.2 19.3 5.6 20.4 4.8C21.4 2.6 22.6 .8 24 -1Z"/><path d="M16 11.6C15.7 9.4 17.4 8.2 19.2 8.6C20.6 7.8 22.4 8.6 24 8.6C25.8 8.6 27.4 7.8 28.8 8.6C30.8 8.2 32.3 9.6 32 11.8C31.6 13.6 30 13.2 29.6 12C28.5 11.2 28 14.2 26.8 13.9C25.6 13.6 26 11.8 24.8 11.8C23.4 11.8 23.2 13 22 12.7C21 12.5 20.8 15 19.6 14.7C18.5 14.4 18.9 12.4 17.9 12.6C17.1 13.2 16.2 12.8 16 11.6Z"/><path d="M4 47C6 43.6 10 43.8 12 41.6C14.4 38.6 18.4 39 20 41.4C21.4 43 26 43.2 28 41.6C30.4 39 34 39.6 35.8 42C38.4 43 42 43.8 44 47Z"/></g>');

  /* ---------- flocons ---------- */
  const mk=(cls,to)=>{ const c=document.createElement("canvas"); c.className="snow "+cls; c.setAttribute("aria-hidden","true"); to.prepend(c); return c; };
  const cp=mk("page",document.body), ch=mk("head",header);
  const gp=cp.getContext("2d"), gh=ch.getContext("2d");
  const still=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;   // réglage « moins d'animations » : flocons immobiles
  const rnd=(a,b)=>a+Math.random()*(b-a);
  let W=0,H=0,hh=0,k=1,fl=[];
  function make(any){
    const z=Math.random(), star=z>.62;
    return {x:rnd(0,W),y:any?rnd(0,H):rnd(-30,-8),r:star?rnd(3.6,6.4):rnd(1.2,2.6),star,
      v:star?rnd(24,40):rnd(16,30),sw:rnd(6,20),f:rnd(.25,.7),p:rnd(0,6.28),a:rnd(0,6.28),da:rnd(-.5,.5),o:rnd(.55,.95)};
  }
  function size(){
    const w=document.documentElement.clientWidth, h=window.innerHeight, w0=W;
    k=Math.min(window.devicePixelRatio||1,2); W=w; H=h; hh=header.offsetHeight;
    cp.width=W*k; cp.height=H*k; ch.width=W*k; ch.height=hh*k;
    const n=Math.round(Math.max(34,Math.min(100,W*H/12000)));
    if(w0) for(const s of fl) s.x*=W/w0;
    while(fl.length<n) fl.push(make(true));
    fl.length=n;
  }
  function one(g,s,x,y){
    g.globalAlpha=s.o*g.dim;
    if(!s.star){ g.beginPath(); g.arc(x,y,s.r,0,6.29); g.fill(); return; }
    g.beginPath();
    for(let i=0;i<6;i++){
      const a=s.a+i*Math.PI/3, c=Math.cos(a), d=Math.sin(a), r=s.r;
      g.moveTo(x,y); g.lineTo(x+c*r,y+d*r);
      for(const t of [-.8,.8]){ g.moveTo(x+c*r*.55,y+d*r*.55); g.lineTo(x+c*r*.55+Math.cos(a+t)*r*.36,y+d*r*.55+Math.sin(a+t)*r*.36); }
    }
    g.stroke();
  }
  function draw(){
    const top=header.getBoundingClientRect().top, bot=top+hh, dark=document.body.classList.contains("dark");
    for(const [g,c] of [[gp,dark?"#b9cbd3":"#9db9c9"],[gh,"#ffffff"]]){
      g.setTransform(k,0,0,k,0,0); g.clearRect(0,0,W,H); g.dim=g===gp?(dark?.5:.75):.85;
      g.fillStyle=g.strokeStyle=c; g.lineWidth=1.1; g.lineCap="round";
    }
    for(const s of fl){
      const x=s.x+Math.sin(s.p)*s.sw;
      if(s.y<bot+8) one(gh,s,x,s.y-top);
      if(s.y>bot-8) one(gp,s,x,s.y);
    }
  }
  let last=0;
  function tick(t){
    requestAnimationFrame(tick);
    if(t-last<30) return;                                  // environ 30 images par seconde, pour ménager la batterie
    const dt=Math.min(.1,(t-last)/1000); last=t;
    for(let i=0;i<fl.length;i++){ const s=fl[i];
      s.y+=s.v*dt; s.p+=s.f*dt; s.a+=s.da*dt;
      if(s.y>H+12) fl[i]=make(false); }
    draw();
  }
  size(); draw();
  window.addEventListener("resize",()=>{ size(); draw(); });
  if(window.ResizeObserver) new ResizeObserver(()=>{ if(header.offsetHeight!==hh){ size(); draw(); } }).observe(header);
  if(still) window.addEventListener("scroll",draw,{passive:true}); else requestAnimationFrame(tick);
})();
