const {chromium}=require('playwright');let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:393,height:800},serviceWorkers:'block'}),p=await c.newPage(),e=[];p.on('pageerror',x=>e.push(x.message));await p.goto('http://localhost:8765/index.html');await p.waitForTimeout(300);
const R=x=>p.evaluate(x=>{const r=__7s.E.rooms[0];r.mode='draw';r.D={closed:true,h:2.7,pts:[[0,0],[4,0],[4,5],[0,5]],diag:[],len:{},arc:{},prof:{},ops:[],marks:[],lines:[],...x};const q=__7s.calcRoom(r);return{l:q.lines.filter(l=>/карниз|гардин|F9/i.test(l.n)),X:q.g.X,note:__7s.roomNote(r).join()}},x);
let q=await R({nis:[{i:0,d:.298,L:0,o:0,z:.15,m:'sk4'}],gd:[{i:2,o:1,L:2,z:.1,w:.15,m:'x'}]});ok('гардини: у кошторисі нема, метраж є',!q.l.length&&q.X.karn===6&&/гардина/.test(q.note),q);
q=await R({nis:[{i:0,d:.2,L:0,o:0,m:'n'}]});ok('відкрита ніша без ціни',!q.l.length&&q.X.karn===4);
q=await R({prof:{1:'karn'},nis:[{i:0,d:.298,L:0,o:0,z:.15,m:'sk4'}]});ok('стара стіна «Ніша під карниз» рахується як була',q.l.length===1&&q.l[0].q===5&&q.l[0].s===2250,q.l);
await p.evaluate(()=>__7s.S.items.push({id:'mf9',n:'Гардина F9',u:'м.п.',p:100,a:'',t:'wall'}));q=await R({gd:[{i:2,o:1,L:2,z:.1,w:.1285,m:'f9'}]});ok('своя позиція F9 — за своєю ціною',q.l.length===1&&q.l[0].s===200,q.l);
ok('без помилок',!e.length,e);console.log(bad?'BAD':'ALL OK');await b.close()})().catch(x=>{console.log('FAIL',x.message.slice(0,400));process.exit(1)})
