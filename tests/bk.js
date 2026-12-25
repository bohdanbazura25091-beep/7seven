const {chromium,devices}=require('playwright');const S=process.argv[2];let bad=0;
const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch(),e=[];const CO={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
const run=async(tag,o,img)=>{const c=await b.newContext({...o,serviceWorkers:'block'});
 await c.route('**/*supabase.co/**',r=>{const u=r.request().url();r.fulfill({contentType:'application/json',headers:CO,body:JSON.stringify(/hello/.test(u)?{org_id:'o1',role:'owner'}:/members/.test(u)?[{user_id:'own',role:'owner',name:'В'},{user_id:'m1',role:'measurer',name:'Замірник'}]:[])})});
 const p=await c.newPage();p.setDefaultTimeout(3000);p.on('pageerror',x=>e.push(tag+x.message));await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(250);
 await p.evaluate(()=>{const H=[],au={};for(let i=0;i<25;i++){H.push({id:'i'+i,client:{name:'Тест '+i,phone:'',addr:'а',date:'2026-12-10'},rooms:[{id:'r'+i,name:'Зал',mode:'draw',canv:'mat',col:'303',q:{},D:{pts:[[0,0],[4,0],[4,3],[0,3]],len:{0:4,1:3,2:4,3:3},closed:true,marks:[],diag:[]}}],status:'active',area:12,total:0,saved:1,disc:0,trip:0,note:''});au['i'+i]='m1'}
  localStorage['7s_hist']=JSON.stringify(H);localStorage['7s_cloud']=JSON.stringify({tok:{at:'a',rt:'r',exp:Date.now()+36e5,uid:'own',em:'x@y.zz',md:{}},org:'o1',role:'owner',v2:1,au,mn:{m1:'Замірник'},mr:{m1:'measurer'},m:{},cur:''})});
 await p.reload();await p.waitForTimeout(700);
 const vis=s=>p.locator(s).isVisible(),w=()=>p.waitForTimeout(180),tab=v=>p.locator(`nav.tabs [data-v=${v}]`).click();
 const seen=[await vis('#bk')];for(const v of['sheet','hist','set','zamir']){await tab(v);seen.push(await vis('#bk'))}ok(tag+' у звичайних вкладках немає',!seen.some(x=>x),seen);
 await tab('hist');await p.click('#hwho [data-w=usr]');await p.click('[data-per=m1]');await w();ok(tag+' у списку замірника зайвої немає',!await vis('#bk')&&await vis('#hback'));
 await p.fill('#hq','Тест 1');await w();const n=await p.locator('#hlist [data-h]').count();
 await p.locator('[data-open]').nth(8).scrollIntoViewIfNeeded();const y=await p.evaluate(()=>scrollY);await p.locator('[data-open]').nth(8).click();await w();
 ok(tag+' у відкритому замірі є',await vis('#bk')&&await vis('#v-zamir'));ok(tag+' без зсуву вбік',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:S+'/'+img});
 await p.locator('[data-draw]').first().click();await w();await p.click('#edX');ok(tag+' після креслення лишилась',await vis('#bk'));
 await p.click('#bk');await w();const y2=await p.evaluate(()=>scrollY);ok(tag+' той самий список, пошук і місце',await vis('#hper')&&await p.inputValue('#hq')==='Тест 1'&&await p.locator('#hlist [data-h]').count()===n&&Math.abs(y-y2)<5&&!await vis('#bk'),[n,y,y2]);
 await p.locator('[data-open]').first().click();await w();await tab('sheet');ok(tag+' вкладка прибирає кнопку',!await vis('#bk'));
 await p.click('#zShare').catch(()=>{});await p.evaluate(()=>document.querySelector('#zShare').click());await w();if(await vis('.lack')){await p.click('[data-lk="0"]');await w();ok(tag+' із «ще бракує» є',await vis('#v-zamir')&&await vis('#bk'));await p.click('#bk');ok(tag+' → лист',await vis('#v-sheet'))}else ok(tag+' вікно «ще бракує»',false);
 await p.evaluate(()=>{const x=document.querySelector('#sEst');x.checked=true;x.onchange({target:x})});await tab('zamir');await p.click('#goEst');await w();ok(tag+' у кошторисі є',await vis('#v-est')&&await vis('#bk'));await p.click('#bk');ok(tag+' → замір',await vis('#v-zamir')&&!await vis('#bk'));
 await c.close()};
await Promise.all([run('тел',devices['Pixel 5'],'b1.png'),run('вузький',{...devices['Pixel 5'],viewport:{width:360,height:640}},'b2.png'),run('пк',{viewport:{width:1100,height:640}},'b3.png')]);
console.log(e,bad?'BAD '+bad:'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message);process.exit(1)})
