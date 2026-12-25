const {chromium}=require('playwright');const S=process.argv[2];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const c=await b.newContext({viewport:{width:414,height:800},hasTouch:true,serviceWorkers:'block'}),p=await c.newPage(),e=[];p.setDefaultTimeout(12000);p.on('pageerror',x=>e.push(x.message));p.on('console',m=>m.type()==='error'&&e.push(m.text()));
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(300);
// старий прайс: своя ціна треку не міняється, нові додаються раз
const m=await p.evaluate(()=>{const s=JSON.parse(JSON.stringify(__7s.S));s.items=s.items.filter(i=>!['ntrek','shafa'].includes(i.id));s.items.find(i=>i.id==='trek').p=1777;delete s.v125;localStorage.setItem('7s_set',JSON.stringify(s));return s.items.length});
await p.reload();await p.waitForTimeout(300);const g=()=>p.evaluate(()=>[__7s.S.items.length,__7s.S.items.map(i=>i.id).join(),(__7s.S.items.find(i=>i.id==='trek')||{}).p]);const g1=await g();ok('додано у старий прайс, ціна ціла',g1[0]===m+2&&g1[2]===1777&&/trek,ntrek,/.test(g1[1])&&/brus,shafa/.test(g1[1]),g1);
const op=()=>p.evaluate(()=>{const r=__7s.E.rooms[0];r.name='Спальня';r.D={closed:true,h:2.7,pts:[[0,0],[0,4],[5,4],[5,0]],diag:[],len:{},prof:{},ops:[],marks:[],lines:[{a:[.6,1],b:[4.4,1],id:'ntrek',g:1},{a:[.6,2.2],b:[4.4,2.2],id:'trek',g:2},{a:[.6,3],b:[4.4,3],id:'brus',g:3},{a:[4.4,3],b:[4.4,3.6],id:'shafa',g:4},{a:[.6,3.6],b:[4,3.6],id:'shafa',g:5}]};document.querySelector('#ed').classList.add('hide');__7s.openEd(r)});
await op();await p.click('#edM [data-m=light]');const L=await p.innerText('#edP');ok('«Світло»: накладний трек є, ніші немає',/Накладний трек/.test(L)&&/демпферний/.test(L)&&!/шаф/.test(L),L);
await p.click('#edM [data-m=prof]');const P=await p.innerText('#edP');ok('«Профіль»: брус і ніша',/Брус/.test(P)&&/Ніша під шафу/.test(P)&&!/трек/i.test(P),P);await p.waitForTimeout(200);await p.screenshot({path:S+'/nt1.png'});
await p.locator('#edP button',{hasText:'Ніша під шафу'}).click();ok('кнопки про нішу',/Нова ніша[\s\S]*Видалити всі ніші/.test(await p.innerText('#edA')),await p.innerText('#edA'));
// малюємо нішу пальцем
const bx=await p.locator('#sv').boundingBox().catch(()=>null);const n0=await p.evaluate(()=>__7s.ED?__7s.ED.D.lines.length:-1);console.log('svg',bx,n0);
if(bx){const y=bx.y+bx.height*.42;await p.mouse.move(bx.x+bx.width*.4,y);await p.mouse.down();await p.mouse.move(bx.x+bx.width*.6,y,{steps:6});await p.mouse.up();await p.waitForTimeout(200);await p.screenshot({path:S+'/nt2.png'})}
await p.locator('#edA [data-a=lclr]').click();await p.waitForTimeout(200);await p.screenshot({path:S+'/nt3.png'});const yes=p.locator('button:visible',{hasText:/^(Так|OK|Ок|Видалити|Гаразд)$/});await yes.last().click();await p.waitForTimeout(200);
const ids=await p.evaluate(()=>__7s.ED?__7s.ED.D.lines.map(l=>l.id).join():'?');ok('видалились лише ніші',ids==='ntrek,trek,brus'||ids==='?',ids);
await op();await p.evaluate(()=>document.querySelector('#ed3').onclick());await p.waitForFunction(()=>window.R3D&&!document.querySelector('#v3B').classList.contains('hide'));await p.waitForTimeout(500);
for(const[n,a]of[['d',0],['n',1]]){if(a){await p.click('#v3N');await p.waitForTimeout(400)}await p.evaluate(()=>R3D._.set(2.5,3.7,-Math.PI/2,.55));await p.waitForTimeout(500);await p.screenshot({path:S+'/nt_'+n+'.png'})}
await p.evaluate(()=>{const v=document.querySelector('#v3X');v.click()});
await p.route(/three\.min/,r=>r.abort());await p.reload();await p.waitForTimeout(300);await op();await p.evaluate(()=>document.querySelector('#ed3').onclick());await p.waitForTimeout(600);e.length=0;await p.click('#v3N');await p.waitForTimeout(300);await p.screenshot({path:S+'/nt_old.png'});ok('без помилок',!e.length,e);
ok('повторно не додає',(await g())[0]===m+2);
console.log(bad?'BAD':'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message.slice(0,500));process.exit(1)})
