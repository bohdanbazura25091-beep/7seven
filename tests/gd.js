const {chromium}=require('playwright');const S=process.argv[2];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const c=await b.newContext({viewport:{width:393,height:800},serviceWorkers:'block',deviceScaleFactor:1}),p=await c.newPage(),e=[];p.setDefaultTimeout(6000);p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(300);
const op=(x={})=>p.evaluate(x=>{const r=__7s.E.rooms[0];r.name='Спальня';r.D={closed:true,h:2.7,pts:[[0,0],[4,0],[4,5],[0,5]],diag:[],len:{0:4,1:5,2:4,3:5},au:{},arc:{},prof:{},ops:[{i:0,t:'w',o:1,w:1.6,h:140,k:30}],marks:[],lines:[],...x};document.querySelector('#ed').classList.add('hide');__7s.openEd(r)},x);
const at=(x,y)=>p.evaluate(([x,y])=>{const s=document.querySelector('#sv'),q=s.createSVGPoint();q.x=x;q.y=y;const t=q.matrixTransform(s.getScreenCTM());return[t.x,t.y]},[x,y]);
const tap=async(x,y)=>{const A=await at(x,y);await p.mouse.click(...A);await p.waitForTimeout(250)};
const btn=t=>p.locator('#edA button',{hasText:t}).click();const F=async o=>{for(const k in o){const l=p.locator(`#dlgL [data-k="${k}"]`);k==='m'?await l.selectOption(o[k]):await l.fill(o[k])}await p.click('#dlgLy');await p.waitForTimeout(250)};
const D=()=>p.evaluate(()=>JSON.parse(JSON.stringify(__7s.ED.D))),G=()=>p.evaluate(()=>{const g=__7s.geo({mode:'draw',D:__7s.ED.D});return{A:g.A,An:g.An,G:g.G,Z:g.Z,X:g.X,Pd:g.Pd,P:g.P}});
const gar=async()=>{await p.click('#edM [data-m=prof]');await p.click('#edP [data-k=gar]');await p.waitForTimeout(100)};
await p.evaluate(()=>{__7s.S.gmOn=true;__7s.S.gm='sk4'});await op();await p.click('#edM [data-m=cut]');ok('у «Вирізі» ніші нема',!/Ніша/.test(await p.innerText('#edP')),await p.innerText('#edP'));
await p.click('#edM [data-m=prof]');ok('«Ніша під карниз» прибрана з профілів, Гардина є',!/карниз/.test(await p.innerText('#edP'))&&/Гардина/.test(await p.innerText('#edP')),await p.innerText('#edP'));
await p.click('#edP [data-k=gar]');ok('чотири види',(await p.locator('#edA [data-a=gt]').count())===4);
// 1 від стіни до стіни із загардинником
await tap(2,.05);await p.screenshot({path:S+'/gd0.png'});await F({m:'sk4',z:'15'});let d=await D(),g=await G();
ok('загардинник і гардина йдуть одне за одним',d.nis.length===1&&d.nis[0].z===.15&&d.nis[0].d===.298&&d.nis[0].m==='sk4',d.nis);ok('площа не змінилась, загардинник 0,6',g.A===20&&Math.abs(g.Z-.6)<1e-9&&Math.abs(g.An-(20-4*.298))<1e-9&&g.X.karn===4,g);await p.screenshot({path:S+'/gd1.png'});
// змінити на врізну
await btn('Врізна');const v0=await p.evaluate(()=>[...document.querySelectorAll('#dlgL [data-k]')].map(x=>x.dataset.k+'='+x.value));ok('врізна: пропонує довжину за вікном',v0.includes('L=200'),v0);await F({});d=await D();g=await G();
ok('врізна окремо, по центру вікна, цех не бачить виступу',!d.nis.length&&d.gd.length===1&&Math.abs(d.gd[0].o-.8)<1e-9&&d.gd[0].L===2,[d.nis,d.gd]);ok('врізна: загардинника нема, полотно ціле',!g.Z&&g.An===20&&g.X.karn===2&&g.G===2,g);await p.screenshot({path:S+'/gd2.png'});
// цифра зліва
{const q=await p.evaluate(()=>0)||await at(.4,-.9*await p.evaluate(()=>__7s.U()));await p.mouse.click(...q);await p.waitForTimeout(250);ok('торкнулись відстані — вікно',await p.isVisible('#dlgL [data-k=o]'));await F({o:'50'});d=await D();ok('від кута 50',d.gd[0].o===.5,d.gd)}
// тягнемо
{const A=await at(1.5,.22),B=await at(1.9,.62);await p.mouse.move(...A);await p.mouse.down();await p.mouse.move((A[0]+B[0])/2,(A[1]+B[1])/2,{steps:4});await p.mouse.move(...B,{steps:5});await p.mouse.up();await p.waitForTimeout(200);d=await D();ok('тягнеться',Math.abs(d.gd[0].o-.9)<.04&&Math.abs(d.gd[0].z-.55)<.04,d.gd)}
{const n=await p.evaluate(()=>{document.querySelector('#edU').click();return __7s.ED.D.gd[0]});ok('↶ повертає',n.o===.5&&n.z===.15,n)}
// П-подібна
await tap(1.5,.22);if(!(await p.isVisible('#edA [data-a=gdel]')))await tap(1.5,.22);if(await p.isVisible('#dlgL'))await p.click('#dlgLn');await btn('Кінці до стіни');await F({});d=await D();g=await G();ok('кінці до стіни: загардинник коротший на два профілі',d.nis.length===1&&!d.gd.length&&Math.abs(g.Z-.15*(2-.296))<1e-9&&Math.abs(g.X.karn-2.3)<1e-9,[d.nis,g]);await p.screenshot({path:S+'/gd3.png'});
// відкрита ніша
await btn('Відкрита ніша');await F({w:'20',L:''});d=await D();g=await G();ok('відкрита ніша',d.nis[0].m==='n'&&d.nis[0].d===.2&&!d.nis[0].z&&!d.nis[0].L&&Math.abs(g.P-g.Pd-4)<1e-9,[d.nis,g]);await p.screenshot({path:S+'/gd4.png'});
// перевірки
await btn('Врізна');await F({m:'x',z:'10',L:'200',o:'',w:''});ok('Інша без глибини — просить',await p.isVisible('#dlgL'));await F({w:'10',L:'500'});ok('довша за стіну — не пускає, введене лишилось',(await p.inputValue('#dlgL [data-k=L]'))==='500');await F({L:'150'});d=await D();ok('інша 100 мм',d.gd.length===1&&d.gd[0].w===.1&&d.gd[0].m==='x',d);await btn('Розміри').catch(()=>{});if(await p.isVisible('#dlgL')){await F({m:'f9',L:'150'});d=await D();ok('F9 = 128,5',d.gd[0].w===.1285,d.gd)}else ok('F9: вікно',false);
await btn('Видалити');d=await D();ok('видалено',!d.gd.length&&!d.nis.length);
// коса стіна, одним кінцем у стіну
await op({pts:[[0,0],[4,1],[4,5],[0,5]],ops:[]});await gar();await btn('Врізна');await tap(2,.55);await F({m:'sk2',z:'20',L:'200',o:'0'});d=await D();const tx=await p.evaluate(()=>{const r=__7s.E.rooms[0];return 1});g=await G();ok('один кінець у стіну: одне полотно',d.gd.length===1&&d.gd[0].o===0&&!g.Z,d.gd);await p.screenshot({path:S+'/gd5.png'});
// стара ніша лишилась і редагується
await op({nis:[{i:0,d:.2,L:0,o:0,z:.3}]});await gar();await p.screenshot({path:S+'/gd6.png'});g=await G();ok('стара ніша рахується як була',Math.abs(g.Z-1.2)<1e-9&&Math.abs(g.An-18.8)<1e-9&&!g.X.karn,g);await tap(2,.1);ok('стару можна змінити',/Гардинна ніша/.test(await p.innerText('#dlgLt')));await p.click('#dlgLn');
// лист і текст цеху
await op({nis:[{i:0,d:.298,L:0,o:0,z:.15,m:'sk4'}],gd:[{i:2,o:1,L:2,z:.1,w:.095,m:'sk2'}]});await p.click('#ed3');await p.waitForFunction(()=>window.R3D&&!document.querySelector('#v3B').classList.contains('hide'));await p.waitForTimeout(500);await p.evaluate(()=>R3D._.set(2,2.6,-Math.PI/2,.35));await p.waitForTimeout(400);await p.screenshot({path:S+'/gd7.png'});await p.evaluate(()=>R3D._.set(1.2,2.6,Math.PI/2-.3,.4));await p.waitForTimeout(400);await p.screenshot({path:S+'/gd8.png'});await p.click('#v3X');
await p.click('#edOk');await p.waitForTimeout(500);if(await p.isVisible('#dlg'))await p.keyboard.press('Escape');await p.locator('nav.tabs [data-v=sheet]').click().catch(()=>{});await p.waitForTimeout(400);const T=(await p.innerText('body')).match(/Гардина:[^\n]*|Загардинне[^\n]*/g);ok('лист: обидві гардини й загардинник',T&&T.length>=3&&/від стіни до стіни/.test(T.join())&&/врізна — полотно одне/.test(T.join())&&/150×4000/.test(T.join()),T);await p.screenshot({path:S+'/gd9.png',fullPage:true});
const N=await p.evaluate(()=>typeof __7s.roomNote==='function'?__7s.roomNote(__7s.E.rooms[0]):null);console.log(N);
// перелік вимкнено — лише глибина
await p.click('nav.tabs [data-v=set]');await p.check('#sGm');ok('галочка вмикає',await p.evaluate(()=>__7s.S.gmOn===true));await p.uncheck('#sGm');ok('галочка вимикає',await p.evaluate(()=>!__7s.S.gmOn));await p.click('nav.tabs [data-v=zamir]');
await op();await gar();await tap(2,.05);ok('без переліку: глибина замість профілю',!(await p.locator('#dlgL [data-k=m]').count())&&/Глибина гардини/.test(await p.innerText('#dlgL')));await p.screenshot({path:S+'/gdA.png'});await F({w:'',z:'10'});ok('без глибини не пускає',await p.isVisible('#dlgL'));await F({w:'15',z:'10'});d=await D();ok('глибина 15',d.nis[0].m==='x'&&d.nis[0].d===.25&&d.nis[0].z===.1,d.nis);await p.screenshot({path:S+'/gdB.png'});
await op({nis:[{i:0,d:.248,L:0,o:0,z:.1,m:'sk4'}]});await gar();await tap(2,.17);await btn('Розміри').catch(()=>{});if(!(await p.isVisible('#dlgL')))await tap(2,.17);await F({z:'20'});d=await D();ok('модель не губиться, коли глибину не чіпали',d.nis[0].m==='sk4'&&d.nis[0].d===.348,d.nis);
ok('без помилок',!e.length,e);console.log(bad?'BAD':'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message.slice(0,600));process.exit(1)})
