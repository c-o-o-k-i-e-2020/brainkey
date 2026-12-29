// 달력, 부동장, 기수, 자료, 알림, 마이페이지와 예전 구글 코드에서 넘어오는 과정 테스트: node dev/test-v3.js 예전Code.gs
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright'), fs = require('fs'), http = require('http'), path = require('path'), assert = require('assert');
const PAGE = 'http://localhost:8124/brainkey/', AD = 'a'.repeat(32), S = 'AKfycbTESTTESTTESTTEST123';
const g = require('./fake-google.js')({ ADMIN: AD, APP: PAGE, URL: 'https://script.google.com/macros/s/' + S + '/exec' });
let ctx = g.load(fs.readFileSync(process.argv[2] || 'dev/google/Code.gs', 'utf8'));
const call = (k, o, a) => JSON.parse(ctx.api(k, o, a)), ok = (k, o, a) => { const r = call(k, o, a); assert(!r.error, o + ': ' + r.error); return r; };
const srv = http.createServer((q, r) => { const f = new URL(q.url, 'http://x').pathname.replace('/brainkey/', '') || 'index.html'; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }[path.extname(f)] + '; charset=utf-8' }); r.end(fs.readFileSync(f)); }).listen(8124);
const key = l => l.split('k=')[1], errs = [], shot = process.env.SHOTS;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', env: { ...process.env, LC_ALL: 'C.UTF-8' } });
  const open = async (o, k) => { const c = await b.newContext(Object.assign({ acceptDownloads: true, timezoneId: 'Asia/Seoul', locale: 'ko-KR' }, o)); await c.route(/script\.google\.com/, r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: ctx.doPost({ postData: { contents: r.request().postData() } }) })); await c.route(/fonts\./, r => r.abort()); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) errs.push(m.text()); }); await p.goto(PAGE + '#s=' + S + '&k=' + k); await p.waitForSelector('nav:not([hidden])'); return p; };
  const phone = devices['Pixel 7'], desk = { viewport: { width: 1280, height: 900 } }, tab = (p, t) => p.click('#tabs [data-a=' + t + ']'), done = p => p.waitForSelector('form', { state: 'detached' });
  const pic = async (p, n, full) => { if (shot) { await p.waitForTimeout(200); await p.evaluate(() => { document.querySelector('#toast').hidden = true; }); await p.screenshot({ path: shot + n + '.png', fullPage: !!full }); } };
  // 예전 코드로 쌓은 내용
  ok(AD, 'addPeople', { grade: '1', names: '예시하나, 예시두리' }); ok(AD, 'addPeople', { grade: '2', names: '예시세나' }); ok(AD, 'addPeople', { grade: '3', names: '예시선배' });
  ok(AD, 'saveActivity', { date: '2026-12-10', title: '예전 활동', body: '예전 내용', by: '예시하나', questions: '무엇을 했나요?', target: ['1'], due: '' });
  const old = ok(AD, 'load'), p0 = await open(desk, AD); for (const t of ['acts', 'people', 'home']) await tab(p0, t); await tab(p0, 'acts'); await p0.click('[data-fn=editAct] >> nth=0'); await p0.click('[data-fn=cancel]');
  if (!old.v) assert.equal(await p0.locator('#tabs [data-a=cal]').count(), 0);
  if (old.v === 2) { const m = await open(phone, key(old.members[0].link)); await tab(m, 'works'); await tab(m, 'tasks'); ok(key(old.members.find(x => x.name === '예시하나').link), 'saveEval', { activityId: old.activities[0].id, answers: [{ q: '무엇을 했나요?', a: '예전 답' }] }); }
  // 새 코드
  ctx = g.load(fs.readFileSync('dev/google/Code.gs', 'utf8')); let A = ok(AD, 'load');
  assert.equal(A.v, 3); assert.equal(A.seniors[0].link, old.seniors[0].link); if (old.v === 2) { assert.deepEqual(A.members.map(m => m.link), old.members.map(m => m.link)); assert.equal(A.evals.length, 1); }
  assert.deepEqual(A.activities[0].title, '예전 활동'); assert.equal(g.T.부원.rows[0].length, 11);
  const M = n => ok(AD, 'load').members.find(m => m.name === n), K = n => key(M(n).link), SK = key(A.seniors[0].link);
  // 동장: 기수, 부동장, 나 고르기
  const p = await open(desk, AD); await tab(p, 'people'); await p.click('[data-fn=setGens]'); await p.fill('[name=g1]', '18기'); await p.fill('[name=g2]', '17'); await p.fill('[name=g3]', '16'); await p.click('form .go'); await done(p); assert.equal(M('예시세나').gen, '17');
  await p.click('text=예시세나'); await p.click('[data-fn=setSub]'); await p.click('[data-fn=setSub]'); await p.waitForSelector('text=부동장 권한 있음');
  await tab(p, 'my'); await p.click('[data-fn=setLeader] >> text=예시하나'); await p.waitForSelector('dl'); assert((await p.textContent('dl')).includes('18기') && (await p.textContent('dl')).includes('동장'));
  // 프로젝트 올리기: 17, 18기 대상
  await tab(p, 'acts'); await p.click('[data-fn=editAct] >> nth=0'); await p.fill('[name=title]', '스트룹 실험'); await p.fill('[name=body]', '글자 색과 뜻이 다를 때 반응 시간을 쟀어요.'); await p.fill('[name=date]', '2026-12-18'); await p.fill('[name=by]', '예시두리'); await p.click('[data-fn=fillOne]'); await p.fill('[name=due]', '2026-12-30'); assert.equal(await p.locator('[name=gens]:checked').count(), 2); await pic(p, 'act', 1); await p.click('form .go'); await p.waitForSelector('[name=pick]'); await p.click('[data-fn=cancel]');
  const act = ok(AD, 'load').activities.find(x => x.title === '스트룹 실험'); assert.equal(act.gens, '17,18');
  // 부동장: 일정 추가
  const s = await open(phone, K('예시세나')); assert.equal(await s.textContent('#tabs'), '과제함 1달력활동마이'); await tab(s, 'cal'); await s.click('[data-fn=newEvent]'); await s.selectOption('[name=kind]', 'exam'); await s.fill('[name=title]', '예시 지필고사'); await s.fill('[name=start]', '2026-12-28'); await s.fill('[name=end]', '2026-12-31'); assert(await s.isVisible('[name=prep]')); await s.click('form .go'); await done(s);
  assert.equal(await s.locator('.day.prep').count(), 14); assert.equal(await s.getAttribute('.day.prep >> nth=0', 'data-a'), '2026-12-14'); assert.equal(await s.getAttribute('.day.prep >> nth=13', 'data-a'), '2026-12-27');
  assert.equal(await s.evaluate(() => getComputedStyle(document.querySelector('.prep')).backgroundColor), 'rgba(255, 217, 138, 0.5)');
  await s.click('[data-fn=manyEvents]'); await s.fill('[name=lines]', '2026-12-07 ~ 12-11 학교 행사 주간\n2026.12.04 첫 모임 | 동아리\n2026-12-23 전국연합학력평가\n2026-02-30 없는 날'); await s.click('form .go'); assert((await s.textContent('#lineErr')).includes('없는 날')); await s.fill('[name=lines]', '2026-12-07 ~ 12-11 학교 행사 주간\n2026.12.04 첫 모임 | 동아리\n2026-12-23 전국연합학력평가\n2026-12-04 자료 조사 회의 | 동아리\n2026-12-04 발표 연습 | 동아리\n2026-12-04 물품 정리 | 기타'); await s.click('form .go'); await done(s);
  const ev = ok(AD, 'load').events; assert.equal(ev.length, 7); assert.equal(ev.find(e => /연합/.test(e.title)).kind, 'school'); assert.equal(ev.find(e => /첫/.test(e.title)).kind, 'club'); assert.equal(ev[0].by, '예시세나'); assert((await s.textContent('.cal')).includes('+1')); await pic(s, 'cal-phone', 1);
  await s.click('.day[data-a="2026-12-20"]'); assert((await s.textContent('main')).includes('예시 지필고사 전 수행 기간')); await s.click('[data-fn=month] >> nth=1'); assert((await s.textContent('.calhead')).includes('2027년 1월')); await s.click('[data-fn=month] >> nth=0'); await s.click('[data-fn=month] >> nth=0'); assert((await s.textContent('.calhead')).includes('2026년 11월'));
  await p.reload(); await p.waitForTimeout(600); await tab(p, 'cal'); await pic(p, 'cal-desk', 1);
  // 부동장 권한 경계
  const sk = K('예시세나'); for (const [o, a] of [['removeActivity', { id: act.id }], ['addPeople', { grade: '1', names: 'x' }], ['setSub', { id: M('예시두리').id }], ['returnAll', {}], ['removeMember', { id: M('예시두리').id }], ['send', {}], ['resetKey', { id: M('예시두리').id }], ['setLeader', { id: M('예시세나').id }], ['restore', { data: '{}' }], ['detail', { all: true }], ['detail', { personId: M('예시하나').id }]]) assert(call(sk, o, a).error, 'sub must not ' + o);
  ok(K('예시두리'), 'saveProfile', { field: '분야비밀', career: '진로비밀' }); ok(AD, 'send', { to: [A.seniors[0].id], text: '쪽지비밀' }); ok(SK, 'saveWork', { date: '2026-12-20', text: '선배기록비밀', activityId: act.id });
  for (const k of [sk, K('예시하나')]) { const t = ctx.api(k, 'load'); assert(!/비밀/.test(t)); assert(!t.includes(SK)); assert(!t.includes(K('예시두리'))); assert(!t.includes('"ref"')); } assert(!/분야비밀|진로비밀/.test(ctx.api(SK, 'load')));
  for (const o of ['saveEvent', 'addEvents', 'saveActivity', 'remind', 'detail', 'removeEvent']) assert(call(K('예시두리'), o, { activityId: act.id, id: ev[0].id }).error, 'member must not ' + o);
  // 동원: 소감 + 파일
  const m = await open(phone, K('예시두리')); await m.click('[data-fn=writeEval] >> nth=0'); await pic(m, 'write'); 
  await m.click('[data-fn=cancel]'); ok(K('예시두리'), 'saveEval', { activityId: act.id, answers: [{ q: '이 활동에서 내가 한 일과 느낀 점을 써 주세요.', a: '참가자를 모집하고 반응 시간을 정리했다. 연습 효과를 줄이려고 자극 순서를 섞었다.' }] });
  await m.reload(); await m.waitForTimeout(500); await tab(m, 'acts'); const buf = Buffer.alloc(13e6, 7); await m.locator('article', { hasText: '스트룹' }).locator('[data-fn=addFile]').click(); await m.setInputFiles('[name=file]', { name: '스트룹 발표.pptx', mimeType: 'application/x', buffer: buf }); await m.click('form .go'); await done(m); assert(ok(AD, 'load').rawFiles[0].title === '스트룹 발표.pptx');
  ok(sk, 'addFile', { activityId: act.id, title: '발표 대본', link: 'https://example.com/script' }); assert(call(sk, 'addFile', { activityId: act.id, title: 'x', link: 'javascript:alert(1)' }).error); assert(call(sk, 'addFile', { activityId: act.id, name: 'x.html', data: 'AAAA' }).error); assert(call(sk, 'removeFile', { id: ok(AD, 'load').rawFiles[0].id }).error);
  const sn = await open(phone, SK); await tab(sn, 'acts'); await pic(sn, 'files'); await sn.click('[data-fn=getFile]'); await sn.waitForSelector('text=저장하기', { timeout: 60000 }); const [dl] = await Promise.all([sn.waitForEvent('download'), sn.click('[data-fn=getFile]')]); assert.equal(dl.suggestedFilename(), '스트룹 발표.pptx'); assert(fs.readFileSync(await dl.path()).equals(buf)); assert(!(await sn.textContent('body')).includes('참가자를 모집'));
  // 부동장은 낸 소감을 읽음
  await s.reload(); await s.waitForTimeout(500); await tab(s, 'acts'); await s.locator('article', { hasText: '스트룹' }).locator('[data-fn=evals]').click(); await s.waitForSelector('text=참가자를 모집'); await pic(s, 'sub-evals');
  // 마이페이지
  await m.reload(); await m.waitForTimeout(500); await tab(m, 'my'); assert.equal(await m.locator('details').count(), 1); await m.click('summary'); assert((await m.textContent('details')).includes('연습 효과')); await m.waitForSelector('#push h2'); await pic(m, 'my', 1);
  await tab(p, 'my'); await p.reload(); await p.waitForTimeout(600); await tab(p, 'my'); assert((await p.textContent('main')).includes('내가 써야 할')); await p.click('[data-fn=writeEval] >> nth=0'); await p.fill('[name=ans0]', '동장도 씀'); await p.click('form .go'); await done(p); assert.equal(ok(AD, 'load').mine.length, old.v === 2 ? 2 : 1);
  // 알림
  const cr = require('crypto'), dev = (k, n) => { const d = cr.createECDH('prime256v1'); d.generateKeys(); return ok(k, 'savePush', { endpoint: 'https://fcm.googleapis.com/fcm/send/' + n, p256dh: d.getPublicKey('base64url'), auth: cr.randomBytes(16).toString('base64url') }); };
  dev(K('예시두리'), 'two'); dev(SK, 'sen'); dev(AD, 'boss'); const sent = f => { g.pushes.length = 0; const n = f().note; return [g.pushes.map(x => x.url.split('/').pop()).sort().join(), n]; };
  assert.equal(sent(() => ok(sk, 'saveEvent', { title: '새 모임', start: '2027-01-08', kind: 'club', notify: true }))[0], 'boss,sen,two'); assert.equal(sent(() => ok(AD, 'remind', { activityId: act.id }))[0], ''); assert.equal(sent(() => ok(AD, 'saveActivity', { ...act, gens: ['18'], target: [], notify: true }))[0], 'boss,sen,two'); assert.equal(sent(() => ok(SK, 'reply', { text: '답' }))[0], 'boss'); assert.equal(sent(() => ok(AD, 'send', { to: [A.seniors[0].id], text: 'x' }))[0], 'sen');
  g.setCode(q => /two/.test(q.url) ? 410 : q.payload ? 400 : 201); const r = sent(() => ok(AD, 'saveEvent', { title: '또', start: '2027-01-09', kind: 'club', notify: true })); assert.equal(r[0], 'sen,sen,two'); assert(r[1].includes('1대 발송')); assert.equal(g.T.알림.rows.length - 1, 2);
  // 나쁜 주소, 지워진 활동 보호, 백업
  assert(call(AD, 'removeActivity', { id: act.id }).error); await p.evaluate(() => { window.CP = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: t => { window.CP = t; return Promise.resolve(); } } }); }); await tab(p, 'people'); await p.click('[data-fn=backup]'); await p.waitForFunction(() => window.CP); const bk = await p.evaluate(() => window.CP); for (const n in g.T) delete g.T[n]; const rs = ok(AD, 'restore', { data: bk }); assert.equal(rs.events.length, 9); assert.equal(rs.files.length, 2); assert.equal(rs.activities.length, 2);
  for (const q of [m, s, sn, p]) for (const t of await q.locator('#tabs button').evaluateAll(l => l.map(x => x.dataset.a))) { await tab(q, t); assert.equal(await q.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, t + ' overflow'); }
  console.log('events', rs.events.length, 'errors', errs); await b.close(); srv.close();
})().catch(e => { console.error(e, errs); process.exit(1); });
