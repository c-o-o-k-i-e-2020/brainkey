{
const $ = s => document.querySelector(s), main = $('#main'), SOLO = !!window.BRAINKEY_SOLO;
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
let D = null, tab = 'home', open = '', form = null, busy = false, dirty = false, toastT, last = '', wide = {}, saved = null;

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
    const same = s === last; last = s; D = r;
    if (done) done();
    if (quiet && (same || dirty || form)) return;
    draw();
    if (r.note) toast(r.note);
  }).withFailureHandler(() => { fin(); if (D) { if (!quiet) toast('연결이 안 됐어요. 저장됐는지 확인하고 다시 시도해 주세요.'); } else main.innerHTML = '<p>연결이 안 됐어요. 새로고침해 주세요.</p>'; }).api(KEY, op, a || {});
}

function actCard(a, admin) {
  const rec = admin ? null : recOf(a.id), isNew = !admin && (!seenBy(a.id) || (rec && !seenBy(rec.id))), long = a.body.length > 90 || a.body.split('\n').length > 3;
  let h = '<article class="card"><p class="meta">' + esc(a.date) + (a.by ? ' · ' + esc(a.by) : '') + (isNew ? ' · <span class="new">' + (rec ? '새 추천' : '새 글') + '</span>' : '') + '</p><h2>' + esc(a.title) + '</h2>';
  if (a.tags) h += a.tags.split(',').filter(t => t.trim()).map(t => '<span class="tag">' + esc(t.trim()) + '</span>').join('');
  h += '<p class="txt' + (long && !wide[a.id] ? ' clip' : '') + '">' + esc(a.body) + '</p>' + (long ? btn(wide[a.id] ? '접기' : '더 보기', 'more', a.id) : '');
  if (/^https?:/.test(a.link)) h += '<p style="margin:8px 0 0"><a target="_blank" rel="noopener" href="' + esc(a.link) + '">자료 열기</a></p>';
  if (rec) h += box('<b>선배에게 추천하는 이유</b>', rec.reason);
  if (admin) {
    D.recs.filter(r => r.activityId === a.id).forEach(r => h += box('<b>' + esc(senior(r.seniorId).name) + ' 선배</b> <span class="meta">' + recState(r) + '</span>', r.reason, SOLO ? '<div class="row" style="margin-top:6px">' + btn('카톡 문구 복사', 'copyRec', r.id) + '</div>' : ''));
    if (!SOLO) {
      const un = D.seniors.filter(s => !seenBy(a.id, s.id));
      if (D.seniors.length) h += '<p class="meta" style="margin-top:8px">' + (D.seniors.length - un.length) + '/' + D.seniors.length + '명 확인' + (un.length ? ' · 아직 ' + esc(un.map(s => s.name).join(', ')) : '') + '</p>';
      D.works.filter(w => w.activityId === a.id).forEach(w => h += box('<b>' + esc(senior(w.seniorId).name) + ' 선배의 참여 기록</b> <span class="meta">' + esc(w.date) + '</span>', w.text));
    }
    h += '<div class="row">' + (D.seniors.length ? btn('선배별 추천', 'rec', a.id, 'go') : '') + btn('단톡 문구 복사', 'copyAct', a.id) + btn('수정', 'editAct', a.id) + del('delAct', a.id) + '</div>';
  } else h += '<div class="row">' + (isNew ? btn('확인했어요', 'seen', a.id, 'go') : '') + btn('내 참여 기록 남기기', 'newWork', a.id) + '</div>';
  return h + '</article>';
}
function actForm(a) {
  return '<form class="panel" data-op="saveActivity"><h2>' + (a.id ? '활동 수정' : '활동 올리기') + '</h2>' + hid('id', a.id) +
    field('날짜', 'date', a.date || today(), 'type="date" required') + field('제목', 'title', a.title, 'required maxlength="100"') +
    area('한 일과 결과', 'body', a.body, '무엇을, 왜, 어떻게 했고 무엇을 알게 됐는지') +
    field('관련 분야 (쉼표로 구분)', 'tags', a.tags, 'maxlength="200" placeholder="예: 신경과학, 심리학, 의학"') +
    field('진행한 사람', 'by', a.by, 'maxlength="100"') + '<div class="names" style="margin-top:8px">' + D.members.concat(D.seniors).map(m => btn(esc(m.name), 'pickBy', m.name)).join('') + '</div>' +
    field('자료 링크 (선택)', 'link', a.link, 'type="url" placeholder="구글 드라이브, 노션 등"') +
    (SOLO ? '' : '<label class="ck" style="margin-top:10px"><input type="checkbox" name="notify"' + (a.id ? '' : ' checked') + '>모든 선배에게 메일로 알리기</label>') + end;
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
  return '<form class="panel" data-op="addSenior"><h2>선배 정보</h2>' + hid('id', s.id) + field('이름', 'name', s.name, 'required maxlength="30"') + field('희망 분야', 'field', s.field, 'maxlength="100" placeholder="예: 신경과학, 약학"') + (SOLO ? hid('email', s.email) : field('이메일 (알림용)', 'email', s.email, 'type="email"')) + end;
}
function memberForm(m) {
  return '<form class="panel" data-op="saveMember"><h2>동원 정보</h2>' + hid('id', m.id) + field('이름', 'name', m.name, 'required maxlength="30"') + gradeSel(m.grade).replace(/<option value="3".*?<\/option>/, '') + field('역할 (선택)', 'role', m.role, 'maxlength="30" placeholder="예: 부동장, 기록"') + '<div class="row"><button class="go">저장</button>' + btn('취소', 'cancel') + del('delMember', m.id) + '</div></form>';
}
function peopleForm() {
  return '<form class="panel" data-op="addPeople"><h2>동원 추가</h2><p class="meta">이름을 쉼표나 줄바꿈으로 나눠서 한 번에 넣을 수 있어요.</p>' + gradeSel(1) + area('이름', 'names', '', '예: 김하나, 이두리, 박세나') + end;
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
  todo += cand.slice(0, 5).map(x => '<div class="todo"><span>' + esc(x.a.title) + '<br><span class="meta">분야가 맞는 선배: ' + esc(x.c.map(s => s.name).join(', ')) + '</span></span>' + btn('추천', 'rec', x.a.id, 'go') + '</div>').join('');
  if (SOLO) todo += wait.slice(0, 5).map(r => '<div class="todo"><span>' + esc(senior(r.seniorId).name) + ' 선배에게 전달<br><span class="meta">' + esc((act(r.activityId) || {}).title) + '</span></span>' + btn('문구 복사', 'copyRec', r.id) + '</div>').join('');
  h += '<div class="two"><section><h2 class="sec">지금 할 일</h2><div class="card">' + (todo || '다 했어요! 새 활동을 올리면 여기에 할 일이 떠요.') + '</div></section><section><h2 class="sec">최근 활동</h2><div class="card">' +
    (D.activities.slice(0, 4).map(a => '<div class="todo"><span>' + esc(a.title) + '<br><span class="meta">' + esc(a.date + (a.tags ? ' · ' + a.tags : '')) + '</span></span>' + btn('보기', 'goAct', a.id) + '</div>').join('') || '<div class="todo"><span>아직 올린 활동이 없어요</span></div>') + '<div class="row">' + btn('활동 올리기', 'editAct', '', 'go') + '</div></div></section></div>';
  return h;
}
function people() {
  const g = n => D.members.filter(m => m.grade === n), sec = (t, list) => '<section style="margin-top:24px"><h2 class="sec">' + t + ' <span class="meta">' + list.length + '명</span></h2>';
  let h = form ? '' : '<div class="row" style="margin:0">' + btn('동원 추가', 'addPeople', '', 'go') + (!SOLO && D.seniors.length ? btn('골라서 메시지 보내기', 'sendMany') : '') + '</div>';
  ['1', '2'].forEach(n => h += sec(n + '학년', g(n)) + (g(n).length ? '<div class="card names">' + g(n).map(m => btn(esc(m.name) + (m.role ? ' <span class="meta">' + esc(m.role) + '</span>' : ''), 'editMember', m.id)).join('') + '</div>' : '<p class="meta">아직 없어요.</p>') + '</section>');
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
  const admin = D.role === 'admin', n = admin ? 0 : D.messages.filter(m => m.from === '동장' && !seenBy(m.id)).length, nr = admin ? 0 : D.recs.filter(r => !seenBy(r.id)).length;
  if (!admin && tab === 'home') tab = D.recs.length ? 'recs' : 'acts';
  $('#sub').textContent = admin ? '동아리 활동 노트' : D.me.name + ' 선배' + (D.me.field ? ' · ' + D.me.field : '');
  $('nav').hidden = false;
  $('#tabs').innerHTML = (admin ? [['home', '홈'], ['acts', '활동'], ['people', '동원']] : [['recs', '추천' + (nr ? ' ' + nr : '')], ['acts', '활동'], ['msgs', '메시지' + (n ? ' ' + n : '')], ['works', '내 기록']])
    .map(t => '<button type="button" data-fn="tab" data-a="' + t[0] + '" aria-current="' + (tab === t[0]) + '"><span>' + t[1] + '</span></button>').join('');
  const forms = { act: actForm, work: workForm, senior: seniorForm, member: memberForm, people: peopleForm, rec: recForm, send: () => sendForm(), restore: () => '<form class="panel" data-op="restore"><h2>백업 가져오기</h2>' + area('복사한 백업', 'data', '', '여기에 붙여넣기') + end };
  let h = form ? forms[form.type](form.v) : '';
  const grid = (list, none) => '<div class="grid">' + (list.map(a => actCard(a, admin)).join('') || none) + '</div>';
  if (tab === 'home') h += home();
  else if (tab === 'acts') h += (admin && !form ? '<div class="row" style="margin:0 0 16px">' + btn('활동 올리기', 'editAct', '', 'go') + '</div>' : '') + grid(D.activities, '<p>아직 올라온 활동이 없어요.</p>');
  else if (tab === 'recs') h += grid(D.activities.filter(a => recOf(a.id)), '<p>아직 추천받은 활동이 없어요.</p>');
  else if (tab === 'people') { const s = D.seniors.find(x => x.id === open); h += s ? person(s) : people(); }
  else if (tab === 'msgs') h += thread(D.messages, false) + '<form class="panel" data-op="reply" style="margin-top:24px">' + area('동장에게 답장', 'text', '', '') + '<div class="row"><button class="go">보내기</button></div></form>';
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
const F = {
  tab(a) { tab = a; form = null; open = ''; draw(); scrollTo(0, 0); }, person(a) { tab = 'people'; open = a; form = null; draw(); scrollTo(0, 0); }, cancel() { form = null; draw(); },
  more(a) { wide[a] = !wide[a]; draw(); }, goAct(a) { tab = 'acts'; form = null; wide[a] = true; draw(); const b = [...main.querySelectorAll('[data-fn=editAct]')].find(x => x.dataset.a === a); if (b) b.closest('article').scrollIntoView({ block: 'center' }); },
  editAct(a) { tab = 'acts'; show('act', act(a)); }, editSenior(a) { tab = 'people'; show('senior', D.seniors.find(s => s.id === a)); }, editMember(a) { show('member', D.members.find(m => m.id === a)); }, addPeople() { tab = 'people'; open = ''; show('people'); },
  rec(a) { tab = 'acts'; open = ''; show('rec', act(a)); }, sendMany() { show('send'); }, restore() { show('restore'); },
  pickBy(a) { const i = main.querySelector('[name=by]'), l = i.value.split(',').map(x => x.trim()).filter(Boolean); i.value = (l.includes(a) ? l.filter(x => x !== a) : l.concat(a)).join(', '); dirty = true; },
  newWork(a) { tab = 'works'; show('work', { activityId: a }); }, editWork(a) { show('work', D.works.find(w => w.id === a)); },
  seen(a) { call('seen', { id: a }); }, closeCopy() { $('#copybox').hidden = true; },
  delAct(a) { call('removeActivity', { id: a }); }, delMsg(a) { call('removeMessage', { id: a }); }, delWork(a) { call('removeWork', { id: a }); }, delMember(a) { call('removeMember', { id: a }, () => form = null); },
  delSenior(a) { call('removeSenior', { id: a }, () => open = ''); }, resetKey(a) { call('resetKey', { id: a }); },
  copyLink(a) { const l = senior(a).link; l ? copy(l) : toast('시트 메뉴에서 앱 주소를 먼저 등록해 주세요.'); },
  copyAct(a) { const x = act(a); copy('[BRAINKEY] ' + x.date + ' 활동\n' + x.title + (SOLO ? '\n\n' + x.body + (x.link ? '\n\n자료: ' + x.link : '') : '\n각자 받은 전용 링크에서 확인해 주세요!') + (x.tags ? '\n\n관련 분야: ' + x.tags : '')); },
  copyRec(a) { const r = D.recs.find(x => x.id === a), x = act(r.activityId), s = senior(r.seniorId); copy(s.name + ' 선배, 안녕하세요! 이번 BRAINKEY 활동 중에 선배 분야' + (s.field ? '(' + s.field + ')' : '') + '와 잘 맞는 활동이 있어서 추천드려요.\n\n[' + x.title + '] ' + x.date + '\n' + x.body + '\n\n추천하는 이유: ' + r.reason + (x.link ? '\n\n자료: ' + x.link : '')); if (!seenBy(a)) call('markSent', { id: a }); },
  backup() { const c = l => l.map(x => { const o = Object.assign({}, x); delete o.link; return o; }); const o = {}; [['선배', D.seniors], ['활동', D.activities], ['부원', D.members], ['추천', D.recs], ['메시지', D.messages], ['확인', D.seen], ['참여', D.works]].forEach(p => o[p[0]] = p[0] === '선배' ? c(p[1]) : p[1]); copy(JSON.stringify({ app: 'BRAINKEY', sheets: o })); },
  copyWorks() { copy(D.works.slice().sort((a, b) => a.date.localeCompare(b.date)).map(w => w.date + (act(w.activityId) ? ' [' + act(w.activityId).title + ']' : '') + '\n' + w.text).join('\n\n')); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fn]'); if (!b || busy) return;
  if (b.classList.contains('bad') && !b.dataset.sure) { b.dataset.sure = 1; b.dataset.t = b.textContent; b.textContent = '한 번 더 누르면 실행'; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = b.dataset.t; } }, 4000); return; }
  F[b.dataset.fn](b.dataset.a);
});
main.addEventListener('input', e => {
  dirty = true;
  if (e.target.name === 'pick') { const t = main.querySelector('[data-reason="' + e.target.value + '"]'); t.hidden = !e.target.checked; if (e.target.checked) t.focus(); }
});
main.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target), a = Object.fromEntries(f);
  a.to = f.getAll('to'); a.notify = f.has('notify');
  a.picks = f.getAll('pick').map(id => ({ id, reason: main.querySelector('[data-reason="' + id + '"]').value }));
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
  get() { const f = main.querySelector('form'); return { tab, open, form: form && { type: form.type, v: form.v }, vals: f && dirty ? [...f.elements].filter(x => x.name).map(x => [x.name, x.value, !!x.checked]) : null }; },
  set(s) { saved = s; }
};
if (!SOLO) { setInterval(refresh, 20000); document.addEventListener('visibilitychange', refresh); }
const start = () => call('load', {}, () => {
  if (!saved || !saved.tab) return;
  const s = saved; saved = null; tab = s.tab; open = s.open || ''; form = s.form || null;
  if (s.vals) setTimeout(() => { const f = main.querySelector('form'); if (f) { s.vals.forEach(v => [...f.elements].filter(x => x.name === v[0] && (x.type !== 'checkbox' || x.value === v[1])).forEach(x => { if (x.type === 'checkbox') { x.checked = v[2]; const t = main.querySelector('[data-reason="' + x.value + '"]'); if (t) t.hidden = !v[2]; } else x.value = v[1]; })); dirty = true; } }, 0);
});
if (KEY) { window.BRAINKEY_STATE.set(window.BRAINKEY_DRAFT); start(); } else window.BRAINKEY_WELCOME();
}
