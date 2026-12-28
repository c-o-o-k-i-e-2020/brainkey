const {chromium,devices}=require('/opt/node22/lib/node_modules/playwright');const vm=require('vm'),fs=require('fs'),http=require('http'),cr=require('crypto'),path=require('path'),assert=require('assert');
const T={},props={ADMIN:'a'.repeat(32),URL:'https://script.google.com/macros/s/AKfycbTESTTESTTESTTEST123/exec'},mails=[];
const tab=g=>({appendRow:r=>g.push(r.map(String)),setFrozenRows(){},getDataRange:()=>({getDisplayValues:()=>g.map(r=>r.slice())}),getLastRow:()=>g.length,getMaxRows:()=>1e6,deleteRow:i=>g.splice(i-1,1),getRange:r=>({setNumberFormat(){return this},setValues(v){g[r-1]=v[0].map(String);return this}})});
const ctx=vm.createContext({SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>T[n],insertSheet:n=>T[n]=tab([])})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},MailApp:{getRemainingDailyQuota:()=>100,sendEmail:m=>mails.push(m)},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{getUuid:()=>cr.randomUUID(),formatDate:d=>new Date(+d+324e5).toISOString().slice(0,16).replace('T',' ')},ContentService:{MimeType:{JSON:1},createTextOutput:t=>({setMimeType:()=>t})}});
const PAGE='http://localhost:8123/brainkey/';
props.APP=PAGE;
vm.runInContext(fs.readFileSync('dev/google/Code.gs','utf8'),ctx);
const srv=http.createServer((q,r)=>{let p=new URL(q.url,'http://x').pathname.replace('/brainkey/','');p=p||'index.html';const f='./'+p;if(!fs.existsSync(f)){r.writeHead(404);return r.end()}const t={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'}[path.extname(f)];r.writeHead(200,{'content-type':t+'; charset=utf-8'});r.end(fs.readFileSync(f))}).listen(8123);
let html=false;
const wire=async c=>{await c.route(/script\.google\.com/,async r=>{assert.equal(r.request().method(),'POST','no preflight');if(html)return r.fulfill({contentType:'text/html',headers:{'access-control-allow-origin':'*'},body:'<html>login'});await r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:ctx.doPost({postData:{contents:r.request().postData()}})})});await c.route(/fonts\./,r=>r.abort())};
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'});const errs=[];
const open=async(o,url)=>{const c=await b.newContext(o);await wire(c);const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|ERR_INTERNET/.test(m.text()))errs.push(m.text())});await p.goto(url);return[p,c]};
const ad='#s=AKfycbTESTTESTTESTTEST123&k='+props.ADMIN;
const [a,ac]=await open({viewport:{width:1280,height:800}},PAGE+ad);
await a.waitForSelector('nav:not([hidden])');assert.equal(new URL(a.url()).hash,'');
const people=async(g,n)=>{await a.click('[data-a=people][data-fn=tab] >> nth=-1');await a.click('[data-fn=addPeople]');await a.selectOption('[name=grade]',g);await a.fill('[name=names]',n);await a.click('form .go');await a.waitForSelector('form',{state:'detached'})};
await people('1','예시하나, 예시두리');await people('3','예시선배, 다른선배');
const S=()=>JSON.parse(ctx.api(props.ADMIN,'load')).seniors;let s=S().find(x=>x.name==='예시선배');
ctx.api(props.ADMIN,'addSenior',{id:s.id,name:s.name,field:'신경과학',email:'x@example.com'});
await a.reload();await a.click('#tabs [data-a=acts]');await a.click('[data-fn=editAct]');
await a.fill('[name=title]','스트룹 실험');await a.fill('[name=body]','글자 색과 뜻이 다를 때 반응 시간을 쟀어요.');await a.waitForTimeout(700);
await a.reload();await a.waitForTimeout(600);assert.equal(await a.inputValue('[name=title]'),'스트룹 실험','draft');
await a.fill('[name=tags]','신경과학');await a.click('form .go');await a.waitForSelector('[name=pick]');await a.check('[name=pick] >> nth=0');await a.fill('[data-reason]:visible','전전엽의 억제 기능과 이어져요.');await a.click('form .go');await a.waitForSelector('form',{state:'detached'});
await a.click('#tabs [data-a=home]');await a.screenshot({path:'/tmp/admin.png'});
s=S().find(x=>x.name==='예시선배');console.log('link',s.link.replace(/k=.*/,'k=…'));assert(mails.some(m=>m.body.includes(s.link)));
ctx.api(props.ADMIN,'send',{to:[S().find(x=>x.name==='다른선배').id],text:'비밀메시지'});
const [p,pc]=await open(devices['Pixel 7'],s.link);await p.waitForSelector('article');await p.screenshot({path:'/tmp/senior.png',fullPage:true});
assert(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes('비밀메시지'));
await p.click('[data-fn=seen]');await p.waitForTimeout(400);
await p.click('#tabs [data-a=works]');await p.click('[data-fn=newWork]');await p.selectOption('[name=activityId]',{index:1});await p.fill('[name=text]','이상치 처리 방법을 제안함');await p.click('form .go');await p.waitForSelector('form',{state:'detached'});
await a.evaluate(()=>BRAINKEY_STATE.refresh());await a.waitForTimeout(500);await a.click('#tabs [data-a=acts]');const t=await a.textContent('article');assert(t.includes('1/2명 확인')&&t.includes('이상치 처리'),t);
// offline via service worker
await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.waitForTimeout(500);await pc.unroute(/script\.google\.com/);await pc.setOffline(true);await p.reload();await p.waitForSelector('article');await p.waitForTimeout(500);assert((await p.textContent('#bar')).includes('지난번'),'offline bar');await pc.setOffline(false);await wire(pc);
// guest
await a.goto(s.link);await a.waitForTimeout(500);await a.reload();await a.waitForTimeout(500);assert((await a.textContent('#bar')).includes('다른 사람'));assert((await a.textContent('#sub')).includes('예시선배'));await a.click('#bar button >> nth=0');await a.waitForTimeout(700);assert((await a.textContent('#sub')).includes('동아리'));
// revoked key
ctx.api(props.ADMIN,'resetKey',{id:s.id});await p.goto(PAGE);await p.waitForSelector('#paste');assert((await p.textContent('#why')).includes('새 링크'));
await p.fill('#paste','이상한 링크');await p.click('#join');assert((await p.textContent('#why')).includes('온전'));
await p.fill('#paste',S().find(x=>x.id===s.id).link);await p.click('#join');await p.waitForSelector('article');
// iphone keeps the link in the address until installed
const [i]=await open(devices['iPhone 14'].defaultBrowserType?{...devices['iPhone 14'],defaultBrowserType:undefined}:{},PAGE+ad);await i.waitForSelector('nav:not([hidden])');assert(i.url().includes('#s='));assert.equal(await i.locator('link[rel=manifest]').count(),0);assert((await i.textContent('#foot')).includes('홈 화면에 추가'));assert.equal(await i.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await i.screenshot({path:'/tmp/iphone.png'});
// misdeployed
html=true;const [m]=await open({},PAGE+ad);await m.waitForSelector('text=모든 사용자');html=false;
// backup move
const [e]=[ctx];
const cdp=await ac.newCDPSession(a);const ins=await cdp.send('Page.getInstallabilityErrors').catch(x=>x.message);console.log('installability',JSON.stringify(ins));
console.log('errors',errs);await b.close();srv.close()})().catch(e=>{console.error(e);process.exit(1)});
