const {chromium}=require('playwright');const fs=require('fs');const S=process.argv[2];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
const SRC='/root/.claude/uploads/608b099e-82bb-5185-86da-58845cd8cb6a/d9469814-__________.glc';
(async()=>{const b=await chromium.launch(),e=[];const mk=async f=>{const c=await b.newContext({serviceWorkers:'block'});await c.route('**/index.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(f,'utf8').replace('window.__7s={','window.T={toGlc,parseGlc,get E(){return E},prodOf,enc1251};window.__7s={')}));const p=await c.newPage();p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(300);return p};
const p=await mk(process.cwd()+'/index.html');const src=new TextDecoder('windows-1251').decode(fs.readFileSync(SRC));
const pr=async t=>p.evaluate(t=>{const x=T.parseGlc(t,'a.glc');return x},t);
const est=await pr(src);ok('ваш файл прочитано',est.rooms.length===1&&est.rooms[0].D.cuts.length===1,est.rooms[0].D.cuts);
const out=async es=>p.evaluate(es=>T.toGlc(es).txt,es);const o=await out(est);
const cut=(t,a,z)=>{const L=t.split(/\r?\n/);return L.slice(L.indexOf(a),L.indexOf(z)+1)};
const pts=t=>cut(t,'POINTS','POINTSEND').filter(l=>/^Angle/.test(l)).map(l=>l.slice(11).split(',').map(Number));const org=t=>{const q=pts(t);return[Math.min(...q.map(x=>x[0])),Math.min(...q.map(x=>x[1]))]};
const nrm=(t,L)=>{const[a,c]=org(t);return L.map(l=>/^Po(Beg|End) /.test(l)?l.slice(0,6)+l.slice(6).split(',').map((v,i)=>Math.round((+v-(i?c:a))*10)/10).join(','):l)};
const A=nrm(src,cut(src,'VIREZS','VIREZSEND')),B=nrm(o,cut(o,'VIREZS','VIREZSEND'));ok('блок VIREZS рядок у рядок',JSON.stringify(A)===JSON.stringify(B),A.length);if(JSON.stringify(A)!==JSON.stringify(B))console.log(A.map((l,i)=>l===B[i]?'':l+' | '+B[i]).filter(Boolean));
const A2=nrm(src,cut(src,'VrzCount 1','OneGVirezEnd')),B2=nrm(o,cut(o,'VrzCount 1','OneGVirezEnd'));ok('блок зони рядок у рядок',A2.length>5&&JSON.stringify(A2)===JSON.stringify(B2),A2.length);
const L=o.split('\r\n'),i=L.indexOf('VrzCount 1');ok('місце в зоні',L[i-1]==='HandMade False'&&L[L.indexOf('OneGVirezEnd')+1]==='OneZoneEND');
const G=t=>Object.fromEntries(cut(t,'GValsBegin','GValsEnd').slice(1,-1).map(l=>l.split(' ')));const g1=G(src),g2=G(o);ok('підсумки A B D E F M O',['A','B','D','E','F','M','O'].every(k=>Math.abs(g1[k]-g2[k])<.011),[g1,g2]);ok('GgoAllSqw',/GgoAllSqw 16\r/.test(o));
// складні
const sh=[[0,0],[5,0],[5,4],[2,4],[2,3],[0,3]],rot=(P,d)=>{const t=d*Math.PI/180;return P.map(([x,y])=>[x*Math.cos(t)-y*Math.sin(t),x*Math.sin(t)+y*Math.cos(t)])};
const room=(P,cuts,n)=>({...est.rooms[0],id:n,name:n,D:{pts:P,closed:true,marks:[],len:{},cuts}});
const one=rot([[2.5,1]],20)[0];
const big={...est,rooms:[room(sh,[{t:'c',x:1,y:1,w:.3,h:.3},{t:'p',pts:[[3,1],[4,1],[4,2],[3.5,1.5],[3,2]],len:{}},{t:'r',x:4,y:3,w:.6,h:.4}],'a'),room(rot(sh,20),[{t:'c',x:one[0],y:one[1],w:.5,h:.5}],'b'),room([...sh].reverse(),[],'c')]};
const t=await out(big),back=await pr(t);const R=back.rooms;ok('3 кімнати, вирізи на своїх',R.map(r=>(r.D.cuts||[]).length).join()==='3,1,0');
const k=R[0].D.cuts;ok('типи',k.map(c=>c.t).join()==='c,p,r',k.map(c=>[c.t,c.x,c.y,c.w,c.h]));
const rel=await p.evaluate(({a,b})=>{const d=(P,c)=>P.map(q=>Math.hypot(q[0]-c.x,q[1]-c.y));return a.map((r,i)=>(r.D.cuts||[]).map((c,j)=>{const cc=c.t==='p'?{x:3.5,y:1.5}:c;return Math.max(...d(r.D.pts,cc).map((v,m)=>Math.abs(v-d(b[i].D.pts,b[i].D.cuts[j])[m])))}))},{a:big.rooms,b:R});ok('відстані від вирізу до всіх кутів збереглися (без дзеркала)',rel.flat().every(v=>v<.004),rel);
ok('кути: 5+1 стелі, 4+1 і 4 вирізів',cut(t,'GValsBegin','GValsEnd').includes('E 13')&&cut(t,'GValsBegin','GValsEnd').includes('F 2'),cut(t,'GValsBegin','GValsEnd').slice(1,14));
ok('номери точок без повторів',(()=>{const z=t.slice(t.indexOf('VIREZS'),t.indexOf('VIREZSEND')).match(/PoNumber1 (\d+)/g).map(x=>+x.slice(10));return new Set(z).size===z.length&&Math.min(...z)===6})());ok('без NaN',!/NaN|undefined|Infinity/.test(t));
// без вирізів — файл як був
const q=await mk(S+'/old103.html');const nc={...big,rooms:big.rooms.map(r=>({...r,D:{...r.D,cuts:[]}}))};const f=x=>x.replace(/[0-9A-F]{8}-[0-9A-F-]{27}/g,'G');const n1=f(await out(nc)),n0=f(await q.evaluate(x=>T.toGlc(x).txt,nc));ok('без вирізів файл не змінився',n0===n1);
fs.mkdirSync(S+'/out',{recursive:true});
const ex={...est,client:{name:'Тест',phone:'',addr:'Проба вирізів',date:'2026-12-22'},rooms:[room([[0,0],[0,3],[4,3],[4,0]],[{t:'r',x:1.3,y:.7,w:.6,h:.4},{t:'c',x:3.2,y:2.3,w:.3,h:.3}],'Проба')]};
const by=await p.evaluate(x=>[...T.enc1251(T.toGlc(x).txt)],ex);fs.writeFileSync(S+'/out/Proba-vyrizy.glc',Buffer.from(by));ok('пробний файл',by.length>2000,by.length);
console.log(e,bad||e.length?'BAD':'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message);process.exit(1)})
