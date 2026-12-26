// профіль на частині стіни й лист монтажнику (v 1.43)
const {chromium}=require('playwright'),S=process.argv[2];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,c?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),e=[],c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'}),p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',x=>e.push(x.message));
await p.route('**/index.html',async r=>{const t=require('fs').readFileSync('index.html','utf8').replace('window.__7s={','window.T={polyGeo,wSegs,setStart,pfText,roomNote,calcAll,shMat,makePDF,vsOn};window.__7s={');r.fulfill({contentType:'text/html; charset=utf-8',body:t})});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(300);
await p.evaluate(()=>{const s=__7s.S;s.un='cm';const E=__7s.E;E.client={name:'Секретний Клієнт',phone:'0670000000',addr:'Тестова 1',date:'2026-12-20'};E.note='дзвонити 0671111111';const r=E.rooms[0];r.name='Зал';r.nt='код 0672222222';r.mode='draw';r.D={pts:[[0,0],[7.28,0],[7.28,4],[0,4]],closed:true,h:2.7,marks:[{id:'lamp',x:2,y:2}],diag:[],len:{0:7.28,1:4,2:7.28,3:4},prof:{},arc:{},ops:[],lines:[]};__7s.openEd(r)});
const D=()=>p.evaluate(()=>JSON.parse(JSON.stringify(__7s.ED.D))),geo=()=>p.evaluate(()=>{const g=T.polyGeo(__7s.ED.D);return{X:g.X,Pd:+g.Pd.toFixed(4),P:g.P}});
const tap=async(x,y)=>{const q=await p.evaluate(([x,y])=>{const m=document.querySelector('#sv').getScreenCTM();return[m.a*x+m.e,m.d*y+m.f]},[x,y]);await p.mouse.click(...q);await p.waitForTimeout(250)};
const fill=async(o,yes=1)=>{for(const k in o){const l=p.locator(`#dlgLf [data-k=${k}]`);if(k==='p')await l.selectOption(o[k]);else await l.fill(o[k])}await p.click(yes?'#dlgLy':'#dlgLn');await p.waitForTimeout(200)};
await p.click('#edM [data-m=prof]');const g0=await geo();await p.waitForTimeout(150);
const shad=await p.evaluate(()=>__7s.S.items.find(x=>/Тіньов/.test(x.n)).id),park=await p.evaluate(()=>__7s.S.items.find(x=>/Парящ/.test(x.n)).id);
await p.locator(`#edP [data-p="${shad}"]`).click();await p.click('#edA [data-a=pp]');await tap(3.6,0);ok('відкрилось вікно частини',/Частина стіни AB/.test(await p.innerText('#dlgLt')),await p.innerText('#dlgLt'));await p.screenshot({path:S+'/pf0.png'});
await fill({o:'164',e:'164'});let d=await D(),g=await geo();ok('два крайні → довжина 400',d.pf&&d.pf.length===1&&Math.abs(d.pf[0].w-4)<1e-6&&d.pf[0].o===1.64&&d.pf[0].id===shad,d.pf);
ok('метраж: тіньовий 4 м, стандартного менше на 4',Math.abs(g.X[shad]-4)<1e-6&&Math.abs(g0.Pd-g.Pd-4)<1e-6,[g0,g]);ok('форма й основний профіль не змінились',JSON.stringify(d.prof)==='{}'&&d.pts.length===4);await p.screenshot({path:S+'/pf1.png'});
await tap(3.6,0);ok('дотик по частині відкриває її',await p.inputValue('#dlgLf [data-k=w]')==='400',await p.inputValue('#dlgLf [data-k=w]'));await fill({w:'300'});d=await D();ok('змінили довжину, відступ від A той самий',Math.abs(d.pf[0].w-3)<1e-6&&d.pf[0].o===1.64,d.pf);
await p.click('#edU');await p.waitForTimeout(150);ok('скасування',Math.abs((await D()).pf[0].w-4)<1e-6);
await p.click('#edA [data-a=pp]');await tap(3.6,4);await fill({o:'500',w:'400'});ok('не вміщується — не ставиться',(await D()).pf.length===1,(await D()).pf);
await tap(7.28,2);await fill({o:'1'});ok('одного розміру замало',(await D()).pf.length===1);
await p.click('#edA [data-a=pp]');await p.locator(`#edP [data-p="${park}"]`).click();await tap(.6,0);d=await D();ok('решта стіни — інший профіль, частина лишилась',d.prof[0]===park&&d.pf.length===1,d);g=await geo();ok('метраж решти 3,28',Math.abs(g.X[park]-3.28)<1e-6&&Math.abs(g.X[shad]-4)<1e-6,g.X);
const tx=await p.evaluate(()=>[T.pfText(__7s.ED.D,x=>x.toFixed(2))[0],(()=>{const D=JSON.parse(JSON.stringify(__7s.ED.D));T.setStart(D,1);return T.pfText(D,x=>x.toFixed(2))[0]})(),(()=>{const D=JSON.parse(JSON.stringify(__7s.ED.D));D.pts[1][0]=D.pts[2][0]=4;const w=T.wSegs(D,0);return w.reduce((a,q)=>a+q.w,0)})(),(()=>{const D=JSON.parse(JSON.stringify(__7s.ED.D));D.pf[0].id='немає';return T.wSegs(D,0).map(x=>x.id)})()]);
ok('текст',/^AB: 1\.64 .+ · 4\.00 .+ · 1\.64 /.test(tx[0]),tx);ok('перенумерація кутів',/^DA: 1\.64/.test(tx[1]),tx);ok('коротшу стіну обрізає',Math.abs(tx[2]-4)<1e-6,tx);ok('профіль зник із прайсу — стандартний',tx[3][1]==='',tx);
await p.screenshot({path:S+'/pf2.png'});
/* 3D з вікном на тій самій стіні */
await p.evaluate(()=>{__7s.ED.D.ops=[{t:'w',i:0,o:2,w:1.5,h:140,z:90}]});await p.click('#ed3');await p.waitForFunction(()=>window.R3D&&!document.querySelector('#v3B').classList.contains('hide'));await p.evaluate(()=>R3D._.set(5.3,2.6,-1.57,.35));await p.waitForTimeout(400);await p.screenshot({path:S+'/pf3.png'});await p.click('#v3N');await p.waitForTimeout(500);await p.screenshot({path:S+'/pf4.png'});await p.click('#v3X');
await p.click('#edOk');await p.waitForTimeout(300);if(await p.locator('#dlgL[open]').count())await p.click('#dlgLy');await p.waitForTimeout(200);
ok('у примітці для цеху',/профіль частинами, см — AB: 164/.test(await p.evaluate(()=>T.roomNote(__7s.E.rooms[0]).join('|'))));
/* лист */
await p.click('nav.tabs [data-v=sheet]');let t=await p.innerText('#sheet');ok('лист заміру: як був, плюс частини',/Лист заміру/i.test(t)&&/Стіни/.test(t)&&/Профіль частинами/.test(t)&&/Секретний/.test(t)&&!/Матеріали й роботи/.test(t),t.slice(0,300));await p.screenshot({path:S+'/pf5.png',fullPage:true});
await p.click('#shM [data-shm="1"]');t=await p.innerText('#sheet');ok('монтажнику: матеріали, без цін',/Лист монтажнику/i.test(t)&&/Матеріали й роботи/.test(t)&&/Полотно/.test(t)&&/Тестова 1/.test(t)&&!/грн|₴/.test(t),t);
const M=await p.evaluate(()=>T.shMat());ok('список із розрахунку, без повторів',M.length>3&&new Set(M.map(x=>x.n+x.u)).size===M.length&&M.every(x=>x.q>0&&!('p'in x)),M);await p.screenshot({path:S+'/pf6.png',fullPage:true});
await p.click('#shC');const h=await p.evaluate(()=>{const x=document.querySelector('#sheet').cloneNode(true);x.querySelectorAll('[style*="display:none"]').forEach(q=>q.remove());return x.textContent});ok('без контактів: ні імені, ні адреси, ні телефонів, ні приміток',!/Секретний|Тестова|067|дзвонити|код/.test(h),h.slice(0,400));
const full=await p.evaluate(()=>document.querySelector('#sheet').innerHTML);ok('і в самій сторінці їх немає',!/Секретний|Тестова 1|067\d/.test(full));
const n=await p.evaluate(async()=>{const x=await T.makePDF(),s=await x.text();return[x.size,(s.match(/\/Type ?\/Page\b/g)||[]).length]});ok('PDF: план і матеріали',n[0]>20000&&n[1]===2,n);
await p.click('#shM [data-shm="0"]');ok('повернулись до листа заміру',/Секретний/.test(await p.innerText('#sheet')));
ok('без помилок',!e.length,e);console.log(bad?'BAD':'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message.slice(0,400));process.exit(1)})
