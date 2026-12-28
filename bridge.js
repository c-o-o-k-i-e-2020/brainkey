/* 앱 화면과 구글 시트(Code.gs)를 잇는 부분. 화면 코드는 ui.js 에 있어요. */
{
const $ = s => document.querySelector(s);
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const kakao = /KAKAOTALK/i.test(navigator.userAgent);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const get = (box, k) => { try { return JSON.parse(box.getItem(k)); } catch (e) { return null; } };
const put = (box, k, v) => { try { v == null ? box.removeItem(k) : box.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장이 막힌 브라우저 */ } };

/* 전용 링크에서 서버 번호(s)와 키(k)를 꺼내요. # 뒤는 웹 서버로 전송되지 않아요. */
function parse(text) {
  const p = new URLSearchParams(String(text).split('#')[1] || ''), s = p.get('s') || '', k = p.get('k') || '';
  return /^[\w-]{20,200}$/.test(s) && /^[a-z0-9]{32}$/.test(k) ? { s, k } : null;
}
const same = (a, b) => !!a && !!b && a.s === b.s && a.k === b.k;
const stored = get(localStorage, 'bk-link'), fromUrl = parse(location.hash);
if (fromUrl) put(sessionStorage, 'bk-now', fromUrl);
const link = fromUrl || get(sessionStorage, 'bk-now') || stored;
if (link && !stored) put(localStorage, 'bk-link', link);
/* 이미 연결된 기기에서 다른 사람 링크를 열면 저장하지 않고 이 창에서만 보여 줘요. */
const guest = !!stored && !same(link, stored);
/* 아이폰은 홈 화면에 추가할 때의 주소로 앱이 열려서, 그때까지 링크를 남겨 둬야 해요. */
if (fromUrl && !(ios && !installed)) history.replaceState(null, '', location.pathname);
if (!ios) { const m = document.createElement('link'); m.rel = 'manifest'; m.href = 'manifest.webmanifest'; document.head.append(m); }
addEventListener('hashchange', () => { if (parse(location.hash)) location.reload(); });

const CACHE = link ? 'bk-data-' + link.k.slice(0, 8) : '', DRAFT = link ? 'bk-draft-' + link.k.slice(0, 8) : '';
function forget() {
  put(localStorage, CACHE, null); put(localStorage, DRAFT, null); put(sessionStorage, 'bk-now', null);
  if (!guest) put(localStorage, 'bk-link', null);
  history.replaceState(null, '', location.pathname);
}
const bar = (text, buttons) => {
  const b = $('#bar'); b.replaceChildren(document.createTextNode(text)); b.hidden = !text;
  (buttons || []).forEach(x => b.append(button(x[0], x[1])));
};
const button = (label, run) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = run; return b; };
const guestBar = () => guest ? bar('다른 사람의 링크를 이 창에서만 보고 있어요.', [
  ['원래대로', () => { put(sessionStorage, 'bk-now', null); location.replace(location.pathname); }],
  ['이 링크로 바꾸기', () => { put(localStorage, 'bk-link', link); location.reload(); }]
]) : bar('');

function badge(d) {
  if (guest || !navigator.setAppBadge || d.role === 'admin') return;
  const seen = new Set(d.seen.map(x => x.targetId));
  const n = d.role === 'member' ? d.activities.filter(a => a.questions && a.target.includes(d.me.grade) && !d.evals.some(e => e.activityId === a.id && e.state === '제출')).length : d.recs.concat(d.messages.filter(m => m.from === '동장')).filter(x => !seen.has(x.id)).length;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}

async function ask(op, a) {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 30000);
  let text;
  try {
    /* text/plain 이라야 구글이 다른 주소에서 온 요청을 받아 줘요. */
    const r = await fetch('https://script.google.com/macros/s/' + link.s + '/exec', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ k: link.k, op, a }), signal: stop.signal, credentials: 'omit' });
    text = await r.text();
  } finally { clearTimeout(t); }
  try { return JSON.parse(text); } catch (e) { return { error: '구글 쪽 설정을 확인해 주세요. 배포의 액세스 권한이 "모든 사용자"인지, 새 버전으로 배포했는지 보면 돼요.' }; }
}
let first = true;
async function api(op, a) {
  const old = op === 'load' ? get(localStorage, CACHE) : null;
  /* 처음 열 때는 지난번 내용을 바로 띄우고, 뒤에서 새 내용을 받아요. */
  if (first && old) { first = false; setTimeout(() => window.BRAINKEY_STATE.refresh(), 0); return JSON.stringify(old); }
  first = false;
  let r;
  try { r = await ask(op, a); } catch (e) {
    if (!old) throw e;
    bar('인터넷 연결이 안 돼서 지난번에 받은 내용을 보여 주고 있어요.');
    return JSON.stringify(old);
  }
  guestBar();
  if (r.badKey) { forget(); welcome(r.error); return new Promise(() => {}); }
  if (!r.error) { put(localStorage, CACHE, Object.assign({}, r, { note: '' })); badge(r); }
  return JSON.stringify(r);
}
window.google = { script: { run: { withSuccessHandler(ok) { let bad = () => {}; const r = { withFailureHandler(f) { bad = f; return r; }, api(k, op, a) { api(op, a).then(ok, bad); } }; return r; } } } };
window.KEY = link ? link.k : '';

function welcome(error) {
  $('nav').hidden = true; $('#sub').textContent = '활동 노트';
  $('#main').innerHTML = '<div class="panel"><h2>전용 링크를 넣어 주세요</h2><p class="meta">동장에게 받은 본인 링크를 전부 복사해서 붙여넣으면 돼요. 이 기기에서는 한 번만 하면 돼요.</p><p class="new" id="why" role="alert"></p><label>전용 링크<input id="paste" autocomplete="off" autocapitalize="off" spellcheck="false"></label><div class="row"><button type="button" class="go" id="join">연결하기</button></div></div>';
  $('#why').textContent = error || '';
  $('#join').onclick = () => {
    const l = parse($('#paste').value.trim());
    if (!l) { $('#why').textContent = '링크가 온전하지 않아요. 처음부터 끝까지 복사했는지 확인해 주세요.'; return; }
    put(localStorage, 'bk-link', l); put(sessionStorage, 'bk-now', null); location.reload();
  };
}
window.BRAINKEY_WELCOME = welcome;

/* 쓰던 글은 이 기기에 저장해 뒀다가 앱을 다시 열면 되살려요. */
const draft = link && get(localStorage, DRAFT);
window.BRAINKEY_DRAFT = draft && Date.now() - draft.at < 864e5 ? draft : null;
let draftT;
const keep = () => { const s = window.BRAINKEY_STATE && window.BRAINKEY_STATE.get(); put(localStorage, DRAFT, s && s.vals ? Object.assign(s, { at: Date.now() }) : null); };
addEventListener('DOMContentLoaded', () => {
  guestBar();
  if (link) $('#main').addEventListener('input', () => { clearTimeout(draftT); draftT = setTimeout(keep, 400); });
});

/* 설치 안내와 연결 끊기 */
let installer = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; foot(); });
addEventListener('appinstalled', () => { installer = null; foot(); });
function foot() {
  const main = $('#main'); if (!main || !window.BRAINKEY_STATE) return;
  const o = $('#foot'); if (o) o.remove();
  const f = document.createElement('div'); f.id = 'foot'; f.className = 'row'; f.style.marginTop = '28px';
  const tip = t => { const p = document.createElement('p'); p.className = 'meta'; p.textContent = t; f.append(p); };
  if (!installed && !guest) {
    if (kakao) f.append(button('앱 설치하려면 브라우저로 열기', () => { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.origin + location.pathname + '#s=' + link.s + '&k=' + link.k); }));
    else if (installer) f.append(button('이 기기에 앱으로 설치', () => { installer.prompt(); }));
    else if (ios) tip('아이폰에 앱으로 넣기: 사파리의 공유 버튼에서 "홈 화면에 추가"를 눌러 주세요.');
  }
  if (!guest) {
    const x = button('이 기기에서 연결 끊기', () => { if (x.dataset.sure) { forget(); location.reload(); } else { x.dataset.sure = 1; x.textContent = '한 번 더 누르면 끊겨요'; } });
    x.className = 'bad'; f.append(x);
  }
  main.append(f);
}
window.BRAINKEY_DRAWN = () => { foot(); clearTimeout(draftT); draftT = setTimeout(keep, 100); };

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
