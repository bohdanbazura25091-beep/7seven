const {chromium,devices}=require('playwright');const S=process.argv[2];(async()=>{const b=await chromium.launch(),e=[];
for(const[n,o]of[['ph',{...devices['iPhone 11']}],['sm',{viewport:{width:360,height:640},hasTouch:true,isMobile:true}],['pc',{viewport:{width:1300,height:750}}]]){
const c=await b.newContext({...o,serviceWorkers:'block'}),p=await c.newPage();p.setDefaultTimeout(4000);p.on('pageerror',x=>e.push(n+x.message));if(n==='ph')await p.addInitScript(()=>{Element.prototype.requestFullscreen=undefined;Element.prototype.webkitRequestFullscreen=undefined});
await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(400);
await p.evaluate(()=>{const r=__7s.E.rooms[0];r.D={pts:[[0,0],[4,0],[4,3],[0,3]],len:{0:4,1:3,2:4,3:3},closed:true,marks:[],diag:[]};__7s.openEd(r)});await p.waitForTimeout(200);
const H=()=>p.evaluate(()=>{const r=document.querySelector('#sv').getBoundingClientRect();return Math.round(r.width)+'x'+Math.round(r.height)+' '+!!document.fullscreenElement+' '+document.querySelector('#ed').className});
console.log(n,'before',await H());await p.screenshot({path:`${S}/fs_${n}0.png`});await p.click('#edF');await p.waitForTimeout(300);console.log(n,'full',await H());await p.screenshot({path:`${S}/fs_${n}1.png`});
await p.click('#edTb');await p.locator('#edM [data-m=light]').click();await p.waitForTimeout(150);await p.screenshot({path:`${S}/fs_${n}2.png`});await p.locator('#edP [data-k=line]').first().click();await p.click('#edTb');
const r=await p.evaluate(()=>{const q=document.querySelector('#sv').getBoundingClientRect();return[q.width/2,q.height/2]});if(n==='pc')await p.mouse.click(r[0]-40,r[1]);else await p.touchscreen.tap(r[0]-40,r[1]);await p.waitForTimeout(200);console.log(n,'done visible',await p.locator('[data-a=ldone]').isVisible());await p.locator('[data-a=ldone]').click();
// вихід
if(n==='pc'){await p.evaluate(()=>document.exitFullscreen());}else await p.click('#edF');await p.waitForTimeout(300);console.log(n,'exit',await H());await p.click('#edF');await p.waitForTimeout(150);await p.click('#edF');await p.click('#edOk');await p.waitForTimeout(400);console.log(n,'closed',await p.evaluate(()=>document.querySelector('#ed').className+!!document.fullscreenElement));await c.close()}
console.log(e);await b.close()})().catch(x=>{console.log('FAIL',x.message);process.exit(1)})
