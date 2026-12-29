{
const $ = s => document.querySelector(s), main = $('#main'), SOLO = !!window.BRAINKEY_SOLO;
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
let D = null, tab = 'home', open = '', form = null, busy = false, dirty = false, toastT, last = '', wide = {}, saved = null, DET = [], month = '', day = '', GOT = {};

/* 예전 구글 코드와 연결돼 있으면 자기평가 기능을 숨겨요. */
const NEW = () => D.v >= 2;
const qs = a => String(a.questions || '').split('\n').filter(Boolean);
const V3 = () => D.v >= 3;
const boss = () => D.role === 'admin' || D.role === 'sub';
const student = () => D.role === 'member' || D.role === 'sub';
const mustWrite = (a, p) => !!p && p.grade !== '3' && qs(a).length > 0 && (a.gens ? a.gens.split(',').includes(p.gen) : (a.target || '').includes(p.grade));
const asked = a => D.members.filter(m => mustWrite(a, m));
/* 내가 쓴 자기평가 */
const myEv = a => (D.mine || D.evals).find(e => e.activityId === a.id);
const filesOf = a => (D.files || []).filter(f => f.activityId === a.id);
const gradeTxt = p => [p.gen && p.gen + '기', p.grade && p.grade + '학년'].filter(Boolean).join(' · ');
const evOf = (a, p) => (D.evals || []).find(e => e.activityId === a && (!p || e.personId === p));
const sent = e => !!e && e.state === '제출';
const mine = () => D.activities.filter(a => mustWrite(a, D.me));
const missing = a => asked(a).filter(m => !sent(evOf(a.id, m.id)));
const qa = e => { try { return JSON.parse(e.answers); } catch (x) { return []; } };
const lastQ = () => (D.activities.find(a => qs(a).length) || {}).questions || '';
const act = id => D.activities.find(a => a.id === id);
const senior = id => D.seniors.find(s => s.id === id) || { name: '', field: '' };
const seenBy = (t, s) => D.seen.some(x => x.targetId === t && (!s || x.seniorId === s));
const btn = (label, fn, arg, cls) => '<button type="button" data-fn="' + fn + '" data-a="' + esc(arg || '') + '" class="' + (cls || '') + '">' + label + '</button>';
const del = (fn, arg) => btn('삭제', fn, arg, 'bad');
const hid = (n, v) => '<input type="hidden" name="' + n + '" value="' + esc(v) + '" style="display:none">';
const actOptions = sel => '<option value="">관련 활동 없음</option>' + D.activities.map(a => '<option value="' + esc(a.id) + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(a.date + ' ' + a.title) + '</option>').join('');
const field = (label, name, val, extra) => '<label>' + label + '<input name="' + name + '" value="' + esc(val) + '" ' + (extra || '') + '></label>';
const area = (label, name, val, ph) => '<label>' + label + '<textarea name="' + name + '" placeholder="' + esc(ph) + '">' + esc(val) + '</textarea></label>';
const gradeSel = g => '<label>학년<select name="grade">' + [1, 2, 3].map(n => '<option value="' + n + '"' + (String(n) === String(g) ? ' selected' : '') + '>' + n + '학년' + (n === 3 ? ' (선배)' : '') + '</option>').join('') + '</select></label>';
const end = '<div class="row"><button class="go">저장</button>' + btn('취소', 'cancel') + '</div></form>';
const words = t => String(t || '').split(/[\s,·/]+/).filter(w => w.length > 1);
/* 선배 분야와 활동의 관련 분야·제목·내용에 겹치는 단어 */
const fit = (a, s) => [...new Set(words(s.field).filter(w => (a.tags + ' ' + a.title + ' ' + a.body).includes(w)).concat(words(a.tags).filter(w => s.field.includes(w))))];
const recOf = (a, s) => D.recs.find(r => r.activityId === a && (!s || r.seniorId === s));
const recState = r => SOLO ? (seenBy(r.id) ? '전달함' : '아직 안 보냄') : (seenBy(r.id) ? '확인함' : '아직 안 봄');
const box = (head, t, more) => '<div class="box">' + head + '<div class="txt" style="margin:2px 0 0">' + esc(t) + '</div>' + (more || '') + '</div>';
const cloud = (t, more) => '<div class="card">' + t + (more ? '<div class="row">' + more + '</div>' : '') + '</div>';

function toast(t) { $('#toast').textContent = t; $('#toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('#toast').hidden = true, 5000); }
function call(op, a, done, quiet) {
  if (busy) return;
  busy = true;
  if (!quiet) document.querySelectorAll('button').forEach(b => b.disabled = true);
  const fin = () => { busy = false; document.querySelectorAll('button').forEach(b => b.disabled = false); };
  google.script.run.withSuccessHandler(s => {
    fin();
    const r = JSON.parse(s);
    if (r.error) { if (D) { if (!quiet) toast(r.error); } else main.innerHTML = '<h2>아직 열 수 없어요</h2><p>' + esc(r.error) + '</p>'; return; }
    const same = s === last; last = s; D = r; if (r.detail) DET = r.detail;
    if (done) done();
    if (quiet && (same || dirty || form)) return;
    draw();
    if (r.note) toast(r.note);
  }).withFailureHandler(() => { fin(); if (D) { if (!quiet) toast('연결이 안 됐어요. 저장됐는지 확인하고 다시 시도해 주세요.'); } else main.innerHTML = '<p>연결이 안 됐어요. 새로고침해 주세요.</p>'; }).api(KEY, op, a || {});
}

function actCard(a, admin) {
  const rec = admin ? null : recOf(a.id), isNew = D.role === 'senior' && (!seenBy(a.id) || (rec && !seenBy(rec.id))), long = a.body.length > 90 || a.body.split('\n').length > 3;
  let h = '<article class="card"><p class="meta">' + esc(a.date) + (a.by ? ' · ' + esc(a.by) : '') + (isNew ? ' · <span class="new">' + (rec ? '새 추천' : '새 글') + '</span>' : '') + '</p><h2>' + esc(a.title) + '</h2>';
  if (a.tags) h += a.tags.split(',').filter(t => t.trim()).map(t => '<span class="tag">' + esc(t.trim()) + '</span>').join('');
  h += '<p class="txt' + (long && !wide[a.id] ? ' clip' : '') + '">' + esc(a.body) + '</p>' + (long ? btn(wide[a.id] ? '접기' : '더 보기', 'more', a.id) : '');
  if (/^https?:/.test(a.link)) h += '<p style="margin:8px 0 0"><a target="_blank" rel="noopener" href="' + esc(a.link) + '">자료 열기</a></p>';
  if (rec) h += box('<b>선배에게 추천하는 이유</b>', rec.reason);
  if (admin && NEW() && qs(a).length) {
    const all = asked(a), un = missing(a);
    h += box('<b>자기평가 ' + (all.length - un.length) + '/' + all.length + '명 제출</b>' + (a.due ? ' <span class="meta">' + esc(a.due) + '까지</span>' : ''), un.length ? '아직: ' + un.map(m => m.name).join(', ') : all.length ? '모두 냈어요!' : '아직 대상 동원이 없어요.', '<div class="row" style="margin-top:6px">' + btn('답 보기', 'evals', a.id) + (un.length ? (V3() ? btn('알림 보내기', 'remind', a.id) : '') + btn('재촉 문구 복사', 'nag', a.id) : '') + '</div>');
  }
  h += fileBox(a);
  if (admin) {
    D.recs.filter(r => r.activityId === a.id).forEach(r => h += box('<b>' + esc(senior(r.seniorId).name) + ' 선배</b> <span class="meta">' + recState(r) + '</span>', r.reason, SOLO ? '<div class="row" style="margin-top:6px">' + btn('카톡 문구 복사', 'copyRec', r.id) + '</div>' : ''));
    if (!SOLO) {
      const un = D.seniors.filter(s => !seenBy(a.id, s.id));
      if (D.seniors.length) h += '<p class="meta" style="margin-top:8px">' + (D.seniors.length - un.length) + '/' + D.seniors.length + '명 확인' + (un.length ? ' · 아직 ' + esc(un.map(s => s.name).join(', ')) : '') + '</p>';
      if (D.role === 'admin') D.works.filter(w => w.activityId === a.id).forEach(w => h += box('<b>' + esc(senior(w.seniorId).name) + ' 선배의 참여 기록</b> <span class="meta">' + esc(w.date) + '</span>', w.text));
    }
    h += '<div class="row">' + (D.seniors.length ? btn('선배별 추천', 'rec', a.id, 'go') : '') + btn('단톡 문구 복사', 'copyAct', a.id) + btn('수정', 'editAct', a.id) + (D.role === 'admin' ? del('delAct', a.id) : '') + (V3() ? btn('자료 올리기', 'addFile', a.id) : '') + (V3() && mustWrite(a, D.me) ? evalBtn(a) : '') + '</div>';
  } else if (D.role === 'member') {
    if (V3() || mine().includes(a)) h += '<div class="row">' + (mine().includes(a) ? evalBtn(a) : '') + (V3() ? btn('자료 올리기', 'addFile', a.id) : '') + '</div>';
  } else h += '<div class="row">' + (isNew ? btn('확인했어요', 'seen', a.id, 'go') : '') + btn('내 참여 기록 남기기', 'newWork', a.id) + (V3() ? btn('자료 올리기', 'addFile', a.id) : '') + '</div>';
  return h + '</article>';
}
function fileBox(a) {
  const l = filesOf(a), size = f => f.size > 1e6 ? (f.size / 1e6).toFixed(1) + 'MB' : Math.ceil(f.size / 1e3) + 'KB';
  if (!l.length) return '';
  return '<div class="box"><b>자료</b> <span class="meta">동아리 사람 모두 볼 수 있어요</span>' + l.map(f => '<div class="todo file"><span>' + esc(f.title) + '<br><span class="meta">' + esc(f.by) + (f.size ? ' · ' + size(f) : ' · 링크') + '</span></span><span class="names">' +
    (f.kind === 'link' ? (/^https:/.test(f.url) ? '<a target="_blank" rel="noopener" href="' + esc(f.url) + '">열기</a>' : '') : btn(GOT[f.id] ? '저장하기' : '받기', 'getFile', f.id, GOT[f.id] ? 'go' : '')) + (f.mine || D.role === 'admin' ? del('delFile', f.id) : '') + '</span></div>').join('') + '</div>';
}
function fileForm(a) {
  return '<form class="panel" data-op="addFile"><h2>자료 올리기</h2><p class="meta">' + esc(a.title) + ' · 동아리 사람 모두 볼 수 있어요.</p>' + hid('activityId', a.id) +
    '<label>파일 (PPT, 대본, PDF, 한글 등 20MB까지)<input type="file" name="file" accept=".ppt,.pptx,.key,.pdf,.doc,.docx,.hwp,.hwpx,.xls,.xlsx,.txt,.png,.jpg,.jpeg,.zip"></label><p class="meta" style="margin-top:16px">파일이 크면 링크로 올려도 돼요.</p>' +
    field('자료 이름', 'title', '', 'maxlength="100" placeholder="예: 발표 대본"') + field('링크', 'link', '', 'type="url" placeholder="https://"') + '<div class="row"><button class="go">올리기</button>' + btn('취소', 'cancel') + '</div></form>';
}
function evalBtn(a) { const e = myEv(a); return btn(sent(e) ? '자기평가 고치기' : e ? '이어 쓰기' : '자기평가 쓰기', 'writeEval', a.id, sent(e) ? '' : 'go'); }
function evalState(a) {
  const e = myEv(a);
  if (sent(e)) return '제출함 · ' + esc(e.submitted);
  return '<span class="new">' + (e ? '임시 저장됨' : '아직 안 씀') + (a.due ? ' · ' + esc(a.due) + (a.due < today() ? ' 마감이 지났어요' : '까지') : '') + '</span>';
}
function tasks() {
  const list = mine(), card = a => cloud('<p class="meta">' + evalState(a) + '</p><h2>' + esc(a.title) + '</h2><p class="meta">' + esc(a.date) + ' 활동 · 질문 ' + qs(a).length + '개</p>', evalBtn(a));
  const done = list.filter(a => sent(myEv(a))), todo = list.filter(a => !done.includes(a)).sort((x, y) => (x.due || '9').localeCompare(y.due || '9'));
  return (D.me.grade === '1' && !D.me.field ? '<div style="margin-bottom:24px">' + cloud('<h2>희망 분야와 진로를 알려 주세요</h2><p class="meta">동장과 부동장만 볼 수 있어요.</p>', btn('쓰기', 'profile', '', 'go')) + '</div>' : '') + '<h2 class="sec">써야 할 자기평가 <span class="meta">' + todo.length + '개</span></h2><div class="grid">' + (todo.map(card).join('') || '<div class="card">다 냈어요! 새 과제가 올라오면 여기에 떠요.</div>') + '</div>' +
    (done.length ? '<h2 class="sec" style="margin-top:26px">제출한 자기평가</h2><div class="grid">' + done.map(card).join('') + '</div>' : '');
}
/* 질문이 나중에 바뀌어도 예전 답을 최대한 이어서 보여 줘요. */
function evalForm(a) {
  const e = myEv(a), old = e ? qa(e) : [], now = qs(a);
  const ans = (q, i) => { const x = old.find(o => o.q === q) || (old[i] && !now.includes(old[i].q) ? old[i] : null); return x ? x.a : ''; };
  return '<form class="panel" data-op="saveEval"><p class="meta">' + esc(a.date) + ' 활동</p><h2>' + esc(a.title) + '</h2><p class="txt">' + esc(a.body) + '</p>' + (V3() ? '<p class="meta">쓴 글은 동장과 부동장만 볼 수 있어요.</p>' : '') + (/^https?:/.test(a.link) ? '<p style="margin:0"><a target="_blank" rel="noopener" href="' + esc(a.link) + '">자료 열기</a></p>' : '') + hid('activityId', a.id) +
    now.map((q, i) => '<label><b>' + (i + 1) + '. ' + esc(q) + '</b><textarea name="ans' + i + '" data-q="' + esc(q) + '" maxlength="2000" placeholder="내가 직접 하고 느낀 것을 구체적으로">' + esc(ans(q, i)) + '</textarea></label>').join('') +
    '<div class="row"><button class="go">제출</button>' + (sent(e) ? '' : '<button name="draft" value="1">임시 저장</button>') + btn('취소', 'cancel') + '</div></form>';
}
const answers = list => list.map(x => '<p class="q">' + esc(x.q) + '</p><p class="txt" style="margin:0 0 10px">' + esc(x.a) + '</p>').join('');
const evalText = list => list.map(e => ({ e, a: act(e.activityId) })).filter(x => x.a && sent(x.e)).sort((x, y) => x.a.date.localeCompare(y.a.date)).map(x => '■ ' + x.a.date + ' ' + x.a.title + '\n' + qa(x.e).map(q => '\n' + q.q + '\n' + q.a).join('\n')).join('\n\n\n');
/* 동장이 보는 활동별 답 */
function evalsOf(a) {
  return btn('← 활동', 'tab', 'acts') + '<h2 class="sec" style="margin:14px 0 4px">' + esc(a.title) + '</h2><p class="meta" style="margin-bottom:14px">자기평가 ' + (asked(a).length - missing(a).length) + '/' + asked(a).length + '명 제출</p><div class="grid">' +
    (asked(a).map(m => {
      const e = evOf(a.id, m.id), d = e && DET.find(x => x.id === e.id);
      return cloud('<h2>' + esc(m.name) + '</h2><p class="meta">' + esc(gradeTxt(m)) + ' · ' + (sent(e) ? esc(e.submitted) + ' 제출' + (a.due && e.submitted.slice(0, 10) > a.due ? ' (늦음)' : '') : e ? '쓰는 중' : '아직 안 씀') + '</p>' + (d ? answers(qa(d)) : ''));
    }).join('') || '<p class="meta">아직 대상 동원이 없어요.</p>') + '</div>';
}
/* 동장이 보는 1·2학년 한 명 */
function memberPage(m) {
  const list = D.activities.filter(a => asked(a).includes(m) || evOf(a.id, m.id));
  return btn('← 동원', 'person', '') + '<div class="card" style="margin:12px 0 24px"><h2>' + esc(m.name) + '</h2><p class="meta">' + esc([gradeTxt(m), m.role, m.sub ? '부동장 권한 있음' : '', m.email || '이메일 없음', m.joined ? '앱에 들어왔어요' : '아직 앱에 안 들어왔어요'].filter(Boolean).join(' · ')) + '</p><div class="row">' + btn('초대 문구 복사', 'invite', m.id, 'go') + btn('수정', 'editMember', m.id) + (V3() ? btn(m.sub ? '부동장 권한 빼기' : '부동장 권한 주기', 'setSub', m.id, 'bad') : '') + btn('링크 새로 발급', 'resetKey', m.id, 'bad') + '</div>' + (m.field ? box('<b>희망 분야: ' + esc(m.field) + '</b>', m.career) : '') + '</div><h2 class="sec">자기평가</h2>' +
    (DET.some(d => d.personId === m.id) ? '<div class="row" style="margin:0 0 12px">' + btn('전체 복사', 'copyEvals', m.id) + '</div>' : '') + '<div class="grid">' +
    (list.map(a => { const e = evOf(a.id, m.id), d = e && DET.find(x => x.id === e.id); return cloud('<p class="meta">' + esc(a.date) + ' · ' + (sent(e) ? '제출함' : e ? '쓰는 중' : '아직 안 씀') + '</p><h2>' + esc(a.title) + '</h2>' + (d ? answers(qa(d)) : '')); }).join('') || '<p class="meta">아직 질문을 넣은 활동이 없어요.</p>') + '</div>';
}
function gensForm() {
  return '<form class="panel" data-op="setGens"><h2>기수 한꺼번에 넣기</h2><p class="meta">기수가 비어 있는 사람에게만 들어가요. 다른 사람은 이름을 눌러 따로 고치면 돼요.</p>' + ['1', '2', '3'].map(g => field(g + '학년은 몇 기인가요?', 'g' + g, '', 'inputmode="numeric" maxlength="4" placeholder="숫자만"')).join('') + end;
}
/* ---------- 달력 ---------- */
const KIND = { club: '동아리', school: '학교', exam: '시험', etc: '기타', act: '한 활동', due: '자기평가 마감' };
const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dow = d => new Date(d + 'T00:00:00Z').getUTCDay();
const kor = d => +d.slice(5, 7) + '월 ' + +d.slice(8) + '일 (' + '일월화수목금토'[dow(d)] + ')';
const inPrep = d => D.events.find(e => e.kind === 'exam' && +e.prep && d < e.start && d >= plus(e.start, -e.prep));
const items = () => D.events.map(e => Object.assign({ ev: true }, e))
  .concat(D.activities.map(a => ({ id: a.id, title: a.title, start: a.date, end: a.date, kind: 'act', time: '' })))
  .concat(D.activities.filter(a => a.due && (boss() ? qs(a).length : mine().includes(a))).map(a => ({ id: a.id, title: a.title + ' 마감', start: a.due, end: a.due, kind: 'due', time: '' })));
function calendar() {
  if (!month) month = today().slice(0, 7);
  const first = month + '-01', all = items(), from = plus(first, -dow(first)), last = plus(plus(first, 31).slice(0, 7) + '-01', -1), LANES = 3;
  let h = '<div class="calhead">' + btn('‹', 'month', '-1', 'ic" aria-label="이전 달') + '<h2>' + month.slice(0, 4) + '년 ' + +month.slice(5) + '월</h2>' + btn('›', 'month', '1', 'ic" aria-label="다음 달') + btn('오늘', 'month', '0') + '<span class="sp"></span>' + (boss() ? btn('일정 추가', 'newEvent', day, 'go') + btn('여러 개 넣기', 'manyEvents') : '') + '</div>';
  h += '<div class="cal"><div class="wk head">' + [...'일월화수목금토'].map(x => '<span>' + x + '</span>').join('') + '</div>';
  for (let w = from; w <= last; w = plus(w, 7)) {
    const we = plus(w, 6), lanes = [], more = {}, bars = [];
    all.filter(e => e.start <= we && e.end >= w).sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end) || (a.time || '').localeCompare(b.time || '')).forEach(e => {
      const s = e.start < w ? 0 : dow(e.start), t = e.end > we ? 6 : dow(e.end);
      let n = 0; while (lanes[n] !== undefined && lanes[n] >= s) n++;
      if (n >= LANES) { for (let i = s; i <= t; i++) more[i] = (more[i] || 0) + 1; return; }
      lanes[n] = t;
      bars.push('<span class="bar k-' + e.kind + (e.start < w ? ' l' : '') + (e.end > we ? ' r' : '') + '" style="grid-column:' + (s + 1) + '/' + (t + 2) + ';grid-row:' + (n + 2) + '">' + esc(e.title) + '</span>');
    });
    h += '<div class="wk">';
    for (let i = 0; i < 7; i++) {
      const d = plus(w, i), p = inPrep(d), n = all.filter(e => e.start <= d && e.end >= d).length;
      h += '<button type="button" data-fn="day" data-a="' + d + '" class="day' + (d.slice(0, 7) !== month ? ' out' : '') + (p ? ' prep' : '') + (d === today() ? ' now' : '') + (i === 0 ? ' sun' : '') + '" aria-pressed="' + (d === day) + '" aria-label="' + kor(d) + (p ? ', 수행 기간' : '') + ', 일정 ' + n + '개" style="grid-column:' + (i + 1) + '"><b>' + +d.slice(8) + '</b>' + (more[i] ? '<i>+' + more[i] + '</i>' : '') + '</button>';
    }
    h += bars.join('') + '</div>';
  }
  h += '</div><p class="meta keys">' + ['club', 'school', 'exam', 'act', 'due', 'etc'].map(k => '<span><i class="k-' + k + '"></i>' + KIND[k] + '</span>').join('') + '<span><i class="prep"></i>수행 기간</span></p>';
  const a = day || first, b = day || last, list = all.filter(e => e.start <= b && e.end >= a).sort((x, y) => (x.start + (x.time || '')).localeCompare(y.start + (y.time || ''))), prep = day && inPrep(day);
  h += '<div class="calhead" style="margin-top:24px"><h2>' + (day ? kor(day) : +month.slice(5) + '월 일정') + '</h2>' + (day ? btn('이달 전체 보기', 'day', day) : '') + '</div>' + (prep ? '<p class="meta" style="margin-bottom:10px">' + esc(prep.title) + ' 전 수행 기간이에요.</p>' : '');
  return h + '<div class="card">' + (list.map(e => '<div class="todo"><span><i class="dot k-' + e.kind + '"></i>' + esc(e.title) + '<br><span class="meta">' + kor(e.start) + (e.end !== e.start ? ' ~ ' + kor(e.end) : '') + (e.time ? ' ' + esc(e.time) : '') + ' · ' + KIND[e.kind] + (e.place ? ' · ' + esc(e.place) : '') + '</span>' + (e.note ? '<br><span class="txt">' + esc(e.note) + '</span>' : '') + '</span>' + (e.ev ? (boss() ? btn('수정', 'editEvent', e.id) : '') : btn('보기', 'goAct', e.id)) + '</div>').join('') || '아직 일정이 없어요.') + '</div>';
}
function eventForm(e) {
  return '<form class="panel" data-op="saveEvent"><h2>' + (e.id ? '일정 수정' : '일정 추가') + '</h2>' + hid('id', e.id) + field('일정 이름', 'title', e.title, 'required maxlength="100"') +
    '<label>종류<select name="kind">' + ['club', 'school', 'exam', 'etc'].map(k => '<option value="' + k + '"' + (k === (e.kind || 'club') ? ' selected' : '') + '>' + KIND[k] + '</option>').join('') + '</select></label><div class="pair">' +
    field('시작하는 날', 'start', e.start || today(), 'type="date" required') + field('끝나는 날 (하루면 비워 두기)', 'end', e.end && e.end !== e.start ? e.end : '', 'type="date"') + field('시간 (선택)', 'time', e.time, 'type="time"') + field('장소 (선택)', 'place', e.place, 'maxlength="100"') + '</div>' +
    area('메모 (선택)', 'note', e.note, '') + '<div id="prepbox"' + (e.kind === 'exam' ? '' : ' hidden') + '>' + field('시험 며칠 전부터 수행 기간으로 칠할까요?', 'prep', e.prep === undefined || e.prep === '' ? '14' : e.prep, 'type="number" min="0" max="60"') + '</div>' +
    '<label class="ck" style="margin-top:10px"><input type="checkbox" name="notify">알림을 켠 모두에게 알리기</label><div class="row"><button class="go">저장</button>' + btn('취소', 'cancel') + (e.id ? del('delEvent', e.id) : '') + '</div></form>';
}
function manyForm() {
  return '<form class="panel" data-op="addEvents"><h2>일정 여러 개 넣기</h2><p class="meta">한 줄에 하나씩 적어요. 이름에 고사나 시험이 들어가면 시험으로 들어가고, 나머지는 학교 일정이 돼요. 종류를 정하려면 끝에 | 동아리 처럼 적어 주세요.</p>' + area('일정', 'lines', '', '2027-03-02 입학식\n2027-04-26 ~ 2027-04-30 1차 지필고사\n2027-03-10 첫 모임 | 동아리') + '<p class="new" id="lineErr" role="alert"></p>' + end;
}
/* 한 줄을 일정으로. 못 읽으면 null */
function parseLine(line) {
  const m = line.trim().match(/^(\d{4})[-./]\s?(\d{1,2})[-./]\s?(\d{1,2})\.?(?:\s*~\s*(?:(\d{4})[-./]\s?)?(?:(\d{1,2})[-./]\s?)?(\d{1,2})\.?)?\s+(.+)$/);
  if (!m) return null;
  const p = x => String(x).padStart(2, '0'), start = m[1] + '-' + p(m[2]) + '-' + p(m[3]), end = m[6] ? (m[4] || m[1]) + '-' + p(m[5] || m[2]) + '-' + p(m[6]) : start;
  if ([start, end].some(d => isNaN(Date.parse(d + 'T00:00:00Z')) || plus(d, 0) !== d) || end < start) return null;
  const [title, k] = m[7].split('|').map(x => x.trim()), named = Object.keys(KIND).slice(0, 4).find(x => KIND[x] === k);
  if (!title || (k && !named)) return null;
  return { title, start, end, kind: named || (/고사|시험|지필/.test(title) && !/모의|학력평가/.test(title) ? 'exam' : 'school') };
}
/* ---------- 문의 ---------- */
const ASK = { 문제: '문제가 생겼어요', 개선: '개선했으면 해요' };
function deviceName() {
  const u = navigator.userAgent, app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  return (/iPhone|iPad|iPod/.test(u) ? '아이폰·아이패드' : /Android/.test(u) ? '안드로이드' : '컴퓨터') + (app ? ' 앱' : ' 브라우저');
}
function askBox() {
  if (!D.asks || form) return '';
  if (D.role === 'admin') {
    const wait = D.asks.filter(q => !q.done), done = D.asks.filter(q => q.done);
    const card = q => '<div class="card"><p class="meta">' + esc(q.created) + ' · ' + esc(q.by) + (q.device ? ' · ' + esc(q.device) : '') + '</p><span class="tag">' + ASK[q.kind] + '</span><p class="txt">' + esc(q.text) + '</p>' + (q.reply ? box('<b>내 답</b>', q.reply) : '') + '<div class="row">' + (q.done ? btn('다시 열기', 'reopenAsk', q.id) : btn('답하고 끝내기', 'answerAsk', q.id, 'go')) + del('delAsk', q.id) + '</div></div>';
    return '<section id="asks" style="margin-top:30px"><h2 class="sec">받은 문의 <span class="meta">' + wait.length + '개 남음</span></h2><div class="grid">' + (wait.map(card).join('') || '<p class="meta">처리할 문의가 없어요.</p>') + '</div>' + (done.length ? '<details style="margin-top:16px"><summary class="meta">끝낸 문의 ' + done.length + '개 보기</summary><div class="grid" style="margin-top:12px">' + done.map(card).join('') + '</div></details>' : '') + '</section>';
  }
  return '<form class="panel" data-op="ask" style="margin-top:30px"><h2>문의하기</h2><p class="meta">앱에서 생긴 문제나 바라는 점을 적어 주세요. 이름과 쓰는 기기가 함께 가고, 동장만 볼 수 있어요.</p>' + hid('device', deviceName()) +
    '<label>종류<select name="kind">' + Object.keys(ASK).map(k => '<option value="' + k + '">' + ASK[k] + '</option>').join('') + '</select></label><label>내용<textarea name="text" required maxlength="1000" placeholder="어느 화면에서 무엇을 눌렀을 때 어떻게 됐는지 적어 주면 빨리 고칠 수 있어요."></textarea></label><div class="row"><button class="go">보내기</button></div></form>' +
    (D.asks.length ? '<h2 class="sec">내가 보낸 문의</h2><div class="grid">' + D.asks.map(q => '<div class="card"><p class="meta">' + esc(q.created) + ' · ' + (q.done ? '처리됨' : '확인 중') + '</p><span class="tag">' + ASK[q.kind] + '</span><p class="txt">' + esc(q.text) + '</p>' + (q.reply ? box('<b>동장의 답</b>', q.reply) : '') + '<div class="row">' + del('delAsk', q.id) + '</div></div>').join('') + '</div>' : '');
}
function answerForm(q) {
  return '<form class="panel" data-op="answerAsk"><h2>문의에 답하기</h2><p class="meta">' + esc(q.by) + ' · ' + ASK[q.kind] + '</p><p class="txt">' + esc(q.text) + '</p>' + hid('id', q.id) + '<label>답 (비워 두면 처리됨으로만 보여요)<textarea name="reply" maxlength="1000">' + esc(q.reply) + '</textarea></label><div class="row"><button class="go">끝내기</button>' + btn('취소', 'cancel') + '</div></form>';
}
/* ---------- 마이페이지 ---------- */
function myPage() {
  const me = D.me, push = '<section id="push"></section>';
  if (!me) return '<div class="panel"><h2>나는 누구인가요?</h2><p class="meta">동원 목록에서 나를 고르면 내 마이페이지가 생겨요. 목록에 없으면 동원에서 먼저 추가해 주세요.</p><div class="names" style="margin-top:12px">' + (D.members.map(m => btn(esc(m.name), 'setLeader', m.id)).join('') || btn('동원 추가', 'addPeople', '', 'go')) + '</div></div>' + push;
  const row = (k, v) => v ? '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>' : '';
  const role = D.role === 'admin' ? '동장' : me.sub ? '부동장' : me.role || (me.grade === '3' ? '선배' : '동원');
  const by = a => a.by.split(',').map(x => x.trim()).includes(me.name), work = a => D.works.filter(w => w.activityId === a.id && (D.role !== 'admin' || w.seniorId === me.id));
  const list = D.activities.filter(a => by(a) || sent(myEv(a)) || work(a).length || filesOf(a).some(f => f.mine));
  let h = form ? '' : '<div class="two" style="margin-bottom:26px"><div class="card"><h2>' + esc(me.name) + '</h2><dl>' + row('기수', me.gen && me.gen + '기') + row('학년', me.grade + '학년') + row('역할', role) + row('희망 분야', me.field) + row('희망 진로', me.career) + row('알림 메일', me.email) + '</dl><div class="row">' + (me.grade === '1' ? btn('희망 분야와 진로', 'profile') : '') + btn(me.email ? '알림 메일 바꾸기' : '알림 메일 받기', 'email') + (D.role === 'sub' && D.members.some(m => m.grade === '1' && m.field !== undefined) ? btn('1학년 희망 분야 보기', 'profiles') : '') + '</div><p class="meta" style="margin-top:10px">' + (D.role === 'admin' ? '기수와 학년은 동원 화면에서 고칠 수 있어요.' : '이름, 기수, 학년이 틀리면 동장에게 알려 주세요.') + '</p></div>' + push + '</div>';
  if (D.role === 'admin' && !form) { const t = mine().filter(a => !sent(myEv(a))); if (t.length) h += '<h2 class="sec">내가 써야 할 자기평가</h2><div class="grid" style="margin-bottom:26px">' + t.map(a => cloud('<p class="meta">' + evalState(a) + '</p><h2>' + esc(a.title) + '</h2>', evalBtn(a))).join('') + '</div>'; }
  h += '<div class="calhead"><h2>참여한 활동 <span class="meta">' + list.length + '개</span></h2>' + (D.mine.some(sent) ? btn('쓴 글 전체 복사', 'copyMine') : '') + '</div><div class="grid">' + (list.map(a => {
    const e = myEv(a), f = filesOf(a).filter(x => x.mine);
    return '<details class="card"><summary><span class="meta">' + esc(a.date) + '</span><br><b class="big">' + esc(a.title) + '</b><br><span class="meta">' + [by(a) && '진행', sent(e) && '자기평가 제출', work(a).length && '참여 기록', f.length && '자료 ' + f.length + '개'].filter(Boolean).join(' · ') + '</span></summary><p class="txt">' + esc(a.body) + '</p>' + (a.by ? '<p class="meta">진행: ' + esc(a.by) + '</p>' : '') + (sent(e) ? '<div class="box">' + answers(qa(e)) + '</div>' : '') + work(a).map(w => box('<b>내 참여 기록</b> <span class="meta">' + esc(w.date) + '</span>', w.text)).join('') + (f.length ? '<p class="meta" style="margin-top:10px">올린 자료: ' + esc(f.map(x => x.title).join(', ')) + '</p>' : '') + '<div class="row">' + btn('활동 보기', 'goAct', a.id) + '</div></details>';
  }).join('') || '<p class="meta">자기평가를 내거나 진행한 사람에 이름이 있으면 여기에 모여요.</p>') + '</div>';
  return h;
}
function linksForm() {
  const row = (p, g) => '<div class="todo"><span>' + esc(p.name) + ' <span class="meta">' + g + '학년' + (p.joined ? ' · 들어옴' : '') + '</span></span>' + btn('초대 문구 복사', 'invite', p.id, p.joined ? '' : 'go') + '</div>';
  return '<div class="panel"><h2>전용 링크 나눠 주기</h2><p class="meta" style="margin-bottom:12px">사람마다 링크가 달라요. 단톡방 말고 개인톡으로 보내 주세요. 처음 들어온 사람은 "들어옴"으로 바뀌어요.</p>' + D.members.map(m => row(m, m.grade)).join('') + D.seniors.map(s => row(s, 3)).join('') + '<div class="row">' + btn('닫기', 'cancel') + '</div></div>';
}
function returnForm() {
  const ids = new Set(D.evals.filter(sent).map(e => e.personId)), list = D.members.filter(m => ids.has(m.id)), none = list.filter(m => !m.email);
  return '<form class="panel" data-op="returnAll"><h2>자기평가 한꺼번에 돌려주기</h2><p class="txt">사람마다 자기가 낸 자기평가를 활동 날짜순으로 모아 본인 메일로 보내요. 앱의 "내 기록"에서는 언제든 볼 수 있어요.</p><p class="meta">낸 사람 ' + list.length + '명, 메일을 받을 사람 ' + (list.length - none.length) + '명' + (none.length ? '<br>이메일이 없는 사람: ' + esc(none.map(m => m.name).join(', ')) : '') + '</p><div class="row"><button class="go"' + (list.length > none.length ? '' : ' disabled') + '>메일로 돌려주기</button>' + btn('취소', 'cancel') + '</div></form>';
}
/* 1·2학년이 보는 내 기록 */
function myRecords() {
  const l = D.evals.filter(sent).map(e => ({ e, a: act(e.activityId) })).filter(x => x.a).sort((x, y) => y.a.date.localeCompare(x.a.date));
  return (form ? '' : '<div class="row" style="margin:0 0 16px">' + (l.length ? btn('전체 복사', 'copyMine', '', 'go') : '') + (D.me.grade === '1' ? btn('희망 분야와 진로', 'profile') : '') + btn(D.me.email ? '알림 메일 바꾸기' : '알림 메일 받기', 'email') + '</div>') + '<div class="grid">' +
    (l.map(x => cloud('<p class="meta">' + esc(x.a.date) + '</p><h2>' + esc(x.a.title) + '</h2>' + answers(qa(x.e)))).join('') || '<p>자기평가를 제출하면 활동별로 여기에 모여요.</p>') + '</div>';
}
function profileForm() {
  return '<form class="panel" data-op="saveProfile"><h2>희망 분야와 진로</h2><p class="meta">다른 동원과 선배에게는 보이지 않고 동장과 부동장만 볼 수 있어요. 나중에 바꿔도 돼요.</p>' + field('희망 분야', 'field', D.me.field, 'required maxlength="100" placeholder="예: 신경과학, 약학"') + '<label>희망 진로<textarea name="career" required maxlength="500" placeholder="예: 신약을 개발하는 연구원. 아직 고민 중이면 그렇게 써도 돼요.">' + esc(D.me.career) + '</textarea></label>' + end;
}
/* 동장과 부동장이 보는 1학년 희망 분야 모음 */
function profilesPanel() {
  const all = D.members.filter(m => m.grade === '1'), done = all.filter(m => m.field), none = all.filter(m => !m.field);
  return '<div class="panel"><h2>1학년 희망 분야와 진로</h2><p class="meta" style="margin-bottom:12px">' + done.length + '/' + all.length + '명 작성. 동장과 부동장 화면에만 보여요.' + (none.length ? '<br>아직: ' + esc(none.map(m => m.name).join(', ')) : '') + '</p>' + done.map(m => box('<b>' + esc(m.name) + '</b> <span class="tag">' + esc(m.field) + '</span>', m.career)).join('') + '<div class="row">' + btn('닫기', 'cancel') + '</div></div>';
}
function emailForm() {
  return '<form class="panel" data-op="saveEmail"><h2>알림 메일</h2><p class="meta">새 활동 알림과 자기평가 모음을 받을 주소예요.</p>' + field('이메일', 'email', D.me.email, 'type="email"') + end;
}
const gens = () => [...new Set(D.members.map(m => m.gen).filter(Boolean))].sort();
function questionBox(a) {
  return '<div class="box" style="margin-top:18px"><b>자기평가·소감 질문 (선택)</b><p class="meta">1·2학년에게 과제로 떠요. 비워 두면 자기평가 없이 활동만 올라가요.</p>' +
    '<textarea name="questions" aria-label="자기평가 질문" placeholder="한 줄에 질문 하나씩, 10개까지">' + esc(a.questions) + '</textarea><div class="row" style="margin-top:8px">' + btn(lastQ() ? '지난번 질문 넣기' : '예시 질문 넣기', 'fillQ') + btn('소감 한 칸만 받기', 'fillOne') + '</div>' +
    (V3() && gens().length ? '<div class="row">' + gens().map(g => '<label class="ck"><input type="checkbox" name="gens" value="' + esc(g) + '"' + (!a.questions || (a.gens ? a.gens.split(',').includes(g) : D.members.some(m => m.gen === g && (a.target || '').includes(m.grade))) ? ' checked' : '') + '>' + esc(g) + '기</label>').join('') + '</div>' : '<div class="row">' + ['1', '2'].map(g => '<label class="ck"><input type="checkbox" name="target" value="' + g + '"' + (!a.questions || a.target.includes(g) ? ' checked' : '') + '>' + g + '학년</label>').join('') + '</div>') + field('마감일 (선택)', 'due', a.due, 'type="date"') + '</div>';
}
function actForm(a) {
  return '<form class="panel" data-op="saveActivity"><h2>' + (a.id ? '활동 수정' : '활동 올리기') + '</h2>' + hid('id', a.id) +
    field('날짜', 'date', a.date || today(), 'type="date" required') + field('제목', 'title', a.title, 'required maxlength="100"') +
    area('한 일과 결과', 'body', a.body, '무엇을, 왜, 어떻게 했고 무엇을 알게 됐는지') +
    field('관련 분야 (쉼표로 구분)', 'tags', a.tags, 'maxlength="200" placeholder="예: 신경과학, 심리학, 의학"') +
    field('진행한 사람', 'by', a.by, 'maxlength="100"') + '<div class="names" style="margin-top:8px">' + D.members.concat(D.seniors).map(m => btn(esc(m.name), 'pickBy', m.name)).join('') + '</div>' +
    field('자료 링크 (선택)', 'link', a.link, 'type="url" placeholder="구글 드라이브, 노션 등"') +
    (NEW() ? questionBox(a) : '') +
    (SOLO ? '' : '<label class="ck" style="margin-top:10px"><input type="checkbox" name="notify"' + (a.id ? '' : ' checked') + '>' + (V3() ? '선배와 자기평가 대상에게 알림과 메일 보내기' : NEW() ? '선배와 자기평가 대상에게 메일로 알리기' : '모든 선배에게 메일로 알리기') + '</label>') + end;
}
function recForm(a) {
  const list = D.seniors.map(s => ({ s, f: fit(a, s), r: recOf(a.id, s.id) })).sort((x, y) => y.f.length - x.f.length);
  return '<form class="panel" data-op="recommend"><h2>' + esc(a.title) + '</h2><p class="meta">추천할 선배를 고르고 이유를 적어 주세요.</p>' + hid('activityId', a.id) +
    list.map(x => '<div style="padding:6px 0"><label class="ck"><input type="checkbox" name="pick" value="' + esc(x.s.id) + '"' + (x.r ? ' checked' : '') + '><span>' + esc(x.s.name) + ' <span class="meta">' + esc(x.s.field || '분야 미입력') + '</span>' + (x.f.length ? ' <span class="tag">일치: ' + esc(x.f.join(', ')) + '</span>' : '') + '</span></label><textarea name="reason-' + esc(x.s.id) + '" data-reason="' + esc(x.s.id) + '" aria-label="' + esc(x.s.name) + ' 선배 추천 이유" placeholder="이 활동이 선배 분야와 어떻게 이어지는지" style="min-height:76px"' + (x.r ? '' : ' hidden') + '>' + esc(x.r && x.r.reason) + '</textarea></div>').join('') + end;
}
function thread(list, admin) {
  return list.map(m => {
    const mine = admin === (m.from === '동장'), t = act(m.activityId), isNew = !admin && !mine && !seenBy(m.id);
    return '<div class="msg ' + (mine ? 'me' : '') + '"><p class="meta">' + esc(m.created) + (admin && mine ? (seenBy(m.id) ? ' · 읽음' : ' · 안 읽음') : '') + (isNew ? ' · <span class="new">새 메시지</span>' : '') + '</p>' + (t ? '<b>' + esc(t.title) + '</b>' : '') + '<div class="txt" style="margin:0">' + esc(m.text) + '</div>' + (admin && mine ? del('delMsg', m.id) : '') + (isNew ? btn('확인했어요', 'seen', m.id) : '') + '</div>';
  }).join('') || '<p class="meta">아직 주고받은 메시지가 없어요.</p>';
}
function workForm(w) {
  return '<form class="panel" data-op="saveWork"><h2>내 참여 기록</h2><p class="meta">내가 직접 한 일을 적어요.</p>' + hid('id', w.id) + field('날짜', 'date', w.date || today(), 'type="date" required') + '<label>관련 활동<select name="activityId">' + actOptions(w.activityId) + '</select></label>' + area('내가 한 일', 'text', w.text, '예: 반응 속도 데이터를 보고 이상치 처리 방법을 제안함') + end;
}
function seniorForm(s) {
  return '<form class="panel" data-op="addSenior"><h2>선배 정보</h2>' + hid('id', s.id) + field('이름', 'name', s.name, 'required maxlength="30"') + (V3() ? field('기수', 'gen', s.gen, 'inputmode="numeric" maxlength="4" placeholder="예: 18"') : '') + field('희망 분야', 'field', s.field, 'maxlength="100" placeholder="예: 신경과학, 약학"') + (SOLO ? hid('email', s.email) : field('이메일 (알림용)', 'email', s.email, 'type="email"')) + end;
}
function memberForm(m) {
  return '<form class="panel" data-op="saveMember"><h2>동원 정보</h2>' + hid('id', m.id) + field('이름', 'name', m.name, 'required maxlength="30"') + gradeSel(m.grade).replace(/<option value="3".*?<\/option>/, '') + (V3() ? field('기수', 'gen', m.gen, 'inputmode="numeric" maxlength="4" placeholder="예: 18"') : '') + field('역할 (선택)', 'role', m.role, 'maxlength="30" placeholder="예: 부동장, 기록"') + (NEW() ? field('이메일 (알림과 돌려주기용, 선택)', 'email', m.email, 'type="email"') : '') + '<div class="row"><button class="go">저장</button>' + btn('취소', 'cancel') + del('delMember', m.id) + '</div></form>';
}
function peopleForm() {
  return '<form class="panel" data-op="addPeople"><h2>동원 추가</h2><p class="meta">이름을 쉼표나 줄바꿈으로 나눠서 한 번에 넣을 수 있어요.</p>' + gradeSel(1) + (V3() ? field('기수', 'gen', '', 'inputmode="numeric" maxlength="4" placeholder="예: 18"') : '') + area('이름', 'names', '', '예: 김하나, 이두리, 박세나') + end;
}
function sendForm(ids) {
  const one = ids && D.seniors.find(s => s.id === ids);
  return '<form class="panel" data-op="send">' + (one ? hid('to', ids) + '<h2>' + esc(one.name) + ' 선배에게</h2>' :
    '<h2>골라서 보내기</h2><p class="meta">{이름}이라고 쓰면 받는 선배 이름으로 바뀌어요.</p>' + D.seniors.map(s => '<label class="ck"><input type="checkbox" name="to" value="' + esc(s.id) + '">' + esc(s.name) + '</label>').join('')) +
    '<label>관련 활동<select name="activityId">' + actOptions() + '</select></label>' + area('메시지', 'text', '', '') + '<div class="row"><button class="go">보내기</button>' + (one ? '' : btn('취소', 'cancel')) + '</div></form>';
}
function home() {
  const cand = [], wait = D.recs.filter(r => !seenBy(r.id));
  D.activities.forEach(a => { const c = D.seniors.filter(s => fit(a, s).length && !recOf(a.id, s.id)); if (c.length) cand.push({ a, c }); });
  let h = '<div class="stats"><button type="button" data-fn="tab" data-a="acts"><span class="num">' + D.activities.length + '</span>활동</button><button type="button" data-fn="tab" data-a="home"><span class="num">' + wait.length + '</span>' + (SOLO ? '보낼 추천' : '안 본 추천') + '</button><button type="button" data-fn="tab" data-a="people"><span class="num">' + (D.members.length + D.seniors.length) + '</span>동원</button></div>';
  let todo = '';
  if (!D.members.length && !D.seniors.length) todo += '<div class="todo"><span>먼저 동원 이름을 넣어 주세요</span>' + btn('추가', 'addPeople', '', 'go') + '</div>';
  const no = D.seniors.filter(s => !s.field);
  if (no.length) todo += '<div class="todo"><span>희망 분야를 적어 주세요<br><span class="meta">' + esc(no.map(s => s.name).join(', ')) + '</span></span>' + btn('적기', 'editSenior', no[0].id) + '</div>';
  const asks = (D.asks || []).filter(q => !q.done); if (asks.length) todo += '<div class="todo"><span>답하지 않은 문의 ' + asks.length + '개<br><span class="meta">' + esc([...new Set(asks.map(q => q.by))].join(', ')) + '</span></span>' + btn('보기', 'asks', '', 'go') + '</div>';
  if (NEW()) todo += D.activities.map(a => ({ a, n: missing(a).length })).filter(x => x.n).slice(0, 3).map(x => '<div class="todo"><span>' + esc(x.a.title) + ' 자기평가<br><span class="meta">' + x.n + '명이 아직 안 냈어요' + (x.a.due ? ' · ' + esc(x.a.due) + '까지' : '') + '</span></span>' + btn('보기', 'evals', x.a.id) + '</div>').join('');
  todo += cand.slice(0, 5).map(x => '<div class="todo"><span>' + esc(x.a.title) + '<br><span class="meta">분야가 맞는 선배: ' + esc(x.c.map(s => s.name).join(', ')) + '</span></span>' + btn('추천', 'rec', x.a.id, 'go') + '</div>').join('');
  if (SOLO) todo += wait.slice(0, 5).map(r => '<div class="todo"><span>' + esc(senior(r.seniorId).name) + ' 선배에게 전달<br><span class="meta">' + esc((act(r.activityId) || {}).title) + '</span></span>' + btn('문구 복사', 'copyRec', r.id) + '</div>').join('');
  const next = V3() ? D.events.filter(e => e.end >= today()).slice(0, 3) : [];
  if (next.length) h += '<h2 class="sec">다가오는 일정</h2><div class="card" style="margin-bottom:26px">' + next.map(e => '<div class="todo"><span><i class="dot k-' + e.kind + '"></i>' + esc(e.title) + '<br><span class="meta">' + kor(e.start) + (e.end !== e.start ? ' ~ ' + kor(e.end) : '') + (e.time ? ' ' + esc(e.time) : '') + '</span></span>' + btn('달력', 'openDay', e.start) + '</div>').join('') + '</div>';
  h += '<div class="two"><section><h2 class="sec">지금 할 일</h2><div class="card">' + (todo || '다 했어요! 새 활동을 올리면 여기에 할 일이 떠요.') + '</div></section><section><h2 class="sec">최근 활동</h2><div class="card">' +
    (D.activities.slice(0, 4).map(a => '<div class="todo"><span>' + esc(a.title) + '<br><span class="meta">' + esc(a.date + (a.tags ? ' · ' + a.tags : '')) + '</span></span>' + btn('보기', 'goAct', a.id) + '</div>').join('') || '<div class="todo"><span>아직 올린 활동이 없어요</span></div>') + '<div class="row">' + btn('활동 올리기', 'editAct', '', 'go') + '</div></div></section></div>';
  return h;
}
function people() {
  const g = n => D.members.filter(m => m.grade === n), sec = (t, list) => '<section style="margin-top:24px"><h2 class="sec">' + t + ' <span class="meta">' + list.length + '명</span></h2>';
  let h = form ? '' : '<div class="row" style="margin:0">' + btn('동원 추가', 'addPeople', '', 'go') + (!SOLO && D.seniors.length ? btn('골라서 메시지 보내기', 'sendMany') : '') + (NEW() && (D.members.length || D.seniors.length) ? btn('전용 링크 나눠 주기', 'links') : '') + (V3() && D.members.concat(D.seniors).some(m => !m.gen) ? btn('기수 한꺼번에 넣기', 'setGens') : '') + (NEW() && D.members.some(m => m.grade === '1') ? btn('1학년 희망 분야 보기', 'profiles') : '') + (NEW() && D.evals.some(sent) ? btn('자기평가 돌려주기', 'returnAll') : '') + '</div>';
  ['1', '2'].forEach(n => h += sec(n + '학년', g(n)) + (g(n).length ? '<div class="card names">' + g(n).map(m => btn(esc(m.name) + (m.role || m.sub ? ' <span class="meta">' + esc(m.role || '부동장') + '</span>' : ''), NEW() ? 'person' : 'editMember', m.id)).join('') + '</div>' : '<p class="meta">아직 없어요.</p>') + '</section>');
  h += sec('3학년 선배', D.seniors) + '<div class="grid">' + (D.seniors.map(x => {
    const m = D.messages.filter(y => y.seniorId === x.id), l = m[m.length - 1];
    return '<article class="card"><h2>' + esc(x.name) + '</h2><p class="meta">' + esc(x.field || '희망 분야를 적어 주세요') + '</p><p class="meta">추천 ' + D.recs.filter(r => r.seniorId === x.id).length + '개' + (l && l.from === '선배' ? ' · <span class="new">답장 옴</span>' : '') + '</p><div class="row">' + btn('맞는 활동 보기', 'person', x.id) + btn('수정', 'editSenior', x.id) + '</div></article>';
  }).join('') || '<p class="meta">아직 없어요.</p>') + '</div></section>';
  const any = D.members.length || D.seniors.length || D.activities.length;
  if (!form) h += '<div class="row" style="margin-top:28px">' + (any ? btn('전체 백업 복사', 'backup') : btn('백업 가져오기', 'restore')) + '<span id="inst"></span></div>';
  return h;
}
function person(s) {
  return btn('← 동원', 'person', '') + '<div class="card" style="margin:12px 0 24px"><h2>' + esc(s.name) + '</h2><p class="meta">' + esc([s.field || '희망 분야 미입력', SOLO ? '' : s.email || '이메일 없음'].filter(Boolean).join(' · ')) + '</p><div class="row">' + (SOLO ? '' : btn('전용 링크 복사', 'copyLink', s.id, 'go')) + btn('수정', 'editSenior', s.id) + (SOLO ? '' : btn('링크 새로 발급', 'resetKey', s.id, 'bad')) + del('delSenior', s.id) + '</div></div><h2 class="sec">분야에 맞는 활동</h2><div class="grid">' +
    (D.activities.map(a => ({ a, f: fit(a, s), r: recOf(a.id, s.id) })).filter(x => x.r || x.f.length).map(x => '<div class="card"><p class="meta">' + esc(x.a.date) + '</p><h2>' + esc(x.a.title) + '</h2>' + (x.f.length ? '<span class="tag">일치: ' + esc(x.f.join(', ')) + '</span>' : '') + (x.r ? '<p class="txt">' + esc(x.r.reason) + '</p><p class="meta">' + recState(x.r) + '</p>' : '') + '<div class="row">' + btn(x.r ? '추천 수정' : '추천하기', 'rec', x.a.id, x.r ? '' : 'go') + (x.r && SOLO ? btn('카톡 문구 복사', 'copyRec', x.r.id) : '') + '</div></div>').join('') || '<p class="meta">' + (s.field ? '아직 겹치는 활동이 없어요. 활동에 관련 분야를 적으면 여기에 떠요.' : '희망 분야를 먼저 적어 주세요.') + '</p>') + '</div>' +
    (SOLO ? '' : '<h2 class="sec" style="margin-top:26px">메시지</h2>' + thread(D.messages.filter(m => m.seniorId === s.id), true) + (form ? '' : sendForm(s.id)) + '<h2 class="sec">선배가 남긴 참여 기록</h2>' + (D.works.filter(w => w.seniorId === s.id).map(w => cloud('<p class="meta">' + esc(w.date) + '</p><p class="txt">' + esc(w.text) + '</p>')).join('') || '<p class="meta">아직 없어요.</p>'));
}
function draw() {
  dirty = false;
  const top = D.role === 'admin', admin = boss(), n = admin ? 0 : D.messages.filter(m => m.from === '동장' && !seenBy(m.id)).length, nt = student() ? mine().filter(a => !sent(myEv(a))).length : 0, nr = admin ? 0 : D.recs.filter(r => !seenBy(r.id)).length;
  if (!top && tab === 'home') tab = student() ? 'tasks' : D.recs.length ? 'recs' : 'acts';
  $('#sub').textContent = top ? '동아리 활동 노트' : D.me.name + (student() ? '' : ' 선배') + (D.me.field && !student() ? ' · ' + D.me.field : '');
  $('nav').hidden = false;
  const task = ['tasks', '과제함' + (nt ? ' ' + nt : '')], rec = ['recs', '추천' + (nr ? ' ' + nr : '')], msg = ['msgs', '메시지' + (n ? ' ' + n : '')], acts = ['acts', '활동'], cal = ['cal', '달력'], my = ['my', '마이'];
  const tabs = V3() ? { admin: [['home', '홈'], cal, acts, ['people', '동원'], my], sub: [task, cal, acts, my], member: [task, cal, acts, my], senior: [rec, cal, acts, msg, my] } : { admin: [['home', '홈'], acts, ['people', '동원']], member: [task, acts, ['works', '내 기록']], senior: [rec, acts, msg, ['works', '내 기록']] };
  $('#tabs').innerHTML = tabs[D.role]
    .map(t => '<button type="button" data-fn="tab" data-a="' + t[0] + '" aria-current="' + ((tab === 'evals' ? 'acts' : tab === 'works' && V3() ? 'my' : tab) === t[0]) + '"><span>' + t[1] + '</span></button>').join('');
  const forms = { act: actForm, work: workForm, senior: seniorForm, member: memberForm, people: peopleForm, rec: recForm, send: () => sendForm(), eval: evalForm, event: eventForm, answer: answerForm, many: manyForm, file: fileForm, gens: gensForm, links: linksForm, return: returnForm, email: emailForm, profile: profileForm, profiles: profilesPanel, restore: () => '<form class="panel" data-op="restore"><h2>백업 가져오기</h2>' + area('복사한 백업', 'data', '', '여기에 붙여넣기') + end };
  let h = form ? forms[form.type](form.v) : '';
  const grid = (list, none) => '<div class="grid">' + (list.map(a => actCard(a, admin)).join('') || none) + '</div>';
  if (tab === 'home') h += home();
  else if (tab === 'cal') h += calendar();
  else if (tab === 'my') h += myPage() + (D.role === 'senior' && !form ? '<div class="row" style="margin-top:20px">' + btn('내 참여 기록 전체 보기', 'tab', 'works') + '</div>' : '') + askBox();
  else if (tab === 'tasks') h += form ? '' : tasks();
  else if (tab === 'evals' && act(open)) h += evalsOf(act(open));
  else if (tab === 'acts') h += (admin && !form ? '<div class="row" style="margin:0 0 16px">' + btn('활동 올리기', 'editAct', '', 'go') + '</div>' : '') + grid(D.activities, '<p>아직 올라온 활동이 없어요.</p>');
  else if (tab === 'recs') h += grid(D.activities.filter(a => recOf(a.id)), '<p>아직 추천받은 활동이 없어요.</p>');
  else if (tab === 'people') { const s = D.seniors.find(x => x.id === open), m = NEW() && D.members.find(x => x.id === open); h += s ? person(s) : m ? memberPage(m) : people(); }
  else if (tab === 'msgs') h += thread(D.messages, false) + '<form class="panel" data-op="reply" style="margin-top:24px">' + area('동장에게 답장', 'text', '', '') + '<div class="row"><button class="go">보내기</button></div></form>';
  else if (D.role === 'member') h += myRecords();
  else h += (form ? '' : '<div class="row" style="margin:0 0 16px">' + btn('기록 추가', 'newWork', '', 'go') + (D.works.length ? btn('전체 복사', 'copyWorks') : '') + '</div>') + '<div class="grid">' + (D.works.slice().sort((a, b) => b.date.localeCompare(a.date)).map(w => '<article class="card"><p class="meta">' + esc(w.date + (act(w.activityId) ? ' · ' + act(w.activityId).title : '')) + '</p><p class="txt">' + esc(w.text) + '</p><div class="row">' + btn('수정', 'editWork', w.id) + del('delWork', w.id) + '</div></article>').join('') || '<p>내가 직접 한 일을 그때그때 적어 두는 곳이에요.</p>') + '</div>';
  main.innerHTML = h;
  if (window.BRAINKEY_DRAWN) window.BRAINKEY_DRAWN();
}
function show(type, v) { form = { type, v: v || {} }; draw(); scrollTo(0, 0); const f = main.querySelector('form input:not([type=hidden]),form textarea'); if (f) f.focus(); }
function copy(t) {
  const ok = () => toast('복사했어요. 카톡에 붙여넣으면 돼요.');
  const old = () => {
    const x = document.createElement('textarea'); x.value = t; document.body.append(x); x.select();
    let done = false; try { done = document.execCommand('copy'); } catch (e) {} x.remove();
    if (done) return ok();
    $('#copybox').innerHTML = '<b>길게 눌러 직접 복사해 주세요</b><textarea readonly></textarea><div class="row">' + btn('닫기', 'closeCopy') + '</div>';
    $('#copybox textarea').value = t; $('#copybox').hidden = false; $('#copybox textarea').select();
  };
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, old); else old();
}
/* 화면을 새로 그리지 않는 요청 */
const raw = (op, a) => new Promise((ok, no) => google.script.run.withSuccessHandler(ok).withFailureHandler(no).api(KEY, op, a));
/* 아이폰 홈 화면 앱은 내려받기 대신 공유 창으로 저장해요. */
function saveFile(f) {
  const link = () => { const u = URL.createObjectURL(f), x = document.createElement('a'); x.href = u; x.download = f.name; x.target = '_self'; x.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  if (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f] }).catch(e => { if (e.name !== 'AbortError') link(); }); else link();
}
/* 답 내용은 볼 때만 따로 받아요. */
const need = a => { if (busy) setTimeout(() => need(a), 300); else call('detail', a, null, true); };
const FILE_MAX = 20e6;
const F = {
  month(a) { month = a === '0' ? '' : plus(plus(month + '-15', a * 30).slice(0, 7) + '-01', 0).slice(0, 7); day = a === '0' ? today() : ''; draw(); }, day(a) { day = day === a ? '' : a; if (day) month = day.slice(0, 7); draw(); }, openDay(a) { tab = 'cal'; form = null; day = a; month = a.slice(0, 7); draw(); scrollTo(0, 0); },
  newEvent(a) { show('event', { start: a }); }, editEvent(a) { show('event', D.events.find(e => e.id === a)); }, manyEvents() { show('many'); }, delEvent(a) { call('removeEvent', { id: a }, () => form = null); },
  addFile(a) { tab = 'acts'; if (D.role === 'admin' && !D.me) { tab = 'my'; form = null; draw(); return toast('먼저 동원 목록에서 나를 골라 주세요.'); } show('file', act(a)); }, delFile(a) { call('removeFile', { id: a }); },
  async getFile(a) {
    if (GOT[a]) return saveFile(GOT[a]);
    toast('자료를 받는 중이에요.');
    try {
      const bits = []; let r, i = 0;
      do { r = JSON.parse(await raw('file', { id: a, part: i })); if (r.error) return toast(r.error); bits.push(Uint8Array.from(atob(r.file.data), c => c.charCodeAt(0))); } while (++i < r.file.parts);
      GOT[a] = new File(bits, r.file.name, { type: r.file.mime });
      if (!form) draw(); toast('다 받았어요. "저장하기"를 눌러 주세요.');
    } catch (e) { toast('자료를 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.'); }
  },
  answerAsk(a) { show('answer', D.asks.find(q => q.id === a)); }, reopenAsk(a) { call('reopenAsk', { id: a }); }, delAsk(a) { call('removeAsk', { id: a }); }, asks() { tab = 'my'; form = null; draw(); const x = $('#asks'); if (x) x.scrollIntoView(); },
  setGens() { open = ''; show('gens'); }, setSub(a) { call('setSub', { id: a }); }, setLeader(a) { call('setLeader', { id: a }); }, remind(a) { call('remind', { activityId: a }); },
  fillOne() { main.querySelector('[name=questions]').value = '이 활동에서 내가 한 일과 느낀 점을 써 주세요.'; dirty = true; },
  writeEval(a) { tab = 'tasks'; show('eval', act(a)); }, evals(a) { tab = 'evals'; open = a; form = null; draw(); scrollTo(0, 0); need({ activityId: a }); }, links() { open = ''; show('links'); }, returnAll() { open = ''; show('return'); }, email() { show('email'); }, profile() { show('profile'); }, profiles() { open = ''; show('profiles'); },
  fillQ() { main.querySelector('[name=questions]').value = lastQ() || '내가 맡은 역할과 직접 한 일은 무엇인가요?\n활동에서 새로 알게 된 점은 무엇인가요?\n어려웠던 점과 해결한 방법은 무엇인가요?\n더 알아보고 싶은 점은 무엇인가요?'; dirty = true; },
  nag(a) { const x = act(a); copy('[BRAINKEY] "' + x.title + '" 자기평가를 아직 안 낸 사람: ' + missing(x).map(m => m.name).join(', ') + '\n' + (x.due ? x.due + '까지 ' : '') + '각자 앱의 과제함에서 써 주세요!'); },
  invite(a) { const m = D.members.find(x => x.id === a), p = m || senior(a); if (!p.link) return toast('시트 메뉴에서 앱 주소를 먼저 등록해 주세요.'); copy(p.name + (m ? '님' : ' 선배') + ', BRAINKEY 앱 전용 링크예요.\n' + p.link + '\n\n' + (m ? '활동마다 자기평가를 쓰고, 쓴 글을 모아 볼 수 있어요.' : '활동과 추천을 볼 수 있어요.') + ' 본인만 쓰는 링크라 다른 사람에게 공유하지 말아 주세요.'); },
  copyEvals(a) { copy(evalText(DET.filter(d => d.personId === a))); }, copyMine() { copy(evalText(D.mine || D.evals)); },
  tab(a) { tab = a; form = null; open = ''; draw(); scrollTo(0, 0); }, person(a) { tab = 'people'; open = a; form = null; draw(); scrollTo(0, 0); if (NEW() && D.members.some(m => m.id === a)) need({ personId: a }); }, cancel() { form = null; draw(); },
  more(a) { wide[a] = !wide[a]; draw(); }, goAct(a) { tab = 'acts'; form = null; wide[a] = true; draw(); const b = [...main.querySelectorAll('[data-fn=editAct]')].find(x => x.dataset.a === a); if (b) b.closest('article').scrollIntoView({ block: 'center' }); },
  editAct(a) { tab = 'acts'; show('act', act(a)); }, editSenior(a) { tab = 'people'; show('senior', D.seniors.find(s => s.id === a)); }, editMember(a) { show('member', D.members.find(m => m.id === a)); }, addPeople() { tab = 'people'; open = ''; show('people'); },
  rec(a) { tab = 'acts'; open = ''; show('rec', act(a)); }, sendMany() { show('send'); }, restore() { show('restore'); },
  pickBy(a) { const i = main.querySelector('[name=by]'), l = i.value.split(',').map(x => x.trim()).filter(Boolean); i.value = (l.includes(a) ? l.filter(x => x !== a) : l.concat(a)).join(', '); dirty = true; },
  newWork(a) { tab = 'works'; show('work', { activityId: a }); }, editWork(a) { show('work', D.works.find(w => w.id === a)); },
  seen(a) { call('seen', { id: a }); }, closeCopy() { $('#copybox').hidden = true; },
  delAct(a) { call('removeActivity', { id: a }); }, delMsg(a) { call('removeMessage', { id: a }); }, delWork(a) { call('removeWork', { id: a }); }, delMember(a) { call('removeMember', { id: a }, () => { form = null; open = ''; }); },
  delSenior(a) { call('removeSenior', { id: a }, () => open = ''); }, resetKey(a) { call('resetKey', { id: a }); },
  copyLink(a) { const l = senior(a).link; l ? copy(l) : toast('시트 메뉴에서 앱 주소를 먼저 등록해 주세요.'); },
  copyAct(a) { const x = act(a); copy('[BRAINKEY] ' + x.date + ' 활동\n' + x.title + (SOLO ? '\n\n' + x.body + (x.link ? '\n\n자료: ' + x.link : '') : '\n각자 받은 전용 링크에서 확인해 주세요!') + (x.tags ? '\n\n관련 분야: ' + x.tags : '')); },
  copyRec(a) { const r = D.recs.find(x => x.id === a), x = act(r.activityId), s = senior(r.seniorId); copy(s.name + ' 선배, 안녕하세요! 이번 BRAINKEY 활동 중에 선배 분야' + (s.field ? '(' + s.field + ')' : '') + '와 잘 맞는 활동이 있어서 추천드려요.\n\n[' + x.title + '] ' + x.date + '\n' + x.body + '\n\n추천하는 이유: ' + r.reason + (x.link ? '\n\n자료: ' + x.link : '')); if (!seenBy(a)) call('markSent', { id: a }); },
  backup() { if (NEW()) call('detail', { all: true }, () => F.copyBackup()); else F.copyBackup(); },
  copyBackup() { const c = l => l.map(x => { const o = Object.assign({}, x); delete o.link; return o; }); const o = {}; [['선배', D.seniors], ['활동', D.activities], ['부원', D.members], ['추천', D.recs], ['평가', DET], ['일정', D.events || []], ['자료', D.rawFiles || []], ['문의', D.asks || []], ['메시지', D.messages], ['확인', D.seen], ['참여', D.works]].forEach(p => o[p[0]] = p[0] === '선배' || p[0] === '부원' ? c(p[1]) : p[1]); copy(JSON.stringify({ app: 'BRAINKEY', sheets: o })); },
  copyWorks() { copy(D.works.slice().sort((a, b) => a.date.localeCompare(b.date)).map(w => w.date + (act(w.activityId) ? ' [' + act(w.activityId).title + ']' : '') + '\n' + w.text).join('\n\n')); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fn]'); if (!b || busy) return;
  if (b.classList.contains('bad') && !b.dataset.sure) { b.dataset.sure = 1; b.dataset.t = b.textContent; b.textContent = '한 번 더 누르면 실행'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = b.dataset.t; } }, 4000); return; }
  F[b.dataset.fn](b.dataset.a);
});
main.addEventListener('input', e => {
  dirty = true;
  if (e.target.name === 'kind' && $('#prepbox')) $('#prepbox').hidden = e.target.value !== 'exam';
  if (e.target.name === 'pick') { const t = main.querySelector('[data-reason="' + e.target.value + '"]'); t.hidden = !e.target.checked; if (e.target.checked) t.focus(); }
});
main.addEventListener('submit', async e => {
  e.preventDefault();
  if (busy) return;
  const f = new FormData(e.target), a = Object.fromEntries(f);
  a.target = f.getAll('target'); a.gens = f.getAll('gens'); a.draft = !!(e.submitter && e.submitter.name === 'draft');
  a.answers = [...e.target.querySelectorAll('[data-q]')].map(x => ({ q: x.dataset.q, a: x.value }));
  a.to = f.getAll('to'); a.notify = f.has('notify');
  a.picks = f.getAll('pick').map(id => ({ id, reason: main.querySelector('[data-reason="' + id + '"]').value }));
  if (e.target.dataset.op === 'addEvents') {
    const lines = a.lines.split('\n').filter(x => x.trim()), list = lines.map(parseLine), bad = lines.filter((x, i) => !list[i]);
    if (bad.length || !lines.length) { $('#lineErr').textContent = bad.length ? '이 줄을 읽지 못했어요: ' + bad.slice(0, 3).join(' / ') : '일정을 적어 주세요.'; return; }
    a.list = list; delete a.lines;
  }
  if (e.target.dataset.op === 'addFile') {
    const x = a.file; delete a.file;
    if (x && x.size) {
      if (x.size > FILE_MAX) return toast('파일은 20MB까지 올릴 수 있어요. 더 크면 링크로 올려 주세요.');
      toast('올리는 중이에요. 화면을 닫지 말아 주세요.');
      a.name = x.name.normalize('NFC');
      try { a.data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(x); }); } catch (err) { return toast('파일을 읽지 못했어요. 다시 골라 주세요.'); }
    }
  }
  const op = e.target.dataset.op, before = D.activities.map(x => x.id);
  call(op, a, () => {
    form = null;
    const added = op === 'saveActivity' && D.activities.find(x => !before.includes(x.id));
    if (added && D.seniors.length) { form = { type: 'rec', v: added }; scrollTo(0, 0); }
  });
});
const refresh = () => { if (D && !document.hidden && !dirty && !form) call('load', {}, null, true); };
/* 새 버전으로 바뀔 때 쓰던 내용을 되살림 */
window.BRAINKEY_STATE = {
  refresh,
  get() { const f = main.querySelector('form'); return { tab, open, form: form && { type: form.type, v: form.v }, vals: f && dirty ? [...f.elements].filter(x => x.name && x.type !== 'file').map(x => [x.name, x.value, !!x.checked]) : null }; },
  set(s) { saved = s; }
};
if (!SOLO) { setInterval(refresh, 30000); document.addEventListener('visibilitychange', refresh); }
const start = () => call('load', {}, () => {
  if (!saved || !saved.tab) return;
  const s = saved; saved = null; tab = s.tab; open = s.open || ''; form = s.form || null;
  if (s.vals) setTimeout(() => { const f = main.querySelector('form'); if (f) { s.vals.forEach(v => [...f.elements].filter(x => x.name === v[0] && (x.type !== 'checkbox' || x.value === v[1])).forEach(x => { if (x.type === 'checkbox') { x.checked = v[2]; const t = main.querySelector('[data-reason="' + x.value + '"]'); if (t) t.hidden = !v[2]; } else x.value = v[1]; })); dirty = true; } }, 0);
});
if (KEY) { window.BRAINKEY_STATE.set(window.BRAINKEY_DRAFT); start(); } else window.BRAINKEY_WELCOME();
}
