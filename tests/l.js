const {chromium,devices}=require('playwright');const fs=require('fs');const S=process.argv[2];let bad=0;
const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 11'],defaultBrowserType:undefined,serviceWorkers:'block'});const p=await c.newPage();p.setDefaultTimeout(4000);const err=[];
p.on('pageerror',e=>err.push(e.message));p.on('console',m=>m.type()==='error'&&err.push(m.text()));
await p.route('**/index.html',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(process.cwd()+'/index.html','utf8').replace('window.__7s={','window.T={get ED(){return ED},draw:()=>edDraw(),sv};window.__7s={')}));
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
await drag([.4,1.6],[2.1,1.65]);let x=await st();ok('drag = one straight line, no leftover dot',x.L.length===1&&x.L[0].ang===0&&!x.s,x);
await drag([2.4,1.0],[3.2,1.05]);x=await st();ok('second drag = separate line',x.L.length===2&&x.L[0].g!==x.L[1].g&&!x.s);
await reset();await tap([.4,1.6]);await tap([2.1,1.6]);x=await st();ok('tap chain keeps dot',x.L.length===1&&x.s);
await drag([1,1.6],[1,1.2]);x=await st();ok('dot travels with dragged line',x.s&&Math.hypot(x.s[0]-x.L[0].b[0],x.s[1]-x.L[0].b[1])<1e-6,x);
const e=x.s;for(const[deg]of[[45],[60],[30],[120],[135]]){await reset();await tap([1.5,1.6]);const D0=(await st()).s;const t=(deg+5)*Math.PI/180;await drag(D0,[D0[0]+Math.cos(t)*.9,D0[1]-Math.sin(t)*.9],deg===45?'ghost.png':0);x=await st();ok('drag snaps to '+deg,x.L.length===1&&Math.abs(x.L[0].ang-deg)<.05,x.L[0]&&x.L[0].ang)}
// продовження: кут відносно попередньої
await reset();await tap([.5,2]);await tap([1.5,2]);let s=(await st()).s;await drag(s,[s[0]+.7,s[1]-.62]);x=await st();ok('corner 135 continuing',x.L.length===2&&x.L[0].g===x.L[1].g&&Math.abs(x.L[1].ang-45)<.05&&x.s,x.L.map(l=>l.ang));
await p.locator('#edA [data-a=ldone]').click();
// тягнемо поворот і кінець
await drag(x.L[1].b,[x.L[1].b[0]+.22,x.L[1].b[1]+.2]);x=await st();ok('end drag snaps',[30,45,0,60].some(a=>Math.abs(x.L[1].ang-a)<.1),x.L.map(l=>l.ang));
await drag(x.L[0].b,[x.L[0].b[0]+.35,x.L[0].b[1]-.05]);x=await st();ok('corner drag snaps, joined',Math.hypot(x.L[0].b[0]-x.L[1].a[0],x.L[0].b[1]-x.L[1].a[1])<1e-6&&Math.abs(x.L[0].ang%15)<.1&&Math.abs(x.L[1].ang%15)<.1,x.L.map(l=>l.ang));
// трійник
await reset();await drag([.4,1.2],[2.2,1.2]);await drag([1.3,2.2],[1.33,1.25]);x=await st();ok('tee lands on line',x.L.length===2&&Math.abs(x.L[1].b[1]-x.L[0].a[1])<1e-3,x.L[1]);

await p.locator('#edU').click();x=await st();ok('undo',x.L.length===1);
// вільні кути, поза кімнатою — панорама
await p.locator('#edO').click();await reset();await drag([.5,2.1],[1.5,1.8]);x=await st();ok('free angle when off',x.L.length===1&&Math.abs(x.L[0].ang-16.7)<2,x.L[0].ang);
const v=await p.evaluate(()=>T.ED.vb.x);await drag([.5,3.2],[1.2,3.4]);ok('outside room pans/no line',(await st()).L.length===1);
await p.locator('#edM button[data-m=wall]').click();ok('button label back',(await p.textContent('#edO')).includes('90'));
await p.locator('#edM button[data-m=light]').click();await p.locator('#edP [data-k=line]').first().click();await reset();await drag([.4,1.6],[2.1,1.65]);await p.screenshot({path:S+'/after.png'});ok('console clean',!err.length,err);await b.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(2)})
