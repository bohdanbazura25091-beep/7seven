const VN='v '+(+require('fs').readFileSync('sw.js','utf8').match(/7seven-v(\d+)/)[1]/100).toFixed(2);const {chromium,devices}=require('playwright');const {execSync}=require('child_process');const S=process.argv[2];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch(),e=[],CO={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};const DB={},PH={};let tick=0,net=true;
const put=(o,by)=>{const old=DB[o.id];DB[o.id]={...old,...o,created_by:old?old.created_by:by,updated_at:new Date(1e12+ ++tick*1000).toISOString()}};
const mk=(id,n)=>({id,client:{name:n,phone:'1',addr:'а',date:'2026-12-10'},rooms:[],status:'active',area:9,total:0,saved:1,disc:0,trip:0,note:''});put({id:'zz',saved:1,deleted:false,data:mk('zz','Чужий')},'m2');put({id:'own1',saved:1,deleted:false,data:mk('own1','Свій з хмари')},'m1');
const c=await b.newContext({...devices['iPhone 11']});
await c.route('**/*supabase.co/**',r=>{if(!net)return r.abort();const q=r.request(),u=decodeURIComponent(q.url()),M=q.method(),J=(j,s)=>r.fulfill({status:s||200,contentType:'application/json',headers:CO,body:JSON.stringify(j)});if(M==='OPTIONS')return J({});let m;
 if(m=u.match(/photos\/o1\/(\w+)/)){if(M==='POST')PH[m[1]]=1;return J({})}if(/cloud_hello/.test(u))return J({org_id:'o1',role:'measurer'});if(/members/.test(u))return J([{user_id:'m1',role:'measurer',name:'Я'}]);
 if(/estimates/.test(u)){if(M==='POST'){put(q.postDataJSON(),'m1');return J({},201)}if(M==='PATCH'){put({id:u.match(/id=eq\.(\w+)/)[1],...q.postDataJSON()},'m1');return J({})}let L=Object.values(DB);const cb=u.match(/created_by=eq\.(\w+)/);if(cb)L=L.filter(x=>x.created_by===cb[1]);const g=u.match(/updated_at=gt\.([^&]+)/);if(g)L=L.filter(x=>x.updated_at>g[1]);return J(L)}return J([])});
const p=await c.newPage();p.setDefaultTimeout(4000);p.on('pageerror',x=>e.push(x.message));const U='http://localhost:8795/';await p.goto(U);await p.waitForTimeout(500);
await p.evaluate(()=>{localStorage['7s_cloud']=JSON.stringify({tok:{at:'a',rt:'r',exp:Date.now()+36e5,uid:'m1',em:'m@y.zz',md:{}},org:'o1',role:'measurer',m:{},cur:''});const s=JSON.parse(localStorage['7s_set']);s.phone='0671234567';s.canv[1].p=777;s.items[0].p=555;localStorage['7s_set']=JSON.stringify(s)});await p.reload();await p.waitForTimeout(500);
const sync=async()=>{await p.evaluate(()=>document.querySelector('#clNow').click());await p.waitForTimeout(500)};await sync();
const ver=()=>p.evaluate(()=>document.querySelector('#verT').textContent);const H=()=>p.evaluate(()=>JSON.parse(localStorage['7s_hist']||'[]'));
console.log('до: версія',await ver(),(await H()).map(h=>h.client.name));
// складне креслення з діагоналями у v89, лінії, фото, без інтернету
net=false;await p.evaluate(()=>{const E=__7s.E;E.client={name:'Невідправлений',phone:'2',addr:'б',date:'2026-12-20'};const r=E.rooms[0];r.name='Зал';r.col='білий';r.ht='270';r.D={pts:[[0,0],[4,0],[4.1,3],[0.05,3]],len:{0:4,1:3,2:4.05,3:3},closed:true,marks:[{id:'lamp',x:1,y:1}],diag:[{a:0,b:2,L:5.08}],lines:[{a:[1,1],b:[3,1],id:'line',g:1}],arc:{},prof:{}}});
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAAhKDveksOjmAAAAAElFTkSuQmCC','base64');
await p.locator('[data-phadd]').first().click().catch(()=>{});await p.setInputFiles('#fPh',{name:'a.png',mimeType:'image/png',buffer:png});await p.waitForTimeout(400);await p.evaluate(()=>document.querySelector('#bSave').click());
// ще незбережена чернетка поверх
await p.fill('#cName','Чернетка');await p.waitForTimeout(100);const h0=(await H()).find(h=>h.client.name==='Невідправлений');
const nB=(await H()).length;console.log('замірів до оновлення',nB);
// оновлення файлів на сайті
execSync(`cp -r ${S}/upnew/. ${S}/up/`);await p.reload();await p.waitForTimeout(700);if(await ver()!==VN){await p.click('nav.tabs [data-v=set]');await p.click('#updGo');await p.waitForTimeout(900)}
ok('оновилось',await ver()===VN,await ver());let L=await H();const h1=L.find(h=>h.client.name==='Невідправлений');ok('без інтернету нічого не зникло',L.length===nB&&nB>=2,L.map(h=>h.client.name));ok('замір байт у байт той самий',JSON.stringify(h0)===JSON.stringify(h1));
ok('чернетка',await p.inputValue('#cName')==='Чернетка');ok('фото',await p.evaluate(()=>{const i=document.querySelector('img[data-ph]');return!!i&&i.naturalWidth>0}));
const s=await p.evaluate(()=>JSON.parse(localStorage['7s_set']));ok('прайс і телефон',s.phone==='0671234567'&&s.canv[1].p===777&&s.items[0].p===555,s.canv[0].n);ok('вхід у хмару лишився',await p.evaluate(()=>JSON.parse(localStorage['7s_cloud']).tok.uid)==='m1');
net=true;await sync();L=await H();ok('свої на місці, чужого немає',L.length===2&&!L.some(h=>h.id==='zz'),L.map(h=>h.client.name));ok('у хмарі все ціле',Object.values(DB).every(x=>!x.deleted)&&Object.keys(DB).length===3);ok('фото відправлено',Object.keys(PH).length===1);
await p.locator('nav.tabs [data-v=hist]').click();for(const el of await p.locator('[data-h]').all())if((await el.textContent()).includes('Невідправлений')){await el.locator('[data-open]').click();break}
const D=await p.evaluate(()=>__7s.E.rooms[0].D);ok('креслення не змінилось',JSON.stringify(D.pts)===JSON.stringify(h0.rooms[0].D.pts)&&D.lines.length===1);await p.locator('[data-draw]').first().click();await p.waitForTimeout(300);ok('відкрилось у редакторі',await p.locator('#ed').isVisible()&&!await p.locator('[data-a=dfit]').count());await p.evaluate(()=>document.querySelector('#edX').click());await p.locator('nav.tabs [data-v=sheet]').click();await p.waitForTimeout(200);ok('лист',(await p.textContent('#sheet')).includes('Зал'));
// база не знає про свій замір — не прибирати
delete DB.own1;await p.evaluate(()=>{const c=JSON.parse(localStorage['7s_cloud']);c.au={};localStorage['7s_cloud']=JSON.stringify(c)});await p.reload();await p.waitForTimeout(400);await sync();ok('свій, якого база не назвала, лишився',(await H()).some(h=>h.id==='own1'));
console.log(e,bad?'BAD '+bad:'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message);process.exit(1)})
