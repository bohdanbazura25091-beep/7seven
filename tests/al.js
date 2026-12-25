// «Усі стіни разом» + збереження, лист, цех, повторне відкриття
const {chromium,devices}=require('playwright');(async()=>{const S=process.argv[2],b=await chromium.launch(),c=await b.newContext({...devices['iPhone 11'],serviceWorkers:'block'}),p=await c.newPage(),e=[];p.setDefaultTimeout(3000);p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(250);
let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
await p.evaluate(()=>{const r=__7s.E.rooms[0];r.ht='270';r.D={pts:[[0,0],[0,2.5],[3.5,2.5],[3.5,0]],closed:true,marks:[],len:{},diag:[]};__7s.openEd(r)});
const B=await p.locator('#edS button:not([data-sall])').allTextContents();const i=B.findIndex(t=>/Усі стіни/.test(t));await p.click('#edS [data-sall]');for(const[k,v]of[[0,250],[1,450],[2,250],[3,350]])await p.fill(`#dlgLf [data-k=w${k}]`,String(v));await p.click('#dlgLy');await p.waitForTimeout(150);
const ang=()=>p.evaluate(()=>__7s.angles((__7s.ED||{D:__7s.E.rooms[0].D}).D).map(a=>Math.round(a.ang*10)/10));ok('усі стіни разом',(await ang()).join()==='101.5,78.5,78.5,101.5',await ang());
await p.click('#edU');ok('↶ повертає',(await ang()).join()==='90,90,90,90');await p.click('#edRe');
await p.click('#edOk');await p.waitForTimeout(300);ok('збереглося без питань',!await p.locator('#ed').isVisible()&&!await p.locator('#dlg').isVisible());if(await p.locator('#dlgL').isVisible())await p.click('#dlgLy');
ok('площа трапеції',Math.abs(await p.evaluate(()=>__7s.geo(__7s.E.rooms[0]).A)-9.8)<.02);
await p.evaluate(()=>document.querySelector('#bSend').click());await p.waitForTimeout(300);if(await p.locator('.lack').isVisible())await p.click('#dlgLy');await p.waitForTimeout(400);
const u=await p.evaluate(()=>{const D=JSON.parse(localStorage['7s_send'])[0].e.rooms[0].D;return[D.len,D.pts]});ok('у цех іде трапеція',u[1].length===4,u);console.log(e,bad?'BAD '+bad:'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message);process.exit(1)})
