// 자기평가 기능과, 예전 구글 코드에서 넘어오는 과정 테스트: node dev/test-evals.js 예전Code.gs
const {chromium,devices}=require('/opt/node22/lib/node_modules/playwright');const vm=require('vm'),fs=require('fs'),http=require('http'),cr=require('crypto'),path=require('path'),assert=require('assert');
const T={},props={ADMIN:'a'.repeat(32),URL:'https://script.google.com/macros/s/AKfycbTESTTESTTESTTEST123/exec'},mails=[];
const tab=g=>({appendRow:r=>g.push(r.map(String)),setFrozenRows(){},getDataRange:()=>({getDisplayValues:()=>g.map(r=>r.slice())}),getLastRow:()=>g.length,getMaxRows:()=>1e6,deleteRow:i=>g.splice(i-1,1),getRange:r=>({setNumberFormat(){return this},setValues(v){g[r-1]=v[0].map(String);return this}})});
const ctx=vm.createContext({SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>T[n],insertSheet:n=>T[n]=tab([])})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},MailApp:{getRemainingDailyQuota:()=>100,sendEmail:m=>mails.push(m)},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{getUuid:()=>cr.randomUUID(),formatDate:d=>new Date(+d+324e5).toISOString().slice(0,16).replace('T',' ')},ContentService:{MimeType:{JSON:1},createTextOutput:t=>({setMimeType:()=>t})}});
const PAGE='http://localhost:8123/brainkey/';
props.APP=PAGE;
vm.runInContext(fs.readFileSync(process.argv[2]||'dev/google/Code.gs','utf8'),ctx);
const srv=http.createServer((q,r)=>{let p=new URL(q.url,'http://x').pathname.replace('/brainkey/','');p=p||'index.html';const f='./'+p;if(!fs.existsSync(f)){r.writeHead(404);return r.end()}const t={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'}[path.extname(f)];r.writeHead(200,{'content-type':t+'; charset=utf-8'});r.end(fs.readFileSync(f))}).listen(8123);
let html=false;
const wire=async c=>{await c.route(/script\.google\.com/,async r=>{assert.equal(r.request().method(),'POST','no preflight');if(html)return r.fulfill({contentType:'text/html',headers:{'access-control-allow-origin':'*'},body:'<html>login'});await r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:ctx.doPost({postData:{contents:r.request().postData()}})})});await c.route(/fonts\./,r=>r.abort())};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});const errs=[];
const open=async(o,url)=>{const c=await b.newContext(o);await wire(c);const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|ERR_INTERNET/.test(m.text()))errs.push(m.text())});await p.goto(url);return[p,c]};
const ad='#s=AKfycbTESTTESTTESTTEST123&k='+props.ADMIN;

const call=(k,o,x)=>JSON.parse(ctx.api(k,o,x));const A=props.ADMIN;
call(A,'addPeople',{grade:'1',names:'예시하나, 예시두리'});call(A,'addPeople',{grade:'2',names:'예시세나'});call(A,'addPeople',{grade:'3',names:'예시선배'});
call(A,'saveActivity',{date:'2026-12-20',title:'예전 활동',body:'내용',tags:'신경과학'});
const before=call(A,'load');const sLink=before.seniors[0].link;assert(!before.v);
const [o]=await open({viewport:{width:1280,height:800}},PAGE+ad);await o.waitForSelector('nav:not([hidden])');await o.click('#tabs [data-a=people]');assert.equal(await o.locator('text=전용 링크 나눠').count(),0);await o.click('text=예시하나');assert.equal(await o.locator('form [name=email]').count(),0);await o.click('#tabs [data-a=acts]');await o.click('[data-fn=editAct]');assert.equal(await o.locator('[name=questions]').count(),0,'hidden on old server');
// --- upgrade over the same data
const N=vm.createContext(Object.assign({},...['SpreadsheetApp','PropertiesService','MailApp','LockService','Utilities','ContentService'].map(k=>({[k]:ctx[k]}))));vm.runInContext(fs.readFileSync('dev/google/Code.gs','utf8'),N);ctx.api=N.api;ctx.doPost=N.doPost;
const af=call(A,'load');assert.equal(af.v,2);assert.equal(af.seniors[0].link,sLink);assert.equal(af.activities[0].title,'예전 활동');assert.equal(af.members.length,3);assert(af.members.every(m=>/k=[a-z0-9]{32}$/.test(m.link)));assert.equal(new Set(af.members.map(m=>m.link)).size,3);
assert.deepEqual(af.members.map(m=>m.link),call(A,'load').members.map(m=>m.link));
const [p]=await open({viewport:{width:1280,height:900}},PAGE+ad);await p.waitForSelector('nav:not([hidden])');await p.click('#tabs [data-a=acts]');await p.click('[data-fn=editAct] >> nth=0');
await p.fill('[name=title]','스트룹 실험');await p.fill('[name=body]','글자 색과 뜻이 다를 때 반응 시간이 얼마나 느려지는지 쟀어요.');await p.fill('[name=tags]','신경과학');await p.click('[data-fn=fillQ]');await p.fill('[name=due]','2027-01-05');await p.screenshot({path:'/tmp/s-form.png',fullPage:true});await p.uncheck('[name=target][value="2"]');await p.click('form .go');await p.waitForSelector('[name=pick]');
let L=call(A,'load');const act=L.activities.find(x=>x.title==='스트룹 실험');assert.equal(act.target,'1');assert.equal(act.questions.split('\n').length,4);
const M=n=>call(A,'load').members.find(m=>m.name===n);
const [m]=await open(devices['Pixel 7'],M('예시하나').link);await m.waitForSelector('[data-fn=writeEval]');await m.screenshot({path:'/tmp/s-task.png'});assert.equal((await m.textContent('#tabs')),'과제함 1활동내 기록');
await m.click('[data-fn=writeEval]');await m.fill('[name=ans0]','자극 화면을 만들고 참가자 6명의 반응 시간을 기록했다.');await m.click('[name=draft]');await m.waitForSelector('form',{state:'detached'});assert((await m.textContent('main')).includes('임시 저장됨'));
let e=call(A,'detail',{activityId:act.id});assert.equal(e.detail.length,0,'draft private');assert(!JSON.stringify(e).includes('자극 화면'));
await m.click('[data-fn=writeEval]');assert.equal(await m.inputValue('[name=ans0]'),'자극 화면을 만들고 참가자 6명의 반응 시간을 기록했다.');await m.click('form .go');await m.waitForSelector('#toast:has-text("빈칸")');
for(const [i,t] of [[1,'글자 뜻을 읽는 처리가 색 판단보다 먼저 일어난다는 것을 알았다.'],[2,'첫 시도에서 연습 효과가 섞여, 자극 순서를 무작위로 바꿨다.'],[3,'나이에 따라 간섭 효과가 달라지는지 알아보고 싶다.']])await m.fill('[name=ans'+i+']',t);
await m.evaluate(()=>scrollTo(0,0));await m.screenshot({path:'/tmp/s-write.png'});await m.click('form .go');await m.waitForSelector('form',{state:'detached'});await m.click('#tabs [data-a=works]');await m.waitForSelector('text=전체 복사');await m.screenshot({path:'/tmp/s-rec.png'});
await m.click('[data-fn=email]');await m.fill('[name=email]','one@example.com');await m.click('form .go');await m.waitForSelector('form',{state:'detached'});assert.equal(M('예시하나').email,'one@example.com');
// 1학년 희망 분야
await m.click('#tabs [data-a=tasks]');await m.click('[data-fn=profile]');await m.fill('[name=field]','뇌공학비밀');await m.fill('[name=career]','진로비밀');await m.screenshot({path:'/tmp/s-prof.png'});await m.click('form .go');await m.waitForSelector('form',{state:'detached'});assert.equal(await m.locator('text=알려 주세요').count(),0);
{const ks=[...call(A,'load').members.filter(x=>x.name!=='예시하나'),...call(A,'load').seniors].map(x=>x.link.split('k=')[1]);assert.equal(ks.length,3);for(const x of ks){const t=ctx.api(x,'load');assert(!t.includes('비밀'));}
assert(call(ks.find((x,i)=>i===1),'saveProfile',{field:'a',career:'b'}).error,'2학년');assert(call(sLink.split('k=')[1],'saveProfile',{field:'a',career:'b'}).error);assert(!mails.some(x=>x.body.includes('비밀')));}
// privacy
const k=n=>M(n).link.split('k=')[1];const two=call(k('예시두리'),'load');assert.equal(two.evals.length,0);assert(!two.seniors&&!two.members&&!JSON.stringify(two).includes('자극 화면'));assert(call(k('예시두리'),'detail',{all:true}).error);assert(call(k('예시두리'),'saveActivity',{}).error);assert(call(k('예시세나'),'saveEval',{activityId:act.id,answers:[{q:'x',a:'y'}]}).error,'2학년 not target');assert(call(sLink.split('k=')[1],'saveEval',{activityId:act.id,answers:[{q:'x',a:'y'}]}).error,'senior');assert(call(k('예시두리'),'reply',{text:'x'}).error);
const [sn]=await open(devices['Pixel 7'],sLink);await sn.waitForSelector('article');assert(!(await sn.textContent('body')).includes('자기평가'));
// admin
await p.reload();await p.waitForTimeout(700);await p.click('#tabs [data-a=home]');assert((await p.textContent('main')).includes('1명이 아직 안 냈어요'));await p.click('[data-fn=evals]');await p.waitForSelector('text=자극 화면을');await p.screenshot({path:'/tmp/s-evals.png'});
await p.click('#tabs [data-a=people]');await p.click('[data-fn=profiles]');assert((await p.textContent('.panel')).includes('진로비밀'));await p.screenshot({path:'/tmp/s-profs.png'});await p.click('.panel [data-fn=cancel]');await p.click('[data-fn=links]');assert((await p.textContent('.panel')).includes('예시하나 1학년 · 들어옴'));await p.click('.panel [data-fn=cancel]');
await p.click('.names >> text=예시하나');await p.waitForSelector('text=자극 화면을');await p.click('[data-fn=person] >> nth=0');
await p.click('[data-fn=returnAll]');await p.screenshot({path:'/tmp/s-return.png'});const c=mails.length;await p.click('form .go');await p.waitForSelector('form',{state:'detached'});assert.equal(mails.length,c+1);console.log(mails.at(-1).body.replace(/k=\w+/,'k=…'));
assert(call(A,'removeActivity',{id:act.id}).error.includes('자기평가'));
// question typo fix keeps the answer; backup round trip
call(A,'saveActivity',{...act,questions:act.questions.replace('무엇인가요?','뭐예요?'),target:['1'],notify:false});await m.reload();await m.waitForTimeout(600);await m.click('#tabs [data-a=tasks]');await m.click('[data-fn=writeEval]');assert((await m.inputValue('[name=ans0]')).includes('자극 화면'));
await p.evaluate(()=>{window.CP='';Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.CP=t;return Promise.resolve()}}})});await p.click('[data-fn=backup]');await p.waitForFunction(()=>window.CP);const bk=await p.evaluate(()=>window.CP);assert(!bk.includes('#s='));
for(const n in T)delete T[n];const rs=call(A,'restore',{data:bk});assert(!rs.error,rs.error);assert.equal(rs.members.length,3);assert(rs.members.some(x=>x.career==='진로비밀'));assert.equal(call(A,'detail',{all:true}).detail.length,1);
for(const q of [m,p])assert.equal(await q.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
console.log('errors',errs);await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
