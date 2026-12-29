/**
 * BRAINKEY 활동 알림 앱 - 서버 코드
 * 이름 끝에 밑줄(_)이 붙은 함수는 외부에서 직접 부를 수 없어요. 밑줄을 지우지 마세요.
 */
const SHEETS = {
  선배: ['id', 'name', 'email', 'field', 'key', 'joined', 'gen'],
  활동: ['id', 'date', 'title', 'body', 'link', 'by', 'ask', 'created', 'tags', 'questions', 'due', 'target', 'gens'], // ask 는 예전 버전 칸이라 비워 둬요
  추천: ['id', 'seniorId', 'activityId', 'reason', 'created'],
  부원: ['id', 'name', 'grade', 'role', 'email', 'key', 'joined', 'field', 'career', 'gen', 'sub'], // field, career 는 본인, 동장, 부동장에게만 보내요
  메시지: ['id', 'seniorId', 'from', 'activityId', 'text', 'created'],
  확인: ['id', 'seniorId', 'targetId', 'created'],
  참여: ['id', 'seniorId', 'activityId', 'date', 'text', 'created'],
  평가: ['id', 'personId', 'activityId', 'answers', 'state', 'updated', 'submitted'] // answers 는 [{q:질문, a:답}] 모양의 JSON
  , 일정: ['id', 'title', 'start', 'end', 'kind', 'time', 'place', 'note', 'prep', 'by', 'created']
  , 자료: ['id', 'activityId', 'personId', 'by', 'title', 'kind', 'ref', 'size', 'created'] // ref 는 링크 주소 또는 드라이브 파일 번호
  , 알림: ['id', 'personId', 'endpoint', 'p256dh', 'auth', 'created'] // 알림을 켠 기기
  , 문의: ['id', 'personId', 'by', 'kind', 'text', 'device', 'created', 'reply', 'done'] // 본인과 동장에게만 보내요
};
/* 새 칸은 꼭 맨 뒤에 추가하세요. 순서를 바꾸면 이미 저장된 내용이 어긋나요. */
const CLUB = 'BRAINKEY';

/* ---------- 시트 메뉴 (동장만 사용) ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu(CLUB)
    .addItem('1. 처음 설정', 'setup')
    .addItem('2. 앱 주소 등록', 'registerUrl')
    .addItem('3. 설치형 앱 연결 (나중에)', 'registerApp')
    .addItem('내 관리자 링크 보기', 'showAdminLink')
    .addItem('관리자 링크 새로 발급', 'resetAdminLink')
    .addToUi();
}

function setup() {
  const ui = SpreadsheetApp.getUi();
  Object.keys(SHEETS).forEach(sheet_);
  heads_();
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('ADMIN')) p.setProperty('ADMIN', newKey_());
  if (!p.getProperty('VAPID')) p.setProperty('VAPID', newVapid_());
  copyAsks_();
  ui.alert('설정 완료! 이제 앱을 배포한 뒤 "2. 앱 주소 등록"을 눌러 주세요.\n오늘 보낼 수 있는 메일: ' + MailApp.getRemainingDailyQuota() + '통');
}

function registerUrl() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('배포하고 받은 웹 앱 URL을 붙여넣어 주세요. (/exec 로 끝나는 주소)');
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const url = r.getResponseText().trim();
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
    ui.alert('주소가 올바르지 않아요. https://script.google.com/ 으로 시작하고 /exec 로 끝나야 해요.');
    return;
  }
  PropertiesService.getScriptProperties().setProperty('URL', url);
  showAdminLink();
}

/** 설치형 앱 화면의 주소를 넣으면 모든 링크가 그 앱으로 열려요. 비우면 구글 주소로 돌아가요. */
function registerApp() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('설치형 앱 주소를 붙여넣어 주세요. (https:// 로 시작하고 github.io 가 들어간 주소)');
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const page = r.getResponseText().trim().replace(/\/*$/, '');
  if (page && !/^https:\/\/[a-z0-9-]+\.github\.io(\/[\w.-]+)*$/i.test(page)) {
    ui.alert('주소가 올바르지 않아요. https://아이디.github.io/brainkey 모양이어야 해요.');
    return;
  }
  PropertiesService.getScriptProperties().setProperty('APP', page ? page + '/' : '');
  showAdminLink();
}

function showAdminLink() {
  const ui = SpreadsheetApp.getUi();
  const k = PropertiesService.getScriptProperties().getProperty('ADMIN');
  if (!k || !link_(k)) { ui.alert('먼저 1번과 2번을 끝내 주세요.'); return; }
  ui.alert('동장 전용 링크 (다른 사람에게 주지 마세요)\n\n' + link_(k));
}

function resetAdminLink() {
  const ui = SpreadsheetApp.getUi();
  PropertiesService.getScriptProperties().setProperty('ADMIN', newKey_());
  ui.alert('새로 발급했어요. 예전 관리자 링크는 이제 열리지 않아요.');
  showAdminLink();
}

/* ---------- 웹 앱 ---------- */
function doGet(e) {
  const raw = (e && e.parameter && e.parameter.k) || '';
  const t = page_();
  if (!t) return HtmlService.createHtmlOutput('<h2>Index 파일을 찾지 못했어요</h2><p>Apps Script 왼쪽 파일 목록에서 HTML 파일 이름을 Index 로 바꾸고 저장한 뒤, 배포 관리에서 새 버전으로 다시 배포해 주세요.</p>');
  t.keyJson = JSON.stringify(/^[a-z0-9]{32}$/.test(raw) ? raw : '');
  return t.evaluate().setTitle(CLUB + ' 활동 노트')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** 설치형 앱 화면에서 오는 요청 */
function doPost(e) {
  let out;
  try {
    const q = JSON.parse(e.postData.contents);
    out = api(q.k, q.op, q.a);
  } catch (err) {
    out = JSON.stringify({ error: '요청을 읽지 못했어요. 다시 시도해 주세요.' });
  }
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

/** 파일 이름을 조금 다르게 만들었어도 찾아요. */
function page_() {
  const names = ['Index', 'index', 'Index.html', 'index.html'];
  for (let i = 0; i < names.length; i++) {
    try { return HtmlService.createTemplateFromFile(names[i]); } catch (err) { /* 다음 이름으로 */ }
  }
  return null;
}

/** 화면에서 부르는 유일한 함수. 요청마다 링크의 키로 누구인지 확인해요. */
function api(key, op, a) {
  MEM_ = {};
  const who = who_(key);
  if (!who) return JSON.stringify({ badKey: true, error: '링크가 올바르지 않아요. 동장에게 새 링크를 받아 주세요.' });
  a = a || {};
  try {
    let note = '', detail = null;
    prepare_(who);
    if (op === 'file') return JSON.stringify({ file: part_(a) });
    if (op === 'detail') {
      if (!who.admin && !(who.sub && a.activityId)) throw new Error('할 수 없는 작업이에요.');
      detail = rows_('평가').filter(e => e.state === '제출' && (who.admin && a.all === true || e.activityId === a.activityId || who.admin && e.personId === a.personId));
    } else if (op !== 'load') {
      const run = can_(who, op);
      const stored = op === 'addFile' ? store_(a) : null;
      let after;
      try {
        const lock = lock_();
        try { after = run(a, stored); } finally { lock.releaseLock(); }
      } catch (err) { if (stored) stored.setTrashed(true); throw err; }
      if (typeof after === 'function') note = after();
      else if (typeof after === 'string') note = after;
    }
    const out = view_(op === 'load' ? who : who_(key)); // 방금 저장한 내 정보까지 다시 읽어요
    out.note = note;
    if (detail) out.detail = detail;
    return JSON.stringify(out);
  } catch (err) {
    return JSON.stringify({ error: err.message });
  }
}

/** 부동장이 추가로 쓸 수 있는 동장 기능 */
const SUB_OPS = ['saveActivity', 'recommend', 'remind', 'saveEvent', 'addEvents', 'removeEvent'];
/** 이 사람이 이 작업을 해도 되는지 보고, 되면 실행할 함수를 돌려줘요. */
function can_(who, op) {
  const has = (t, k) => Object.prototype.hasOwnProperty.call(t, k);
  if (has(ADMIN_, op) && (who.admin || (who.sub && SUB_OPS.indexOf(op) >= 0))) return a => ADMIN_[op](a, who);
  if (has(PUSH_, op)) return a => PUSH_[op](a, who.admin ? 'admin' : who.id);
  if (has(SENIOR_, op)) {
    const me = who.admin ? who.self : who;
    if (!me && op !== 'removeAsk') throw new Error('마이 화면에서 동원 목록 중 나를 먼저 골라 주세요.');
    return (a, stored) => SENIOR_[op](a, me || {}, stored, who);
  }
  throw new Error('할 수 없는 작업이에요.');
}

function lock_() {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(25000); } catch (err) { throw new Error('지금 여러 명이 한꺼번에 저장하고 있어요. 잠시 뒤 다시 눌러 주세요.'); }
  MEM_ = {}; // 기다리는 동안 바뀐 내용을 다시 읽어요
  return lock;
}

/** 예전 버전에서 넘어온 내용을 새 버전에 맞추고, 처음 들어온 사람을 표시해요. */
function prepare_(who) {
  const p = PropertiesService.getScriptProperties(), VER = '4';
  const old = p.getProperty('VER') !== VER, noKey = who.admin && rows_('부원').some(m => !m.key), fresh = !who.admin && !who.joined;
  if (!old && !noKey && !fresh) return;
  const lock = lock_();
  try {
    if (old) { heads_(); if (!p.getProperty('VAPID')) p.setProperty('VAPID', newVapid_()); p.setProperty('VER', VER); }
    if (noKey) rows_('부원').filter(m => !m.key).forEach(m => update_('부원', m.id, { key: newKey_() }));
    if (fresh) update_(who.table, who.id, { joined: now_() });
  } finally { lock.releaseLock(); }
}

/** 새로 생긴 칸의 제목을 첫 줄에 채워요. */
function heads_() {
  Object.keys(SHEETS).forEach(n => sheet_(n).getRange(1, 1, 1, SHEETS[n].length).setValues([SHEETS[n]]));
}

const ADMIN_ = {
  /** 이름을 쉼표나 줄바꿈으로 여러 명 한 번에 추가. 3학년은 선배 목록으로 들어가요. */
  addPeople(a) {
    const grade = grade_(a.grade), table = grade === '3' ? '선배' : '부원', gen = gen_(a.gen);
    const had = rows_(table).filter(x => table === '선배' || x.grade === grade).map(x => x.name);
    const names = String(a.names || '').split(/[,\n]+/).map(n => text_(n, 30)).filter((n, i, all) => n && all.indexOf(n) === i);
    if (!names.length) throw new Error('이름을 입력해 주세요.');
    if (names.length > 60) throw new Error('한 번에 60명까지 추가할 수 있어요.');
    const fresh = names.filter(n => had.indexOf(n) < 0);
    fresh.forEach(n => add_(table, table === '선배' ? { name: n, key: newKey_(), gen: gen } : { name: n, grade: grade, key: newKey_(), gen: gen }));
    return fresh.length + '명을 추가했어요.' + (names.length > fresh.length ? ' 이미 있는 ' + (names.length - fresh.length) + '명은 건너뛰었어요.' : '');
  },
  saveMember(a) {
    find_('부원', a.id);
    const grade = grade_(a.grade);
    if (grade === '3') throw new Error('3학년은 선배 목록에 추가해 주세요.');
    update_('부원', a.id, { name: need_(a.name, '이름', 30), grade: grade, role: text_(a.role, 30), email: email_(a.email), gen: gen_(a.gen) });
    return '수정했어요.';
  },
  /** 기수가 비어 있는 사람에게 학년별로 한 번에 넣어요. */
  setGens(a) {
    let n = 0;
    people_().filter(p => !p.gen).forEach(p => { const g = gen_(a['g' + p.grade]); if (g) { update_(p.table, p.id, { gen: g }); n++; } });
    return n + '명의 기수를 넣었어요.';
  },
  /** 부동장 권한 주기, 빼기 */
  setSub(a) {
    const m = find_('부원', a.id);
    update_('부원', m.id, { sub: m.sub ? '' : 'Y' });
    return m.name + '님에게 부동장 권한을 ' + (m.sub ? '뺐어요.' : '줬어요.');
  },
  /** 동원 목록에서 동장 본인이 누구인지 */
  setLeader(a) { PropertiesService.getScriptProperties().setProperty('LEADER', find_('부원', a.id).id); return '연결했어요.'; },
  saveEvent(a, who) {
    const row = event_(a);
    if (a.id) { find_('일정', a.id); update_('일정', a.id, row); } else add_('일정', Object.assign(row, { by: name_(who), created: now_() }));
    if (!a.notify) return '일정을 저장했어요.';
    const day = row.start + (row.end !== row.start ? ' ~ ' + row.end : '') + (row.time ? ' ' + row.time : '');
    return () => '일정을 저장했어요. ' + push_(people_().concat({ id: 'admin' }).filter(p => who.admin ? p.id !== 'admin' && !(who.self && p.id === who.self.id) : p.id !== who.id), (a.id ? '바뀐 일정: ' : '새 일정: ') + row.title, day + (row.place ? ' · ' + row.place : ''), true);
  },
  /** 여러 줄로 붙여넣은 일정을 한 번에 추가해요. 제목과 날짜가 같은 일정은 건너뛰어요. */
  addEvents(a, who) {
    const list = (Array.isArray(a.list) ? a.list : []).map(event_);
    if (!list.length || list.length > 200) throw new Error('일정은 한 번에 1개부터 200개까지 넣을 수 있어요.');
    const id = e => e.title + '|' + e.start + '|' + e.end, had = rows_('일정').map(id);
    const fresh = list.filter((e, i) => had.indexOf(id(e)) < 0 && list.findIndex(x => id(x) === id(e)) === i);
    if (fresh.length) addMany_('일정', fresh.map(e => Object.assign(e, { by: name_(who), created: now_() })));
    return fresh.length + '개를 추가했어요.' + (list.length > fresh.length ? ' 이미 있는 ' + (list.length - fresh.length) + '개는 건너뛰었어요.' : '');
  },
  /** 문의에 답하고 끝난 것으로 표시해요. 답은 문의한 사람에게만 보여요. */
  answerAsk(a) {
    const q = find_('문의', a.id), reply = text_(a.reply, 1000);
    update_('문의', q.id, { reply: reply, done: now_() });
    return () => { copyAsks_(); return '처리했어요. ' + (reply ? push_([{ id: q.personId }], '문의에 답이 왔어요', '앱의 마이 화면에서 확인해 주세요.') : ''); };
  },
  reopenAsk(a) { find_('문의', a.id); update_('문의', a.id, { done: '' }); return () => { copyAsks_(); return '다시 열었어요.'; }; },
  removeEvent(a) { find_('일정', a.id); removeWhere_('일정', e => e.id === a.id); return '삭제했어요.'; },
  /** 자기평가를 아직 안 낸 사람에게 알려요. */
  remind(a) {
    const act = find_('활동', a.activityId), evals = rows_('평가').filter(e => e.activityId === act.id && e.state === '제출');
    const list = people_().filter(p => asks_(act, p) && !evals.some(e => e.personId === p.id));
    if (!list.length) throw new Error('모두 냈어요.');
    return () => list.length + '명에게 알렸어요. ' + tell_(list, '자기평가를 써 주세요: ' + act.title, (act.due ? act.due + '까지예요. ' : '') + '앱의 과제함에서 쓸 수 있어요.');
  },
  removeMember(a) {
    find_('부원', a.id);
    ['확인', '참여'].forEach(s => removeWhere_(s, r => r.seniorId === a.id));
    ['평가', '알림', '문의'].forEach(s => removeWhere_(s, r => r.personId === a.id));
    removeWhere_('부원', x => x.id === a.id);
    return '삭제했어요.';
  },
  /** 사람별로 낸 자기평가를 전부 모아 본인 메일로 보내요. 앱의 내 기록에서도 볼 수 있어요. */
  returnAll() {
    const evals = rows_('평가').filter(e => e.state === '제출'), acts = rows_('활동');
    const list = rows_('부원').filter(p => evals.some(e => e.personId === p.id));
    if (!list.length) throw new Error('아직 제출된 자기평가가 없어요.');
    return () => list.length + '명의 기록을 모았어요. ' + push_(list, '자기평가를 모아서 돌려드려요', '앱의 마이 화면에서도 볼 수 있어요.') + mail_(list, '[' + CLUB + '] 내가 쓴 자기평가 모음',
      p => '지금까지 쓴 자기평가를 모아서 돌려드려요.\n\n' + acts.filter(x => evals.some(e => e.personId === p.id && e.activityId === x.id)).sort((x, y) => x.date.localeCompare(y.date))
        .map(x => '■ ' + x.date + ' ' + x.title + '\n' + JSON.parse(evals.find(e => e.personId === p.id && e.activityId === x.id).answers).map(q => '\n' + q.q + '\n' + q.a).join('\n')).join('\n\n\n'));
  },
  /** 추천을 카톡 등으로 직접 전달했다고 표시 */
  markSent(a) {
    const rec = find_('추천', a.id);
    if (!rows_('확인').some(x => x.targetId === rec.id)) add_('확인', { seniorId: rec.seniorId, targetId: rec.id, created: now_() });
  },
  /** 다른 버전에서 복사한 백업 넣기. 비어 있을 때만 가능해요. */
  restore(a) {
    if (rows_('활동').length || rows_('선배').length || rows_('부원').length) throw new Error('이미 내용이 있어서 가져올 수 없어요.');
    let b;
    try { b = JSON.parse(a.data); } catch (err) { throw new Error('백업 내용이 올바르지 않아요. 처음부터 끝까지 복사했는지 확인해 주세요.'); }
    if (!b || b.app !== CLUB || !b.sheets) throw new Error('BRAINKEY 백업이 아니에요.');
    const ok = v => typeof v === 'string' && v.length <= 45000;
    Object.keys(SHEETS).filter(n => n !== '알림').forEach(n => (Array.isArray(b.sheets[n]) ? b.sheets[n] : []).forEach(row => {
      if (!row || !/^[\w-]{8,64}$/.test(row.id)) throw new Error('백업 내용이 손상됐어요.');
      const o = {};
      SHEETS[n].forEach(c => { o[c] = ok(row[c]) ? row[c] : ''; });
      if (n === '선배' || n === '부원') o.key = newKey_();
      const sh = sheet_(n);
      put_(sh, sh.getLastRow() + 1, n, o);
    }));
    return '백업을 가져왔어요.';
  },
  addSenior(a) {
    const name = need_(a.name, '이름', 30), email = email_(a.email);
    if (a.id) {
      find_('선배', a.id);
      update_('선배', a.id, { name: name, email: email, field: text_(a.field, 100), gen: gen_(a.gen) });
      return '수정했어요.';
    }
    add_('선배', { name: name, email: email, field: text_(a.field, 100), key: newKey_(), gen: gen_(a.gen) });
    return name + ' 선배를 추가했어요.';
  },
  resetKey(a) { const t = rows_('선배').some(s => s.id === a.id) ? '선배' : '부원'; find_(t, a.id); update_(t, a.id, { key: newKey_(), joined: '' }); removeWhere_('알림', x => x.personId === a.id); return '새 링크로 바꿨어요. 예전 링크는 막혔어요.'; },
  removeSenior(a) {
    find_('선배', a.id);
    ['메시지', '확인', '참여', '추천'].forEach(s => removeWhere_(s, r => r.seniorId === a.id));
    ['알림', '문의'].forEach(s => removeWhere_(s, r => r.personId === a.id));
    removeWhere_('선배', r => r.id === a.id);
    return '삭제했어요.';
  },
  saveActivity(a) {
    const link = text_(a.link, 500);
    if (link && !/^https?:\/\//.test(link)) throw new Error('링크는 https:// 로 시작해야 해요.');
    const row = {
      date: date_(a.date), title: need_(a.title, '제목', 100), body: need_(a.body, '내용', 5000),
      link: link, by: text_(a.by, 100), tags: text_(a.tags, 200)
    };
    // 예전 화면에서 온 요청에는 질문 칸이 없으니, 있을 때만 바꿔요
    if (a.questions !== undefined) {
      const q = String(a.questions).split('\n').map(x => text_(x, 300)).filter((x, i, all) => x && all.indexOf(x) === i);
      if (q.length > 10) throw new Error('질문은 10개까지 넣을 수 있어요.');
      row.questions = q.join('\n');
      row.due = a.due ? date_(a.due) : '';
      row.target = ['1', '2'].filter(g => (Array.isArray(a.target) ? a.target : []).indexOf(g) >= 0).join('');
      row.gens = (Array.isArray(a.gens) ? a.gens : []).map(gen_).filter((g, i, all) => g && all.indexOf(g) === i).join(',');
      if (row.gens) row.target = '';
      if (q.length && !row.target && !row.gens) throw new Error('자기평가를 쓸 기수나 학년을 골라 주세요.');
    }
    if (a.id) { find_('활동', a.id); update_('활동', a.id, row); } else { row.created = now_(); add_('활동', row); }
    if (!a.notify) return a.id ? '수정했어요.' : '올렸어요.';
    const act = a.id ? find_('활동', a.id) : row, title = (a.id ? '수정된' : '새') + ' 활동: ' + row.title;
    return () => (a.id ? '수정했어요. ' : '올렸어요. ') + tell_(people_().filter(p => p.grade === '3' || asks_(act, p)), title,
      p => row.date + ' 활동 기록이 올라왔어요.' + (row.tags ? '\n관련 분야: ' + row.tags : '') + (asks_(act, p) ? '\n자기평가 질문이 있어요.' + (act.due ? ' ' + act.due + '까지 써 주세요.' : '') : ''));
  },
  removeActivity(a) {
    if (rows_('참여').some(r => r.activityId === a.id)) throw new Error('선배가 남긴 참여 기록이 있어서 삭제할 수 없어요. 수정만 가능해요.');
    if (rows_('평가').some(r => r.activityId === a.id)) throw new Error('동원이 쓴 자기평가가 있어서 삭제할 수 없어요. 수정만 가능해요.');
    if (rows_('자료').some(r => r.activityId === a.id)) throw new Error('올라온 자료가 있어서 삭제할 수 없어요. 자료를 먼저 지워 주세요.');
    find_('활동', a.id);
    const recs = rows_('추천').filter(r => r.activityId === a.id).map(r => r.id);
    removeWhere_('확인', r => r.targetId === a.id || recs.indexOf(r.targetId) >= 0);
    removeWhere_('추천', r => r.activityId === a.id);
    removeWhere_('활동', r => r.id === a.id);
    return '삭제했어요.';
  },
  /** 이 활동을 추천할 선배 목록을 통째로 저장해요. 새로 추천된 선배에게만 메일이 가요. */
  recommend(a) {
    const act = find_('활동', a.activityId), picks = Array.isArray(a.picks) ? a.picks : [];
    const seniors = rows_('선배'), had = rows_('추천').filter(r => r.activityId === act.id), fresh = [];
    const clean = picks.map(p => {
      const s = seniors.find(x => x.id === p.id);
      if (!s) throw new Error('없는 선배가 섞여 있어요. 새로고침해 주세요.');
      return { s: s, reason: need_(p.reason, s.name + ' 선배 추천 이유', 1000) };
    });
    had.filter(r => !clean.some(p => p.s.id === r.seniorId)).forEach(r => {
      removeWhere_('확인', x => x.targetId === r.id);
      removeWhere_('추천', x => x.id === r.id);
    });
    clean.forEach(p => {
      const old = had.find(r => r.seniorId === p.s.id);
      if (old) { if (old.reason !== p.reason) update_('추천', old.id, { reason: p.reason }); return; }
      add_('추천', { seniorId: p.s.id, activityId: act.id, reason: p.reason, created: now_() });
      fresh.push(p);
    });
    if (!fresh.length) return '추천을 저장했어요.';
    return () => fresh.length + '명에게 추천했어요. ' + push_(fresh.map(p => p.s), '추천 활동이 도착했어요', act.title) + mail_(fresh.map(p => p.s), '[' + CLUB + '] 분야에 맞는 활동을 추천해요: ' + act.title,
      s => '선배 분야' + (s.field ? '(' + s.field + ')' : '') + '와 맞는 활동이라 추천해요.\n\n' + act.date + ' ' + act.title + '\n추천 이유: ' + fresh.find(p => p.s.id === s.id).reason);
  },
  send(a) {
    const text = need_(a.text, '메시지', 3000);
    const ids = Array.isArray(a.to) ? a.to : [];
    const list = rows_('선배').filter(s => ids.indexOf(s.id) >= 0);
    if (!list.length) throw new Error('받는 선배를 골라 주세요.');
    const act = a.activityId ? find_('활동', a.activityId) : null;
    list.forEach(s => add_('메시지', { seniorId: s.id, from: '동장', activityId: act ? act.id : '', text: text.replace(/\{이름\}/g, s.name), created: now_() }));
    return () => list.length + '명에게 보냈어요. ' + push_(list, '개인 메시지가 도착했어요', '앱에서 확인해 주세요.') + mail_(list, '[' + CLUB + '] 개인 메시지가 도착했어요',
      (act ? '관련 활동: ' + act.title + '\n\n' : '') + text);
  },
  removeMessage(a) {
    if (find_('메시지', a.id).from !== '동장') throw new Error('선배가 쓴 메시지는 삭제할 수 없어요.');
    removeWhere_('확인', r => r.targetId === a.id);
    removeWhere_('메시지', r => r.id === a.id);
    return '삭제했어요.';
  }
};

/** 1·2학년과 선배가 쓰는 기능. 모두 자기 것만 바꿀 수 있어요. 자기평가는 1·2학년만 써요. */
const SENIOR_ = {
  saveEval(a, me) {
    const act = find_('활동', a.activityId);
    if (!asks_(act, me)) throw new Error('자기평가 대상이 아닌 활동이에요.');
    const list = (Array.isArray(a.answers) ? a.answers : []).slice(0, 10).map(x => ({ q: need_(x && x.q, '질문', 300), a: text_(x.a, 2000) }));
    if (!list.length) throw new Error('답을 적어 주세요.');
    if (!a.draft && list.some(x => !x.a)) throw new Error('빈칸이 있어요. 다 쓰고 제출하거나 임시 저장을 눌러 주세요.');
    const old = rows_('평가').find(e => e.activityId === act.id && e.personId === me.id);
    if (a.draft && old && old.state === '제출') throw new Error('이미 제출한 글이라 고친 뒤 제출을 눌러 주세요.');
    const row = { answers: JSON.stringify(list), state: a.draft ? '임시' : '제출', updated: now_(), submitted: a.draft ? '' : (old && old.submitted) || now_() };
    if (old) update_('평가', old.id, row); else add_('평가', Object.assign(row, { personId: me.id, activityId: act.id }));
    return a.draft ? '임시 저장했어요. 아직 제출은 안 됐어요.' : '제출했어요.';
  },
  /** 1학년이 쓰는 희망 분야와 진로 */
  saveProfile(a, me) {
    if (me.grade !== '1') throw new Error('1학년만 쓸 수 있어요.');
    update_(me.table, me.id, { field: need_(a.field, '희망 분야', 100), career: need_(a.career, '희망 진로', 500) });
    return '저장했어요. 동장과 부동장만 볼 수 있어요.';
  },
  /** 활동에 PPT, 대본 같은 자료 올리기. 동아리 사람 모두가 볼 수 있어요. */
  addFile(a, me, stored) {
    const act = find_('활동', a.activityId);
    if (rows_('자료').filter(f => f.activityId === act.id && f.personId === me.id).length >= 10) throw new Error('한 활동에 10개까지 올릴 수 있어요.');
    const link = text_(a.link, 500);
    if (!stored && !/^https:\/\//.test(link)) throw new Error('파일을 고르거나 https:// 로 시작하는 링크를 넣어 주세요.');
    add_('자료', { activityId: act.id, personId: me.id, by: me.name, title: stored ? stored.getName() : need_(a.title, '자료 이름', 100), kind: stored ? 'file' : 'link', ref: stored ? stored.getId() : link, size: stored ? String(stored.getSize()) : '', created: now_() });
    return '자료를 올렸어요.';
  },
  removeFile(a, me, stored, who) {
    const f = find_('자료', a.id);
    if (f.personId !== me.id && !who.admin) throw new Error('내가 올린 자료만 지울 수 있어요.');
    removeWhere_('자료', x => x.id === f.id);
    if (f.kind === 'file') try { DriveApp.getFileById(f.ref).setTrashed(true); } catch (err) { /* 이미 지워진 파일 */ }
    return '자료를 지웠어요.';
  },
  /** 앱에서 생긴 문제나 바라는 점 */
  ask(a, me) {
    if (rows_('문의').filter(q => q.personId === me.id && !q.done).length >= 10) throw new Error('아직 처리 중인 문의가 10개예요. 답을 받은 뒤 다시 보내 주세요.');
    const kind = a.kind === '개선' ? '개선' : '문제';
    add_('문의', { personId: me.id, by: me.name, kind: kind, text: need_(a.text, '문의 내용', 1000), device: text_(a.device, 60), created: now_() });
    const what = '새 문의: ' + me.name + (kind === '개선' ? ' (개선 의견)' : ' (문제)'), text = text_(a.text, 1000);
    return () => { push_([{ id: 'admin' }], what, text); mailLeader_(what, text + '\n\n쓰는 기기: ' + (text_(a.device, 60) || '모름')); copyAsks_(); return '동장에게 보냈어요.'; };
  },
  removeAsk(a, me, stored, who) {
    if (find_('문의', a.id).personId !== me.id && !who.admin) throw new Error('내가 보낸 문의만 지울 수 있어요.');
    removeWhere_('문의', q => q.id === a.id);
    return () => { copyAsks_(); return '지웠어요.'; };
  },
  saveEmail(a, me) { update_(me.table, me.id, { email: email_(a.email) }); return '저장했어요.'; },
  seen(a, me) {
    const ok = rows_('활동').some(r => r.id === a.id) || rows_('메시지').some(r => r.id === a.id && r.seniorId === me.id);
    if (!ok) throw new Error('이미 삭제된 글이에요.');
    // 활동을 확인하면 그 활동에 붙은 내 추천도 같이 확인 처리
    const ids = [a.id].concat(rows_('추천').filter(r => r.activityId === a.id && r.seniorId === me.id).map(r => r.id));
    const done = rows_('확인').filter(r => r.seniorId === me.id).map(r => r.targetId);
    ids.filter(id => done.indexOf(id) < 0).forEach(id => add_('확인', { seniorId: me.id, targetId: id, created: now_() }));
  },
  reply(a, me) {
    if (me.grade !== '3') throw new Error('할 수 없는 작업이에요.');
    add_('메시지', { seniorId: me.id, from: '선배', activityId: '', text: need_(a.text, '답장', 3000), created: now_() });
    return () => { push_([{ id: 'admin' }], me.name + ' 선배의 답장', '앱에서 확인해 주세요.'); return '답장을 보냈어요.'; };
  },
  saveWork(a, me) {
    const row = { activityId: a.activityId ? find_('활동', a.activityId).id : '', date: date_(a.date), text: need_(a.text, '내가 한 일', 3000) };
    if (a.id) {
      if (find_('참여', a.id).seniorId !== me.id) throw new Error('내 기록만 수정할 수 있어요.');
      update_('참여', a.id, row);
    } else { row.seniorId = me.id; row.created = now_(); add_('참여', row); }
    return '기록했어요.';
  },
  removeWork(a, me) {
    if (find_('참여', a.id).seniorId !== me.id) throw new Error('내 기록만 삭제할 수 있어요.');
    removeWhere_('참여', r => r.id === a.id);
    return '삭제했어요.';
  }
};

/** 동장은 전체를, 부동장은 맡은 일에 필요한 것만, 나머지는 자기 것과 모두에게 공개된 것만 받아요. */
function view_(who) {
  const pid = who.admin ? 'admin' : who.id, self = who.admin ? who.self : who, own = self ? self.id : '';
  const mine = r => r.seniorId === own, evals = rows_('평가');
  const state = evals.map(e => ({ id: e.id, personId: e.personId, activityId: e.activityId, state: e.state, submitted: e.submitted }));
  const out = {
    v: 3, pushKey: JSON.parse(PropertiesService.getScriptProperties().getProperty('VAPID')).pub, devices: rows_('알림').filter(d => d.personId === pid).map(d => d.endpoint),
    me: self ? { id: self.id, name: self.name, field: self.field || '', career: self.career || '', grade: self.grade, gen: self.gen, role: self.role || '', email: self.email, sub: !!self.sub } : null,
    activities: rows_('활동').sort((x, y) => (y.date + y.created).localeCompare(x.date + x.created)),
    events: rows_('일정').sort((x, y) => (x.start + x.time).localeCompare(y.start + y.time)),
    files: rows_('자료').map(f => ({ id: f.id, activityId: f.activityId, by: f.by, title: f.title, kind: f.kind, url: f.kind === 'link' ? f.ref : '', size: f.size, mine: f.personId === own })),
    asks: rows_('문의').filter(q => who.admin || q.personId === own).reverse(),
    mine: own ? evals.filter(e => e.personId === own) : []
  };
  if (who.admin) return Object.assign(out, {
    role: 'admin', evals: state, recs: rows_('추천'), messages: rows_('메시지'), seen: rows_('확인'), works: rows_('참여'), rawFiles: rows_('자료'),
    members: rows_('부원').sort(byName_).map(m => ({ id: m.id, name: m.name, grade: m.grade, gen: m.gen, role: m.role, sub: m.sub, email: m.email, joined: m.joined, field: m.field, career: m.career, link: link_(m.key) })),
    seniors: rows_('선배').sort(byName_).map(s => ({ id: s.id, name: s.name, gen: s.gen, email: s.email, field: s.field, joined: s.joined, link: link_(s.key) }))
  });
  if (who.sub) {
    const recs = rows_('추천'), open = out.activities.concat(recs).map(x => x.id);
    return Object.assign(out, {
      role: 'sub', evals: state, recs: recs, messages: [], seen: rows_('확인').filter(x => open.indexOf(x.targetId) >= 0), works: rows_('참여').filter(mine),
      members: rows_('부원').sort(byName_).map(m => ({ id: m.id, name: m.name, grade: m.grade, gen: m.gen, role: m.role, field: m.field, career: m.career })),
      seniors: rows_('선배').sort(byName_).map(s => ({ id: s.id, name: s.name, gen: s.gen, field: s.field }))
    });
  }
  return Object.assign(out, {
    role: who.grade === '3' ? 'senior' : 'member', evals: out.mine, recs: rows_('추천').filter(mine),
    messages: rows_('메시지').filter(mine), seen: rows_('확인').filter(mine), works: rows_('참여').filter(mine)
  });
}

/* ---------- 일정, 자료 ---------- */
function name_(who) { return who.admin ? (who.self ? who.self.name : '동장') : who.name; }
function gen_(v) {
  const g = String(v == null ? '' : v).replace(/기\s*$/, '').trim();
  if (g && !/^\d{1,3}$/.test(g)) throw new Error('기수는 숫자로 적어 주세요.');
  return g;
}
/** 이 사람이 이 활동의 자기평가를 써야 하는지. 1·2학년만 써요. */
function asks_(act, p) {
  if (!act.questions || p.table !== '부원') return false;
  return act.gens ? act.gens.split(',').indexOf(p.gen) >= 0 : (act.target || '').indexOf(p.grade) >= 0;
}
function event_(a) {
  const e = {
    title: need_(a && a.title, '일정 이름', 100), start: date_(a.start), kind: ['club', 'school', 'exam', 'etc'].indexOf(a.kind) >= 0 ? a.kind : 'etc',
    time: /^\d{2}:\d{2}$/.test(a.time || '') ? a.time : '', place: text_(a.place, 100), note: text_(a.note, 1000)
  };
  e.end = a.end ? date_(a.end) : e.start;
  if (e.end < e.start) throw new Error('끝나는 날이 시작하는 날보다 빨라요.');
  const prep = a.prep === undefined || a.prep === '' ? 14 : Number(a.prep);
  if (!(prep >= 0 && prep <= 60)) throw new Error('수행 기간은 0일부터 60일까지 넣을 수 있어요.');
  e.prep = e.kind === 'exam' ? String(Math.floor(prep)) : '';
  return e;
}
const FILE_TYPES = {
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', key: 'application/octet-stream', pdf: 'application/pdf',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', hwp: 'application/octet-stream', hwpx: 'application/octet-stream',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', zip: 'application/zip'
};
const type_ = name => FILE_TYPES[(name.match(/\.([a-z]+)$/i) || ['', ''])[1].toLowerCase()];
/** 파일을 동장 드라이브의 비공개 폴더에 저장해요. 앱에서 전용 링크로 들어온 사람만 받을 수 있어요. */
function store_(a) {
  if (!a.data) return null;
  find_('활동', a.activityId);
  const name = need_(a.name, '파일 이름', 150).replace(/[\\/:*?"<>|\x00-\x1f]/g, '_'), mime = type_(name);
  if (!mime) throw new Error('올릴 수 있는 파일은 PPT, PDF, 한글, 워드, 엑셀, 텍스트, 이미지, ZIP이에요.');
  if (typeof a.data !== 'string' || a.data.length > 28e6) throw new Error('파일은 20MB까지 올릴 수 있어요. 더 크면 링크로 올려 주세요.');
  const blob = Utilities.newBlob(Utilities.base64Decode(a.data), mime, name);
  const p = PropertiesService.getScriptProperties();
  try {
    let dir = null;
    try { dir = DriveApp.getFolderById(p.getProperty('FOLDER')); if (dir.isTrashed()) dir = null; } catch (err) { dir = null; }
    if (!dir) { dir = DriveApp.createFolder(CLUB + ' 앱 자료'); p.setProperty('FOLDER', dir.getId()); }
    return dir.createFile(blob);
  } catch (err) { throw new Error('파일을 저장하지 못했어요. 동장이 시트에서 "1. 처음 설정"을 다시 눌러 권한을 허용해야 해요.'); }
}
/** 큰 파일은 나눠서 보내요. */
function part_(a) {
  const f = find_('자료', a.id), SIZE = 6e6, i = Math.max(0, Math.floor(Number(a.part) || 0));
  if (f.kind !== 'file') throw new Error('파일이 아니에요.');
  let bytes;
  try { bytes = DriveApp.getFileById(f.ref).getBlob().getBytes(); } catch (err) { throw new Error('파일을 찾을 수 없어요. 드라이브에서 지워졌을 수 있어요.'); }
  return { name: f.title, mime: type_(f.title) || 'application/octet-stream', part: i, parts: Math.max(1, Math.ceil(bytes.length / SIZE)), data: Utilities.base64Encode(bytes.slice(i * SIZE, (i + 1) * SIZE)) };
}

/* ---------- 폰 알림 (웹 푸시, RFC 8291·8292) ---------- */
const PUSH_ = {
  savePush(a, pid) {
    const url = text_(a.endpoint, 1000), host = (url.match(/^https:\/\/([a-z0-9.-]+)\//) || [])[1] || '';
    if (!/^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(host)) throw new Error('이 브라우저의 알림은 지원하지 않아요.');
    const pub = unb64_(text_(a.p256dh, 200)), auth = unb64_(text_(a.auth, 100));
    if (auth.length !== 16 || !EC_.valid(pub)) throw new Error('알림 정보를 읽지 못했어요. 다시 켜 주세요.');
    const old = rows_('알림').filter(d => d.personId === pid && d.endpoint !== url);
    removeWhere_('알림', d => d.endpoint === url || old.slice(0, Math.max(0, old.length - 4)).some(x => x.id === d.id));
    add_('알림', { personId: pid, endpoint: url, p256dh: a.p256dh, auth: a.auth, created: now_() });
    return '이 기기로 알림을 보낼게요.';
  },
  removePush(a, pid) { removeWhere_('알림', d => d.personId === pid && d.endpoint === a.endpoint); return '이 기기의 알림을 껐어요.'; },
  testPush(a, pid) { return () => push_([{ id: pid }], '알림이 잘 와요', '새 활동과 일정이 올라오면 이렇게 알려 드릴게요.', true); }
};
/** 메일과 폰 알림을 같이 보내요. */
function tell_(list, title, text) { return push_(list, title, text) + mail_(list, '[' + CLUB + '] ' + title, text); }
/** 알림을 켠 기기에 보내요. always 가 아니면 켠 기기가 없을 때 아무 말도 안 해요. */
function push_(list, title, text, always) {
  const lead = PropertiesService.getScriptProperties().getProperty('LEADER'), to = {};
  list.forEach(p => { to[p.id] = p; if (p.id === lead && !to.admin) to.admin = p; });
  const devices = rows_('알림').filter(d => to[d.personId]);
  if (!devices.length) return always ? '알림을 켠 기기가 없어요. ' : '';
  const signed = {}, make = (d, full) => {
    const origin = d.endpoint.match(/^https:\/\/[^/]+/)[0], p = to[d.personId];
    if (!signed[origin]) signed[origin] = vapid_(origin);
    const h = { TTL: '86400', Urgency: 'high', Authorization: signed[origin] }, q = { url: d.endpoint, method: 'post', muteHttpExceptions: true, headers: h };
    if (full) {
      h['Content-Encoding'] = 'aes128gcm';
      q.contentType = 'application/octet-stream';
      q.payload = Utilities.newBlob(signed_(seal_(JSON.stringify({ title: title, body: String(typeof text === 'function' ? text(p) : text).slice(0, 300) }), unb64_(d.p256dh), unb64_(d.auth))), 'application/octet-stream');
    }
    return q;
  };
  try {
    const codes = UrlFetchApp.fetchAll(devices.map(d => make(d, true))).map(r => r.getResponseCode());
    // 내용이 거절되면 내용 없이 "새 소식" 알림만이라도 보내요
    const again = devices.map((d, i) => i).filter(i => codes[i] >= 400 && codes[i] !== 404 && codes[i] !== 410);
    if (again.length) UrlFetchApp.fetchAll(again.map(i => make(devices[i], false))).forEach((r, n) => { codes[again[n]] = r.getResponseCode(); });
    const gone = devices.filter((d, i) => codes[i] === 404 || codes[i] === 410).map(d => d.id), ok = codes.filter(c => c < 300).length;
    if (gone.length) { const lock = lock_(); try { removeWhere_('알림', d => gone.indexOf(d.id) >= 0); } finally { lock.releaseLock(); } }
    const bad = devices.length - gone.length - ok;
    return '폰·노트북 알림 ' + ok + '대 발송' + (bad ? ', ' + bad + '대 실패(' + codes.filter(c => c >= 300 && c !== 404 && c !== 410)[0] + ')' : '') + '. ';
  } catch (err) { return '알림은 못 보냈어요. 동장이 시트에서 "1. 처음 설정"을 다시 눌러 권한을 허용해야 해요. '; }
}
const unsigned_ = b => b.map(x => x & 255), signed_ = b => b.map(x => x > 127 ? x - 256 : x);
const b64_ = b => Utilities.base64EncodeWebSafe(signed_(b)).replace(/=+$/, '');
function unb64_(s) { try { return unsigned_(Utilities.base64DecodeWebSafe(s + '==='.slice((s.length + 3) % 4))); } catch (err) { throw new Error('알림 정보를 읽지 못했어요. 다시 켜 주세요.'); } }
const utf8_ = s => unsigned_(Utilities.newBlob(s).getBytes());
const sha_ = b => unsigned_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, signed_(b)));
const hmac_ = (key, b) => unsigned_(Utilities.computeHmacSha256Signature(signed_(b), signed_(key)));
const random_ = () => sha_(utf8_([1, 2, 3, 4].map(() => Utilities.getUuid()).join('')));
const num_ = b => BigInt('0x' + b.map(x => (x < 16 ? '0' : '') + x.toString(16)).join(''));
const bytes_ = (n, size) => { const h = n.toString(16).padStart(size * 2, '0'); return h.match(/../g).map(x => parseInt(x, 16)); };
/** 타원곡선 P-256 */
const EC_ = (() => {
  const B = BigInt, O = B(0), I = B(1), p = B('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), n = B('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551');
  const b = B('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b');
  const G = [B('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), B('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5'), I];
  const two = B(2), three = B(3), four = B(4), eight = B(8), mod = (x, m) => { const r = x % m; return r < O ? r + m : r; }, M = x => mod(x, p);
  const inv = (a, m) => { let x = mod(a, m), y = m, u = I, v = O; while (x > I) { const q = y / x; [x, y] = [y - q * x, x]; [u, v] = [v - q * u, u]; } return mod(u, m); };
  const dbl = P => {
    const d = M(P[2] * P[2]), g = M(P[1] * P[1]), be = M(P[0] * g), al = M(three * (P[0] - d) * (P[0] + d)), X = M(al * al - eight * be);
    return [X, M(al * (four * be - X) - eight * g * g), M((P[1] + P[2]) * (P[1] + P[2]) - g - d)];
  };
  const add = (P, Q) => {
    if (P[2] === O) return Q; if (Q[2] === O) return P;
    const a = M(P[2] * P[2]), c = M(Q[2] * Q[2]), u1 = M(P[0] * c), u2 = M(Q[0] * a), s1 = M(P[1] * Q[2] * c), s2 = M(Q[1] * P[2] * a), h = M(u2 - u1), r = M(s2 - s1);
    if (h === O) return r === O ? dbl(P) : [I, I, O];
    const h2 = M(h * h), h3 = M(h * h2), v = M(u1 * h2), X = M(r * r - h3 - two * v);
    return [X, M(r * (v - X) - s1 * h3), M(h * P[2] * Q[2])];
  };
  const mul = (k, P) => { let R = [I, I, O]; const bits = k.toString(2); for (let i = 0; i < bits.length; i++) { R = dbl(R); if (bits[i] === '1') R = add(R, P); } const z = inv(R[2], p), z2 = M(z * z); return [M(R[0] * z2), M(R[1] * z2 * z), I]; };
  const point = q => [num_(q.slice(1, 33)), num_(q.slice(33)), I], out = P => [4].concat(bytes_(P[0], 32), bytes_(P[1], 32));
  const secret = () => mod(num_(random_()), n - I) + I;
  return {
    valid(q) { if (q.length !== 65 || q[0] !== 4) return false; const P = point(q); return P[0] < p && P[1] < p && M(P[1] * P[1] - P[0] * P[0] * P[0] + three * P[0] - b) === O; },
    pair() { const d = secret(); return { d: bytes_(d, 32), pub: out(mul(d, G)) }; },
    shared(d, q) { return bytes_(mul(num_(d), point(q))[0], 32); },
    sign(d, msg) {
      const e = num_(sha_(msg));
      for (;;) { const k = secret(), r = mod(mul(k, G)[0], n), s = mod(inv(k, n) * (e + r * num_(d)), n); if (r !== O && s !== O) return bytes_(r, 32).concat(bytes_(s, 32)); }
    }
  };
})();
function newVapid_() { const k = EC_.pair(); return JSON.stringify({ d: b64_(k.d), pub: b64_(k.pub) }); }
function vapid_(origin) {
  const p = PropertiesService.getScriptProperties(), k = JSON.parse(p.getProperty('VAPID')), j = o => b64_(utf8_(JSON.stringify(o)));
  const body = j({ typ: 'JWT', alg: 'ES256' }) + '.' + j({ aud: origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: p.getProperty('APP') || 'https://script.google.com/' });
  return 'vapid t=' + body + '.' + b64_(EC_.sign(unb64_(k.d), utf8_(body))) + ', k=' + k.pub;
}
/** 받는 기기만 풀 수 있게 잠가요. */
function seal_(text, pub, auth) {
  const me = EC_.pair(), salt = random_().slice(0, 16), hkdf = (s, ikm, info, len) => hmac_(hmac_(s, ikm), info.concat([1])).slice(0, len);
  const ikm = hkdf(auth, EC_.shared(me.d, pub), utf8_('WebPush: info\0').concat(pub, me.pub), 32);
  const box = gcm_(hkdf(salt, ikm, utf8_('Content-Encoding: aes128gcm\0'), 16), hkdf(salt, ikm, utf8_('Content-Encoding: nonce\0'), 12), utf8_(text).concat([2]));
  return salt.concat([0, 0, 16, 0, 65], me.pub, box);
}
/** AES-128-GCM */
function gcm_(key, iv, plain) {
  const xt = x => ((x << 1) ^ (x & 128 ? 27 : 0)) & 255, S = [];
  for (let p = 1, q = 1, first = true; first || p !== 1; first = false) {
    p = p ^ xt(p); q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9;
    S[p] = (q ^ (q << 1 | q >> 7) ^ (q << 2 | q >> 6) ^ (q << 3 | q >> 5) ^ (q << 4 | q >> 4) ^ 99) & 255;
  }
  S[0] = 99;
  const w = key.slice();
  for (let i = 16, c = 1; i < 176; i += 4) {
    let t = w.slice(i - 4, i);
    if (i % 16 === 0) { t = [S[t[1]] ^ c, S[t[2]], S[t[3]], S[t[0]]]; c = xt(c); }
    for (let j = 0; j < 4; j++) w[i + j] = w[i - 16 + j] ^ t[j];
  }
  const enc = block => {
    let s = block.map((x, i) => x ^ w[i]);
    for (let r = 1; r <= 10; r++) {
      s = s.map((x, i) => S[s[(i + 4 * (i % 4)) % 16]]);
      if (r < 10) for (let c = 0; c < 16; c += 4) { const a = s.slice(c, c + 4), all = a[0] ^ a[1] ^ a[2] ^ a[3]; for (let j = 0; j < 4; j++) s[c + j] = a[j] ^ all ^ xt(a[j] ^ a[(j + 1) % 4]); }
      s = s.map((x, i) => x ^ w[r * 16 + i]);
    }
    return s;
  };
  const ctr = n => iv.concat([n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]), out = [];
  for (let i = 0, n = 2; i < plain.length; i += 16, n++) { const k = enc(ctr(n)); plain.slice(i, i + 16).forEach((x, j) => out.push(x ^ k[j])); }
  const O = BigInt(0), I = BigInt(1), R = BigInt('0xe1000000000000000000000000000000'), H = num_(enc(new Array(16).fill(0)));
  const times = x => { let z = O, v = H; for (let i = 127; i >= 0; i--) { if ((x >> BigInt(i)) & I) z ^= v; v = v & I ? (v >> I) ^ R : v >> I; } return z; };
  let y = O;
  for (let i = 0; i < out.length; i += 16) { const b = out.slice(i, i + 16); while (b.length < 16) b.push(0); y = times(y ^ num_(b)); }
  y = times(y ^ BigInt(out.length * 8));
  const k = enc(ctr(1));
  return out.concat(bytes_(y, 16).map((x, i) => x ^ k[i]));
}

/* ---------- 도구 ---------- */
function byName_(x, y) { return x.name.localeCompare(y.name, 'ko'); }
function who_(key) {
  if (typeof key !== 'string' || !/^[a-z0-9]{32}$/.test(key)) return null;
  if (key === PropertiesService.getScriptProperties().getProperty('ADMIN')) return { admin: true, self: people_().find(p => p.id === PropertiesService.getScriptProperties().getProperty('LEADER')) || null };
  return people_().find(p => p.key === key) || null;
}
/** 1·2학년과 3학년 선배를 한 목록으로 */
function people_() {
  return rows_('부원').map(m => Object.assign(m, { table: '부원' })).concat(rows_('선배').map(s => Object.assign(s, { table: '선배', grade: '3' })));
}
function email_(v) {
  const email = text_(v, 100);
  if (email && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) throw new Error('이메일 형식을 확인해 주세요.');
  return email;
}
function link_(key) {
  const p = PropertiesService.getScriptProperties(), url = p.getProperty('URL'), page = p.getProperty('APP');
  if (!url) return '';
  const id = (url.match(/\/s\/([\w-]+)\/exec$/) || [])[1];
  return page && id ? page + '#s=' + id + '&k=' + key : url + '?k=' + key;
}
function mail_(list, subject, body) {
  let sent = 0, failed = 0, left = MailApp.getRemainingDailyQuota();
  const to = list.filter(s => s.email);
  to.forEach(s => {
    if (left < 1) { failed++; return; }
    try {
      MailApp.sendEmail({ to: s.email, name: CLUB, subject: subject, body: s.name + (s.grade && s.grade !== '3' ? '님' : ' 선배') + ', 안녕하세요.\n\n' + (typeof body === 'function' ? body(s) : body).replace(/\{이름\}/g, s.name) + '\n\n앱에서 보기: ' + link_(s.key) + '\n(본인 전용 링크라서 다른 사람에게 공유하지 말아 주세요.)' });
      sent++; left--;
    } catch (e) { failed++; }
  });
  const none = list.length - to.length;
  return '메일 ' + sent + '명 발송' + (failed ? ', ' + failed + '명 실패' : '') + (none ? ', ' + none + '명은 이메일 없음' : '') + '.';
}
/** 동장에게 메일. 앱에 적은 알림 메일이 없으면 시트 주인의 주소로 보내요. */
function mailLeader_(subject, body) {
  try {
    const id = PropertiesService.getScriptProperties().getProperty('LEADER'), me = people_().find(p => p.id === id);
    const to = (me && me.email) || SpreadsheetApp.getActiveSpreadsheet().getOwner().getEmail();
    if (to) MailApp.sendEmail({ to: to, name: CLUB, subject: '[' + CLUB + '] ' + subject, body: body + '\n\n앱의 마이 화면 맨 아래에서 답할 수 있어요.' });
  } catch (err) { /* 메일이 안 가도 문의는 저장돼 있어요 */ }
}
/** 문의만 따로 담은 시트 파일. 다른 도구가 문의를 읽을 때 원래 시트를 열지 않게 하려고 이름 없이 옮겨 둬요. */
function copyAsks_() {
  try {
    const lock = lock_();
    try {
      const p = PropertiesService.getScriptProperties();
      let book = null;
      try { book = SpreadsheetApp.openById(p.getProperty('ASKBOOK')); } catch (err) { /* 아직 없거나 지워진 파일 */ }
      if (!book) { book = SpreadsheetApp.create(CLUB + ' 문의함'); p.setProperty('ASKBOOK', book.getId()); }
      const rows = [['문의 번호', '받은 시각', '종류', '내용', '기기', '상태']].concat(rows_('문의').map(q => [q.id, q.created, q.kind, q.text, q.device, q.done ? '처리됨' : '확인 전']));
      const sh = book.getSheets()[0];
      sh.clearContents();
      sh.getRange(1, 1, rows.length, 6).setNumberFormat('@').setValues(rows);
    } finally { lock.releaseLock(); }
  } catch (err) { /* 사본을 못 만들어도 문의는 원래 시트에 있어요 */ }
}
function grade_(v) { if (['1', '2', '3'].indexOf(String(v)) < 0) throw new Error('학년을 골라 주세요.'); return String(v); }
function newKey_() { return Utilities.getUuid().replace(/-/g, '').toLowerCase(); }
function now_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'); }
function text_(v, max) {
  const s = String(v == null ? '' : v).trim();
  if (s.length > max) throw new Error(max + '자까지만 쓸 수 있어요.');
  return s;
}
function need_(v, label, max) { const s = text_(v, max); if (!s) throw new Error(label + '을(를) 입력해 주세요.'); return s; }
function date_(v) { if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) throw new Error('날짜를 골라 주세요.'); return v; }

function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(SHEETS[name]); sh.setFrozenRows(1); }
  return sh;
}
/** 한 요청 안에서 같은 표를 여러 번 읽지 않게 기억해요. 쓰면 지워요. */
let MEM_ = {};
function rows_(name) {
  const cols = SHEETS[name];
  if (!MEM_[name]) MEM_[name] = sheet_(name).getDataRange().getDisplayValues().slice(1).filter(r => r[0])
    .map(r => cols.reduce((o, c, i) => { o[c] = r[i] || ''; return o; }, {}));
  return MEM_[name].map(o => Object.assign({}, o));
}
function find_(name, id) {
  const r = rows_(name).find(x => x.id === id);
  if (!r) throw new Error('이미 삭제됐거나 없는 항목이에요.');
  return r;
}
function put_(sh, n, name, o) {
  delete MEM_[name];
  if (n > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), n - sh.getMaxRows());
  // 텍스트 서식으로 저장: '=' 로 시작하는 글이 수식으로 실행되지 않게 함
  sh.getRange(n, 1, 1, SHEETS[name].length).setNumberFormat('@').setValues([SHEETS[name].map(c => o[c] || '')]);
}
function add_(name, o) {
  o.id = Utilities.getUuid();
  const sh = sheet_(name);
  put_(sh, sh.getLastRow() + 1, name, o);
}
function addMany_(name, list) {
  delete MEM_[name];
  const sh = sheet_(name), at = sh.getLastRow() + 1, need = at + list.length - 1 - sh.getMaxRows();
  if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need);
  sh.getRange(at, 1, list.length, SHEETS[name].length).setNumberFormat('@').setValues(list.map(o => { o.id = Utilities.getUuid(); return SHEETS[name].map(c => o[c] || ''); }));
}
function rowNo_(sh, id) { return sh.getDataRange().getDisplayValues().findIndex(r => r[0] === id) + 1; }
function update_(name, id, patch) {
  const sh = sheet_(name);
  put_(sh, rowNo_(sh, id), name, Object.assign(find_(name, id), patch));
}
function removeWhere_(name, test) {
  const sh = sheet_(name);
  rows_(name).filter(test).forEach(r => sh.deleteRow(rowNo_(sh, r.id)));
  delete MEM_[name];
}
