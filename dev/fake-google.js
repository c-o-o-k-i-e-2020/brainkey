// 테스트용 가짜 구글 환경
const cr = require('crypto'), vm = require('vm');
module.exports = (props = {}) => {
  const T = {}, mails = [], pushes = [], drive = {}, books = {}; let code = () => 201;
  const sg = b => [...b].map(x => x > 127 ? x - 256 : x), un = b => Buffer.from(b.map(x => x & 255));
  const tab = g => ({ rows: g, appendRow: r => g.push(r.map(String)), setFrozenRows() {}, insertRowsAfter() {}, getDataRange: () => ({ getDisplayValues: () => g.map(r => r.slice()) }), getLastRow: () => g.length, getMaxRows: () => 1e6, deleteRow: i => g.splice(i - 1, 1), getRange: r => ({ setNumberFormat() { return this; }, setValues(v) { v.forEach((x, i) => { g[r - 1 + i] = x.map(String); }); return this; } }) });
  const blob = (b, mime, name) => ({ b: typeof b === 'string' ? Buffer.from(b) : un(b), mime, name, getBytes() { return sg(this.b); } });
  const file = id => ({ getId: () => id, getName: () => drive[id].name, getSize: () => drive[id].b.length, getBlob: () => drive[id], setTrashed() { delete drive[id]; } });
  const env = {
    console, SpreadsheetApp: { getActiveSpreadsheet: () => ({ getOwner: () => ({ getEmail: () => 'owner@example.com' }), getSheetByName: n => T[n], insertSheet: n => T[n] = tab([]) }), create: n => { const id = cr.randomUUID(), t = tab([]); t.clearContents = () => { t.rows.length = 0; }; return books[id] = { name: n, t, getId: () => id, getSheets: () => [t] }; }, openById: id => { if (!books[id]) throw Error('x'); return books[id]; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = String(v); } }) },
    MailApp: { getRemainingDailyQuota: () => 100, sendEmail: m => mails.push(m) }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) },
    UrlFetchApp: { fetchAll: l => l.map(q => { pushes.push(q); const c = code(q); return { getResponseCode: () => c }; }) },
    DriveApp: { getFolderById: id => { if (id !== 'dir') throw Error('x'); return { isTrashed: () => false, createFile: b => { const f = cr.randomUUID(); drive[f] = b; return file(f); } }; }, createFolder: () => ({ getId: () => 'dir', createFile: b => { const f = cr.randomUUID(); drive[f] = b; return file(f); } }), getFileById: id => { if (!drive[id]) throw Error('x'); return file(id); } },
    Utilities: {
      getUuid: () => cr.randomUUID(), formatDate: d => new Date(+d + 324e5).toISOString().slice(0, 16).replace('T', ' '), DigestAlgorithm: { SHA_256: 1 }, newBlob: blob,
      base64Encode: b => un(b).toString('base64'), base64Decode: s => sg(Buffer.from(s, 'base64')), base64EncodeWebSafe: b => un(b).toString('base64url') + '==', base64DecodeWebSafe: s => { if (/[^\w=-]/.test(s)) throw Error('x'); return sg(Buffer.from(s, 'base64url')); },
      computeDigest: (_, b) => sg(cr.createHash('sha256').update(un(b)).digest()), computeHmacSha256Signature: (b, k) => sg(cr.createHmac('sha256', un(k)).update(un(b)).digest())
    }
  };
  return { T, props, mails, pushes, drive, books, setCode: f => code = f, load: src => { const c = vm.createContext(Object.assign({}, env)); vm.runInContext(src, c); return c; } };
};
