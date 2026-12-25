const {chromium,devices}=require('playwright');const S=process.argv[2];let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined||c?'':JSON.stringify(x))};
const CO={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
// спільна «хмара» з правилами як у schema.sql
const DB={},MB=[{user_id:'own',email:'o@x',name:'Власник',role:'owner'},{user_id:'m1',email:'m1@x',name:'Тест Перший',role:'measurer'},{user_id:'m2',email:'m2@x',name:'Тест Другий',role:'measurer'}];let tick=1;
(async()=>{const b=await chromium.launch(),er=[];
const mk=async(uid,role,dev)=>{const c=await b.newContext({...(dev||devices['iPhone 11']),serviceWorkers:'block'});
 await c.addInitScript(([uid,role])=>{if(uid&&!localStorage.getItem('7s_cloud'))localStorage.setItem('7s_cloud',JSON.stringify({v2:1,tok:{at:'a',rt:'r',exp:9e15,uid,email:uid+'@x'},org:'o1',role,m:{},au:{},cur:''}))},[uid,role]);
 await c.route('**/*supabase.co/**',r=>{const q=r.request(),u=decodeURIComponent(q.url()),me=q.method(),J=(j,s=200)=>r.fulfill({status:s,contentType:'application/json',headers:CO,body:JSON.stringify(j)});if(me==='OPTIONS')return J({});
  if(/cloud_hello/.test(u))return J({org_id:'o1',role});if(/members/.test(u))return J(MB);if(/join_req|settings/.test(u))return J([]);
  const sees=x=>role!=='measurer'||x.created_by===uid;
  if(/estimates/.test(u)){if(me==='GET'){const cur=(u.match(/updated_at=gt\.([^&]+)/)||[])[1]||'';const cb=(u.match(/created_by=eq\.([^&]+)/)||[])[1];return J(/offset=[^0]/.test(u)?[]:Object.values(DB).filter(x=>sees(x)&&x.updated_at>cur&&(!cb||x.created_by===cb)))}
   const d=JSON.parse(q.postData()),st=()=>new Date(1.8e12+1000*tick++).toISOString();
   if(me==='POST'){const o=DB[d.id];if(o&&!sees(o))return J({message:'new row violates row-level security policy'},403);DB[d.id]={created_by:uid,...o,...d,updated_at:st()};return J([])}
   if(me==='PATCH'){const id=u.match(/id=eq\.([^&]+)/)[1],o=DB[id];if(o&&sees(o))Object.assign(o,d,{updated_at:st()});return J([])}}
  return J([])});
 const p=await c.newPage();p.on('pageerror',x=>er.push(x.message));p.setDefaultTimeout(4000);await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(500);return p};
const F=(p,o)=>p.evaluate(o=>{for(const k in o){const x=document.querySelector(`#dlgLf [data-k="${k}"]`);if(!x)throw new Error('нема поля '+k);x.value=o[k]}},o),OK=async p=>{await p.click('#dlgLy');await p.waitForTimeout(150)},sync=async p=>{await p.waitForTimeout(4600)};
const cal=async p=>{await p.click('nav.tabs [data-v=hist]');await p.click('#hview [data-hv="1"]');await p.waitForTimeout(100)};
const day=n=>{const d=new Date(Date.now()+n*864e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const mode=process.argv[3]||'a';
if(mode==='a'){ // без хмари
 const p=await mk('','');await cal(p);await p.click('[data-cn]');ok('без хмари поля «хто» немає',!await p.$('#dlgLf [data-k=u]'));
 await OK(p);ok('порожнє не зберігає',await p.isVisible('#dlgL'));await F(p,{n:'Тест <b>Ірина',p:'+38 (067) 000-00-00',a:'Львів, вул. Тестова, 5 & 6',t:'10:00',md:day(0),mt:'09:30',vn:'Домофон 12'});await p.screenshot({path:S+'/ca1.png'});await OK(p);
 const t=await p.innerText('#cal');ok('картки заміру й монтажу',(await p.$$('.cev')).length===2&&/10:00/.test(t)&&/09:30/.test(t)&&/Тест <b>Ірина/.test(t)&&/Домофон 12/.test(t),t);
 ok('подзвонити',await p.getAttribute('.cb a[href^=tel]','href')==='tel:+380670000000');ok('маршрут: телефон — навігація без дому',(await p.getAttribute('.cb a[target]','href')).endsWith('destination='+encodeURIComponent('Львів, вул. Тестова, 5 & 6')+'&travelmode=driving&dir_action=navigate'),await p.getAttribute('.cb a[target]','href'));
 await p.screenshot({path:S+'/ca2.png'});await p.click('nav.tabs [data-v=zamir]');ok('смужка «Сьогодні»',/Сьогодні: 2/.test(await p.innerText('#calB')),await p.innerText('#calB'));await p.screenshot({path:S+'/ca3.png'});
 await p.click('#calB');await p.click('.cev.z [data-co]');ok('почати замір відкрив дані',await p.inputValue('#cAddr')==='Львів, вул. Тестова, 5 & 6');
 await p.evaluate(()=>{const r=__7s.E.rooms[0];r.D={pts:[[0,0],[0,3],[4,3],[4,0]],closed:true,marks:[],diag:[],len:{0:3,1:4,2:3,3:4},lines:[]}});await p.evaluate(()=>document.querySelector('#bSave').click());await p.waitForTimeout(200);
 const h=await p.evaluate(()=>JSON.parse(localStorage['7s_hist']));ok('після збереження дати на місці, запис один',h.length===1&&h[0].tm==='10:00'&&h[0].md&&h[0].vn==='Домофон 12',h);
 await p.click('#bk');ok('«Назад» — у календар',await p.isVisible('#cal .cg'));ok('стало «Заміряно»',/Заміряно, 12/.test(await p.innerText('#cal')),await p.innerText('#cal'));
 await p.click('#hview [data-hv=""]');ok('у списку дата монтажу',/Монтаж .* о 09:30/.test(await p.innerText('#hlist')));await p.screenshot({path:S+'/ca4.png'});
 await p.click('[data-dts]');await F(p,{d:day(-40),md:''});await OK(p);ok('без дати монтажу час теж стерто',await p.evaluate(()=>{const h=JSON.parse(localStorage['7s_hist'])[0];return !h.md&&!h.mt}));
 await p.click('#hview [data-hv="1"]');const m0=await p.innerText('.cmh b');await p.click('[data-cm="1"]');await p.click('[data-cm="1"]');ok('гортання місяців',m0!==await p.innerText('.cmh b'));
 // у виробництво службове не йде
 const src=await p.evaluate(async()=>{let u='';navigator.share=undefined;Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{u=t;return Promise.resolve()}}});window.prompt=(a,b)=>{u=b};const b=[...document.querySelectorAll('button')].find(x=>/виробництво/i.test(x.textContent)&&x.id);return b?b.id:''});console.log('     кнопка',src)}
if(mode==='b'){ // хмара
 const o=await mk('own','owner');await o.waitForTimeout(600);await cal(o);await o.click('[data-cn]');const op=await o.$$eval('#dlgLf [data-k=u] option',x=>x.map(y=>y.textContent));ok('вибір людини',op.join()==='Я,Тест Перший,Тест Другий',op);
 await F(o,{n:'Тест Олена',a:'Львів, вул. Тестова, 1',p:'0670000001',t:'12:00',d:day(0),u:'m1',vn:'Взяти драбину'});await o.screenshot({path:S+'/cb0.png'});await OK(o);await sync(o);
 const r1=Object.values(DB);ok('у хмарі належить замірнику',r1.length===1&&r1[0].created_by==='m1',r1);
 const m1=await mk('m1','measurer'),m2=await mk('m2','measurer');await m1.waitForTimeout(400);ok('перший бачить смужку',/Сьогодні: 1/.test(await m1.innerText('#calB')));await cal(m1);await cal(m2);
 ok('перший бачить замір і коментар',/Тест Олена/.test(await m1.innerText('#cal'))&&/драбину/.test(await m1.innerText('#cal')));ok('перший без вибору людей',!await m1.$('#calU'));ok('другий не бачить',!/Олена/.test(await m2.innerText('#cal')));
 // переназначити
 await o.click('.cev [data-ce]');await F(o,{u:'m2',t:'14:00'});await OK(o);await sync(o);for(const p of[m1,m2]){await p.reload();await p.waitForTimeout(900);await cal(p)}
 ok('після зміни: перший не бачить',!/Олена/.test(await m1.innerText('#cal')));ok('другий бачить на 14:00',/14:00[\s\S]*Олена/.test(await m2.innerText('#cal')));ok('у власника один запис',(await o.$$('.cev')).length===1);
 // замірник заміряв, власник дописав монтаж
 await m2.click('.cev [data-co]');await m2.evaluate(()=>{const r=__7s.E.rooms[0];r.D={pts:[[0,0],[0,3],[4,3],[4,0]],closed:true,marks:[],diag:[],len:{0:3,1:4,2:3,3:4},lines:[]};document.querySelector('#bSave').click()});await sync(m2);
 await o.reload();await o.waitForTimeout(900);await cal(o);ok('власник бачить «Заміряно» й людину',/Заміряно, 12[\s\S]*Тест Другий/.test(await o.innerText('#cal')),await o.innerText('#cal'));
 await o.click('.cev [data-ce]');ok('заміряне не переназначити',!await o.$('#dlgLf [data-k=u]'));await F(o,{md:day(1),mt:'09:00'});await OK(o);await sync(o);
 await m2.evaluate(()=>{const d=document.querySelector('#dlgL');if(d.open)d.close()});await m2.reload();await m2.waitForTimeout(900);await cal(m2);await m2.click('#hview [data-hv=""]');ok('замірник бачить монтаж',/Монтаж/.test(await m2.innerText('#hlist'))&&/09:00/.test(await m2.innerText('#hlist')),await m2.innerText('#hlist'));
 ok('власник запису не змінився',Object.values(DB).filter(x=>!x.deleted).every(x=>x.created_by==='m2'));await o.selectOption('#calU','m1');ok('фільтр по людині',!/Олена/.test(await o.innerText('#cal')));await o.selectOption('#calU','');await o.screenshot({path:S+'/cb1.png'});
}
if(mode==='c'){const p=await mk('own','owner',{viewport:{width:1280,height:800}});await p.evaluate(()=>{document.documentElement.dataset.theme='dark'});await cal(p);await p.click('[data-cn]');await F(p,{n:'Тест',a:'Львів, вул. Тестова, 1',t:'08:00'});await OK(p);await p.screenshot({path:S+'/cc1.png'});const q=await mk('','',{viewport:{width:340,height:640}});await cal(q);await q.click('[data-cn]');await F(q,{n:'Тест',a:'Львів, вул. Тестова, 1',p:'0670000000',t:'08:00'});await OK(q);ok('340 px: без прокрутки вбік',await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await q.screenshot({path:S+'/cc2.png',fullPage:true})}
console.log(er,bad||er.length?'BAD':'ALL OK');await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)})
