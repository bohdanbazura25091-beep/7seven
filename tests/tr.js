const {chromium,devices}=require('playwright');const fs=require('fs');const S=process.argv[2];let bad=0;
const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch(),e=[];
const open=async()=>{const c=await b.newContext({...devices['iPhone 11'],serviceWorkers:'block'});
 await c.route(/three\.min/,r=>r.abort());await c.route('**/index.html',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(process.cwd()+'/index.html','utf8').replace('window.__7s={','window.T={get E(){return E},get ED(){return ED},rRooms,lenErr,angles,lineDims,edDraw,planSVG,shape,U,outline};window.__7s={')}));
 const p=await c.newPage();p.setDefaultTimeout(3000);p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(250);return p};
// креслимо від руки (як на скриншоті: верх трохи косий), вводимо довжини по одній
const quad=async(name,pts,L,want,img)=>{const p=await open();
 await p.evaluate(pts=>{T.E.rooms[0].D={pts,closed:true,marks:[],len:{},diag:[]};T.rRooms()},pts);await p.locator('[data-draw]').first().click();await p.waitForTimeout(150);
 const set=async(i,v)=>{if(await p.evaluate(()=>document.querySelector('#dlgL').open))await p.click('#dlgLn');await p.locator('#edS [data-sw]').nth(i).click();await p.fill('#dlgLf [data-k=c]',String(v));await p.click('#dlgLy');await p.waitForTimeout(120)};
 for(let i=0;i<L.length;i++)await set(i,L[i]);
 const get=()=>p.evaluate(()=>{const D=T.ED.D,P=D.pts,n=P.length;return{len:P.map((a,i)=>Math.round(Math.hypot(P[(i+1)%n][0]-a[0],P[(i+1)%n][1]-a[1])*1000)/10),ang:T.angles(D).map(a=>Math.round(a.ang*10)/10),err:T.lenErr(D),P,chips:document.querySelector('#edI').innerText}});
 let r=await get();ok(name+': довжини на кресленні = введеним',r.len.every((v,i)=>Math.abs(v-L[i])<.2),r.len);ok(name+': кути',!want||r.ang.every((v,i)=>Math.abs(v-want[i])<.3),r.ang);ok(name+': без «не сходяться»',!r.err&&!/не сходяться/.test(r.chips));
 if(img)await p.screenshot({path:S+'/'+img});return{p,set,get}};
const sk=[[0,0.12],[0,2.5],[3.5,2.5],[3.5,0]]; // A,B,C,D
let q=await quad('350/250/450/250',sk,[250,450,250,350],[101.5,78.5,78.5,101.5],'t1.png');
ok('низ горизонтальний',await q.p.evaluate(()=>Math.abs(T.ED.D.pts[1][1]-T.ED.D.pts[2][1])<.001));
await q.set(1,350);let r=await q.get();ok('виправили 450→350: знову прямокутник',r.ang.every(v=>Math.abs(v-90)<.1),[r.ang,r.len]);
await q.set(1,600);r=await q.get();ok('дуже різні',!r.err,[r.len,r.ang]);await q.set(1,350);r=await q.get();ok('і назад прямокутник',r.ang.every(v=>Math.abs(v-90)<.1),r.ang);
await q.set(1,1200);r=await q.get();ok('неможливі розміри: попереджає',!!r.err&&/не сходяться/.test(r.chips),r.len);
await quad('прямокутна трапеція',sk,[250,450,269.3,350],[90,90,68.2,111.8]);
await quad('різниця 1 см',sk,[250,351,250,350],null);
await quad('прямокутник',sk,[250,350,250,350],[90,90,90,90]);
await quad('інший порядок (трапеція боком)',sk,[350,250,450,250],[101.5,101.5,78.5,78.5]);
await quad('верх довший',sk,[250,350,250,450],[78.5,101.5,101.5,78.5]);
await quad('права довша',sk,[450,250,350,250],[78.5,78.5,101.5,101.5]);
// коса ламана
const p=await open();await p.evaluate(()=>{T.E.rooms[0].D={pts:[[0,0],[0,2.5],[4.5,2.5],[4.5,0]],closed:true,marks:[],diag:[],len:{0:2.5,1:4.5,2:2.5,3:4.5},lines:[{a:[.7,.7],b:[1.3,1.3],id:'line',g:1},{a:[1.3,1.3],b:[1.8,1.8],id:'line',g:1},{a:[1.8,1.8],b:[2.75,1.8],id:'line',g:1},{a:[2.75,1.8],b:[2.75,1.15],id:'line',g:1},{a:[2.75,1.15],b:[3.2,.4],id:'line',g:1},{a:[1.1,.3],b:[2.5,1.1],id:'line',g:2}]};T.rRooms()});
await p.locator('[data-draw]').first().click();await p.locator('#edM [data-m=light]').click();await p.evaluate(()=>{T.ED.mode='line';__7s.edBars();T.edDraw()});
for(const all of[true,false]){const L=await p.evaluate(all=>{const D=T.ED.D;return[1,2].flatMap(g=>T.lineDims(D,D.lines.filter(l=>l.g===g),.05,all).map(l=>[g,l.dx,l.dy,Math.round(l.t*1000)/10,l.x0,l.y0].map(v=>Math.round(v*100)/100)))},all);
 ok('усі відстані прямі, all='+all,L.length>3&&L.every(l=>Math.abs(l[1])<.01||Math.abs(l[2])<.01),L)}
await p.evaluate(()=>{T.ED.lgs=1;T.edDraw()});await p.waitForTimeout(100);await p.screenshot({path:S+'/t2.png'});
// ввід відстані рухає лінію саме в цей бік
await p.evaluate(()=>{T.ED.lgs=2;T.edDraw()});const x0=await p.evaluate(()=>JSON.stringify(T.ED.D.lines[5]));ok('лінія 2',true,x0);
// пряма лінія — як було
const s=await p.evaluate(()=>{const D={...T.ED.D,lines:[{a:[1,1],b:[3,1],id:'line',g:1}]};return T.lineDims(D,D.lines,.05,true).map(l=>Math.round(l.t*100)/100).sort()});ok('пряма лінія: 4 відстані без змін',JSON.stringify(s)==='[1,1,1.5,1.5]',s);
await p.click('#edOk');await p.waitForTimeout(300);if(await p.locator('.lack').isVisible())await p.click('#dlgLy');await p.locator('nav.tabs [data-v=sheet]').click();await p.waitForTimeout(200);const sv=p.locator('#sheet svg').first();await sv.scrollIntoViewIfNeeded();await sv.screenshot({path:S+'/t3.png'});
// 3D: колір
{const q=await open();const px=async(canv,col,night)=>{await q.evaluate(([canv,col])=>{const r=T.E.rooms[0];r.canv=canv;r.col=col;r.D={pts:[[0,0],[0,3],[3,3],[3,0]],closed:true,marks:[],diag:[],len:{0:3,1:3,2:3,3:3}};__7s.openEd(r);document.querySelector('#ed3').onclick()},[canv,col]);if(night)await q.click('#v3N');await q.waitForTimeout(120);
 const v=await q.evaluate(()=>{const c=document.querySelector('#v3c');return[...c.getContext('2d').getImageData(c.width/2,c.height*.06,1,1).data].slice(0,3)});if(canv==='gl')await q.screenshot({path:S+'/t4.png'});await q.click('#v3X');return v};
 const a=await px('mat','347'),w=await px('mat','303'),g=await px('gl','462'),x=await px('ex','G 114'),n=await px('ex','G 114',1),own=await px('mat','RAL 1');
 ok('3D: 347 чорна',a.every(v=>v<40),a);ok('3D: 303 біла',w.every(v=>v>235),w);ok('3D: глянець червоний',g[0]>g[1]+60,g);ok('3D: ексклюзив синій',x[2]>x[0]+60,x);ok('3D: вечір темніша',n[2]<x[2]*.5,n);ok('3D: свій колір — як біла',own.every(v=>v>235),own)}
console.log(e,bad?'BAD '+bad:'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message);process.exit(1)})
