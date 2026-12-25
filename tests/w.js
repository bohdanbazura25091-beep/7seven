const {chromium,devices}=require('playwright');const S=process.argv[2];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch(),e=[];const CO={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};const DB={},PH={};let tick=0,strict=false,q0=[];
const put=(o,by)=>{const old=DB[o.id];DB[o.id]={...old,...o,created_by:old?old.created_by:by,updated_at:new Date(1e12+ ++tick*1000).toISOString()}};
put({id:'zz',saved:1,deleted:false,data:{id:'zz',client:{name:'Чужий клієнт',phone:'',addr:'',date:'2026-12-10'},rooms:[],status:'active',area:9,total:0,saved:1}},'m2');
const phone=async(uid,role)=>{const c=await b.newContext({...devices['iPhone 11'],serviceWorkers:'block'});
 await c.route('**/*supabase.co/**',r=>{const q=r.request(),u=decodeURIComponent(q.url()),M=q.method(),J=(j,s)=>r.fulfill({status:s||200,contentType:'application/json',headers:CO,body:JSON.stringify(j)});if(M==='OPTIONS')return J({});
  let m;if(m=u.match(/object\/(?:authenticated\/)?photos\/o1\/(\w+)/)){if(M==='POST'){PH[m[1]]=q.postDataBuffer();return J({})}if(M==='DELETE'){delete PH[m[1]];return J({})}return PH[m[1]]?r.fulfill({contentType:'image/jpeg',headers:CO,body:PH[m[1]]}):J({message:'nf'},400)}
  if(/cloud_hello/.test(u))return J({org_id:'o1',role});if(/members/.test(u))return J([{user_id:'own',role:'owner',name:'Власник'},{user_id:'m1',role:'measurer',name:'Замірник Перший'},{user_id:'m2',role:'measurer',name:'Замірник Другий'}]);
  if(/estimates/.test(u)){if(M==='POST'){put(q.postDataJSON(),uid);return J({},201)}if(M==='PATCH'){const id=u.match(/id=eq\.(\w+)/)[1];put({id,...q.postDataJSON()},uid);return J({})}
   q0.push(u);let L=Object.values(DB);const cb=u.match(/created_by=eq\.(\w+)/);if(cb)L=L.filter(x=>x.created_by===cb[1]);const g=u.match(/updated_at=gt\.([^&]+)/);if(g)L=L.filter(x=>x.updated_at>g[1]);return J(L)}
  return J([])});
 const p=await c.newPage();p.setDefaultTimeout(4000);p.on('pageerror',x=>e.push(uid+x.message));await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(250);
 await p.evaluate(({uid,role,z})=>{localStorage['7s_cloud']=JSON.stringify({tok:{at:'a',rt:'r',exp:Date.now()+36e5,uid,em:uid+'@y.zz',md:{}},org:'o1',role,v2:1,au:{},mn:{},m:{},cur:''});},{uid,role});await p.reload();await p.waitForTimeout(300);
 p.sync=async()=>{await p.evaluate(()=>document.querySelector('#clNow').click());await p.waitForTimeout(500)};p.tab=async v=>{await p.locator(`nav.tabs [data-v=${v}]`).click();await p.waitForTimeout(100)};p.names=()=>p.locator('#hlist b').allTextContents();return p};
const m=await phone('m1','measurer');
// чужий, підтягнутий старою версією
await m.evaluate(z=>{const G=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h*33)^s.charCodeAt(i))>>>0;return h.toString(36)+'.'+s.length};localStorage['7s_hist']=JSON.stringify([z]);const c=JSON.parse(localStorage['7s_cloud']);c.m={zz:{s:1,h:G(JSON.stringify(z))}};localStorage['7s_cloud']=JSON.stringify(c)},DB.zz.data);await m.reload();await m.waitForTimeout(300);
await m.sync();await m.tab('hist');ok('чужий прибрано у замірника',!(await m.names()).length);ok('у хмарі чужий цілий',DB.zz.deleted===false&&DB.zz.created_by==='m2');ok('запит лише своїх',q0.some(u=>/created_by=eq\.m1/.test(u)));
await m.tab('zamir');
await m.evaluate(()=>{const r=__7s.E.rooms[0];r.name='Кухня';r.D={pts:[[0,0],[4,0],[4,3],[0,3]],len:{0:4,1:3,2:4,3:3},closed:true,marks:[],diag:[]}});
// фото
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FAAhKDveksOjmAAAAAElFTkSuQmCC','base64');
await m.locator('[data-phadd]').first().click().catch(()=>{});await m.setInputFiles('#fPh',{name:'a.png',mimeType:'image/png',buffer:png});await m.waitForTimeout(400);
ok('фото на картці',await m.locator('[data-ph]').count()===1);
// копія
await m.locator('[data-copy]').first().click();await m.waitForTimeout(200);await m.locator('[data-copy]').first().click();await m.waitForTimeout(200);ok('копії',true,await m.locator('[data-k=name]').evaluateAll(x=>x.map(i=>i.value)));ok('копія без фото',await m.locator('[data-ph]').count()===1);
// перевірка
await m.locator('#v-zamir [data-go=bSave]:not(.sm)').click();await m.waitForTimeout(200);ok('ще бракує',await m.locator('.lack').isVisible(),await m.locator('.lack span').allTextContents());await m.screenshot({path:S+'/w1.png'});
await m.locator('[data-lk="0"]').click();await m.waitForTimeout(150);ok('фокус на імені',await m.evaluate(()=>document.activeElement.id==='cName'));
await m.fill('#cName','Тест Клієнт');await m.fill('#cPhone','000');await m.fill('#cAddr','вул. Прикладна');for(const i of await m.locator('[data-k=ht]').all())await i.fill('270');await m.locator('#v-zamir [data-go=bSave]:not(.sm)').click();await m.waitForTimeout(150);ok('усе є — без вікна',!await m.locator('.lack').isVisible());
await m.sync();ok('фото в хмарі',Object.keys(PH).length===1);
// підказка
await m.locator('[data-draw]').first().click();await m.waitForTimeout(250);const h1=await m.evaluate(()=>[document.querySelector('#edH').offsetHeight,document.querySelector('#sv').clientHeight]);await m.screenshot({path:S+'/w2.png'});await m.click('#edH');await m.waitForTimeout(100);ok('підказка',true,[h1,await m.evaluate(()=>document.querySelector('#edH').offsetHeight)]);await m.click('#edX');
// власник
const o=await phone('own','owner');await o.sync();await o.tab('hist');await o.click('#hwho [data-w=usr]');await o.locator('[data-per=m1]').click();await o.locator('[data-open]').first().click();await o.waitForTimeout(500);ok('власник бачить фото',await o.evaluate(()=>{const i=document.querySelector('img[data-ph]');return!!i&&i.naturalWidth>0}));
// кошик
await m.tab('hist');await m.locator('[data-hdel]').first().click();await m.waitForTimeout(100);ok('видалено в кошик',!(await m.names()).length,await m.textContent('#htr'));await m.sync();const id=Object.keys(DB).find(k=>k!=='zz');ok('у хмарі не видалено',DB[id].deleted===false&&DB[id].data.status==='trash');
await m.click('#htr');await m.waitForTimeout(2300);await m.screenshot({path:S+'/w3.png'});ok('рядок кошика',true,await m.locator('#hlist .mut').textContent());
await o.sync();await o.tab('hist');ok('власник: теж у кошику',!(await o.names()).length,await o.textContent('#htr'));
await o.click('#htr');await o.locator('[data-hback]').click();await o.sync();await m.sync();await m.click('#htr');ok('відновлено в обох',(await m.names()).length===1,await m.names());
// 30 днів
await m.locator('[data-hdel]').first().click();await m.evaluate(()=>{const h=JSON.parse(localStorage['7s_hist']);h[0].trash-=31*864e5;localStorage['7s_hist']=JSON.stringify(h)});await m.reload();await m.waitForTimeout(300);await m.sync();ok('через 30 днів видалено всюди',DB[id].deleted===true,Object.keys(PH).length);ok('чужий досі цілий',DB.zz.deleted===false);
console.log(e,bad?'BAD '+bad:'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message);process.exit(1)})
