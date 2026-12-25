// «Передати у виробництво»: позначка vp лишається в історії й хмарі, а в посилання для цеху не потрапляє
const {chromium}=require('playwright');let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,c?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch(),e=[],c=await b.newContext({serviceWorkers:'block'}),p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',x=>e.push(x.message));
await p.addInitScript(()=>{window.L=[];Object.defineProperty(navigator,'share',{value:async o=>{if(window.no){const x=new Error('n');x.name='AbortError';throw x}L.push(o.url)},configurable:true})});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(300);
await p.evaluate(()=>{const E=__7s.E;E.client={name:'Тест',phone:'1',addr:'Тестова 1',date:'2026-12-20'};E.rooms[0].mode='draw';E.rooms[0].D={pts:[[0,0],[0,3],[4,3],[4,0]],closed:true,marks:[],diag:[],len:{0:3,1:4,2:3,3:4},lines:[]};document.querySelector('#bSave').click()});
const send=async()=>{await p.evaluate(()=>{document.querySelector('#bSend').click()});await p.waitForTimeout(250);if(await p.locator('#dlgL[open]').count())await p.click('#dlgLy');await p.waitForTimeout(400)};
const h=()=>p.evaluate(()=>JSON.parse(localStorage['7s_hist'])[0]);
await p.evaluate(()=>{window.no=1});await send();ok('скасували «Поділитися» — позначки немає',!(await h()).vp,(await h()).vp);
await p.evaluate(()=>{window.no=0});await send();const v=(await h()).vp;ok('передали — позначка є',v&&v.t>1e12&&v.u==='',v);
const o=await p.evaluate(async()=>{const t=L[0].split('#z=')[1].replace(/-/g,'+').replace(/_/g,'/'),u=Uint8Array.from(atob(t),x=>x.charCodeAt(0));return JSON.parse(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text())});
ok('формат для цеху той самий',o.k==='7s'&&o.v===1&&o.e.rooms.length===1&&!('vp'in o.e),Object.keys(o.e));
await p.evaluate(()=>document.querySelector('#bSave').click());ok('після збереження позначка лишилась',(await h()).vp&&(await h()).vp.t===v.t);
ok('без помилок',!e.length,e);console.log(bad?'BAD':'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message.slice(0,300));process.exit(1)})
