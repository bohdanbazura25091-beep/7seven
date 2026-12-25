const {chromium,devices}=require('playwright');const S=process.argv[2];(async()=>{const b=await chromium.launch(),e=[];const CO={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const mk=(id,n,by,d,st)=>({id,saved:1000,deleted:false,updated_at:'2026-12-2'+d+'T00:00:00Z',created_by:by,data:{id,client:{name:n,phone:'',addr:'вул. Прикладна '+d,date:'2026-12-1'+d},rooms:[],status:st||'active',area:10+d,total:0,saved:1000,disc:0,trip:0,note:''}});
const R=[mk('a1','Клієнт власника','own',1),mk('b1','Клієнт Б1','m1',2),mk('b2','Клієнт Б2','m1',3,'done'),mk('c1','Клієнт В','m2',5)];
for(const role of['owner','measurer']){const c=await b.newContext({...devices['iPhone 11'],serviceWorkers:'block'});const posts=[];
await c.route('**/*supabase.co/**',r=>{const u=r.request().url(),J=j=>r.fulfill({contentType:'application/json',headers:CO,body:JSON.stringify(j)});if(r.request().method()==='OPTIONS')return J({});if(r.request().method()==='POST'&&/estimates/.test(u))posts.push(u);
 if(/cloud_hello/.test(u))return J({org_id:'o1',role});if(/members/.test(u))return J([{user_id:'own',role:'owner',name:'Власник'},{user_id:'m1',role:'measurer',name:'Замірник Перший'},{user_id:'m2',role:'measurer',name:'Замірник Другий'},{user_id:'m3',role:'measurer',name:'Замірник Новий'},{user_id:'p1',role:'production',name:'Цех'}]);
 if(/select=id,created_by/.test(u))return J(R.map(x=>({id:x.id,created_by:x.created_by})));if(/estimates\?select/.test(u))return J(role==='owner'?R:R.filter(x=>x.created_by==='m1'));return J([])});
const p=await c.newPage();p.setDefaultTimeout(4000);p.on('pageerror',x=>e.push(x.message));
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(300);
await p.evaluate(({role,R})=>{localStorage['7s_cloud']=JSON.stringify({tok:{at:'a',rt:'r',exp:Date.now()+36e5,uid:role==='owner'?'own':'m1',em:'x@y.zz',md:{}},org:'o1',role,v2:1,au:{},mn:{},m:{},cur:''});
 /* v89 вже підтягнула c1 без автора */if(role==='owner'){localStorage['7s_hist']=JSON.stringify([R[3].data])}},{role,R});
await p.reload();await p.waitForTimeout(400);await p.evaluate(()=>document.querySelector('#clNow').click());await p.waitForTimeout(700);await p.locator('nav.tabs [data-v=hist]').click();
const L=async n=>console.log(role,n,(await p.locator('#hlist b').allTextContents()).join(' | '),'· flt',await p.locator('#hflt').isVisible());
await L('mine');console.log('switch visible',await p.locator('#hwho').isVisible());
if(role==='owner'){await p.screenshot({path:S+'/h0.png'});await p.click('#hwho [data-w=usr]');await L('people');await p.screenshot({path:S+'/h1.png'});await p.click('[data-per=m1]');await L('m1 active');await p.click('#hflt [data-f=all]');await L('m1 all');await p.screenshot({path:S+'/h2.png'});await p.click('#hback');await p.fill('#hq','Клієнт В');await L('search');await p.fill('#hq','');await p.click('[data-per=m2]');await L('m2');await p.locator('[data-open]').first().click();await p.waitForTimeout(150);console.log('opened',await p.inputValue('#cName'))}
await c.close()}
console.log(e);await b.close()})().catch(x=>{console.log('FAIL',x.message);process.exit(1)})
