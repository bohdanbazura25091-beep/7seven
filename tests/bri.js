const {chromium}=require('playwright'),fs=require('fs');let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x??'')};
(async()=>{const b=await chromium.launch(),c=await b.newContext({serviceWorkers:'block',viewport:{width:414,height:896}}),p=await c.newPage(),e=[];p.on('pageerror',x=>e.push(x.message));
await p.route(/supabase\.co/,r=>r.abort());await p.route('**/__copy',r=>r.fulfill({status:200,body:JSON.stringify({'7s_proba':'x','7s_set':JSON.stringify({name:'Відновлена'})})}));
const src=fs.readFileSync(process.cwd()+'/ios/App/bridge.js','utf8').replace("APP = 'kreslyarka://app/'","APP = 'http://localhost:8765/'");
await p.addInitScript(()=>{window.M=[];window.webkit={messageHandlers:{app:{postMessage:async o=>{M.push(o);return true}}}}});await p.addInitScript({content:src});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(2600);
ok('дані повернулись',await p.evaluate(()=>localStorage['7s_proba']==='x'&&__7s.S.name==='Відновлена'));
ok('запасна копія пишеться',await p.evaluate(()=>M.some(o=>o.t==='copy'&&JSON.parse(o.d)['7s_proba']==='x')));
await p.evaluate(()=>localStorage['7s_cloud']=JSON.stringify({tok:{at:'x',rt:'y',exp:Date.now()+9e9,uid:'u0',em:'a@b.c',md:{}},org:'o1',role:'owner',m:{},au:{},cur:''}));await p.reload();await p.waitForTimeout(1500);
await p.evaluate(()=>{M.length=0;const r=__7s.E.rooms[0];r.mode='draw';r.D={pts:[[0,0],[0,3],[4,3],[4,0]],closed:true,marks:[],diag:[],len:{0:3,1:4,2:3,3:4},lines:[]};document.querySelector('#bGlcOut').click()});await p.waitForTimeout(400);
ok('.glc через вікно iOS',await p.evaluate(()=>M.some(o=>o.t==='share'&&/\.glc$/.test(o.files[0].n)&&atob(o.files[0].d).includes('ROOMBEGIN'))));
await p.evaluate(()=>{M.length=0;document.querySelector('#updChk').click();document.querySelector('#bakS').click();navigator.clipboard.writeText('http://localhost:8765/ark/#z=1');print()});await p.waitForTimeout(500);
const M=await p.evaluate(()=>M.map(o=>[o.t,o.s||(o.files&&o.files.map(f=>f.n+' '+f.d.length))]));ok('оновлення, копія, друк, посилання',['upd','share','clip','print'].every(t=>M.some(m=>m[0]===t))&&M.some(m=>/github\.io\/7seven\/ark\/#z=1/.test(m[1])),JSON.stringify(M));
ok('без помилок',!e.length,e.join());console.log(bad?'BAD':'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message.slice(0,500));process.exit(1)})
