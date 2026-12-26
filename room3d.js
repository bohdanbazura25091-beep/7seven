/* 3D кімнати зсередини (з v 1.14). Дані готує v3data() в index.html, малює three.min.js.
   Світло рахується тут один раз у карти освітлення — тому малює швидко, а світильників може бути скільки завгодно.
   Осі: x — як на плані, y — висота, z — «вниз» по плану. */
(function(){'use strict';
const T=window.THREE;let R=null,scene,cam,cv,O=null,B=null,trash=[],raf=0,joy=[0,0],keys={},yaw=0,pit=0,zoomK=1,ci=0,last=0,onLost=null,halos=[];
const WALL={'#ece7df':'Світлі','#ffffff':'Білі','#d9d4cb':'Бежеві','#c9ced3':'Сірі','#a9b7a6':'Зелені','#9fb3c4':'Блакитні','#6f7378':'Графіт','#c7a58c':'Теракот'};
const FLOOR={oak:'Дуб',light:'Світлий',walnut:'Горіх',grey:'Сірий',tile:'Плитка',carpet:'Килим'};
const lin=h=>{const c=new T.Color(h);return[c.r,c.g,c.b]};
const keep=x=>{trash.push(x);return x};
const inP=(x,y,p)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
const dSeg=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy||1e-9,t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/l));return Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)};
const dPoly=(x,y,p)=>{let d=1e9;for(let i=0;i<p.length;i++)d=Math.min(d,dSeg(x,y,p[i],p[(i+1)%p.length]));return d};
const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
const convex=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length],k=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);if(Math.abs(k)<1e-7)continue;if(s&&Math.sign(k)!==s)return false;s=Math.sign(k)}return true};
const cross=(ax,ay,bx,by,c,d)=>{const f=(px,py,qx,qy,rx,ry)=>(qx-px)*(ry-py)-(qy-py)*(rx-px),a=f(ax,ay,bx,by,c[0],c[1]),b=f(ax,ay,bx,by,d[0],d[1]);if((a>0)===(b>0))return false;return(f(c[0],c[1],d[0],d[1],ax,ay)>0)!==(f(c[0],c[1],d[0],d[1],bx,by)>0)};

/* ---------- текстури ---------- */
function floorTex(k){const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');let sd=7;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
 if(k==='tile'){g.fillStyle='#b9bbbc';g.fillRect(0,0,1024,1024);for(let i=0;i<2;i++)for(let j=0;j<2;j++){const v=222+rn()*8|0;g.fillStyle=`rgb(${v},${v},${v-3})`;g.fillRect(i*512+3,j*512+3,506,506)}
  g.globalAlpha=.05;for(let i=0;i<60;i++){g.strokeStyle=rn()>.5?'#fff':'#777';g.lineWidth=1+rn()*5;g.beginPath();let x=rn()*1024,y=rn()*1024;g.moveTo(x,y);for(let j=0;j<5;j++)g.lineTo(x+=(rn()-.4)*160,y+=(rn()-.5)*120);g.stroke()}}
 else if(k==='carpet'){g.fillStyle='#b8b0a5';g.fillRect(0,0,1024,1024);for(let i=0;i<60000;i++){g.fillStyle=rn()>.5?'rgba(255,255,255,.08)':'rgba(0,0,0,.08)';g.fillRect(rn()*1024,rn()*1024,3,3)}}
 else{const C={oak:[196,158,113],light:[222,205,180],walnut:[122,84,58],grey:[168,164,158]}[k]||[196,158,113],n=8,h=1024/n;
  for(let r=0;r<n;r++){const off=(r*389)%1024;for(let q=0;q<2;q++){const v=(rn()-.5)*26,x0=(off+q*512)%1024;for(const x of[x0,x0-1024]){g.save();g.beginPath();g.rect(x,r*h,512,h);g.clip();g.fillStyle=`rgb(${C.map(z=>z+v|0).join()})`;g.fillRect(x,r*h,512,h);g.restore()}
    for(let i=0;i<26;i++){const y=r*h+rn()*h,a=.04+rn()*.09,w=.6+rn()*1.8,am=rn()*5,ph=rn()*6;for(const x of[x0,x0-1024]){g.save();g.beginPath();g.rect(x,r*h,512,h);g.clip();g.strokeStyle=`rgba(${C.map(z=>z*.45|0).join()},${a})`;g.lineWidth=w;g.beginPath();for(let t=0;t<=512;t+=32)g.lineTo(x+t,y+Math.sin(t/90+ph)*am);g.stroke();g.restore()}}
    g.fillStyle='rgba(30,18,8,.45)';g.fillRect(x0,r*h,2,h)}g.fillStyle='rgba(30,18,8,.45)';g.fillRect(0,r*h,1024,2)}}
 const t=keep(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());return t}
let haloT=null;function halo(){if(haloT)return haloT;const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.15,'rgba(255,255,255,.42)');r.addColorStop(.45,'rgba(255,255,255,.1)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);haloT=new T.CanvasTexture(c);haloT.colorSpace=T.SRGBColorSpace;return haloT}
function skyT(night){const c=document.createElement('canvas');c.width=8;c.height=128;const g=c.getContext('2d'),r=g.createLinearGradient(0,0,0,128);(night?['#0b1426','#16243d','#24344f']:['#a9cdef','#d5e8f8','#f4f8fb']).forEach((x,i)=>r.addColorStop(i/2,x));g.fillStyle=r;g.fillRect(0,0,8,128);const t=keep(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;return t}

/* матеріали світильників: відблиск намальований на кульці (matcap) — блищить без жодного зайвого світла */
const CAP={gold:[['#fff3c9','#e8c063','#8a631d','#d2a144','#7d5a1e'],['#ffe6a8','#c08d38','#3d2a0c','#a8762a','#5c3f14']],steel:[['#ffffff','#dfe3e8','#8b9098','#cdd1d6','#8f8a84'],['#f3e3c4','#9c917f','#3a3834','#867b69','#574b3a']],black:[['#7d8188','#34373c','#141518','#25272b','#35302c'],['#6b6048','#1f1d1a','#08080a','#17140f','#2a2115']],white:[['#ffffff','#f6f6f5','#e2e3e4','#efeeec','#d6d1c9'],['#e9dcc2','#bdb09a','#8d8374','#a99a82','#a58e6a']]},capC={};
function capT(k,N){const id=k+(N?1:0);if(capC[id])return capC[id];const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),R=(x,y,r,st)=>{const q=g.createRadialGradient(x,y,0,x,y,r);st.forEach(([o,v])=>q.addColorStop(o,v));g.fillStyle=q;g.fillRect(0,0,256,256)};
 if(k==='milk'){const q=g.createLinearGradient(0,0,0,256);(N?['#e9c68a','#ffe3ae','#fff6e0','#ffffff']:['#d3d6d8','#e6e8e9','#f8f9f9','#ffffff']).forEach((v,i)=>q.addColorStop([0,.5,.74,1][i],v));g.fillStyle=q;g.fillRect(0,0,256,256)}
 else if(k==='opal')R(128,128,130,N?[[0,'#ffffff'],[.45,'#fff8e6'],[.8,'#ffe4ae'],[1,'#efb964']]:[[0,'#ffffff'],[.5,'#fcfbf9'],[.82,'#ebe8e3'],[1,'#c4beb5']]);
 else if(k==='glass'){R(128,128,130,N?[[0,'#120d06'],[.62,'#1f170b'],[.86,'#6b5230'],[1,'#c79d5e']]:[[0,'#ffffff'],[.6,'#eef3f6'],[.86,'#a9b6bf'],[1,'#5d6a74']]);R(88,74,34,[[0,'rgba(255,255,255,.95)'],[.5,'rgba(255,255,255,.35)'],[1,'rgba(255,255,255,0)']])}
 else{const q=g.createLinearGradient(0,0,40,256);CAP[k][N?1:0].forEach((v,i)=>q.addColorStop([0,.32,.52,.66,1][i],v));g.fillStyle=q;g.fillRect(0,0,256,256);R(128,128,132,[[0,'rgba(0,0,0,0)'],[.72,'rgba(0,0,0,0)'],[1,k==='white'?'rgba(0,0,0,.16)':'rgba(0,0,0,.42)']]);
  const h=k==='white'?.5:k==='black'?.55:.95;R(84,66,44,[[0,`rgba(255,255,255,${h})`],[.35,`rgba(255,250,235,${h*.45})`],[1,'rgba(255,255,255,0)']]);R(186,196,40,[[0,`rgba(255,240,215,${h*.5})`],[1,'rgba(255,240,215,0)']])}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return capC[id]=t}
/* стара three.min.js у пам'яті телефона без matcap — тоді просто колір, без блиску */
const cap=(k,N,o)=>T.MeshMatcapMaterial?keep(new T.MeshMatcapMaterial({matcap:capT(k,N),...o})):mat({color:k==='opal'||k==='milk'||k==='glass'?(N?'#fff3d8':'#ffffff'):CAP[k][N?1:0][1],...o});
const DISC={lensD:[[0,'#ffffff'],[.34,'#ffffff'],[.42,'#e4e6e8'],[.5,'#b4b7bb'],[.78,'#dcdee1'],[1,'#85888d']],lensN:[[0,'#ffffff'],[.36,'#fff9ea'],[.46,'#ffdf9f'],[.56,'#d99f4e'],[.8,'#ffd690'],[1,'#8f6129']],panD:[[0,'#ffffff'],[.7,'#fdfdfc'],[1,'#eceded']],panN:[[0,'#ffffff'],[.6,'#fff5dd'],[1,'#ffe2ab']],shade:[[0,'rgba(20,18,16,.42)'],[.5,'rgba(20,18,16,.3)'],[.75,'rgba(20,18,16,.1)'],[1,'rgba(20,18,16,0)']]},discC={},N1=k=>k==='lensN'?'rgba(120,70,20,.4)':'rgba(60,64,70,.35)';
function discT(k){if(discC[k])return discC[k];const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),q=g.createRadialGradient(64,64,0,64,64,k[0]==='p'?90:63);DISC[k].forEach(([o,v])=>q.addColorStop(o,v));g.fillStyle=q;g.fillRect(0,0,128,128);if(k[0]==='l'){g.lineWidth=1.4;for(let i=0;i<28;i++){const a=i/28*2*Math.PI;g.strokeStyle=i%2?'rgba(255,255,255,.5)':N1(k);g.beginPath();g.moveTo(64+30*Math.cos(a),64+30*Math.sin(a));g.lineTo(64+58*Math.cos(a),64+58*Math.sin(a));g.stroke()}for(const r of[36,46,56]){g.strokeStyle=N1(k);g.beginPath();g.arc(64,64,r,0,7);g.stroke()}}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return discC[k]=t}
/* тіло обертання: точки [радіус, висота] зверху вниз; пологі переходи згладжені, гострі лишаються гранями */
function lathe(pr,sg=36){const n=pr.length-1,nr=[],P=[],N=[],I=[];for(let i=0;i<n;i++){const a=pr[i],b=pr[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;nr.push([(a[1]-b[1])/l,(b[0]-a[0])/l])}
 const mix=(a,b)=>{if(!b||a[0]*b[0]+a[1]*b[1]<.6)return a;const x=a[0]+b[0],y=a[1]+b[1],l=Math.hypot(x,y);return[x/l,y/l]};
 for(let i=0;i<n;i++){const s=P.length/3;[[pr[i],mix(nr[i],nr[i-1])],[pr[i+1],mix(nr[i],nr[i+1])]].forEach(([p,m])=>{for(let k=0;k<=sg;k++){const c=Math.cos(k/sg*2*Math.PI),d=Math.sin(k/sg*2*Math.PI);P.push(p[0]*c,p[1],p[0]*d);N.push(m[0]*c,m[1],m[0]*d)}});for(let k=0;k<sg;k++){const a=s+k,c=a+sg+1;I.push(a,a+1,c,a+1,c+1,c)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setIndex(I);return g}

/* ---------- світло ---------- */
/* джерело: p — де, n — куди світить, m — вузькість променя (0 — на всі боки), c — колір×сила */
/* демпферний трек: де на відрізку стоять два лінійні світильники (частки довжини) */
const dtS=len=>{const h=Math.min(.36,.6/len);return[[.27-h/2,.27+h/2],[.73-h/2,.73+h/2]]};
/* стіна з профілем частинами (s.pt) → окремі відрізки */
const SP=()=>O.segs.flatMap(s=>{if(!s.pt)return[s];const L=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1])||1,P=o=>[s.a[0]+(s.b[0]-s.a[0])*o/L,s.a[1]+(s.b[1]-s.a[1])*o/L];return s.pt.map(q=>({k:q.k,c:q.c,ni:s.ni,i:s.i,a:P(q.o),b:P(q.o+q.w)}))});
function sources(){const L=[],H=O.H,W=[1,.8,.58],add=(x,h,z,n,m,k,col)=>L.push({p:[x,h,z],n,m,c:(col||W).map(v=>v*k)}),dn=[0,-1,0],N=O.night;
 if(N){for(const q of O.marks){const h=q.h||H;
   if(q.k==='lus'){for(let i=0;i<4;i++){const a=i*Math.PI/2+.4;add(q.x+.3*Math.cos(a),h-.55,q.y+.3*Math.sin(a),null,0,.5)}}
   else if(q.k==='pend')add(q.x,h-.8,q.y,null,0,1.1);
   else if(q.k==='panel')for(const a of[-.15,.15])for(const b of[-.15,.15])add(q.x+a,h-.02,q.y+b,dn,1,.75);
   else if(q.k==='plate')for(let i=0;i<4;i++){const a=i*Math.PI/2;add(q.x+.12*Math.cos(a),h-.08,q.y+.12*Math.sin(a),dn,.6,.8)}
   else if(q.k==='surf')add(q.x,h-.05,q.y,dn,1,1.6);
   else if(q.k==='spot2')for(const a of[-.05,.05])add(q.x+a,h-.02,q.y,dn,4,1.5);
   else if(!['pipe','det','vent'].includes(q.k))add(q.x,h-.02,q.y,dn,4,2)}
  for(const l of O.lines){if(l.k==='brus'||l.k==='shafa')continue;const len=Math.hypot(l.b[0]-l.a[0],l.b[1]-l.a[1]);if(len<1e-4)continue;
   if(l.md&&l.md.length){for(const m of l.md){const P=t=>[l.a[0]+(l.b[0]-l.a[0])*t/len,l.a[1]+(l.b[1]-l.a[1])*t/len];if(m.k==='tspot'){const q=P(m.t);add(q[0],H-.14,q[1],dn,5,1.7);continue}
     const n=Math.max(1,Math.round(m.L/.2));for(let i=0;i<n;i++){const q=P(m.t-m.L/2+m.L*(i+.5)/n);add(q[0],H-.05,q[1],dn,1,1.6*m.L/n)}}continue}
   if(l.k==='dtrack'&&l.old){for(const[a,b]of dtS(len)){const L1=(b-a)*len,n=Math.max(1,Math.round(L1/.2));for(let i=0;i<n;i++){const t=a+(b-a)*(i+.5)/n;add(l.a[0]+(l.b[0]-l.a[0])*t,H-.01,l.a[1]+(l.b[1]-l.a[1])*t,dn,1,1.6*L1/n)}}continue}
   if(l.k==='track'&&l.old){const n=Math.max(1,Math.round(len/.6));for(let i=0;i<n;i++){const t=(i+.5)/n;add(l.a[0]+(l.b[0]-l.a[0])*t,H-.14,l.a[1]+(l.b[1]-l.a[1])*t,dn,5,1.7)}continue}
   if(l.k==='dtrack'||l.k==='track')continue;
   const n=Math.max(1,Math.round(len/.22));for(let i=0;i<n;i++){const t=(i+.5)/n;add(l.a[0]+(l.b[0]-l.a[0])*t,H-.01,l.a[1]+(l.b[1]-l.a[1])*t,dn,1,1.25*len/n)}}
  for(const s of SP())if(s.k==='glow'){const len=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]),n=Math.max(1,Math.round(len/.4));for(let i=0;i<n;i++){const t=(i+.5)/n;add(s.a[0]+(s.b[0]-s.a[0])*t+s.ni[0]*.2,H-.06,s.a[1]+(s.b[1]-s.a[1])*t+s.ni[1]*.2,dn,1,.32*len/n)}}}
 else for(const w of O.ops){if(w.t==='d')continue;const nx=Math.max(2,Math.round(w.w/.5)),h=w.T-w.z;for(let i=0;i<nx;i++)for(const v of[.25,.75]){const t=(i+.5)/nx;add(w.a[0]+(w.b[0]-w.a[0])*t+w.ni[0]*.12,w.z+h*v,w.a[1]+(w.b[1]-w.a[1])*t+w.ni[1]*.12,[w.ni[0],-.12,w.ni[1]],1,2.3*w.w*h/nx/2,[.95,1,1.08])}}
 return L}
function light(){const o=O.o2,H=O.H,cvx=convex(o),L=sources(),fl=lin(FL[O.floor]||'#b98f62'),wl=lin(O.wall),n0=o.length;
 const vis=(x,z,lx,lz)=>{if(cvx)return true;for(let i=0;i<n0;i++)if(cross(x,z,lx,lz,o[i],o[(i+1)%n0]))return false;return true};
 const E=(L,x,y,z,nx,ny,nz,out)=>{for(const s of L){const dx=s.p[0]-x,dy=s.p[1]-y,dz=s.p[2]-z,d2=dx*dx+dy*dy+dz*dz,d=Math.sqrt(d2)||1e-6,cs=(dx*nx+dy*ny+dz*nz)/d;if(cs<=0)continue;
   let k=cs/(d2+.05);if(s.n){const ce=-(dx*s.n[0]+dy*s.n[1]+dz*s.n[2])/d;if(ce<=0)continue;k*=s.m===1?ce:Math.pow(ce,s.m)}
   if(k<.0008||!vis(x+nx*.01,z+nz*.01,s.p[0],s.p[2]))continue;out[0]+=k*s.c[0];out[1]+=k*s.c[1];out[2]+=k*s.c[2]}return out};
 /* відбите від підлоги */
 const xs=o.map(p=>p[0]),zs=o.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),bx=x1-x0,bz=z1-z0,nb=6,B2=[];let mean=[0,0,0],cnt=0;
 for(let i=0;i<nb;i++)for(let j=0;j<nb;j++){const x=x0+(i+.5)/nb*bx,z=z0+(j+.5)/nb*bz;if(!inP(x,z,o))continue;const e=E(L,x,0,z,0,1,0,[0,0,0]);cnt++;for(let k=0;k<3;k++)mean[k]+=e[k];B2.push({p:[x,.0,z],n:[0,1,0],m:1,c:e.map((v,k)=>v*fl[k]*bx*bz/nb/nb/Math.PI)})}
 mean=mean.map(v=>v/(cnt||1));const amb=mean.map((v,k)=>v*(O.night?.09+.17*wl[k]:.22+.3*wl[k]));
 const base=O.night?[.012,.015,.024]:[.62,.63,.65];
 const hasL=L.length>0,avg=(mean[0]+mean[1]+mean[2])/3+(amb[0]+amb[1]+amb[2])/3,ex=O.night?(hasL?Math.min(2.2,Math.max(.25,.62/Math.max(.05,avg))):6):hasL?Math.min(1.6,Math.max(.2,.55/Math.max(.05,avg))):1;
 const tone=v=>1-Math.exp(-v*1.55);
 /* карта для площини: P(u,v) — точка, n — нормаль, ao — відстані до сусідніх площин, ext — додаткове світло */
 const map=(w,h,P,nn,ao,ext,direct)=>{const d=new Uint16Array(w*h*4),HF=T.DataUtils.toHalfFloat;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const p=P(i/(w-1||1),j/(h-1||1)),e=[0,0,0];if(direct)E(L,p[0],p[1],p[2],nn[0],nn[1],nn[2],e);if(nn[1]<=0)E(B2,p[0],p[1],p[2],nn[0],nn[1],nn[2],e);
   let a=1;for(const q of ao(p))a*=1-.3*Math.exp(-Math.max(0,q)/.16);const x=ext?ext(p):0,b=nn[1]<0&&!O.night?1.75:1;
   for(let k=0;k<3;k++){const v=(e[k]+amb[k]*a)*ex+base[k]*a*b*(O.night?1:hasL?1.1:1.5)+x*[1,.84,.62][k];d[(j*w+i)*4+k]=HF(tone(v))}d[(j*w+i)*4+3]=HF(1)}
  const t=keep(new T.DataTexture(d,w,h,T.RGBAFormat,T.HalfFloatType));t.magFilter=t.minFilter=T.LinearFilter;t.channel=1;t.needsUpdate=true;return t};
 return{map,box:[x0,z0,bx,bz],hasL}}
const FL={oak:'#c49e71',light:'#decdb4',walnut:'#7a543a',grey:'#a8a49e',tile:'#dcdcda',carpet:'#b8b0a5'};

/* ---------- будова сцени ---------- */
function geo(pos,uv,uv1,idx){const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv||uv1,2));if(uv1)g.setAttribute('uv1',new T.Float32BufferAttribute(uv1,2));g.setIndex(idx);return g}
const mat=o=>{const m=keep(new T.MeshBasicMaterial({dithering:true,...o}));if(o.lightMap)m.lightMapIntensity=Math.PI;return m};
/* горизонтальна площина за контуром (з отворами); down — дивиться вниз */
function flat(p,holes,y,down,uvS,box){const s=new T.Shape(p.map(q=>({x:q[0],y:q[1]})));for(const h of holes||[])s.holes.push(new T.Path(h.map(q=>({x:q[0],y:q[1]}))));
 const g0=new T.ShapeGeometry(s),a=g0.attributes.position,pos=[],uv=[],u1=[];for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getY(i);pos.push(x,y,z);uv.push(x/uvS,z/uvS);u1.push((x-box[0])/box[2],(z-box[1])/box[3])}
 const ix=Array.from(g0.index.array);g0.dispose();/* у площині x–z обхід дає нормаль униз; для підлоги перевертаємо */if(!down)for(let i=0;i<ix.length;i+=3){const t=ix[i];ix[i]=ix[i+1];ix[i+1]=t}return geo(pos,uv,u1,ix)}
function quad(a,b,c,d,u){return geo([...a,...b,...c,...d],u||[0,0,1,0,1,1,0,1],u||[0,0,1,0,1,1,0,1],[0,1,2,0,2,3])}
function build(){for(const t of trash)t.dispose();trash=[];halos=[];scene=new T.Scene();const G=new T.Group(),H=O.H,N=O.night,LT=light(),box=LT.box,add=(g,m,to)=>{const x=new T.Mesh(g,m);(to||G).add(x);return x};
 const ab=(u,v)=>[box[0]+u*box[2],0,box[1]+v*box[3]],res=(l,s,mn,mx)=>Math.max(mn,Math.min(mx,Math.ceil(l/s)+1)),o=O.o;
 const edge=p=>[dPoly(p[0],p[2],O.o2)];
 /* підлога */
 add(flat(o,[],0,false,O.floor==='tile'?1.2:1.6,box),mat({map:floorTex(O.floor),lightMap:LT.map(res(box[2],.09,8,90),res(box[3],.09,8,90),ab,[0,1,0],edge,null,true)}));
 /* стеля */
 const glowS=SP().filter(s=>s.k==='glow'),ls=O.lines.filter(l=>l.k==='line');
 const ext=N&&(glowS.length||ls.length||O.marks.length)?p=>{let v=0;for(const s of glowS)v+=1.1*Math.exp(-dSeg(p[0],p[2],s.a,s.b)/.13);for(const l of ls)v+=.55*Math.exp(-dSeg(p[0],p[2],l.a,l.b)/.1);for(const q of O.marks)if(!['pipe','det','vent'].includes(q.k))v+=(q.k==='lus'||q.k==='pend'?.5:.3)*Math.exp(-Math.hypot(p[0]-q.x,p[2]-q.y)/(q.k==='lus'||q.k==='pend'?.45:.12));return v}:null;
 const lmC=LT.map(res(box[2],.05,16,128),res(box[3],.05,16,128),(u,v)=>{const p=ab(u,v);p[1]=H;return p},[0,-1,0],p=>[dPoly(p[0],p[2],O.o2),...O.lv.map(v=>{const q=v.inner||v.p;return inP(p[0],p[2],q)===!!v.inner?dPoly(p[0],p[2],q)*.8:9})],ext,false);
 const holes=[...O.cuts.map(c=>[c,.07,'#8d8b88']),...O.nis.map(c=>[c,.14,c.bk?'#26282b':'#e9e7e3']),...(O.gars||[]).map(c=>[c.q,.035,c.bk?(N?'#171615':'#26282b'):N?'#8d8578':'#d6d8da'])].map(([p,d,c])=>[p.map(q=>{/* отвір під стіною трохи всередину, щоб контур не торкався краю */const e=dPoly(q[0],q[1],o);if(e>.004)return q;const m=p.reduce((s,z)=>[s[0]+z[0]/p.length,s[1]+z[1]/p.length],[0,0]),l=Math.hypot(m[0]-q[0],m[1]-q[1])||1;return[q[0]+(m[0]-q[0])/l*.006,q[1]+(m[1]-q[1])/l*.006]}),d,c]).filter(([p])=>Math.abs(area(p))>.0005&&p.every(q=>inP(q[0],q[1],o)));
 const gl=O.gloss==='gl',sat=O.gloss==='sat',cm=op=>mat({color:O.col,lightMap:lmC,...(op<1?{transparent:true,opacity:op}:{})});
 const ceil=add(flat(o,holes.map(h=>h[0]),H,true,1,box),cm(gl?.62:sat?.9:1));
 const skirt=(p,y0,y1,m,inward)=>{const sg=Math.sign(area(p))*(inward?1:-1);for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length];if(sg<0)[a,b]=[b,a];const U=q=>[(q[0]-box[0])/box[2],(q[1]-box[1])/box[3]];add(quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]],[...U(a),...U(b),...U(b),...U(a)]),m)}};
 const inB=p=>{const c=p.reduce((s,z)=>[s[0]+z[0]/p.length,s[1]+z[1]/p.length],[0,0]);return O.lv.some(v=>v.inner&&!inP(c[0],c[1],v.inner))};
 for(const[p,d,c]of holes){const m=mat({color:c,lightMap:lmC,side:T.DoubleSide});add(flat(p,[],H+d,true,1,box),m);skirt(p,inB(p)?H-O.lvh:H,H+d,m,true)}
 /* другий рівень — нижче основного */
 if(O.lv.length){const y=H-O.lvh,m=mat({color:O.col,lightMap:lmC}),ms=mat({color:new T.Color(O.col).multiplyScalar(.74),lightMap:lmC,side:T.DoubleSide});for(const v of O.lv){if(v.inner)add(flat(o,[v.inner,...holes.map(h=>h[0]).filter(inB)],y,true,1,box),m),skirt(v.inner,y,H,ms,true);else add(flat(v.p,[],y,true,1,box),m),skirt(v.p,y,H,ms,false)}}
 const hAt=(x,z)=>{for(const v of O.lv)if(v.inner?!inP(x,z,v.inner):inP(x,z,v.p))return H-O.lvh;return H};
 /* стіни */
 const sky=mat({map:skyT(N)}),white='#fbfbfa',plin=O.floor==='walnut'?'#f1efec':'#ffffff';
 for(const s of O.segs){const L=Math.hypot(s.b[0]-s.a[0],s.b[1]-s.a[1]),ux=(s.b[0]-s.a[0])/L,uz=(s.b[1]-s.a[1])/L,n=[s.ni[0],0,s.ni[1]];
  /* щоб нормаль дивилась у кімнату */const fl=uz*n[0]-ux*n[2]>0;/* нормаль quad(a,b,вгору) = (−uz,0,ux) */
  const pt=(u,v,f)=>[s.a[0]+ux*u+n[0]*f,v,s.a[1]+uz*u+n[2]*f];
  const lm=LT.map(res(L,.09,2,72),res(H,.07,12,40),(u,v)=>pt(u*L,v*H,.0),n,p=>[p[1],H-p[1]],(s.pt?s.pt.some(q=>q.k==='glow'):s.k==='glow')&&N?p=>{let f=1;if(s.pt){const t=(p[0]-s.a[0])*ux+(p[2]-s.a[1])*uz;f=0;for(const q of s.pt)if(q.k==='glow')f=Math.max(f,Math.exp(-Math.max(0,q.o-t,t-q.o-q.w)/.25))}return f*(1.5*Math.exp(-(H-p[1])/.28)+.3*Math.exp(-(H-p[1])/.9))}:null,true);
  const W=(u0,v0,u1,v1,f,col,m)=>{if(u1-u0<.004||v1-v0<.004)return;const A=pt(u0,v0,f),Bq=pt(u1,v0,f),C=pt(u1,v1,f),D=pt(u0,v1,f),t=[u0/L,v0/H,u1/L,v0/H,u1/L,v1/H,u0/L,v1/H];
   const g=m?quad(...(fl?[Bq,A,D,C]:[A,Bq,C,D]),fl?[1,0,0,0,0,1,1,1]:[0,0,1,0,1,1,0,1]):quad(...(fl?[Bq,A,D,C]:[A,Bq,C,D]),fl?[t[2],t[3],t[0],t[1],t[6],t[7],t[4],t[5]]:t);add(g,m||mat({color:col,lightMap:lm}))};
  /* верх і боки виступу */const box3=(u0,v0,u1,v1,f0,f1,col)=>{W(u0,v0,u1,v1,f1,col);const m=mat({color:new T.Color(col).multiplyScalar(.82),lightMap:lm,side:T.DoubleSide}),q=(a,b,c,d,U)=>add(quad(a,b,c,d,U),m),u=x=>x/L,v=x=>x/H;
   q(pt(u0,v1,f0),pt(u1,v1,f0),pt(u1,v1,f1),pt(u0,v1,f1),[u(u0),v(v1),u(u1),v(v1),u(u1),v(v1),u(u0),v(v1)]);q(pt(u0,v0,f0),pt(u1,v0,f0),pt(u1,v0,f1),pt(u0,v0,f1),[u(u0),v(v0),u(u1),v(v0),u(u1),v(v0),u(u0),v(v0)]);
   q(pt(u0,v0,f0),pt(u0,v1,f0),pt(u0,v1,f1),pt(u0,v0,f1),[u(u0),v(v0),u(u0),v(v1),u(u0),v(v1),u(u0),v(v0)]);q(pt(u1,v0,f0),pt(u1,v1,f0),pt(u1,v1,f1),pt(u1,v0,f1),[u(u1),v(v0),u(u1),v(v1),u(u1),v(v1),u(u1),v(v0)])};
  W(0,0,L,H,0,O.wall);
  /* плінтус — з проміжками на дверях */
  let u=0;const ds=O.ops.filter(q=>q.i===s.i&&q.z<.05).sort((a,b)=>a.o-b.o);for(const d of ds){box3(u,0,d.o-.05,.08,0,.014,plin);u=d.o+d.w+.05}if(L-u>.01)box3(u,0,L,.08,0,.014,plin);
  /* край стелі */
  for(const q of s.pt||[{o:0,w:L,k:s.k,c:s.c}]){const k=q.k,a=q.o,b=Math.min(L,q.o+q.w);if(k==='shadow')W(a,H-.018,b,H,.003,'#15171b');else if(k==='glow')W(a,H-.02,b,H,.004,null,mat({color:N?'#fff1d2':'#fbfaf4'}));else if(k==='std')box3(a,H-.012,b,H,0,.008,O.vs==='b'?'#1b1d20':white);else if(k==='other')W(a,H-.03,b,H,.004,q.c||'#888888')}
  for(const q of O.ops){if(q.i!==s.i)continue;const a=q.o,b=q.o+q.w,z=q.z,t=q.T;
   if(q.t==='d'){box3(a-.06,0,a,t+.06,0,.022,'#f4f2ee');box3(b,0,b+.06,t+.06,0,.022,'#f4f2ee');box3(a,t,b,t+.06,0,.022,'#f4f2ee');W(a,0,b,t,.006,'#e9e5de');const e=.13;if(q.w>.5&&t>1.2){box3(a+e,.22,b-e,t*.42,.006,.012,'#efece6');box3(a+e,t*.5,b-e,t-.18,.006,.012,'#efece6')}box3(b-.12,t*.48,b-.07,t*.48+.02,.006,.05,'#8d9096')}
   else{const m=.055,kk=Math.max(1,Math.round(q.w/.75));W(a,z,b,t,.004,null,sky);const F=(x0,y0,x1,y1)=>box3(x0,y0,x1,y1,0,.03,'#ffffff');F(a,z,b,z+m);F(a,t-m,b,t);F(a,z+m,a+m,t-m);F(b-m,z+m,b,t-m);for(let j=1;j<kk;j++){const c=a+q.w*j/kk;F(c-m*.6,z+m,c+m*.6,t-m)}if(z>.05)box3(a-.05,z-.03,b+.05,z,0,.16,'#ffffff')}}}
 /* світильники (з v 1.37 — метал, скло, об'єм) */
 const on=N?'#fff3d8':'#ffffff',lit=mat({color:on}),wm=cap('white',N),bk=cap('black',N),br=cap('gold',N),gr=cap('steel',N),opal=cap('opal',N),milkS=cap('milk',N),lens=mat({map:discT(N?'lensN':'lensD')}),pan=mat({map:discT(N?'panN':'panD')}),
  glass=cap('glass',N,N?{transparent:true,blending:T.AdditiveBlending,depthWrite:false}:{transparent:true,opacity:.34,depthWrite:false}),
  shm=N?null:mat({map:discT('shade'),transparent:true,depthWrite:false}),
  HA=(x,y,z,s,a)=>{if(!N)return;const m=keep(new T.SpriteMaterial({map:halo(),color:'#ffdca6',transparent:true,opacity:a,blending:T.AdditiveBlending,depthWrite:false,depthTest:false})),q=new T.Sprite(m);q.scale.set(s,s,1);q.position.set(x,y,z);q.renderOrder=5;G.add(q);halos.push(q)};
 /* однакові деталі мають спільну геометрію — 30 точкових не важчі за одну */
 const GC={},gk=(k,f)=>GC[k]||(GC[k]=keep(f())),at=(g,m,x,y,z)=>{const q=add(g,m);q.position.set(x,y,z);return q};
 const cyl=(r1,r2,h,x,y,z,m,sg)=>at(gk('c'+[r1,r2,h,sg],()=>new T.CylinderGeometry(r1,r2,h,sg||28)),m,x,y,z),bx=(w,h,d,x,y,z,m,ry)=>{const q=at(keep(new T.BoxGeometry(w,h,d)),m,x,y,z);if(ry)q.rotation.y=ry;return q},ball=(r,x,y,z,m)=>at(gk('b'+r,()=>new T.SphereGeometry(r,28,20)),m,x,y,z);
 const turn=(k,pr,x,y,z,m,sg)=>at(gk('t'+k,()=>lathe(pr,sg)),m,x,y,z);
 const rod=(a,b,r,m)=>{const A=new T.Vector3(...a),D=new T.Vector3(...b).sub(A),l=D.length(),q=cyl(r,r,+l.toFixed(4),(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,m,12);q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),D.normalize());return q};
 /* м'яка тінь на стелі навколо світильника (вдень) */
 const sh=(x,h,z,r)=>{if(!shm)return;const q=at(gk('sh',()=>{const g=new T.CylinderGeometry(1,1,.0004,24);return g}),shm,x,h-.0012,z);q.scale.set(r,1,r);q.renderOrder=2};
 const RIM=[[.0435,0],[.0435,-.0025],[.042,-.004],[.0405,-.0042],[.0285,-.0012]],CUP=[[.012,0],[.062,-.001],[.06,-.012],[.05,-.022],[.03,-.029],[.007,-.031]];
 /* головка споту на трек: ніжка, корпус, кільце, лінза */
 const spotH=(x,y,z)=>{cyl(.008,.008,.03,x,y-.012,z,bk,12);turn('sp',[[.001,0],[.024,0],[.028,-.004],[.028,-.098],[.0265,-.102],[.0235,-.102],[.022,-.094]],x,y-.022,z,bk);cyl(.0225,.0225,.002,x,y-.117,z,lens);HA(x,y-.132,z,.4,.6)};
 for(const q of O.marks){const h=q.h=hAt(q.x,q.y),x=q.x,z=q.y;
  if(q.k==='pipe'){cyl(.05,.05,h,x,h/2,z,gr);turn('pr',[[.052,0],[.075,-.001],[.074,-.006],[.055,-.012],[.051,-.012]],x,h,z,wm)}
  else if(q.k==='det'){sh(x,h,z,.085);turn('det',[[.05,0],[.05,-.012],[.047,-.024],[.036,-.034],[.018,-.037],[0,-.037]],x,h,z,wm);ball(.005,x+.02,h-.036,z,mat({color:'#e0253a'}))}
  else if(q.k==='vent'){const r=q.r||.05;sh(x,h,z,r*1.5);turn('v'+r,[[r*1.12,0],[r*1.1,-.006],[r,-.01],[r*.9,-.006],[r*.88,-.001]],x,h,z,wm);cyl(r*.9,r*.9,.001,x,h-.001,z,mat({color:N?'#0a0a0b':'#4b4d51'}));turn('w'+r,[[r*.05,-.002],[r*.72,-.006],[r*.74,-.012],[r*.5,-.017],[0,-.019]],x,h,z,wm)}
  else if(q.k==='panel'){for(const e of[-1,1]){bx(.6,.014,.016,x,h-.007,z+e*.292,wm);bx(.016,.014,.568,x+e*.292,h-.007,z,wm)}bx(.568,.003,.568,x,h-.008,z,pan)}
  else if(q.k==='surf'){sh(x,h,z,.11);cyl(.056,.056,.008,x,h-.004,z,wm,40);turn('sf',[[.0585,0],[.06,-.002],[.06,-.026],[.0588,-.0285],[.056,-.03],[0,-.03]],x,h-.006,z,milkS,48);HA(x,h-.09,z,.7,.5)}
  else if(q.k==='spot2'){sh(x,h,z,.14);bx(.066,.006,.07,x,h-.003,z,bk);for(const d of[-.033,.033]){turn('s2',[[.035,0],[.035,-.004],[.0335,-.006],[.0325,-.006],[.0265,-.0045]],x+d,h,z,bk,40);turn('s3',[[.0275,0],[.0275,-.0015],[.0255,-.0015],[.025,0]],x+d,h-.0058,z,gr);cyl(.0255,.0255,.001,x+d,h-.0064,z,lens);HA(x+d,h-.04,z,.4,.5)}}
  else if(q.k==='pend'){sh(x,h,z,.11);turn('cup',CUP,x,h,z,br);cyl(.0025,.0025,.62,x,h-.335,z,bk,8);turn('nk',[[.004,0],[.012,-.004],[.022,-.012],[.024,-.03],[.024,-.05],[.034,-.056],[.036,-.066],[.033,-.07]],x,h-.62,z,br);ball(.12,x,h-.8,z,opal);HA(x,h-.8,z,1.1,.45)}
  else if(q.k==='plate'){sh(x,h,z,.32);turn('pl',[[.19,0],[.2,-.006],[.2,-.03],[.196,-.036],[.188,-.038]],x,h,z,wm,56);turn('pm',[[.189,0],[.185,-.012],[.165,-.026],[.12,-.038],[.06,-.045],[0,-.047]],x,h-.034,z,milkS,56);HA(x,h-.1,z,1.2,.42)}
  else if(q.k==='lus'){sh(x,h,z,.13);turn('cup',CUP,x,h,z,br);cyl(.006,.006,.47,x,h-.26,z,br,12);turn('hub',[[.006,0],[.018,-.008],[.024,-.03],[.034,-.045],[.036,-.062],[.024,-.082],[.01,-.094],[.012,-.104],[.006,-.114],[0,-.116]],x,h-.49,z,br);
   const t=add(gk('tor',()=>new T.TorusGeometry(.32,.008,14,72)),br);t.rotation.x=Math.PI/2;t.position.set(x,h-.55,z);
   for(let i=0;i<6;i++){const a=i*Math.PI/3,c=Math.cos(a),s=Math.sin(a),X=x+.32*c,Z=z+.32*s;rod([x+.02*c,h-.54,z+.02*s],[X,h-.55,Z],.006,br);turn('cu',[[.004,.012],[.02,.02],[.021,.017],[.017,-.004],[.012,-.018],[.004,-.022],[0,-.022]],X,h-.55,Z,br);ball(.026,X,h-.497,Z,lit);const g=ball(.058,X,h-.49,Z,glass);g.renderOrder=4;HA(X,h-.49,Z,.5,.42)}}
  else{sh(x,h,z,.085);turn('rim',RIM,x,h-.001,z,wm);cyl(.029,.029,.001,x,h-.0024,z,lens);HA(x,h-.035,z,.45,.6)}}
 /* гардина: у заглибленому профілі — темні доріжки для бігунків */
 for(const q of O.gars||[]){const dx=q.b[0]-q.a[0],dz=q.b[1]-q.a[1],len=Math.hypot(dx,dz);if(len<.05)continue;const ry=-Math.atan2(dz,dx),mx=(q.a[0]+q.b[0])/2,mz=(q.a[1]+q.b[1])/2,dk=mat({color:q.bk?(N?'#3a3732':'#63676d'):N?'#15130f':'#5b5e63'});
  for(const e of q.one?[0]:[-.26,.26])bx(len-.01,.003,.009,mx+q.n[0]*q.w*e,H+.032,mz+q.n[1]*q.w*e,dk,ry)}
 const rimL=mat({color:N?'#c9b48c':'#c4c7cb'}),milk=mat({color:N?'#ffe9bf':'#f3f4f4'});
 for(const l of O.lines){const dx=l.b[0]-l.a[0],dz=l.b[1]-l.a[1],len=Math.hypot(dx,dz);if(len<1e-4)continue;const mx=(l.a[0]+l.b[0])/2,mz=(l.a[1]+l.b[1])/2,ry=-Math.atan2(dz,dx),h=hAt(mx,mz),w=l.w||.04;
  /* шинопровід: корпус і дві світліші грані */
  const rail=()=>{bx(len+.03,.022,.034,mx,h-.011,mz,bk,ry);for(const e of[-1,1])bx(len+.03,.0015,.004,mx-dz/len*.014*e,h-.0225,mz+dx/len*.014*e,gr,ry)},slot=()=>bx(len+.035,.006,.035,mx,h-.002,mz,bk,ry);
  if(l.k==='brus')bx(len+.05,.01,.05,mx,h-.004,mz,mat({color:N?'#3a2716':'#8b5e34'}),ry);
  else if(l.k==='shafa')bx(len+.05,.01,.05,mx,h-.004,mz,mat({color:O.shk==='b'?(N?'#0f0f10':'#232528'):N?'#8d8578':'#e4e5e6'}),ry);
  else if(l.md&&l.md.length){/* модулі, поставлені на плані */const nt=l.k==='track',y0=nt?.022:.005;nt?rail():slot();
   for(const m of l.md){const P=t=>[l.a[0]+dx*t/len,l.a[1]+dz*t/len],q=P(m.t);
    if(m.k==='tspot'){bx(.11,.012,.024,q[0],h-y0-.004,q[1],bk,ry);spotH(q[0],h-y0,q[1]);continue}
    const y=nt?h-y0-.012:h-.0055;bx(m.L,nt?.024:.004,.03,q[0],y,q[1],bk,ry);const yb=y-(nt?.013:.003);
    bx(m.L*.97,.003,.022,q[0],yb,q[1],lit,ry);for(let i=0;i<7;i++){const c=P(m.t-m.L/2+m.L*(i+.5)/7);HA(c[0],yb-.01,c[1],.3,.13)}}}
  else if(l.k==='dtrack'&&l.old){slot();for(const[a,b]of dtS(len)){const t=(a+b)/2,x=l.a[0]+dx*t,z=l.a[1]+dz*t,L1=(b-a)*len;bx(L1,.006,.022,x,h-.004,z,lit,ry);for(let i=0;i<9;i++){const c=a+(b-a)*(i+.5)/9;HA(l.a[0]+dx*c,h-.012,l.a[1]+dz*c,.3,.13)}}}
  else if(l.k==='track'&&l.old){rail();const n=Math.max(1,Math.round(len/.6));for(let i=0;i<n;i++){const t=(i+.5)/n,x=l.a[0]+dx*t,z=l.a[1]+dz*t;bx(.11,.012,.024,x,h-.026,z,bk,ry);spotH(x,h-.022,z)}}
  /* світильників не поставили — трек порожній */
  else if(l.k==='dtrack')slot();
  else if(l.k==='track')rail();
  /* світлова лінія: край профілю → матовий розсіювач → яскрава середина; кожен шар трохи нижчий, тому кути й трійники сходяться чисто */
  else{bx(len+w+.007,.003,w+.007,mx,h-.001,mz,rimL,ry);bx(len+w,.005,w,mx,h-.0015,mz,milk,ry);bx(len+w*.55,.006,w*.55,mx,h-.002,mz,lit,ry)}}
 scene.add(G);
 /* глянець: під прозорою стелею — дзеркальна кімната */
 if(gl||sat){ceil.renderOrder=1;const M=G.clone();const c2=M.children[G.children.indexOf(ceil)];M.remove(c2);M.scale.y=-1;M.position.y=2*H;for(const q of[...M.children])if(q.isSprite)M.remove(q);scene.add(M)}
 scene.background=new T.Color(N?'#07080a':'#e9ebee');B={hasL:LT.hasL}}

/* ---------- камера ---------- */
const MG=.3;
function corners(){const o=O.o2,n=o.length,cx=[];const c=center();for(let i=0;i<n;i++){const p=o[i];for(const m of[.45,.7]){let l=Math.hypot(c[0]-p[0],c[1]-p[1])||1;/* по бісектрисі кута */
  const a=o[(i+n-1)%n],b=o[(i+1)%n],la=Math.hypot(a[0]-p[0],a[1]-p[1])||1,lb=Math.hypot(b[0]-p[0],b[1]-p[1])||1;let vx=(a[0]-p[0])/la+(b[0]-p[0])/lb,vy=(a[1]-p[1])/la+(b[1]-p[1])/lb,lv=Math.hypot(vx,vy);if(lv<.2){vx=(c[0]-p[0])/l;vy=(c[1]-p[1])/l;lv=1}
  const q=[p[0]+vx/lv*m,p[1]+vy/lv*m];if(inP(q[0],q[1],o)&&dPoly(q[0],q[1],o)>.25){cx.push([q,look(q)]);break}}}
 const wv=([q,[a]])=>O.ops.some(w=>{if(w.t==='d')return false;const x=(w.a[0]+w.b[0])/2-q[0],y=(w.a[1]+w.b[1])/2-q[1],l=Math.hypot(x,y)||1;return(x*Math.cos(a)+y*Math.sin(a))/l>.93})?1.25:1;cx.sort((a,b)=>b[1][1]*wv(b)-a[1][1]*wv(a));return cx.length?cx.slice(0,8):[[c,look(c)]]}
function center(){const o=O.o2;let best=null,bd=-1;const xs=o.map(p=>p[0]),zs=o.map(p=>p[1]),x0=Math.min(...xs),z0=Math.min(...zs),dx=Math.max(...xs)-x0,dz=Math.max(...zs)-z0;for(let i=1;i<12;i++)for(let j=1;j<12;j++){const x=x0+dx*i/12,z=z0+dz*j/12;if(inP(x,z,o)){const d=dPoly(x,z,o);if(d>bd){bd=d;best=[x,z]}}}return best||[xs[0],zs[0]]}
/* куди видно найдалі: сума довжин променів у секторі */
function look(q){const o=O.o2,n=o.length,K=48,d=[];for(let k=0;k<K;k++){const a=k/K*2*Math.PI,x=Math.cos(a),y=Math.sin(a);let t=1e9;for(let i=0;i<n;i++){const A=o[i],B=o[(i+1)%n],ex=B[0]-A[0],ey=B[1]-A[1],D=x*ey-y*ex;if(Math.abs(D)<1e-9)continue;const s=((A[0]-q[0])*ey-(A[1]-q[1])*ex)/D,u=((A[0]-q[0])*y-(A[1]-q[1])*x)/D;if(s>1e-4&&u>=-1e-6&&u<=1+1e-6)t=Math.min(t,s)}d.push(t>1e8?0:t)}
 let b=0,bs=-1;for(let k=0;k<K;k++){let s=0;for(let j=-6;j<=6;j++)s+=Math.min(8,d[(k+j+K)%K])*(7-Math.abs(j));if(s>bs){bs=s;b=k}}return[b/K*2*Math.PI,bs]}
function goCorner(i){const c=corners();ci=((i%c.length)+c.length)%c.length;const[q,[a]]=c[ci];cam.position.set(q[0],Math.min(1.6,O.H-.35),q[1]);yaw=a;pit=.16;zoomK=1;aim()}
function aim(){pit=Math.max(-1.3,Math.min(1.45,pit));const a=cam.aspect,h=a<1?58:78;/* кут огляду по ширині */let v=2*Math.atan(Math.tan(h*Math.PI/360)/a)*180/Math.PI;v=Math.min(84,Math.max(50,v));cam.fov=Math.max(18,Math.min(95,v/zoomK));cam.updateProjectionMatrix();const c=Math.cos(pit);cam.lookAt(cam.position.x+Math.cos(yaw)*c,cam.position.y+Math.sin(pit),cam.position.z+Math.sin(yaw)*c);draw()}
/* сяйво ламп не перевіряє глибину (інакше його ріже стеля), тож сховане за рогом вимикаємо самі */
function rend(){const o=O.o2,n=o.length,X=cam.position.x,Z=cam.position.z;for(const h of halos){let v=true;for(let i=0;i<n&&v;i++)if(cross(X,Z,h.position.x,h.position.z,o[i],o[(i+1)%n]))v=false;h.visible=v}R.render(scene,cam)}
function draw(){if(!raf&&O)raf=requestAnimationFrame(frame)}
function frame(t){raf=0;if(!O)return;const f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy[1],s=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joy[0],r=(keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0);
 const mv=Math.abs(f)>.05||Math.abs(s)>.05||r;if(mv){const dt=Math.min(.05,last?(t-last)/1000:.016),v=1.7*dt,X=cam.position.x,Z=cam.position.z,dx=(Math.cos(yaw)*f-Math.sin(yaw)*s)*v,dz=(Math.sin(yaw)*f+Math.cos(yaw)*s)*v,o=O.o2,d0=dPoly(X,Z,o),ok=(x,z)=>{if(!inP(x,z,o))return false;const d=dPoly(x,z,o);return d>MG||d>d0};
  if(ok(X+dx,Z+dz))cam.position.x+=dx,cam.position.z+=dz;else if(ok(X+dx,Z))cam.position.x+=dx;else if(ok(X,Z+dz))cam.position.z+=dz;last=t;yaw+=r*dt*1.6;rend();aim();return}
 last=0;rend()}
function size(){if(!R||!O)return;const w=cv.clientWidth||360,h=cv.clientHeight||600;R.setPixelRatio(Math.min(2,window.devicePixelRatio||1));R.setSize(w,h,false);cam.aspect=w/h;aim()}

window.R3D={WALL,FLOOR,FL,
 init(canvas,lost){if(R&&cv===canvas)return;cv=canvas;onLost=lost;R=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});R.toneMapping=T.NoToneMapping;cam=new T.PerspectiveCamera(60,1,.03,80);cam.rotation.order='YXZ';
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();O=null;R=null;trash=[];haloT=null;for(const c of[capC,discC])for(const k in c)delete c[k];onLost&&onLost()});
  const P=new Map();let d0=0;cv.addEventListener('pointerdown',e=>{try{cv.setPointerCapture(e.pointerId)}catch(x){}P.set(e.pointerId,[e.clientX,e.clientY]);d0=0});
  cv.addEventListener('pointermove',e=>{const p=P.get(e.pointerId);if(!p||!O)return;P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size>=2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(d0)zoomK=Math.max(.8,Math.min(4,zoomK*d/d0));d0=d}else{const k=cam.fov*Math.PI/180/(cv.clientHeight||600);yaw-=(e.clientX-p[0])*k;pit+=(e.clientY-p[1])*k}aim()});
  const up=e=>{P.delete(e.pointerId);d0=0};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('wheel',e=>{if(!O)return;e.preventDefault();zoomK=Math.max(.8,Math.min(4,zoomK*(e.deltaY>0?1/1.1:1.1)));aim()},{passive:false})},
 show(d,first){O=d;O.o2=d.o2||d.o;build();if(first){size();goCorner(0)}else{cam.position.y=Math.min(1.6,O.H-.35);aim()}return B},
 size,corner(){goCorner(ci+1)},reset(){goCorner(0)},joy(x,y){joy=[x,y];draw()},key(c,on){if(!O)return;keys[c]=on;draw()},
 /* знімок у більшому розмірі, без кнопок */
 shot(w,h){const pr=R.getPixelRatio(),c=document.createElement('canvas');c.width=w;c.height=h;const as=cam.aspect;R.setPixelRatio(1);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();rend();c.getContext('2d').drawImage(cv,0,0,w,h);R.setPixelRatio(pr);cam.aspect=as;size();return c},
 close(){O=null;keys={};joy=[0,0];if(raf)cancelAnimationFrame(raf);raf=0;for(const t of trash)t.dispose();trash=[];scene=null},
 _:{cam:()=>cam,yaw:()=>yaw,set(x,z,y,p,h){cam.position.set(x,h||1.6,z);yaw=y;pit=p;aim()},corners}}
})();
