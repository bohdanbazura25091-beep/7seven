let bad=0;const chk=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x||'')};const {chromium,devices}=require('playwright');const fs=require('fs');const S=process.argv[2],port=process.argv[3]||8765,old=process.argv[4]==='old';
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 11'],serviceWorkers:'block'});const p=await c.newPage();const er=[];p.on('pageerror',e=>er.push(e.message));p.on('console',m=>m.type()==='error'&&er.push(m.text()));
await p.addInitScript(()=>{});await p.route('**/index.html',async r=>{let t=fs.readFileSync(process.cwd()+'/index.html','utf8').replace('window.__7s={','window.T={get ED(){return ED},get E(){return E},openEd,rSheet,makePDF,diagDlg,diagFit,solve,edDraw,fit,angles,rRooms,planLabels,mmFix,needDiag};window.__7s={');await r.fulfill({contentType:'text/html; charset=utf-8',body:t})});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(700);
await p.evaluate(()=>{const P=[[0,0],[1.5,0],[1.5,.145],[3.8,.145],[3.8,-.4],[5.2,-.4],[5.2,1.5],[5.05,1.5],[5.05,3.2],[4.53,3.2],[4.53,3.75],[2.6,3.75],[2.6,3.6],[1.0,3.6],[1.0,3.0],[0,3.0]];
 const n=P.length,len={};P.forEach((a,i)=>{const q=P[(i+1)%n];len[i]=Math.round(Math.hypot(q[0]-a[0],q[1]-a[1])*1e4)/1e4});
 const D={pts:P,closed:true,len,diag:[],arc:{},marks:[],lines:[],prof:{},au:{}};E0=T.E;E0.client={...E0.client,name:'Тестовий Клієнт',phone:'000',addr:'вул. Прикладна, 1'};
 const r=E0.rooms[0];r.name='Кухня';r.mode='draw';r.D=D;const mk=(k,d)=>[[0,6],[0,9],[1,11],[3,12],[5,14],[2,8],[6,13],[4,10],[7,15]].slice(0,k).map(([a,b],i)=>({a,b,L:Math.round((Math.hypot(P[a][0]-P[b][0],P[a][1]-P[b][1])+d[i%d.length])*1e3)/1e3}));
 D.diag=mk(9,[.02,-.015,.01]);T.solve(D);
 const r2=JSON.parse(JSON.stringify(r));r2.id='zz';r2.name='Спальня';r2.D={...r2.D,pts:[[0,0],[4,0],[4,3],[0,3]],len:{0:4,1:3,2:4,3:3},diag:[],marks:[{id:(T.E.items||[{}])[0]?.id,x:1,y:1}]};E0.rooms.push(r2);
 T.mk=mk;T.P=P});
const txt=await p.evaluate(async()=>{const b=await T.makePDF();const a=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)});
fs.writeFileSync(`${S}/${old?'old':'one'}.pdf`,Buffer.from(txt,'base64'));
if(!old){const o=await p.evaluate(()=>T.mmFix(()=>{const D=T.E.rooms[0].D,L=T.planLabels(D,.15).b;let k=0;for(let i=0;i<L.length;i++)for(let j=0;j<i;j++){const a=L[i],b=L[j];const v=Math.max(0,Math.min(a.X,b.X)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.Y,b.Y)-Math.max(a.y,b.y));if(v>.0005)k++}return k+'/'+L.length}));chk('overlaps',o.startsWith('0/'),o);
 // діагоналі
 const g=async()=>p.evaluate(()=>JSON.stringify(T.ED.D.pts));
 await p.evaluate(()=>{const r=T.E.rooms[0];r.D.pts=T.P.map(q=>[...q]);r.D.diag=[];T.openEd(r)});await p.evaluate(()=>document.querySelector('#edM [data-m=diag]').click());
 const a=await g();for(const[x,y,v]of[[0,6,'545'],[0,9,'555'],[3,12,'369']]){await p.evaluate(([x,y])=>{T.diagDlg(x,y)},[x,y]);await p.waitForTimeout(150);await p.locator('dialog[open] input').first().fill(v);await p.locator('dialog[open] button').filter({hasText:/OK|Гаразд|Зберегти|Готово|Так/}).first().click();await p.waitForTimeout(150)}
 chk('shape same',a===await g());await p.screenshot({path:S+'/d1.png'});
 await p.click('[data-a=dfit]');await p.waitForTimeout(300);await p.screenshot({path:S+'/d2.png'});await p.click('#dlgLn');chk('after no',a===await g());
 await p.click('[data-a=dfit]');await p.waitForTimeout(200);await p.click('#dlgLy');await p.waitForTimeout(200);chk('after yes',a!==await g()&&await p.locator('[data-a=dfit]').count()===0);await p.evaluate(()=>{T.fit();T.edDraw()});await p.screenshot({path:S+'/d3.png'});
 await p.evaluate(()=>document.querySelector('#edU')&&document.querySelector('#edU').click());chk('undo',a===await g()&&await p.locator('[data-a=dfit]').count()===1)}
console.log(er.length||bad?'BAD':'ALL OK',er);await b.close()})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
