/**
 * BRAINKEY 활동 알림 앱 - 서버 코드
 * 이름 끝에 밑줄(_)이 붙은 함수는 외부에서 직접 부를 수 없어요. 밑줄을 지우지 마세요.
 */
const SHEETS = {
  선배: ['id', 'name', 'email', 'field', 'key'],
  활동: ['id', 'date', 'title', 'body', 'link', 'by', 'ask', 'created', 'tags'], // ask 는 예전 버전 칸이라 비워 둬요
  추천: ['id', 'seniorId', 'activityId', 'reason', 'created'],
  부원: ['id', 'name', 'grade', 'role'],
  메시지: ['id', 'seniorId', 'from', 'activityId', 'text', 'created'],
  확인: ['id', 'seniorId', 'targetId', 'created'],
  참여: ['id', 'seniorId', 'activityId', 'date', 'text', 'created']
};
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
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('ADMIN')) p.setProperty('ADMIN', newKey_());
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
  const who = who_(key);
  if (!who) return JSON.stringify({ badKey: true, error: '링크가 올바르지 않아요. 동장에게 새 링크를 받아 주세요.' });
  a = a || {};
  try {
    let note = '';
    if (op !== 'load') {
      const table = who.admin ? ADMIN_ : SENIOR_;
      if (!Object.prototype.hasOwnProperty.call(table, op)) throw new Error('할 수 없는 작업이에요.');
      const lock = LockService.getScriptLock();
      lock.waitLock(20000);
      let after;
      try { after = table[op](a, who); } finally { lock.releaseLock(); }
      if (typeof after === 'function') note = after();
      else if (typeof after === 'string') note = after;
    }
    const out = view_(who);
    out.note = note;
    return JSON.stringify(out);
  } catch (err) {
    return JSON.stringify({ error: err.message });
  }
}

const ADMIN_ = {
  /** 이름을 쉼표나 줄바꿈으로 여러 명 한 번에 추가. 3학년은 선배 목록으로 들어가요. */
  addPeople(a) {
    const grade = grade_(a.grade), table = grade === '3' ? '선배' : '부원';
    const had = rows_(table).filter(x => table === '선배' || x.grade === grade).map(x => x.name);
    const names = String(a.names || '').split(/[,\n]+/).map(n => text_(n, 30)).filter((n, i, all) => n && all.indexOf(n) === i);
    if (!names.length) throw new Error('이름을 입력해 주세요.');
    if (names.length > 60) throw new Error('한 번에 60명까지 추가할 수 있어요.');
    const fresh = names.filter(n => had.indexOf(n) < 0);
    fresh.forEach(n => add_(table, table === '선배' ? { name: n, key: newKey_() } : { name: n, grade: grade }));
    return fresh.length + '명을 추가했어요.' + (names.length > fresh.length ? ' 이미 있는 ' + (names.length - fresh.length) + '명은 건너뛰었어요.' : '');
  },
  saveMember(a) {
    find_('부원', a.id);
    const grade = grade_(a.grade);
    if (grade === '3') throw new Error('3학년은 선배 목록에 추가해 주세요.');
    update_('부원', a.id, { name: need_(a.name, '이름', 30), grade: grade, role: text_(a.role, 30) });
    return '수정했어요.';
  },
  removeMember(a) { find_('부원', a.id); removeWhere_('부원', x => x.id === a.id); return '삭제했어요.'; },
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
    const ok = v => typeof v === 'string' && v.length <= 5000;
    Object.keys(SHEETS).forEach(n => (Array.isArray(b.sheets[n]) ? b.sheets[n] : []).forEach(row => {
      if (!row || !/^[\w-]{8,64}$/.test(row.id)) throw new Error('백업 내용이 손상됐어요.');
      const o = {};
      SHEETS[n].forEach(c => { o[c] = ok(row[c]) ? row[c] : ''; });
      if (n === '선배') o.key = newKey_();
      const sh = sheet_(n);
      put_(sh, sh.getLastRow() + 1, n, o);
    }));
    return '백업을 가져왔어요.';
  },
  addSenior(a) {
    const name = need_(a.name, '이름', 30), email = text_(a.email, 100);
    if (email && !/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)) throw new Error('이메일 형식을 확인해 주세요.');
    if (a.id) {
      find_('선배', a.id);
      update_('선배', a.id, { name: name, email: email, field: text_(a.field, 100) });
      return '수정했어요.';
    }
    add_('선배', { name: name, email: email, field: text_(a.field, 100), key: newKey_() });
    return name + ' 선배를 추가했어요.';
  },
  resetKey(a) { find_('선배', a.id); update_('선배', a.id, { key: newKey_() }); return '새 링크로 바꿨어요. 예전 링크는 막혔어요.'; },
  removeSenior(a) {
    find_('선배', a.id);
    ['메시지', '확인', '참여', '추천'].forEach(s => removeWhere_(s, r => r.seniorId === a.id));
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
    if (a.id) { find_('활동', a.id); update_('활동', a.id, row); } else { row.created = now_(); add_('활동', row); }
    if (!a.notify) return a.id ? '수정했어요.' : '올렸어요.';
    return () => (a.id ? '수정했어요. ' : '올렸어요. ') + mail_(rows_('선배'), '[' + CLUB + '] ' + (a.id ? '수정된' : '새') + ' 활동: ' + row.title,
      row.date + ' 활동 기록이 올라왔어요.\n\n' + row.title + (row.tags ? '\n관련 분야: ' + row.tags : ''));
  },
  removeActivity(a) {
    if (rows_('참여').some(r => r.activityId === a.id)) throw new Error('선배가 남긴 참여 기록이 있어서 삭제할 수 없어요. 수정만 가능해요.');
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
    return () => fresh.length + '명에게 추천했어요. ' + mail_(fresh.map(p => p.s), '[' + CLUB + '] 분야에 맞는 활동을 추천해요: ' + act.title,
      s => '선배 분야' + (s.field ? '(' + s.field + ')' : '') + '와 맞는 활동이라 추천해요.\n\n' + act.date + ' ' + act.title + '\n추천 이유: ' + fresh.find(p => p.s.id === s.id).reason);
  },
  send(a) {
    const text = need_(a.text, '메시지', 3000);
    const ids = Array.isArray(a.to) ? a.to : [];
    const list = rows_('선배').filter(s => ids.indexOf(s.id) >= 0);
    if (!list.length) throw new Error('받는 선배를 골라 주세요.');
    const act = a.activityId ? find_('활동', a.activityId) : null;
    list.forEach(s => add_('메시지', { seniorId: s.id, from: '동장', activityId: act ? act.id : '', text: text.replace(/\{이름\}/g, s.name), created: now_() }));
    return () => list.length + '명에게 보냈어요. ' + mail_(list, '[' + CLUB + '] 개인 메시지가 도착했어요',
      (act ? '관련 활동: ' + act.title + '\n\n' : '') + text);
  },
  removeMessage(a) {
    if (find_('메시지', a.id).from !== '동장') throw new Error('선배가 쓴 메시지는 삭제할 수 없어요.');
    removeWhere_('확인', r => r.targetId === a.id);
    removeWhere_('메시지', r => r.id === a.id);
    return '삭제했어요.';
  }
};

const SENIOR_ = {
  seen(a, me) {
    const ok = rows_('활동').some(r => r.id === a.id) || rows_('메시지').some(r => r.id === a.id && r.seniorId === me.id);
    if (!ok) throw new Error('이미 삭제된 글이에요.');
    // 활동을 확인하면 그 활동에 붙은 내 추천도 같이 확인 처리
    const ids = [a.id].concat(rows_('추천').filter(r => r.activityId === a.id && r.seniorId === me.id).map(r => r.id));
    const done = rows_('확인').filter(r => r.seniorId === me.id).map(r => r.targetId);
    ids.filter(id => done.indexOf(id) < 0).forEach(id => add_('확인', { seniorId: me.id, targetId: id, created: now_() }));
  },
  reply(a, me) {
    add_('메시지', { seniorId: me.id, from: '선배', activityId: '', text: need_(a.text, '답장', 3000), created: now_() });
    return '답장을 보냈어요.';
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

/** 동장은 전체를, 선배는 자기 것만 받아요. */
function view_(who) {
  const acts = rows_('활동').sort((x, y) => (y.date + y.created).localeCompare(x.date + x.created));
  if (who.admin) {
    return {
      role: 'admin', activities: acts, recs: rows_('추천'), members: rows_('부원').sort(byName_), messages: rows_('메시지'), seen: rows_('확인'), works: rows_('참여'),
      seniors: rows_('선배').sort(byName_).map(s => ({ id: s.id, name: s.name, email: s.email, field: s.field, link: link_(s.key) }))
    };
  }
  const mine = r => r.seniorId === who.id;
  return {
    role: 'senior', me: { name: who.name, field: who.field }, activities: acts, recs: rows_('추천').filter(mine),
    messages: rows_('메시지').filter(mine), seen: rows_('확인').filter(mine), works: rows_('참여').filter(mine)
  };
}

/* ---------- 도구 ---------- */
function byName_(x, y) { return x.name.localeCompare(y.name, 'ko'); }
function who_(key) {
  if (typeof key !== 'string' || !/^[a-z0-9]{32}$/.test(key)) return null;
  if (key === PropertiesService.getScriptProperties().getProperty('ADMIN')) return { admin: true };
  return rows_('선배').find(s => s.key === key) || null;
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
      MailApp.sendEmail({ to: s.email, name: CLUB, subject: subject, body: s.name + ' 선배, 안녕하세요.\n\n' + (typeof body === 'function' ? body(s) : body).replace(/\{이름\}/g, s.name) + '\n\n앱에서 보기: ' + link_(s.key) + '\n(본인 전용 링크라서 다른 사람에게 공유하지 말아 주세요.)' });
      sent++; left--;
    } catch (e) { failed++; }
  });
  const none = list.length - to.length;
  return '메일 ' + sent + '명 발송' + (failed ? ', ' + failed + '명 실패' : '') + (none ? ', ' + none + '명은 이메일 없음' : '') + '.';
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
function rows_(name) {
  const cols = SHEETS[name];
  return sheet_(name).getDataRange().getDisplayValues().slice(1).filter(r => r[0])
    .map(r => cols.reduce((o, c, i) => { o[c] = r[i] || ''; return o; }, {}));
}
function find_(name, id) {
  const r = rows_(name).find(x => x.id === id);
  if (!r) throw new Error('이미 삭제됐거나 없는 항목이에요.');
  return r;
}
function put_(sh, n, name, o) {
  if (n > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), n - sh.getMaxRows());
  // 텍스트 서식으로 저장: '=' 로 시작하는 글이 수식으로 실행되지 않게 함
  sh.getRange(n, 1, 1, SHEETS[name].length).setNumberFormat('@').setValues([SHEETS[name].map(c => o[c] || '')]);
}
function add_(name, o) {
  o.id = Utilities.getUuid();
  const sh = sheet_(name);
  put_(sh, sh.getLastRow() + 1, name, o);
}
function rowNo_(sh, id) { return sh.getDataRange().getDisplayValues().findIndex(r => r[0] === id) + 1; }
function update_(name, id, patch) {
  const sh = sheet_(name);
  put_(sh, rowNo_(sh, id), name, Object.assign(find_(name, id), patch));
}
function removeWhere_(name, test) {
  const sh = sheet_(name);
  rows_(name).filter(test).forEach(r => sh.deleteRow(rowNo_(sh, r.id)));
}
