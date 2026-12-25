const {chromium,devices}=require('playwright');let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x??'')};
(async()=>{const b=await chromium.launch();const one=async(name,cl)=>{const e=[],c=await b.newContext({...devices['iPhone 11'],serviceWorkers:'block',acceptDownloads:true}),p=await c.newPage();p.setDefaultTimeout(4000);p.on('pageerror',x=>e.push(x.message));await p.route(/supabase/,r=>r.abort());
await p.addInitScript(()=>{navigator.share=undefined;navigator.canShare=undefined});await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(200);
const key=await p.evaluate(()=>Object.keys(localStorage).join());
if(cl){await p.evaluate(cl=>{const k='7s_cloud';localStorage[k]=JSON.stringify({...JSON.parse(localStorage[k]||'{}'),...cl})},cl);await p.reload();await p.waitForTimeout(300)}
await p.evaluate(()=>{const r=__7s.E.rooms[0];r.mode='draw';r.D={pts:[[0,0],[0,3],[4,3],[4,0]],closed:true,marks:[],diag:[],len:{0:3,1:4,2:3,3:4},lines:[{a:[1,1],b:[2,1],id:'brus',g:1}]}});
await p.locator('nav.tabs [data-v=sheet]').click();await p.waitForTimeout(200);const q=p.locator('[data-go=bGlcOut]');
if(!await q.isVisible())await p.evaluate(()=>{const d=document.querySelector('[data-go=bGlcOut]').closest('details');if(d)d.open=true});ok(name+': кнопку видно',await q.isVisible());
const dl=p.waitForEvent('download');await q.click();const d=await dl;const t=require('fs').readFileSync(await d.path());ok(name+': файл .glc збережено',/\.glc$/.test(d.suggestedFilename())&&t.includes('ROOMBEGIN'),t.length);ok('без помилок',!e.length,e.join());await c.close()};
await one('власник',{tok:{at:'x',rt:'y',exp:Date.now()+9e6,uid:'u0',email:'a@b.c'},org:'o1',role:'owner'});await one('замірник з дозволом',{glc:true,tok:{at:'x',rt:'y',exp:Date.now()+9e6,uid:'u1',email:'a@b.c'},org:'o1',role:'measurer'});
console.log(bad?'BAD':'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message.slice(0,400));process.exit(1)})
