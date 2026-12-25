const {chromium,devices}=require('playwright');const fs=require('fs');const S=process.argv[2];let bad=0;
const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 11'],defaultBrowserType:undefined,serviceWorkers:'block'});const p=await c.newPage();p.setDefaultTimeout(4000);const err=[];
p.on('pageerror',e=>err.push(e.message));p.on('console',m=>m.type()==='error'&&err.push(m.text()));
await p.route('**/index.html',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(process.cwd()+'/index.html','utf8').replace('window.__7s={','window.T={get ED(){return ED},draw:()=>{edBars();edDraw()},sv,llCalc,lInfo};window.__7s={')}));
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(600);
if(!await p.locator('[data-pick]').count())await p.getByText('Додати приміщення').first().click();
await p.locator('[data-pick]').first().click();await p.locator('#dlgLf [data-k2]').nth(3).click();await p.waitForTimeout(400);
await p.evaluate(()=>{const D=T.ED.D;D.pts=[[0,0],[2.5,0],[2.5,.5],[3.5,.5],[3.5,2.5],[0,2.5]];D.len=[2.5,.5,1,2,3.5,2.5];D.closed=true;D.lines=D.lines||[];T.draw()});
await p.locator('#edM button[data-m=light]').click();await p.locator('#edP [data-k=line]').first().click();await p.waitForTimeout(200);
await p.evaluate(()=>{T.ED.vb={x:-1,y:-1.5,w:5.5,h:5.5*T.sv.clientHeight/T.sv.clientWidth};T.draw()});
const xy=q=>p.evaluate(q=>{const r0=T.sv.clientWidth/T.sv.clientHeight,h=Math.max(3.8,4.2/r0);T.ED.vb={x:1.75-h*r0/2,y:-.4,w:h*r0,h};T.draw();const m=T.sv.getScreenCTM(),P=T.sv.createSVGPoint();P.x=q[0];P.y=q[1];const r=P.matrixTransform(m);return[r.x,r.y]},q);
const drag=async(a,b,mid)=>{const A=await xy(a),B=await xy(b);await p.mouse.move(...A);await p.mouse.down();for(let i=1;i<=8;i++)await p.mouse.move(A[0]+(B[0]-A[0])*i/8,A[1]+(B[1]-A[1])*i/8);if(mid)await p.screenshot({path:S+'/'+mid});await p.mouse.up();await p.waitForTimeout(60)};
const tap=async a=>{const A=await xy(a);await p.mouse.click(...A);await p.waitForTimeout(60)};
const st=()=>p.evaluate(()=>({L:T.ED.D.lines.map(l=>({a:l.a,b:l.b,g:l.g,ang:+(Math.atan2(l.a[1]-l.b[1],l.b[0]-l.a[0])*180/Math.PI).toFixed(2)})),s:T.ED.lstart}));
const reset=()=>p.evaluate(()=>{T.ED.D.lines=[];T.ED.lstart=T.ED.lgs=T.ED.lg=null;T.draw()});

let x;const parts=()=>p.evaluate(()=>{const L=T.llCalc(T.ED.D);return[...L.A.nodes.values()].filter(n=>n.rays.length>1&&n.status!=='straight').map(n=>n.rays.length+':'+(n.part?n.part.code||n.part.name:'?'))});
const opts=()=>p.$$eval('#dlgLf [data-k2]',b=>b.map(x=>x.textContent));
const pick=async t=>{await p.locator('#dlgLf [data-k2]',{hasText:t}).first().click();await p.waitForTimeout(80)};
const set=L=>p.evaluate(L=>{T.ED.D.lines=L.map(([a,b,g])=>({a,b,g,id:T.ED.lid}));T.ED.lstart=null;T.ED.lgs=1;T.draw()},L);
const tch=()=>p.evaluate(()=>{const P=T.ED.D.lines;return P.map(l=>[l.a.map(v=>+v.toFixed(3)),l.b.map(v=>+v.toFixed(3)),l.g])});
// пряма: додати точку -> меню -> Т
await set([[[.4,1.5],[2.4,1.5],1]]);await p.locator('#edA [data-a=ladd]').click();await tap([1.4,1.5]);x=await st();ok('point added',x.L.length===2);
await tap([1.4,1.5]);console.log(await opts());await p.screenshot({path:S+'/menu1.png'});await pick('Т-подібне');x=await st();ok('tee: №6',(await parts()).join()==='3:6',[x.L.length,await parts()]);
ok('ends counted 3',await p.evaluate(()=>Object.values(T.lInfo(T.ED.D))[0].e)===3);
await tap([1.4,1.5]);console.log(await opts());await pick('Перехрестя');ok('tee->cross №7',(await parts()).join()==='4:7',await parts());await p.screenshot({path:S+'/cross.png'});
let b4=await tch();await drag([.8,1.5],[.8,1.75]);let a4=await tch();ok('structure moves together',a4.every((l,i)=>Math.abs(l[0][1]-b4[i][0][1]-.25)<.02&&Math.abs(l[1][1]-b4[i][1][1]-.25)<.02),a4);
await p.locator('#edU').click();
await p.evaluate(()=>{T.ED.lgs=1;T.draw()});await drag([1.4,1.5],[1.7,1.52]);a4=await tch();const nn=a4[0][1];ok('node drag keeps all joined',a4.filter(l=>[l[0],l[1]].some(q=>Math.hypot(q[0]-nn[0],q[1]-nn[1])<.001)).length===4&&nn[0]>1.5&&a4[2][1][0]===nn[0]&&a4[3][1][0]===nn[0],a4);
// 60° кут, як на скріншоті
const cc=Math.cos(Math.PI/6),q=[1+.9*cc,1.0+.45];await set([[[1,2.3],[1,1],1],[[1,1],q,1],[q,[q[0],.7],1]]);console.log(await parts());
await tap(q);const o60=await opts();console.log(o60);await p.screenshot({path:S+'/menu2.png'});await pick('Перехрестя');ok('60 corner -> cross №8',(await parts()).includes('4:8'),await parts());await p.screenshot({path:S+'/x60.png'});
// вести самому
await set([[[1,2.3],[1,1],1],[[1,1],[2,1],1]]);await tap([1,1]);await pick('Вести самому');x=await st();ok('free branch start',x.s&&Math.abs(x.s[0]-1)<1e-6);await drag([1,1],[.5,1.02]);x=await st();ok('free branch drawn',x.L.length===3&&(await parts()).join()==='3:6',await parts());
await p.locator('#edA [data-a=ldone]').click();
// довжина відрізка зсуває прикріплену гілку
await set([[[.4,1.5],[1.4,1.5],1],[[1.4,1.5],[2.2,1.5],1],[[1.4,1.5],[1.4,2],2]]);await tap([.75,1.5]);await p.locator('#dlgLf input[data-k=L]').fill('120');await p.locator('#dlgLy').click();await p.waitForTimeout(80);a4=await tch();ok('length edit carries branch',Math.abs(a4[2][0][0]-1.6)<1e-6&&Math.abs(a4[2][1][0]-1.6)<1e-6&&Math.abs(a4[1][1][0]-2.4)<1e-6,a4);
// трек без каталогу
await p.evaluate(()=>{T.ED.D.lines=[{a:[1,2],b:[1,1],g:1,id:'trek'},{a:[1,1],b:[2,1],g:1,id:'trek'}];T.ED.lgs=1;T.draw()});await tap([1,1]);console.log('трек',await opts());await pick('Перехрестя');ok('track cross',(await tch()).length===4);
const mid=async(a,b,button)=>{await p.mouse.move(...a);await p.mouse.down({button});await p.mouse.move((a[0]+b[0])/2,(a[1]+b[1])/2);await p.mouse.move(...b);await p.mouse.up({button});await p.waitForTimeout(60)};
await set([]);const m0=await xy([1,1.5]),vx=()=>p.evaluate(()=>T.ED.vb.x);let v0=await vx();await mid(m0,[m0[0]+60,m0[1]+10],'middle');ok('wheel press pans, no line',(await tch()).length===0&&(await st()).s==null&&Math.abs(await vx()-v0)>.2);
await mid(m0,m0,'middle');v0=await vx();await mid(m0,[m0[0]+60,m0[1]],'right');ok('wheel click / right button do nothing',(await tch()).length===0&&(await st()).s==null&&await vx()===v0);
ok('console clean',!err.length,err);await b.close();process.exit(bad?1:0)})().catch(e=>{console.error(String(e).slice(0,600));process.exit(2)})
