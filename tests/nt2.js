const {chromium}=require('playwright');const S=process.argv[2];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const c=await b.newContext({viewport:{width:1100,height:800},serviceWorkers:'block'}),p=await c.newPage(),e=[];p.setDefaultTimeout(12000);p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(300);
const op=l=>p.evaluate(l=>{const r=__7s.E.rooms[0];r.name='Спальня';r.D={closed:true,h:2.7,pts:[[0,0],[0,4],[5,4],[5,0]],diag:[],len:{0:4,1:5,2:4,3:5},prof:{},ops:[],marks:[],lines:l};document.querySelector('#ed').classList.add('hide');__7s.openEd(r)},l);
await op([]);await p.click('#edM [data-m=prof]');await p.locator('#edP button',{hasText:'Ніша під шафу'}).click();await p.waitForTimeout(200);
const at=(x,y)=>p.evaluate(([x,y])=>{const s=document.querySelector('#sv'),q=s.createSVGPoint();q.x=x;q.y=y;const t=q.matrixTransform(s.getScreenCTM());return[t.x,t.y]},[x,y]);
const dr=async(a,b)=>{const A=await at(...a),B=await at(...b);await p.mouse.move(...A);await p.mouse.down();await p.mouse.move((A[0]+B[0])/2,(A[1]+B[1])/2,{steps:4});await p.mouse.move(...B,{steps:4});await p.mouse.up();await p.waitForTimeout(150)};
await dr([1,.6],[4,.6]);const l1=await p.evaluate(()=>__7s.ED.D.lines);ok('ніша малюється одним рухом',l1.length===1&&l1[0].id==='shafa'&&Math.abs(l1[0].a[0]-1)<.2,l1);
await p.locator('#edP button',{hasText:'Брус'}).click();await p.waitForTimeout(150);ok('перемкнулось на брус',/Новий брус/.test(await p.innerText('#edA')),await p.innerText('#edA'));
await dr([1,3],[4,3]);const l2=await p.evaluate(()=>__7s.ED.D.lines.map(l=>l.id).join());ok('поруч брус',l2==='shafa,brus',l2);
// торкнулись ніші -> кнопки про нішу
{const A=await at(2,.6);await p.mouse.click(...A);await p.waitForTimeout(200);ok('дотик до ніші вмикає нішу',/Видалити нішу/.test(await p.innerText('#edA')),await p.innerText('#edA'))}
const v=await p.evaluate(()=>{const s=__7s.S,f=(l)=>{const r=__7s.E.rooms[0];r.D.lines=l;const q=__7s.geo?__7s.geo(r):null,w=__7s.vars(r);return w};const a=f([]),n=f([{a:[1,1],b:[4,1],id:'shafa',g:1}]),t=f([{a:[1,1],b:[4,1],id:'ntrek',g:1}]);return{a,n,t}}).catch(x=>x.message);console.log(JSON.stringify(v).slice(0,900));
await op([{a:[.6,1],b:[4.4,1],id:'ntrek',g:1},{a:[.6,2],b:[4.4,2],id:'trek',g:2},{a:[.6,3],b:[4.4,3],id:'brus',g:3},{a:[.6,3.6],b:[4.4,3.6],id:'shafa',g:4}]);await p.click('#edM [data-m=light]');await p.waitForTimeout(300);await p.screenshot({path:S+'/z1.png'});
const t=await p.evaluate(()=>{const d=__7s.rDoc.toString().length;__7s.rDoc();return document.body.innerText.length&&[...document.querySelectorAll('*')].filter(x=>x.children.length===0&&/Ніша під шафу|Накладний трек/.test(x.textContent)).map(x=>x.textContent).slice(0,8)});console.log(t);
await p.evaluate(()=>document.querySelector('#ed3').onclick());await p.waitForFunction(()=>window.R3D&&!document.querySelector('#v3B').classList.contains('hide'));await p.waitForTimeout(400);await p.click('#v3N');await p.waitForTimeout(300);await p.evaluate(()=>R3D._.set(.5,3.8,-.85,.5));await p.waitForTimeout(500);await p.screenshot({path:S+'/z2.png'});
ok('без помилок',!e.length,e);console.log(bad?'BAD':'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message.slice(0,500));process.exit(1)})
