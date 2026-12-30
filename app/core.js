/* Sir'Earth Class core — โค้ดระบบที่ทำงานในหน้าเว็บของครู (แก้ที่ไฟล์นี้ แล้ว build.py + push)
 * ส่วนดึง SPK Pro ทำงานในหน้าเว็บตั้งแต่ 30 ธ.ค. 2569 · สำเนาใน AdminApi.gs ใช้กับงานอัตโนมัติ 18:00 และเป็นทางสำรอง */
window.SE_CORE_FACTORY = function () {

var LockService = { getScriptLock: function () { return { waitLock: function () {}, tryLock: function () { return true; }, releaseLock: function () {} }; } };
var CacheService = { getScriptCache: function () { var m = CacheService._m = CacheService._m || {}; return {
  get: function (k) { return m[k] === undefined ? null : m[k]; }, put: function (k, v) { m[k] = String(v); }, remove: function (k) { delete m[k]; },
  getAll: function (ks) { var o = {}; ks.forEach(function (k) { if (m[k] !== undefined) o[k] = m[k]; }); return o; },
  putAll: function (o) { for (var k in o) m[k] = String(o[k]); } }; } };
var PropertiesService = { getScriptProperties: function () { return {   // หน้าเว็บจำเฉพาะเวลาที่ดึง SPK Pro ล่าสุดของเครื่องนี้
  getProperty: function (k) { if (k !== 'SPK_LAST' || (SPK_ && SPK_.dry)) return null; var v = null; try { v = localStorage.getItem('se_spk_last'); } catch (e) {}
    return v || Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'); },   // เครื่องที่เพิ่งเชื่อม: ดึงเองแค่ 14 วันเท่าเดิม · ย้อนทั้งภาคเฉพาะเมื่อครูสั่ง (full)
  setProperty: function (k, v) { if (k === 'SPK_LAST' && !(SPK_ && SPK_.dry)) try { localStorage.setItem('se_spk_last', v); } catch (e) {} }, deleteProperty: function () {} }; } };
/* อ่าน SPK Pro จากหน้าเว็บ: โค้ดเดิมเขียนแบบรอผลทันที → คำขอที่ยังไม่มีผลจะหยุดคำสั่งไว้ก่อน (spkWait) แล้ว CORE.spkRun ไปอ่านมาและเริ่มใหม่ */
var SPK_ = null;
var UrlFetchApp = {
  fetch: function (url, o) { return UrlFetchApp.fetchAll([Object.assign({ url: url }, o || {})])[0]; },
  fetchAll: function (reqs) {
    if (!SPK_ || reqs.some(function (q) { return q.url.indexOf(smBase_()) !== 0; })) throw new Error('ไม่รองรับในหน้าเว็บ');
    reqs.forEach(function (q) { q.k = q.url + '\n' + (q.payload || ''); });
    var need = reqs.filter(function (q) { return !SPK_.cache[q.k]; });
    if (need.length) { var e = new Error('รอข้อมูลจาก SPK Pro'); e.spkWait = need; throw e; }
    return reqs.map(function (q) { var r = SPK_.cache[q.k]; return { getResponseCode: function () { return r.c; }, getContentText: function () { return r.t; } }; });
  }
};
var Logger = { log: function () {} };
var Utilities = {
  formatDate: function (d, tz, f) {
    var t = new Date(d.getTime() + 7 * 3600e3), p = function (n) { return ('0' + n).slice(-2); };
    return f.replace('yyyy', t.getUTCFullYear()).replace('MM', p(t.getUTCMonth() + 1)).replace('dd', p(t.getUTCDate()))
      .replace('HH', p(t.getUTCHours())).replace('mm', p(t.getUTCMinutes())).replace('ss', p(t.getUTCSeconds()));
  },
  getUuid: function () { return (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); },
  base64Encode: function () { throw new Error('ไม่รองรับในหน้าเว็บ'); }, base64Decode: function () { throw new Error('ไม่รองรับในหน้าเว็บ'); },
  computeDigest: function () { throw new Error('ไม่รองรับในหน้าเว็บ'); }, DigestAlgorithm: {}, Charset: {}
};
/**
 * Sir'Earth Class — ห้องเรียนออนไลน์ (Google Apps Script)
 * ------------------------------------------------------------
 * ชีตในไฟล์นี้ (ครูแก้ไขได้ ไม่ต้องแก้โค้ด)
 *   ตั้งค่า        B2 ชื่อระบบ | B3 หน่วยงาน | B4 สถานะระบบ (เปิด/ปิด) | B5 ลิงก์โฟลเดอร์หลักใน Drive
 *   นักเรียน       ภาคเรียน | เลขประจำตัว | ห้อง | เลขที่ | ชื่อ – สกุล | PIN
 *   รายวิชา        รหัสรายวิชา | ภาคเรียน | รหัสวิชา | ชื่อวิชา | ห้องที่สอน | ครูผู้สอน |
 *                  ก่อนกลางภาค | กลางภาค | หลังกลางภาค | ปลายภาค | สถานะ
 *   รายการคะแนน    รหัสรายการ | รหัสรายวิชา | ชื่อรายการ | หมวด | ช่วง | วันที่ | คะแนนเต็ม | คิดเป็น |
 *                  หน่วย | ประกาศ | ส่วนย่อย | คะแนนเต็มรายข้อ | ชื่อไฟล์ 1 | ชื่อไฟล์ 2 | โฟลเดอร์ PDF
 *   คะแนน          รหัสรายการ | เลขประจำตัว | คะแนน | สถานะ | หมายเหตุ | รายส่วน | รายข้อ | ไฟล์ 1 | ไฟล์ 2
 *   ประวัตินำเข้า   (ระบบสร้างเอง)
 *
 * ประกาศ: เปิด = แสดงคะแนน · ปิด = แสดงว่า "รอประกาศ" · ซ่อน = ไม่แสดงรายการนี้
 * ส่วนย่อย: "ปรนัย:5 | เติมคำตอบ:5 | อัตนัย:10"   รายส่วน/รายข้อ: ตัวเลขคั่นด้วย ,
 */

var SH = { cfg: 'ตั้งค่า', stu: 'นักเรียน', sub: 'รายวิชา', item: 'รายการคะแนน', sc: 'คะแนน', log: 'ประวัตินำเข้า' };
var PERIODS = ['ก่อนกลางภาค', 'กลางภาค', 'หลังกลางภาค', 'ปลายภาค'];
var KEYS = {
  'นักเรียน': ['ภาคเรียน', 'เลขประจำตัว'],
  'รายวิชา': ['รหัสรายวิชา'],
  'รายการคะแนน': ['รหัสรายการ'],
  'คะแนน': ['รหัสรายการ', 'เลขประจำตัว'],
  'เช็กชื่อ': ['รหัสรายวิชา', 'ห้อง', 'วันที่', 'คาบที่'],
  'สื่อการสอน': ['รหัสสื่อ']
};

/* ================= อ่านตาราง ================= */

function norm_(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

/* แคชข้อมูลชีต (ให้นักเรียนเข้าดูเร็ว) — ล้างอัตโนมัติเมื่อแก้ชีต/นำเข้า/เชื่อมไฟล์ */
function cacheVer_(c) {
  var v = c.get('ver');
  if (!v) { v = String(Date.now()); c.put('ver', v, 21600); }
  return v;
}
function clearCache_() { CacheService.getScriptCache().put('ver', String(Date.now()), 21600); }
function onEdit() { clearCache_(); }

/* อ่านชีตครั้งเดียวต่อคำสั่ง (หน้าครูเปิดใช้) — ล้างเมื่อมีการเขียน */
var MEMO_ = null;
function forget_(name) { if (MEMO_) delete MEMO_[name]; }
function sheetValues_(name) {
  if (MEMO_ && MEMO_[name]) return MEMO_[name];
  var sh = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sh) throw new Error('ไม่พบชีต "' + name + '"');
  var v = sh.getLastRow() ? sh.getDataRange().getDisplayValues() : [[]];
  if (MEMO_) MEMO_[name] = v;
  return v;
}
function cachedValues_(name) {
  var c = CacheService.getScriptCache(), k = 't' + cacheVer_(c) + '_' + name, n = +(c.get(k + '_n') || 0);
  if (n) {
    var keys = []; for (var i = 0; i < n; i++) keys.push(k + '_' + i);
    var got = c.getAll(keys), str = '';
    for (i = 0; i < n && str !== null; i++) str = got[keys[i]] == null ? null : str + got[keys[i]];
    if (str !== null) try { return JSON.parse(str); } catch (e) {}
  }
  var v = sheetValues_(name), all = JSON.stringify(v), parts = {}, m = 0;
  for (var j = 0; j < all.length; j += 25000) parts[k + '_' + (m++)] = all.substr(j, 25000);   // ≤100KB ต่อชิ้น
  if (m <= 60) { parts[k + '_n'] = String(m); try { c.putAll(parts, 21600); } catch (e) {} }
  return v;
}

function sheetTable_(name, cached) {
  var sh = cached ? null : SpreadsheetApp.getActive().getSheetByName(name);
  var v = cached ? cachedValues_(name) : sheetValues_(name);
  var headers = v[0].map(norm_), H = {};
  headers.forEach(function (h, i) { if (h) H[h] = i; });
  var rows = v.slice(1);
  return {
    sh: sh, headers: headers, H: H, rows: rows,
    get: function (r, h) { return H[h] === undefined ? '' : norm_(r[H[h]]); },
    objs: function () {
      return rows.map(function (r) { var o = {}; headers.forEach(function (h, i) { if (h) o[h] = norm_(r[i]); }); return o; });
    }
  };
}

function sheetConfig_() {
  var a = cachedValues_(SH.cfg), b = function (r) { return a[r] && a[r][1] != null ? String(a[r][1]) : ''; };
  return { title: (b(1) && norm_(b(1)) !== 'สมุดคะแนนออนไลน์') ? b(1) : "Sir'Earth Class", org: b(2), open: norm_(b(3)) !== 'ปิด', folder: norm_(b(4)), contact: norm_(b(5)) };
}

/** คะแนนดิบทุกหมวด ยกเว้น "แบบฝึกหัด": แบบฝึกทุกชิ้นในช่วงเดียวกันรวมกันได้ส่วนที่เหลือของช่วงนั้น
 *  (สัดส่วนช่วง − คะแนนเต็มของรายการอื่นในช่วง) เช่น ก่อนกลางภาค 25 − สอบย่อย 20 = แบบฝึกรวม 5 → คืน { รหัสรายการ: คิดเป็น } */
function asMap_(s, items) {
  var m = {}, by = {}, F = function (it) { return num_(it['คะแนนเต็ม']) || 0; }, isEx = function (it) { return it['หมวด'] === 'แบบฝึกหัด'; };
  items.forEach(function (it) { if (it['รหัสรายวิชา'] === s['รหัสรายวิชา'] && it['ประกาศ'] !== 'ซ่อน') (by[it['ช่วง'] || ''] = by[it['ช่วง'] || ''] || []).push(it); });
  Object.keys(by).forEach(function (p) {
    var w = num_(s[p]), ex = by[p].filter(isEx), fo = 0, fe = 0;
    by[p].forEach(function (it) { if (isEx(it)) fe += F(it); else { var a = num_(it['คิดเป็น']), v = a != null && a > 0 ? a : F(it); fo += v; m[it['รหัสรายการ']] = v; } });   // "คิดเป็น" = หารเป็นคะแนนที่ตั้ง
    var budget = w != null ? w - fo : null;
    ex.forEach(function (it) { m[it['รหัสรายการ']] = budget != null && budget > 0 && fe > 0 ? Math.round(F(it) * budget / fe * 1e4) / 1e4 : F(it); });
  });
  return m;
}

/* ---------- 📐 กลุ่มคะแนน (ตั้งในเมนูโครงสร้างคะแนน) ----------
 * รายวิชา "กลุ่มคะแนน" = JSON [{ id, name, period, score, how: sum|avg, count: done|all, miss: zero|skip, round, drop, auto }]
 * รายการที่ "กลุ่ม" = id ของกลุ่ม → ทุกชิ้นในกลุ่มรวมกันได้ score คะแนน (ไม่มีกลุ่ม = คะแนนดิบ หรือ "คิดเป็น" ถ้าตั้งไว้)
 * วิชาที่ยังไม่ตั้งกลุ่ม ใช้แบบเดิม (asMap_) */
function grpDefs_(s) { try { var g = JSON.parse(norm_(s['กลุ่มคะแนน']) || '[]'); return Array.isArray(g) ? g : []; } catch (e) { return []; } }
/** งานที่ "สั่งแล้ว": ประกาศคะแนนแล้ว (นักเรียน) · หรือเปิดรับงาน/มีกำหนดส่ง (ครู) */
function assigned_(it, stu) { return it['ประกาศ'] === 'เปิด' || (!stu && (it['รับส่งงาน'] === 'เปิด' || !!norm_(it['กำหนดส่ง']))); }
/** { รหัสรายการ: คิดเป็น } — rec(id) → { s: คะแนน, st: สถานะ } ของนักเรียน 1 คน (ไม่ใส่ = ค่ามาตรฐาน) · stu = มุมมองนักเรียน */
function scoreW_(s, items, rec, stu) {
  var G = grpDefs_(s); if (!G.length) return asMap_(s, items);
  var m = {}, gid = {}, by = {};
  G.forEach(function (g) { gid[g.id] = g; by[g.id] = []; });
  items.forEach(function (it) {
    if (it['รหัสรายวิชา'] !== s['รหัสรายวิชา'] || it['ประกาศ'] === 'ซ่อน') return;
    var g = gid[norm_(it['กลุ่ม'])], f = num_(it['คะแนนเต็ม']) || 0, a = num_(it['คิดเป็น']);
    if (g) by[g.id].push(it); else m[it['รหัสรายการ']] = a != null && a > 0 ? a : f;
  });
  G.forEach(function (g) {
    var sc = num_(g.score) || 0, L = [];
    by[g.id].forEach(function (it) {
      var id = it['รหัสรายการ'], f = num_(it['คะแนนเต็ม']) || 0; m[id] = 0;
      if (!(f > 0) || (g.count !== 'all' && !assigned_(it, stu))) return;
      var x = rec ? rec(id) : null, st = x ? norm_(x.st) : '', v = x ? num_(x.s) : null;
      if (st === 'ยกเว้น') return;
      if (rec && v == null) { if (g.miss === 'skip') return; v = 0; }
      L.push({ id: id, f: f, p: v == null ? 1 : v / f });
    });
    var k = Math.floor(num_(g.drop) || 0);
    if (rec && k > 0 && L.length > k) L = L.slice().sort(function (a, b) { return a.p - b.p; }).slice(k);
    var F = L.reduce(function (a, x) { return a + x.f; }, 0);
    L.forEach(function (x) { m[x.id] = Math.round((g.how === 'avg' ? sc / L.length : (F ? sc * x.f / F : 0)) * 1e4) / 1e4; });
  });
  return m;
}

function num_(x) { x = norm_(x); if (x === '') return null; var n = Number(x.replace(/,/g, '')); return isNaN(n) ? null : n; }
function list_(x) { x = norm_(x); return x === '' ? [] : x.split(',').map(function (s) { return num_(s); }); }
function parts_(x) {
  return norm_(x) === '' ? [] : norm_(x).split('|').map(function (p) {
    var m = p.split(':'); return { name: norm_(m[0]), max: num_(m[1]) || 0, ind: norm_(m[2]) };
  });
}
function termKey_(t) { var m = String(t).match(/(\d)\s*\/\s*(\d{4})/); return m ? (+m[2]) * 10 + (+m[1]) : 0; }

/* ================= หน้าเว็บ ================= */

function pageTemplate_(name) {
  var t = HtmlService.createTemplateFromFile(name);
  t.url = ScriptApp.getService().getUrl() || '';
  try { t.logo = HtmlService.createHtmlOutputFromFile('Logo').getContent().trim(); } catch (e) { t.logo = ''; }
  try { t.dev = HtmlService.createHtmlOutputFromFile('Developer').getContent().trim(); } catch (e) { t.dev = ''; }
  try { t.info = JSON.stringify(getInfo()).replace(/</g, '\\u003c'); } catch (e) { t.info = 'null'; }
  return t;
}

/** หน้าเว็บทั้งหน้า (ให้หน้า GitHub Pages โหลดไปแสดง — แก้โค้ดที่ Apps Script ที่เดียว) */
function getPage(name) {
  if (name !== 'Index' && name !== 'Admin') throw new Error('ไม่มีหน้านี้');
  return pageTemplate_(name).evaluate().getContent();
}

function doGet(e) {
  var admin = !!(e && e.parameter && e.parameter.page === 'admin');
  var t = pageTemplate_(admin ? 'Admin' : 'Index');
  return t.evaluate()
    .setTitle(admin ? "Sir'Earth Class · ครู" : "Sir'Earth Class")
    .setFaviconUrl('https://spk1234-aff.github.io/spk-gradebook/icon-96.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ================= API สำหรับหน้าเว็บบน GitHub Pages (spk1234-aff.github.io/spk-gradebook) ================= */
function doPost(e) {
  var API = {
    getInfo: getInfo, getPage: getPage, login: login, submitWork: submitWork,
    adminLogin: adminLogin, adminResume: adminResume, adminChangePassword: adminChangePassword,
    adminSessions: adminSessions, adminSaveAttendance: adminSaveAttendance, adminDeleteSession: adminDeleteSession,
    adminMoveSession: adminMoveSession, adminDeleted: adminDeleted, adminRestoreSession: adminRestoreSession,
    adminScores: adminScores, adminSaveScores: adminSaveScores, adminSaveItem: adminSaveItem, adminDeleteItem: adminDeleteItem,
    adminSetSubmit: adminSetSubmit, adminSummary: adminSummary, adminSyncSpk: adminSyncSpk, adminSpkAdvisors: adminSpkAdvisors,
    adminUploadSheet: adminUploadSheet, adminLinkSheets: adminLinkSheets, adminSetExamFile: adminSetExamFile,
    adminSaveOmr: adminSaveOmr, adminSaveGraded: adminSaveGraded,
    adminAiInfo: adminAiInfo, adminSetAiKey: adminSetAiKey, adminSetAiConf: adminSetAiConf, adminAiGrade: adminAiGrade,
    adminQueue: adminQueue, adminQueueList: adminQueueList, adminTodo: adminTodo, adminFileB64: adminFileB64, adminAiDraft: adminAiDraft
  };
  API.adminMedia = adminMedia; API.adminMediaSave = adminMediaSave; API.adminMediaDel = adminMediaDel; API.adminMediaUpload = adminMediaUpload; API.adminMediaScan = adminMediaScan; API.adminMediaShare = adminMediaShare; API.adminMediaPdf = adminMediaPdf; API.adminMediaAuto = adminMediaAuto; API.adminMediaFolder = adminMediaFolder; API.adminMediaOrganize = adminMediaOrganize; API.adminMediaTrash = adminMediaTrash; API.adminMediaMigrate = adminMediaMigrate; API.adminMediaApply = adminMediaApply;
  API.adminItemSave = adminItemSave; API.adminStructSave = adminStructSave; API.adminStructCopy = adminStructCopy;
  API.adminSyncSheet = adminSyncSheet; API.getCore = getCore; API.adminDeleteSubmission = adminDeleteSubmission; API.adminSetPrints = adminSetPrints; API.adminPp5Get = adminPp5Get; API.adminPp5Save = adminPp5Save; API.adminPp5Tpl = adminPp5Tpl; API.adminPp5SetTpl = adminPp5SetTpl; API.adminSyncAccounts = adminSyncAccounts; API.adminBackupSheet = adminBackupSheet; API.adminRoster = adminRoster; API.adminRosterSave = adminRosterSave; API.adminRosterRemove = adminRosterRemove; API.adminPinReset = adminPinReset; API.adminSubjectSave = adminSubjectSave; API.adminTermCreate = adminTermCreate;
  var out;
  try {
    var q = JSON.parse(e.postData.contents), fn = API[q.fn], args = q.args || [];
    if (q.be === 'fs') BACKEND_ = 'fs';   // หน้าเว็บที่ใช้ Firebase
    if (!fn) throw new Error('ไม่รู้จักคำสั่ง ' + q.fn);
    if (isFs_()) {   // โหลดเฉพาะเอกสารของรายการที่เกี่ยวข้อง (ประหยัดการอ่าน)
      var per = { submitWork: 1, adminDeleteSubmission: 1, adminUploadSheet: 1, adminLinkSheets: 1, adminSetExamFile: 1, adminSetAiConf: 1, adminAiGrade: 1 };
      if (per[q.fn] && args[1]) FS_SCOPE_ = { 'รายการคะแนน': [String(args[1])], 'ส่งงาน': [String(args[1])], 'คะแนน': [String(args[1])] };
    }
    out = { ok: true, r: fn.apply(null, args) };
    if (isFs_()) { fsFlush_(); if (FS_OUT_.length) out.w = FS_OUT_; }
  } catch (err) { out = { ok: false, e: String((err && err.message) || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function getInfo() { var c = config_(); return { title: c.title, org: c.org, open: c.open, contact: c.contact }; }

/** เข้าสู่ระบบ + ดึงข้อมูลทั้งหมดของนักเรียน */
function login(rawId, rawPin) {
  var id = String(rawId || '').replace(/\s/g, ''), pin = String(rawPin || '').replace(/\s/g, '');
  if (!/^\d{4,6}$/.test(id)) return { ok: false, msg: 'กรุณากรอกเลขประจำตัวนักเรียนเป็นตัวเลข' };
  var cfg = config_();
  if (!cfg.open) return { ok: false, msg: 'ระบบปิดชั่วคราว' };

  var cache = CacheService.getScriptCache(), failKey = 'fail_' + id;
  var fails = +(cache.get(failKey) || 0);
  if (fails >= 5) return { ok: false, msg: 'กรอก PIN ผิดหลายครั้ง กรุณารอ 10 นาทีแล้วลองใหม่' };

  var stu = table_(SH.stu, true), mine = [], truePin = '';
  stu.rows.forEach(function (r) {
    if (stu.get(r, 'เลขประจำตัว') !== id) return;
    mine.push({ term: stu.get(r, 'ภาคเรียน'), room: stu.get(r, 'ห้อง'), no: stu.get(r, 'เลขที่'), name: stu.get(r, 'ชื่อ – สกุล') });
    truePin = truePin || stu.get(r, 'PIN');
  });
  if (!mine.length) return { ok: false, msg: 'ไม่พบเลขประจำตัว ' + id + ' ในระบบ' };
  if (!truePin) return { ok: false, msg: 'ยังไม่มี PIN สำหรับเลขประจำตัวนี้ กรุณาติดต่อครู' };
  if (pin !== truePin) {
    cache.put(failKey, String(fails + 1), 600);
    return { ok: false, msg: 'PIN ไม่ถูกต้อง' };
  }
  cache.remove(failKey);
  var tok = Utilities.getUuid(); cache.put('stu_' + tok, id, 21600);   // ใช้ยืนยันตัวตนตอนส่งงาน (6 ชม.)
  return { ok: true, tok: tok, data: isFs_() ? fsViewOf_(id, mine) : studentData_(id, mine) };
}

function studentData_(id, mine) {
  var sub = table_(SH.sub, true).objs(), items = table_(SH.item, true).objs(), sc = table_(SH.sc, true);
  var myScores = {};
  sc.rows.forEach(function (r) { if (sc.get(r, 'เลขประจำตัว') === id) myScores[sc.get(r, 'รหัสรายการ')] = r; });
  var attRows = []; try { attRows = table_(ATT_SH, true).objs(); } catch (e) {}
  var subm = {}; submRows_(true).forEach(function (o) { if (o['เลขประจำตัว'] === id) subm[o['รหัสรายการ']] = o; });
  var medRows = mediaRows_();
  var allStu = null, mates = function (term, room) {   // เพื่อนร่วมห้อง (ใช้เลือกสมาชิกงานกลุ่ม)
    if (!allStu) allStu = table_(SH.stu, true).objs();
    return allStu.filter(function (o) { return o['ภาคเรียน'] === term && o['ห้อง'] === room && o['เลขประจำตัว'] !== id; })
      .map(function (o) { return { id: o['เลขประจำตัว'], no: +o['เลขที่'] || 0, name: o['ชื่อ – สกุล'] }; })
      .sort(function (a, b) { return a.no - b.no; });
  }, nameOf = {};

  mine.sort(function (a, b) { return termKey_(b.term) - termKey_(a.term); });
  var terms = mine.map(function (m) {
    var subjects = sub.filter(function (s) {
      if (s['ภาคเรียน'] !== m.term || s['สถานะ'] === 'ปิด') return false;
      var rooms = (s['ห้องที่สอน'] || '').split(',').map(norm_);
      return rooms.indexOf(m.room) >= 0;
    }).map(function (s) {
      var weights = {}; PERIODS.forEach(function (p) { weights[p] = num_(s[p]) || 0; });
      var its = [], sess = attRows.filter(function (o) { return o['รหัสรายวิชา'] === s['รหัสรายวิชา'] && o['ห้อง'] === m.room && srcOf_(o) !== 'ลบ'; }).map(toSession_)
        .sort(function (a, b) { return a.date === b.date ? a.p - b.p : (a.date < b.date ? -1 : 1); });
      var G = {}; grpDefs_(s).forEach(function (g) { G[g.id] = g; });
      var AS = scoreW_(s, items, function (iid) { var r = myScores[iid]; return r ? { s: sc.get(r, 'คะแนน'), st: sc.get(r, 'สถานะ') } : null; }, true);
      items.forEach(function (it, idx) {
        if (it['รหัสรายวิชา'] !== s['รหัสรายวิชา'] || it['ประกาศ'] === 'ซ่อน') return;
        var o = itemFor_(it, myScores[it['รหัสรายการ']], sc, sess, id);
        if (AS[it['รหัสรายการ']] != null) o.as = AS[it['รหัสรายการ']];
        var gg = G[norm_(it['กลุ่ม'])]; if (gg) { o.grp = gg.name; o.gscore = num_(gg.score) || 0; }
        if (it['รับส่งงาน'] === 'เปิด') {
          if (it['กำหนดส่ง']) o.due = it['กำหนดส่ง'];
          if (+it['หน้าที่ต้องส่ง'] > 0) o.pages = +it['หน้าที่ต้องส่ง'];
          if (duePassed_(it)) o.closed = true; else o.submit = true;
          if (it['งานกลุ่ม'] === 'กลุ่ม') { o.group = true; if (o.submit) o.mates = mates(m.term, m.room); }
        }
        var sb = subm[it['รหัสรายการ']];
        if (sb) {
          o.sent = { at: sb['ส่งเมื่อ'], n: +sb['จำนวนหน้า'] || 1 };
          var gm = norm_(sb['สมาชิกกลุ่ม']).split(/[\s,]+/).filter(String);
          if (gm.length > 1) {
            if (!nameOf.k) { nameOf.k = 1; (allStu || (allStu = table_(SH.stu, true).objs())).forEach(function (s2) { nameOf[s2['ภาคเรียน'] + '|' + s2['เลขประจำตัว']] = s2['เลขที่'] + '. ' + s2['ชื่อ – สกุล']; }); }
            o.sent.members = gm.map(function (g) { return nameOf[m.term + '|' + g] || g; });
            o.sent.by = sb['ส่งโดย'] === id ? 'คุณ' : (nameOf[m.term + '|' + sb['ส่งโดย']] || '');
          }
        }
        o.order = (it['หัวข้อ'] ? 0 : PERIODS.indexOf(it['ช่วง']) * 100000) + idx; its.push(o);
      });
      its.sort(function (a, b) { return a.order - b.order; });
      var media = medRows.filter(function (o) {   // 📚 สื่อที่ครูเปิดให้ห้องนี้
        var v = norm_(o['ห้อง']); return o['รหัสวิชา'] === s['รหัสวิชา'] && !/^[FPV]:/.test(o['รหัสสื่อ']) && v && (v === '*' || v.split(',').map(norm_).indexOf(m.room) >= 0);
      }).sort(function (a, b) { return (a['หัวข้อ'] || '').localeCompare(b['หัวข้อ'] || '', 'th') || (+a['ลำดับ'] || 0) - (+b['ลำดับ'] || 0) || (a['ชื่อ'] || '').localeCompare(b['ชื่อ'] || '', 'th', { numeric: true }); })
        .map(function (o) { return { n: o['ชื่อ'], t: o['หัวข้อ'] || '', k: o['ชนิด'] || 'file', f: o['ไฟล์'] || '', u: o['ลิงก์'] || '', d: o['ดาวน์โหลด'] === 'ได้' }; });
      return { id: s['รหัสรายวิชา'], code: s['รหัสวิชา'], name: s['ชื่อวิชา'], teacher: s['ครูผู้สอน'], weights: weights, items: its, media: media };
    });
    var lib = medRows.filter(function (o) {   // 📚 คลังสื่อของครู (ไม่ผูกรายวิชา) ที่เปิดให้ห้องนี้
      var v = norm_(o['ห้อง']); return o['รหัสวิชา'] === 'คลัง' && !/^[FPV]:/.test(o['รหัสสื่อ']) && v && (v === '*' || v.split(',').map(norm_).indexOf(m.room) >= 0);
    }).sort(function (a, b) { return (a['หัวข้อ'] || '').localeCompare(b['หัวข้อ'] || '', 'th', { numeric: true }) || (+a['ลำดับ'] || 0) - (+b['ลำดับ'] || 0) || (a['ชื่อ'] || '').localeCompare(b['ชื่อ'] || '', 'th', { numeric: true }); })
      .map(function (o) { return { n: o['ชื่อ'], t: o['หัวข้อ'] || '', k: o['ชนิด'] || 'file', f: o['ไฟล์'] || '', u: o['ลิงก์'] || '', d: o['ดาวน์โหลด'] === 'ได้', y: o['ประเภท'] || 'สื่อ' }; });
    return { term: m.term, room: m.room, no: m.no, subjects: subjects, media: lib };
  });
  return { id: id, name: mine[0].name, terms: terms, periods: PERIODS };
}

function itemFor_(it, r, sc, sess, sid) {
  var o = {
    id: it['รหัสรายการ'], name: it['ชื่อรายการ'], cat: it['หมวด'], period: it['ช่วง'], topic: it['หัวข้อ'] || '', date: it['วันที่'],
    full: num_(it['คะแนนเต็ม']) || 0, as: num_(it['คะแนนเต็ม']) || 0, unit: it['หน่วย'],
    published: it['ประกาศ'] !== 'ปิด'
  };
  if (o.as === null) o.as = o.full;
  if (it['ไฟล์ข้อสอบ']) o.exam = { label: 'ข้อสอบ/เฉลย', preview: 'https://drive.google.com/file/d/' + it['ไฟล์ข้อสอบ'] + '/preview', view: 'https://drive.google.com/file/d/' + it['ไฟล์ข้อสอบ'] + '/view' };
  if (!o.published) return o;
  if (r) {
    o.got = num_(sc.get(r, 'คะแนน'));
    o.status = sc.get(r, 'สถานะ');
    o.note = sc.get(r, 'หมายเหตุ');
    var qmax = list_(it['คะแนนเต็มรายข้อ']), qgot = list_(sc.get(r, 'รายข้อ'));
    if (qmax.length) o.qs = qmax.map(function (m, i) { return { max: m, got: qgot[i] || 0 }; });
    var pdef = parts_(it['ส่วนย่อย']), pgot = list_(sc.get(r, 'รายส่วน'));
    if (pdef.length) o.parts = pdef.map(function (p, i) { return { name: p.name, max: p.max, got: pgot[i] || 0 }; });
    if (o.parts && o.got !== null) {
      var sum = o.parts.reduce(function (s, p) { return s + p.got; }, 0);
      if (o.got - sum > 1e-9) o.bonus = Math.round((o.got - sum) * 100) / 100;
    }
    var files = [];
    [['ไฟล์ 1', 'ชื่อไฟล์ 1', 'กระดาษคำตอบ'], ['ไฟล์ 2', 'ชื่อไฟล์ 2', 'ไฟล์ที่ 2']].forEach(function (f) {
      var fid = sc.get(r, f[0]);
      if (fid) files.push({ label: it[f[1]] || f[2], preview: 'https://drive.google.com/file/d/' + fid + '/preview',
                            view: 'https://drive.google.com/file/d/' + fid + '/view' });
    });
    if (files.length) o.files = files;
  } else {
    o.got = null;
  }
  if (it['หมวด'] === 'เข้าเรียน' && sess && sess.length) {
    var a = attSummary_(sess, sid);
    o.att = { tot: a.tot, miss: a.miss, late: a.late, leave: a.leave, pct: a.pct, list: sess.map(function (s) {
      return { d: s.date, p: s.p, n: s.n, s: statusOf_(s, sid) }; }).filter(function (x) { return x.s !== 'มา'; }) };
  }
  return o;
}

/* ================= เมนูครู ================= */

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Sir'Earth Class")
    .addItem('นำเข้าข้อมูล (ไฟล์ นำเข้า_….xlsx ใน Drive)', 'importData')
    .addItem('เชื่อมไฟล์ PDF ทุกรายการ', 'linkAllFiles')
    .addSeparator()
    .addItem('สร้าง PIN ให้นักเรียนที่ยังไม่มี', 'generatePins')
    .addItem('ทำใบแจ้ง PIN (เลือกห้อง)', 'makePinSlips')
    .addSeparator()
    .addItem('ตรวจสอบข้อมูล', 'checkData')
    .addSeparator()
    .addItem('ตั้งรหัสผ่านหน้าแอดมิน', 'setAdminPassword')
    .addItem('เชื่อม SPK Pro (ตั้งบัญชีดึงเวลาเรียน)', 'setupSmart')
    .addItem('ดึงจาก SPK Pro อัตโนมัติทุกวัน 18:00 (เปิด/ปิด)', 'toggleSmartAuto')
    .addToUi();
}

/* ---------- เขียนตารางแบบ upsert (เร็ว: อ่าน-เขียนครั้งเดียว) ---------- */

function sheetUpsert_(name, incoming, keepIfBlank) {
  var t = sheetTable_(name), keys = KEYS[name], idx = {}, W = t.headers.length;
  var key = function (getter) { return keys.map(getter).join('|'); };
  t.rows.forEach(function (r, i) { idx[key(function (k) { return norm_(r[t.H[k]]); })] = i; });
  var dirty = {}, add = [], added = 0, updated = 0;
  incoming.forEach(function (o) {
    var k = key(function (h) { return norm_(o[h]); });
    if (!k.replace(/\|/g, '')) return;
    var i = idx[k], r;
    if (i === undefined) { r = t.headers.map(function () { return ''; }); add.push(r); idx[k] = t.rows.length + add.length - 1; added++; }
    else if (i >= t.rows.length) { r = add[i - t.rows.length]; }
    else { r = dirty[i] || (dirty[i] = t.rows[i].slice()); updated++; }
    while (r.length < W) r.push('');
    t.headers.forEach(function (h, c) {
      if (!h || o[h] === undefined) return;
      if (keepIfBlank && keepIfBlank.indexOf(h) >= 0 && norm_(o[h]) === '' && norm_(r[c]) !== '') return;
      r[c] = o[h];
    });
  });
  // เขียนเฉพาะแถวที่เปลี่ยน (รวมช่วงที่อยู่ใกล้กันเป็นก้อนเดียว) + ต่อท้ายแถวใหม่ทีเดียว
  var ix = Object.keys(dirty).map(Number).sort(function (a, b) { return a - b; }), runs = [];
  ix.forEach(function (i) { var last = runs[runs.length - 1]; if (last && i - last[1] <= 30) last[1] = i; else runs.push([i, i]); });
  runs.forEach(function (g) {
    var block = [];
    for (var i = g[0]; i <= g[1]; i++) { var r = dirty[i] || t.rows[i].slice(); while (r.length < W) r.push(''); block.push(r.slice(0, W)); }
    t.sh.getRange(g[0] + 2, 1, block.length, W).setNumberFormat('@').setValues(block);
  });
  if (add.length) t.sh.getRange(t.rows.length + 2, 1, add.length, W).setNumberFormat('@').setValues(add.map(function (r) { return r.slice(0, W); }));
  forget_(name);
  return { added: added, updated: updated };
}

/* ---------- นำเข้า ---------- */

function importData() {
  var ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActive(), cfg = config_();
  if (!cfg.folder) { ui.alert('กรุณาใส่ลิงก์โฟลเดอร์หลักที่ชีต "ตั้งค่า" ช่อง B5 ก่อน'); return; }
  if (typeof Drive === 'undefined') { ui.alert('ยังไม่ได้เปิดบริการ Drive API\nใน Apps Script กด บริการ (+) → Drive API → เพิ่ม'); return; }
  var root = DriveApp.getFolderById(folderId_(cfg.folder));
  var log = ss.getSheetByName(SH.log) || ss.insertSheet(SH.log);
  if (log.getLastRow() === 0) log.appendRow(['File ID', 'ชื่อไฟล์', 'แก้ไขล่าสุด', 'นำเข้าเมื่อ', 'ผล']);
  var done = {};
  log.getDataRange().getValues().slice(1).forEach(function (r) { done[r[0] + '|' + r[2]] = true; });

  var out = [], touchedItems = {};
  walk_(root, function (file, parent) {
    if (!/^นำเข้า_.*\.xlsx$/i.test(file.getName())) return;
    var stamp = file.getLastUpdated().toISOString();
    if (done[file.getId() + '|' + stamp]) return;
    var msg;
    try { msg = importFile_(file, parent, touchedItems); }
    catch (err) { msg = 'ผิดพลาด: ' + err.message; }
    log.appendRow([file.getId(), file.getName(), stamp, new Date(), msg]);
    out.push('• ' + file.getName() + '\n   ' + msg);
  });
  var ids = Object.keys(touchedItems);
  if (ids.length) out.push('\nเชื่อมไฟล์ PDF:\n' + linkItems_(ids, cfg).join('\n'));
  clearCache_();
  ui.alert('ผลการนำเข้า', out.length ? out.join('\n') : 'ไม่พบไฟล์นำเข้าใหม่ (ไฟล์ชื่อ นำเข้า_….xlsx ในโฟลเดอร์หลัก)', ui.ButtonSet.OK);
}

function importFile_(file, parent, touchedItems) {
  var tmpId;
  try { tmpId = Drive.Files.create({ name: '_tmp_import', mimeType: MimeType.GOOGLE_SHEETS }, file.getBlob()).id; }
  catch (e) { tmpId = Drive.Files.insert({ title: '_tmp_import', mimeType: MimeType.GOOGLE_SHEETS }, file.getBlob(), { convert: true }).id; }
  try {
    var src = SpreadsheetApp.openById(tmpId), parts = [];
    [SH.stu, SH.sub, SH.item, SH.sc].forEach(function (name) {
      var s = src.getSheetByName(name);
      if (!s || s.getLastRow() < 2) return;
      var v = s.getDataRange().getDisplayValues(), h = v[0].map(norm_);
      var objs = v.slice(1).filter(function (r) { return r.some(function (x) { return norm_(x) !== ''; }); })
        .map(function (r) { var o = {}; h.forEach(function (k, i) { if (k) o[k] = norm_(r[i]); }); return o; });
      if (name === SH.item) objs.forEach(function (o) {
        if (!o['โฟลเดอร์ PDF']) o['โฟลเดอร์ PDF'] = parent.getId();
        touchedItems[o['รหัสรายการ']] = true;
      });
      if (name === SH.sc) objs.forEach(function (o) { touchedItems[o['รหัสรายการ']] = true; });
      var keep = name === SH.stu ? ['PIN'] : (name === SH.sc ? ['ไฟล์ 1', 'ไฟล์ 2'] : (name === SH.item ? ['โฟลเดอร์ PDF'] : null));
      var res = upsert_(name, objs, keep);
      parts.push(name + ' +' + res.added + ' / แก้ ' + res.updated);
    });
    if (!parts.length) throw new Error('ไม่พบชีตที่นำเข้าได้ (นักเรียน / รายวิชา / รายการคะแนน / คะแนน)');
    return parts.join(' · ');
  } finally { DriveApp.getFileById(tmpId).setTrashed(true); }
}

/* ---------- เชื่อมไฟล์ PDF ---------- */

function folderId_(txt) { var m = String(txt).match(/folders\/([\w-]+)/); return m ? m[1] : norm_(txt); }

function itemFolder_(it, cfg) {
  var f = it['โฟลเดอร์ PDF'];
  if (!f) return null;
  if (/folders\//.test(f) || /^[\w-]{25,}$/.test(f)) return DriveApp.getFolderById(folderId_(f));
  if (!cfg.folder) return null;                         // ชื่อโฟลเดอร์ย่อยภายในโฟลเดอร์หลัก
  var found = null;
  walkFolders_(DriveApp.getFolderById(folderId_(cfg.folder)), function (fd) { if (!found && fd.getName() === f) found = fd; });
  return found;
}

function slotOf_(fileName, parentName) {
  return (/part3/i.test(fileName) || /^3_/.test(parentName) || /ส่วนที่\s*3/.test(parentName)) ? 2 : 1;
}

function linkAllFiles() {
  var ids = table_(SH.item).objs().map(function (o) { return o['รหัสรายการ']; }).filter(String);
  SpreadsheetApp.getUi().alert('ผลการเชื่อมไฟล์ PDF', linkItems_(ids, config_()).join('\n'), SpreadsheetApp.getUi().ButtonSet.OK);
}

function linkItems_(itemIds, cfg) {
  var items = {}; table_(SH.item).objs().forEach(function (o) { items[o['รหัสรายการ']] = o; });
  var sc = table_(SH.sc), rows = sc.rows.map(function (r) { return r.slice(); }), H = sc.H, report = [];
  itemIds.forEach(function (iid) {
    var it = items[iid];
    if (!it) return;
    var need = it['ชื่อไฟล์ 1'] || it['ชื่อไฟล์ 2'];
    if (!need) return;                                   // รายการนี้ไม่มีไฟล์
    var folder;
    try { folder = itemFolder_(it, cfg); } catch (e) { folder = null; }
    if (!folder) { report.push(iid + ': หาโฟลเดอร์ PDF ไม่พบ'); return; }
    var share = shareFolder_(folder);                    // แชร์ทั้งโฟลเดอร์ครั้งเดียว ไฟล์ข้างในได้สิทธิ์ตาม
    var mine = {};
    rows.forEach(function (r, i) { if (norm_(r[H['รหัสรายการ']]) === iid) mine[norm_(r[H['เลขประจำตัว']])] = i; });
    var found = {};
    walk_(folder, function (file, parent) {
      if (!/\.pdf$/i.test(file.getName())) return;
      var toks = file.getName().match(/\d{4,6}/g) || [];
      for (var k = 0; k < toks.length; k++) if (mine[toks[k]] !== undefined) {
        found[toks[k]] = found[toks[k]] || {}; found[toks[k]][slotOf_(file.getName(), parent.getName())] = file; break;
      }
    });
    var two = !!it['ชื่อไฟล์ 2'], ok = 0, miss = [], err = 0;
    Object.keys(mine).forEach(function (sid) {
      var r = rows[mine[sid]], f = found[sid] || {};
      [[1, 'ไฟล์ 1'], [2, 'ไฟล์ 2']].forEach(function (p) {
        var file = f[p[0]];
        if (file && norm_(r[H[p[1]]]) !== file.getId()) {
          r[H[p[1]]] = file.getId();
        }
      });
      var st = norm_(r[H['สถานะ']]);
      if (norm_(r[H['ไฟล์ 1']]) && (!two || norm_(r[H['ไฟล์ 2']]))) ok++;
      else if (st !== 'ขาดสอบ' && st !== 'ไม่ส่ง') miss.push(sid);
    });
    report.push(iid + ': ไฟล์ครบ ' + ok + ' คน' + (miss.length ? ' · ขาด ' + miss.length + ' คน (' + miss.slice(0, 10).join(', ') + (miss.length > 10 ? ' …' : '') + ')' : '') + share);
    sc.sh.getRange(2, 1, rows.length, sc.headers.length).setNumberFormat('@').setValues(rows);   // บันทึกทีละรายการ
  });
  if (rows.length) sc.sh.getRange(2, 1, rows.length, sc.headers.length).setNumberFormat('@').setValues(rows);
  clearCache_();
  return report.length ? report : ['(ไม่มีรายการที่ต้องเชื่อมไฟล์)'];
}

function shareFolder_(folder) {
  try { folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); return ''; }
  catch (e1) {
    try { folder.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); return ' · แชร์ได้เฉพาะบัญชีโรงเรียน'; }
    catch (e2) { return ' · แชร์โฟลเดอร์ไม่สำเร็จ'; }
  }
}

/* ---------- PIN ---------- */

function generatePins() {
  var t = table_(SH.stu), c = t.H['PIN'], idc = t.H['เลขประจำตัว'], pins = {}, used = {}, made = 0;
  t.rows.forEach(function (r) { var p = norm_(r[c]); if (p) { pins[norm_(r[idc])] = p; used[p] = (used[p] || 0) + 1; } });
  var rows = t.rows.map(function (r) {
    var id = norm_(r[idc]);
    if (!id) return r;
    if (!pins[id]) { var p; do { p = ('000' + Math.floor(Math.random() * 10000)).slice(-4); } while (p === '0000' || p === '1234'); pins[id] = p; made++; }
    r = r.slice(); r[c] = pins[id]; return r;
  });
  if (rows.length) t.sh.getRange(2, 1, rows.length, t.headers.length).setNumberFormat('@').setValues(rows);
  clearCache_();
  SpreadsheetApp.getUi().alert('สร้าง PIN ใหม่ให้นักเรียน ' + made + ' คน');
}

function makePinSlips() {
  var ui = SpreadsheetApp.getUi();
  var res = ui.prompt('ทำใบแจ้ง PIN', 'พิมพ์ภาคเรียนและห้อง เช่น  1/2569 ม.5/2   (เว้นห้องว่าง = ทุกห้องในภาคเรียนนั้น)', ui.ButtonSet.OK_CANCEL);
  if (res.getSelectedButton() !== ui.Button.OK) return;
  var m = res.getResponseText().match(/(\d\s*\/\s*\d{4})\s*(ม\.\s*\d\s*\/\s*\d+)?/);
  if (!m) { ui.alert('รูปแบบไม่ถูกต้อง ตัวอย่าง: 1/2569 ม.5/2'); return; }
  var term = m[1].replace(/\s/g, ''), room = m[2] ? m[2].replace(/\s/g, '') : '';
  var t = table_(SH.stu), url = ScriptApp.getService().getUrl() || '(Deploy เว็บแอปก่อนเพื่อให้มีลิงก์)';
  var list = t.objs().filter(function (o) { return o['ภาคเรียน'] === term && (!room || o['ห้อง'] === room); });
  list.sort(function (a, b) { return a['ห้อง'] === b['ห้อง'] ? (+a['เลขที่']) - (+b['เลขที่']) : (a['ห้อง'] < b['ห้อง'] ? -1 : 1); });
  var ss = SpreadsheetApp.getActive(), name = 'ใบแจ้ง PIN', sh = ss.getSheetByName(name);
  if (sh) sh.clear(); else sh = ss.insertSheet(name);
  var out = [['ใบแจ้งรหัสเข้าดูคะแนน  ' + config_().title, '', '', '', ''], ['เข้าที่: ' + url, '', '', '', ''], ['', '', '', '', ''],
             ['ห้อง', 'เลขที่', 'ชื่อ – สกุล', 'เลขประจำตัว', 'PIN']];
  list.forEach(function (o) { out.push([o['ห้อง'], o['เลขที่'], o['ชื่อ – สกุล'], o['เลขประจำตัว'], o['PIN'] || '(ยังไม่มี)']); });
  out.push(['', '', '', '', '']); out.push(["พัฒนาระบบโดย นายศาสตราวุฒิ อาชนะชัย · Sir'Earth Class", '', '', '', '']);
  sh.getRange(1, 1, out.length, 5).setNumberFormat('@').setValues(out);
  sh.getRange(4, 1, 1, 5).setFontWeight('bold').setBackground('#d9ead3');
  sh.getRange(1, 1).setFontWeight('bold').setFontSize(14);
  sh.setColumnWidth(3, 260);
  ss.setActiveSheet(sh);
  ui.alert('สร้างชีต "ใบแจ้ง PIN" ' + list.length + ' คนแล้ว สั่งพิมพ์ได้จาก ไฟล์ → พิมพ์ (ตัดแจกทีละคน)');
}

/* ---------- ตรวจสอบ ---------- */

function checkData() {
  var out = [], stu = table_(SH.stu).objs(), sub = table_(SH.sub).objs(), items = table_(SH.item).objs(), sc = table_(SH.sc).objs();
  var subIds = {}, itemMap = {}, roster = {}, seen;
  sub.forEach(function (s) { subIds[s['รหัสรายวิชา']] = s; });
  stu.forEach(function (s) { roster[s['ภาคเรียน'] + '|' + s['เลขประจำตัว']] = s; });

  seen = {}; stu.forEach(function (s, i) {
    var k = s['ภาคเรียน'] + '|' + s['เลขประจำตัว'];
    if (seen[k]) out.push('นักเรียน แถว ' + (i + 2) + ': ซ้ำ ' + k); seen[k] = 1;
    if (!/^\d{4,6}$/.test(s['เลขประจำตัว'])) out.push('นักเรียน แถว ' + (i + 2) + ': เลขประจำตัวไม่ถูกต้อง');
  });
  var noPin = {}; stu.forEach(function (s) { if (!s['PIN']) noPin[s['เลขประจำตัว']] = 1; });
  if (Object.keys(noPin).length) out.push('นักเรียนที่ยังไม่มี PIN ' + Object.keys(noPin).length + ' คน (ใช้เมนู สร้าง PIN)');

  items.forEach(function (it, i) {
    itemMap[it['รหัสรายการ']] = it;
    if (!subIds[it['รหัสรายวิชา']]) out.push('รายการ ' + it['รหัสรายการ'] + ': ไม่พบรหัสรายวิชา ' + it['รหัสรายวิชา']);
    if (PERIODS.indexOf(it['ช่วง']) < 0) out.push('รายการ ' + it['รหัสรายการ'] + ': ช่วงต้องเป็น ' + PERIODS.join(' / '));
  });
  sub.forEach(function (s) {
    var AS = scoreW_(s, items);
    PERIODS.forEach(function (p) {
      var sum = items.filter(function (it) { return it['รหัสรายวิชา'] === s['รหัสรายวิชา'] && it['ช่วง'] === p && it['ประกาศ'] !== 'ซ่อน'; })
        .reduce(function (a, it) { return a + (AS[it['รหัสรายการ']] || 0); }, 0);
      var w = num_(s[p]) || 0;
      if (sum > w + 1e-9) out.push(s['รหัสรายวิชา'] + ' ' + p + ': รายการรวมคิดเป็น ' + sum + ' เกินสัดส่วน ' + w);
    });
  });
  seen = {}; var over = 0, orphan = 0;
  sc.forEach(function (r, i) {
    var k = r['รหัสรายการ'] + '|' + r['เลขประจำตัว'];
    if (seen[k]) out.push('คะแนน แถว ' + (i + 2) + ': ซ้ำ ' + k); seen[k] = 1;
    var it = itemMap[r['รหัสรายการ']];
    if (!it) { out.push('คะแนน แถว ' + (i + 2) + ': ไม่พบรหัสรายการ ' + r['รหัสรายการ']); return; }
    var s = subIds[it['รหัสรายวิชา']];
    if (s && !roster[s['ภาคเรียน'] + '|' + r['เลขประจำตัว']]) orphan++;
    var g = num_(r['คะแนน']), f = num_(it['คะแนนเต็ม']) || 0;
    if (g !== null && g > f && !parts_(it['ส่วนย่อย']).length) over++;
  });
  if (over) out.push('คะแนนเกินคะแนนเต็ม ' + over + ' แถว (ถ้าเป็นโบนัสไม่เป็นไร)');
  if (orphan) out.push('มีคะแนนของนักเรียนที่ไม่อยู่ในรายชื่อภาคเรียนนั้น ' + orphan + ' แถว');
  SpreadsheetApp.getUi().alert('ผลการตรวจสอบข้อมูล',
    'นักเรียน ' + stu.length + ' แถว · รายวิชา ' + sub.length + ' · รายการ ' + items.length + ' · คะแนน ' + sc.length + ' แถว\n\n' +
    (out.length ? out.slice(0, 40).join('\n') : 'ไม่พบปัญหา ✓'), SpreadsheetApp.getUi().ButtonSet.OK);
}

/* ---------- Drive helpers ---------- */

function walk_(folder, fn) {
  var files = folder.getFiles(); while (files.hasNext()) fn(files.next(), folder);
  var subs = folder.getFolders(); while (subs.hasNext()) walk_(subs.next(), fn);
}
function walkFolders_(folder, fn) {
  var subs = folder.getFolders(); while (subs.hasNext()) { var f = subs.next(); fn(f); walkFolders_(f, fn); }
}

/**
 * หน้าแอดมิน (สำหรับครู): เช็กชื่อรายคาบ + ลงคะแนนรายการ
 * เข้าที่  <ลิงก์เว็บ>?page=admin   (ตั้งรหัสผ่านที่เมนู Sir'Earth Class → ตั้งรหัสผ่านหน้าแอดมิน)
 *
 * ชีต "เช็กชื่อ" (ระบบสร้างเอง): 1 แถว = 1 คาบของ 1 ห้อง
 *   รหัสรายวิชา | ห้อง | วันที่ (yyyy-mm-dd) | คาบที่ | จำนวนคาบ | ขาด | สาย | ลา | บันทึกเมื่อ
 *   (ขาด/สาย/ลา = เลขประจำตัวคั่นด้วยช่องว่าง · คนที่ไม่อยู่ในช่องไหนเลย = มาเรียน)
 * คะแนนเวลาเรียน = คะแนนเต็มของรายการหมวด "เข้าเรียน" × (คาบที่ได้ ÷ คาบทั้งหมด)
 */

var ATT_SH = 'เช็กชื่อ';
var ATT_HEAD = ['รหัสรายวิชา', 'ห้อง', 'วันที่', 'คาบที่', 'จำนวนคาบ', 'ขาด', 'สาย', 'ลา', 'บันทึกเมื่อ', 'ที่มา'];   // ที่มา: SPK / ครู / ลบ
var ATT_W = { 'มา': 1, 'ลา': 0.5, 'สาย': 0, 'ขาด': 0 };   // น้ำหนักคะแนนต่อคาบ: ลา 2 ครั้ง = ขาด 1 ครั้ง, สาย = ขาด

/* ---------- รหัสผ่าน ---------- */

function hash_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'spk-gradebook:' + s, Utilities.Charset.UTF_8));
}

function setAdminPassword() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('ตั้งรหัสผ่านหน้าแอดมิน', 'พิมพ์รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var p = r.getResponseText().trim();
  if (p.length < 6) { ui.alert('รหัสผ่านต้องยาวอย่างน้อย 6 ตัวอักษร'); return; }
  PropertiesService.getScriptProperties().setProperty('ADMIN_HASH', hash_(p));
  ui.alert('ตั้งรหัสผ่านแล้ว\nเข้าหน้าแอดมินได้ที่:\n' + (ScriptApp.getService().getUrl() || '(ลิงก์เว็บ)') + '?page=admin');
}

function adminLogin(pass) {
  var c = CacheService.getScriptCache(), fails = +(c.get('adm_fail') || 0);
  if (fails >= 8) return { ok: false, msg: 'ใส่รหัสผ่านผิดหลายครั้ง กรุณารอ 10 นาที' };
  var h = PropertiesService.getScriptProperties().getProperty('ADMIN_HASH');
  if (!h) return { ok: false, msg: 'ยังไม่ได้ตั้งรหัสผ่าน — ตั้งที่ Google Sheet เมนู Sir\'Earth Class → ตั้งรหัสผ่านหน้าแอดมิน' };
  if (hash_(String(pass || '')) !== h) { c.put('adm_fail', String(fails + 1), 600); return { ok: false, msg: 'รหัสผ่านไม่ถูกต้อง' }; }
  c.remove('adm_fail');
  var tok = Utilities.getUuid();
  c.put('adm_' + tok, '1', 21600);
  return { ok: true, token: tok, data: adminData_() };
}

function adminResume(tok) { auth_(tok); return { ok: true, data: adminData_() }; }

function adminChangePassword(tok, p) {
  auth_(tok); p = String(p || '').trim();
  if (p.length < 6) throw new Error('รหัสผ่านต้องยาวอย่างน้อย 6 ตัวอักษร');
  PropertiesService.getScriptProperties().setProperty('ADMIN_HASH', hash_(p));
  return { ok: true };
}

function auth_(tok) {
  if (BK_() === 'fsc') { MEMO_ = {}; return; }
  if (isFs_()) { fbTeacher_(tok); MEMO_ = {}; return; }
  if (!tok || !CacheService.getScriptCache().get('adm_' + tok)) throw new Error('SESSION: หมดเวลาเข้าสู่ระบบ กรุณาเข้าใหม่');
  MEMO_ = {};
}

/* ---------- ข้อมูลตั้งต้น ---------- */

function adminData_() {
  var stu = table_(SH.stu).objs(), items = table_(SH.item).objs();
  var subs = table_(SH.sub).objs().filter(function (s) { return s['รหัสรายวิชา'] && s['สถานะ'] !== 'ปิด'; });
  subs.sort(function (a, b) { return termKey_(b['ภาคเรียน']) - termKey_(a['ภาคเรียน']); });
  return subs.map(function (s) {
    var rooms = (s['ห้องที่สอน'] || '').split(',').map(norm_).filter(String), by = {};
    rooms.forEach(function (r) { by[r] = []; });
    stu.forEach(function (o) {
      if (o['ภาคเรียน'] === s['ภาคเรียน'] && by[o['ห้อง']]) by[o['ห้อง']].push({ id: o['เลขประจำตัว'], no: +o['เลขที่'] || 0, name: o['ชื่อ – สกุล'] });
    });
    rooms.forEach(function (r) { by[r].sort(function (a, b) { return a.no - b.no; }); });
    var AS = scoreW_(s, items), W = {}, TT = {}; PERIODS.forEach(function (p) { W[p] = num_(s[p]) || 0; });
    try { TT = JSON.parse(norm_(s['ตารางสอน']) || '{}') || {}; } catch (e) { TT = {}; }
    return {
      id: s['รหัสรายวิชา'], code: s['รหัสวิชา'], name: s['ชื่อวิชา'], term: s['ภาคเรียน'], teacher: s['ครูผู้สอน'], rooms: rooms, students: by,
      w: W, groups: grpDefs_(s), slots: TT,
      items: items.filter(function (it) { return it['รหัสรายวิชา'] === s['รหัสรายวิชา']; }).map(function (it) {
        return { id: it['รหัสรายการ'], name: it['ชื่อรายการ'], cat: it['หมวด'], topic: it['หัวข้อ'] || it['ช่วง'] || '', period: it['ช่วง'] || '',
                 full: num_(it['คะแนนเต็ม']) || 0, pub: it['ประกาศ'] === 'เปิด', auto: it['หมวด'] === 'เข้าเรียน',
                 ex: it['หมวด'] === 'แบบฝึกหัด', as: AS[it['รหัสรายการ']] != null ? AS[it['รหัสรายการ']] : (num_(it['คะแนนเต็ม']) || 0),
                 grp: norm_(it['กลุ่ม']), as0: num_(it['คิดเป็น']), topic0: norm_(it['หัวข้อ']), parts: parts_(it['ส่วนย่อย']), qn: list_(it['คะแนนเต็มรายข้อ']).length,
                 open: it['รับส่งงาน'] === 'เปิด', due: norm_(it['กำหนดส่ง']), hide: it['ประกาศ'] === 'ซ่อน' };   // ดิบ ยกเว้นแบบฝึก (รวมให้เท่าส่วนที่เหลือของช่วง)
      })
    };
  });
}

/* ---------- เช็กชื่อ ---------- */

function attSheet_() {
  if (isFs_()) return null;
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(ATT_SH);
  if (!sh) {
    sh = ss.insertSheet(ATT_SH);
    sh.getRange(1, 1, 1, ATT_HEAD.length).setValues([ATT_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1); forget_(ATT_SH);
  } else if (sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(norm_).indexOf('ที่มา') < 0) {
    sh.getRange(1, sh.getLastColumn() + 1).setValue('ที่มา').setFontWeight('bold'); forget_(ATT_SH);
  }
  return sh;
}

function ids_(s) { s = norm_(s); return s ? s.split(/[\s,]+/) : []; }

function srcOf_(o) { return o['ที่มา'] || (/\(SPK\)/.test(o['บันทึกเมื่อ'] || '') ? 'SPK' : 'ครู'); }
function toSession_(o) {
  return { date: o['วันที่'], p: +o['คาบที่'] || 1, n: +o['จำนวนคาบ'] || 1, absent: ids_(o['ขาด']), late: ids_(o['สาย']), leave: ids_(o['ลา']), src: srcOf_(o) };
}

function statusOf_(s, id) {
  return s.absent.indexOf(id) >= 0 ? 'ขาด' : s.late.indexOf(id) >= 0 ? 'สาย' : s.leave.indexOf(id) >= 0 ? 'ลา' : 'มา';
}

function attSummary_(sessions, id) {
  var a = { tot: 0, got: 0, miss: 0, late: 0, leave: 0 };
  sessions.forEach(function (s) {
    var st = statusOf_(s, id);
    a.tot += s.n; a.got += s.n * ATT_W[st];
    if (st === 'ขาด') a.miss += s.n; else if (st === 'สาย') a.late += s.n; else if (st === 'ลา') a.leave += s.n;
  });
  a.pct = a.tot ? Math.round(a.got / a.tot * 1000) / 10 : 100;   // ตามกฎ สาย = ขาด · ลา 2 ครั้ง = ขาด 1 ครั้ง (ตรงกับ ปพ.5)
  return a;
}

function sessionsOf_(subId, room, cached) {
  var rows;
  if (cached) { try { rows = table_(ATT_SH, true).objs(); } catch (e) { return []; } }
  else { attSheet_(); rows = table_(ATT_SH).objs(); }
  return rows.filter(function (o) { return o['รหัสรายวิชา'] === subId && o['ห้อง'] === room && srcOf_(o) !== 'ลบ'; }).map(toSession_)
    .sort(function (a, b) { return a.date === b.date ? a.p - b.p : (a.date < b.date ? -1 : 1); });
}

function adminSessions(tok, subId, room) { auth_(tok); return sessionsOf_(subId, room).reverse(); }

function adminSaveAttendance(tok, x) {
  auth_(tok); attSheet_();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date || '')) throw new Error('วันที่ไม่ถูกต้อง');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    upsert_(ATT_SH, [{
      'รหัสรายวิชา': x.subId, 'ห้อง': x.room, 'วันที่': x.date, 'คาบที่': String(x.p || 1), 'จำนวนคาบ': String(x.n || 1),
      'ขาด': (x.absent || []).join(' '), 'สาย': (x.late || []).join(' '), 'ลา': (x.leave || []).join(' '),
      'บันทึกเมื่อ': Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'), 'ที่มา': 'ครู'
    }]);
    var note = recalcAttendance_(x.subId, x.room);
    clearCache_();
    return { ok: true, note: note, sessions: sessionsOf_(x.subId, x.room).reverse() };
  } finally { lock.releaseLock(); }
}

function adminDeleteSession(tok, x) {
  auth_(tok);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    attSheet_(); removeSession_(x.subId, x.room, x.date, x.p);
    var note = recalcAttendance_(x.subId, x.room);
    clearCache_();
    return { ok: true, note: note, sessions: sessionsOf_(x.subId, x.room).reverse() };
  } finally { lock.releaseLock(); }
}

/** ลบคาบ (ถ้ากดดึงจาก SPK CARE ทีหลัง ข้อมูลจาก SPK จะกลับมาทับ) */
function removeSession_(subId, room, date, p) {
  var t = table_(ATT_SH), hit = null;
  t.rows.forEach(function (r) { var o = {}; t.headers.forEach(function (h, i) { if (h) o[h] = norm_(r[i]); });
    if (o['รหัสรายวิชา'] === subId && o['ห้อง'] === room && o['วันที่'] === date && (+o['คาบที่'] || 1) === (+p || 1)) hit = o; });
  if (!hit) return;
  if (srcOf_(hit) === 'SPK') {   // คาบจาก SPK Pro: เก็บเครื่องหมาย "ลบ" ไว้ การดึงอัตโนมัติจะข้ามคาบนี้ (กู้คืนได้) · คาบที่ครูเช็กเอง = ลบจริง
    upsert_(ATT_SH, [{ 'รหัสรายวิชา': subId, 'ห้อง': room, 'วันที่': date, 'คาบที่': String(+p || 1), 'ขาด': '', 'สาย': '', 'ลา': '', 'ที่มา': 'ลบ',
      'บันทึกเมื่อ': Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') }]);
  } else {
    removeRows_(ATT_SH, function (r, t) { return t.get(r, 'รหัสรายวิชา') === subId && t.get(r, 'ห้อง') === room && t.get(r, 'วันที่') === date && (+t.get(r, 'คาบที่') || 1) === (+p || 1); });
  }
}

/** ย้ายวันที่/คาบของการเช็กชื่อ */
function adminMoveSession(tok, x) {
  auth_(tok);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x.toDate || '')) throw new Error('วันที่ใหม่ไม่ถูกต้อง');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    attSheet_();
    var all = sessionsOf_(x.subId, x.room), s = all.filter(function (q) { return q.date === x.date && q.p === (+x.p || 1); })[0];
    if (!s) throw new Error('ไม่พบการเช็กชื่อที่จะย้าย');
    if (all.some(function (q) { return q.date === x.toDate && q.p === (+x.toP || 1); })) throw new Error('วันที่ ' + x.toDate + ' คาบที่ ' + x.toP + ' มีการเช็กชื่ออยู่แล้ว');
    removeSession_(x.subId, x.room, x.date, x.p);
    upsert_(ATT_SH, [{ 'รหัสรายวิชา': x.subId, 'ห้อง': x.room, 'วันที่': x.toDate, 'คาบที่': String(+x.toP || 1), 'จำนวนคาบ': String(s.n),
      'ขาด': s.absent.join(' '), 'สาย': s.late.join(' '), 'ลา': s.leave.join(' '), 'ที่มา': 'ครู',
      'บันทึกเมื่อ': Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') }]);
    var note = recalcAttendance_(x.subId, x.room);
    clearCache_();
    return { ok: true, note: note, sessions: sessionsOf_(x.subId, x.room).reverse() };
  } finally { lock.releaseLock(); }
}

/** คำนวณคะแนนเวลาเรียนของทั้งห้องใหม่ แล้วเขียนลงชีต "คะแนน" */
function recalcAttendance_(subId, room) {
  var it = table_(SH.item).objs().filter(function (o) { return o['รหัสรายวิชา'] === subId && o['หมวด'] === 'เข้าเรียน'; })[0];
  if (!it) return 'วิชานี้ไม่มีรายการหมวด "เข้าเรียน" จึงไม่ได้คิดคะแนน';
  var sub = table_(SH.sub).objs().filter(function (s) { return s['รหัสรายวิชา'] === subId; })[0] || {};
  var full = num_(it['คะแนนเต็ม']) || 0, sessions = sessionsOf_(subId, room);
  var stu = table_(SH.stu).objs().filter(function (o) { return o['ภาคเรียน'] === sub['ภาคเรียน'] && o['ห้อง'] === room; });
  var rows = stu.map(function (o) {
    var a = attSummary_(sessions, o['เลขประจำตัว']);
    return {
      'รหัสรายการ': it['รหัสรายการ'], 'เลขประจำตัว': o['เลขประจำตัว'],
      'คะแนน': a.tot ? String(Math.round(full * a.got / a.tot * 100) / 100) : '',   // ยังไม่มีการเช็กชื่อ = ยังไม่มีคะแนน
      'หมายเหตุ': a.tot ? 'เวลาเรียน ' + a.pct + '% จาก ' + a.tot + ' คาบ (ขาด ' + a.miss + ' · สาย ' + a.late + ' · ลา ' + a.leave + ')' + (a.pct < 80 ? ' · ต่ำกว่า 80%' : '') : 'ยังไม่มีการเช็กชื่อ'
    };
  });
  upsert_(SH.sc, rows, ['ไฟล์ 1', 'ไฟล์ 2']);
  if (it['ประกาศ'] !== 'เปิด') upsert_(SH.item, [{ 'รหัสรายการ': it['รหัสรายการ'], 'ประกาศ': 'เปิด' }]);
  return 'อัปเดตคะแนนเวลาเรียนแล้ว ' + rows.length + ' คน';
}

/* ---------- ลงคะแนนรายการ ---------- */

function adminScores(tok, itemId) {
  auth_(tok);
  var sc = table_(SH.sc), out = {};
  sc.rows.forEach(function (r) {
    if (sc.get(r, 'รหัสรายการ') === itemId) out[sc.get(r, 'เลขประจำตัว')] = { score: sc.get(r, 'คะแนน'), status: sc.get(r, 'สถานะ'), note: sc.get(r, 'หมายเหตุ'), hist: histOf_(sc.get(r, 'ประวัติแก้')) };
  });
  var it = table_(SH.item).objs().filter(function (o) { return o['รหัสรายการ'] === itemId; })[0] || {};
  var subs = {}, srows = submRows_().filter(function (o) { return o['รหัสรายการ'] === itemId; }), dups = submDups_(srows);
  srows.forEach(function (o) { subs[o['เลขประจำตัว']] = { at: o['ส่งเมื่อ'], files: norm_(o['ไฟล์']).split(/[\s,]+/).filter(String),
    by: norm_(o['ส่งโดย']), grp: norm_(o['สมาชิกกลุ่ม']).split(/[\s,]+/).filter(String),
    room: norm_(o['ห้อง']), no: norm_(o['เลขที่']), name: norm_(o['ชื่อ – สกุล']), fp: !!norm_(o['ลายนิ้วมือ']), dup: dups[o['เลขประจำตัว']] || [],
    pg: +o['จำนวนหน้า'] || 0, sz: +o['ขนาด'] || 0, cnt: +o['ครั้งที่ส่ง'] || 1, ded: +o['หักคะแนน'] || 0, dnote: norm_(o['เหตุผลหัก']), skip: norm_(o['ไม่ตรวจ']) === '1', chk: norm_(o['ตรวจสอบแล้ว']) === '1', div: +o['หารคะแนน'] || 0 }; });
  var sheets = {};
  sc.rows.forEach(function (r) { if (sc.get(r, 'รหัสรายการ') === itemId && sc.get(r, 'ไฟล์ 1')) sheets[sc.get(r, 'เลขประจำตัว')] = sc.get(r, 'ไฟล์ 1'); });
  return { scores: out, pub: it['ประกาศ'] === 'เปิด', open: it['รับส่งงาน'] === 'เปิด', due: norm_(it['กำหนดส่ง']), group: it['งานกลุ่ม'] === 'กลุ่ม', pages: +it['หน้าที่ต้องส่ง'] || 0, subs: subs, sheets: sheets, exam: it['ไฟล์ข้อสอบ'] || '', omr: it['แม่แบบตรวจ'] || '' };
}

function adminSaveScores(tok, x) {
  auth_(tok);
  var it = table_(SH.item).objs().filter(function (o) { return o['รหัสรายการ'] === x.itemId; })[0];
  if (!it) throw new Error('ไม่พบรายการ ' + x.itemId);
  if (it['หมวด'] === 'เข้าเรียน') throw new Error('คะแนนเวลาเรียนคิดอัตโนมัติจากการเช็กชื่อ');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var prev = {}, nh = 0, D = new Date(), pd = function (n) { return ('0' + n).slice(-2); };
    var stamp = D.getFullYear() + '-' + pd(D.getMonth() + 1) + '-' + pd(D.getDate()) + ' ' + pd(D.getHours()) + ':' + pd(D.getMinutes());
    table_(SH.sc).objs().forEach(function (o) { if (o['รหัสรายการ'] === x.itemId) prev[norm_(o['เลขประจำตัว'])] = o; });
    var rows = (x.rows || []).filter(function (r) { return /^\d{4,6}$/.test(String(r.id)); }).map(function (r) {
      var s = String(r.score == null ? '' : r.score).trim();
      if (s !== '' && isNaN(Number(s))) throw new Error('คะแนนของ ' + r.id + ' ไม่ใช่ตัวเลข');
      var o = { 'รหัสรายการ': x.itemId, 'เลขประจำตัว': String(r.id), 'คะแนน': s, 'สถานะ': r.status || '' };
      if (r.note != null) o['หมายเหตุ'] = String(r.note).slice(0, 500);
      var p = prev[o['เลขประจำตัว']];   // แก้คะแนน/สถานะที่เคยกรอกไว้ → เก็บประวัติ
      if (p && (norm_(p['คะแนน']) !== '' || norm_(p['สถานะ']) !== '') && (norm_(p['คะแนน']) !== s || norm_(p['สถานะ']) !== norm_(o['สถานะ']))) {
        var h = histOf_(p['ประวัติแก้']);
        h.push({ t: stamp, o: norm_(p['คะแนน']), os: norm_(p['สถานะ']), n: s, ns: norm_(o['สถานะ']), r: norm_(r.reason || x.reason || '').slice(0, 200) });
        o['ประวัติแก้'] = JSON.stringify(h.slice(-30)); nh++;
      }
      return o;
    });
    if (nh) ensureCol_(SH.sc, 'ประวัติแก้');
    if (rows.length) upsert_(SH.sc, rows, ['ไฟล์ 1', 'ไฟล์ 2']);
    if (x.publish === true || x.publish === false) upsert_(SH.item, [{ 'รหัสรายการ': x.itemId, 'ประกาศ': x.publish ? 'เปิด' : 'ปิด' }]);
    clearCache_();
    return { ok: true, n: rows.length };
  } finally { lock.releaseLock(); }
}

/** ประวัติการแก้คะแนน (JSON ในช่อง "ประวัติแก้" ของแถวคะแนน · นักเรียนไม่เห็น) */
function histOf_(v) { try { var a = JSON.parse(String(v || '[]')); return Array.isArray(a) ? a : []; } catch (e) { return []; } }

/* ---------- แบบฝึก: ครูเพิ่ม / แก้ / ลบเอง ---------- */

var EX_CAT = 'แบบฝึกหัด';

function sheetRemoveRows_(name, pred) {
  var t = sheetTable_(name), keep = t.rows.filter(function (r) { return !pred(r, t); });
  if (keep.length === t.rows.length) return 0;
  t.sh.getRange(2, 1, t.rows.length, t.headers.length).clearContent();
  if (keep.length) t.sh.getRange(2, 1, keep.length, t.headers.length).setNumberFormat('@').setValues(keep);
  forget_(name);
  return t.rows.length - keep.length;
}

function adminSaveItem(tok, x) {
  auth_(tok);
  var name = norm_(x.name), topic = norm_(x.topic), full = num_(x.full), as = num_(x.as);
  if (!name) throw new Error('กรุณาใส่ชื่อแบบฝึก');
  if (!(full > 0)) throw new Error('คะแนนเต็มต้องเป็นตัวเลขมากกว่า 0');
  if (norm_(x.as) !== '' && !(as >= 0)) throw new Error('ช่อง "คิดเป็น" ต้องเป็นตัวเลข');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var t = table_(SH.item);
    if (!isFs_() && t.H['หัวข้อ'] === undefined) throw new Error('ชีต "รายการคะแนน" ไม่มีคอลัมน์ หัวข้อ');
    var items = t.objs(), id = norm_(x.id), row;
    if (id) {
      var cur = items.filter(function (o) { return o['รหัสรายการ'] === id; })[0];
      if (!cur) throw new Error('ไม่พบรายการ ' + id);
      if (cur['หมวด'] !== EX_CAT) throw new Error('แก้ได้เฉพาะรายการหมวดแบบฝึกหัด');
      row = { 'รหัสรายการ': id };
    } else {
      var subId = norm_(x.subId);
      if (!table_(SH.sub).objs().some(function (s) { return s['รหัสรายวิชา'] === subId; })) throw new Error('ไม่พบรายวิชา ' + subId);
      var n = 0, pre = subId + '-EX';
      items.forEach(function (o) { var m = o['รหัสรายการ'].match(/-EX(\d+)$/); if (o['รหัสรายวิชา'] === subId && m) n = Math.max(n, +m[1]); });
      Object.keys(usedItemIds_()).forEach(function (k) { if (k.indexOf(pre) === 0 && /^\d+$/.test(k.slice(pre.length))) n = Math.max(n, +k.slice(pre.length)); });   // ไม่ใช้รหัสของรายการที่ลบไปซ้ำ
      id = subId + '-EX' + ('0' + (n + 1)).slice(-2);
      row = { 'รหัสรายการ': id, 'รหัสรายวิชา': subId, 'หมวด': EX_CAT, 'ประกาศ': 'ปิด' };
      var ag = grpDefs_(stSub_(subId)).filter(function (g) { return g.auto && g.period === norm_(x.period); })[0];   // เข้ากลุ่มแบบฝึกของช่วงนี้อัตโนมัติ
      if (ag) { ensureCol_(SH.item, 'กลุ่ม'); row['กลุ่ม'] = ag.id; }
    }
    row['ชื่อรายการ'] = name; row['หัวข้อ'] = topic;
    if (PERIODS.indexOf(norm_(x.period)) >= 0) row['ช่วง'] = norm_(x.period);
    row['คะแนนเต็ม'] = String(full); row['คิดเป็น'] = String(full);
    upsert_(SH.item, [row]);
    clearCache_();
    return { id: id, data: adminData_() };
  } finally { lock.releaseLock(); }
}

function adminDeleteItem(tok, id) {
  auth_(tok); id = norm_(id);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var cur = table_(SH.item).objs().filter(function (o) { return o['รหัสรายการ'] === id; })[0];
    if (!cur) throw new Error('ไม่พบรายการ ' + id);
    removeRows_(SH.item, function (r, t) { return t.get(r, 'รหัสรายการ') === id; });
    var n = removeRows_(SH.sc, function (r, t) { return t.get(r, 'รหัสรายการ') === id; });
    clearCache_();
    return { n: n, data: adminData_() };
  } finally { lock.releaseLock(); }
}

/* ================= 📐 โครงสร้างคะแนน: งาน/การสอบทุกประเภท + กลุ่มคะแนน ================= */
var ITEM_PFX_ = { 'สอบย่อย': 'QUIZ', 'กลางภาค': 'MID', 'ปลายภาค': 'FINAL', 'แบบฝึกหัด': 'EX', 'กิจกรรม': 'ACT', 'เข้าเรียน': 'ATT' };
function stSub_(subId) { var s = table_(SH.sub).objs().filter(function (o) { return o['รหัสรายวิชา'] === subId; })[0]; if (!s) throw new Error('ไม่พบรายวิชา ' + subId); return s; }
function stParts_(parts) {
  return (parts || []).filter(function (p) { return norm_(p.name) || num_(p.max); }).map(function (p) {
    var ind = norm_(p.ind).replace(/[:|]/g, ',');
    return norm_(p.name).replace(/[:|]/g, ' ') + ':' + (num_(p.max) || 0) + (ind ? ':' + ind : '');
  }).join(' | ');
}
/** รหัสรายการที่ยังมีข้อมูลค้าง (คะแนน · งานที่ส่ง · การผูกตัวชี้วัด ปพ.5) แม้รายการถูกลบไปแล้ว — ห้ามนำกลับมาใช้ กันงาน/คะแนนเก่าโผล่ในรายการใหม่ */
function usedItemIds_() {
  var u = {};
  [SH.sc, SUBM_SH].forEach(function (n) { try { table_(n).objs().forEach(function (o) { if (o['รหัสรายการ']) u[o['รหัสรายการ']] = 1; }); } catch (e) {} });
  try { table_(PP5_SH).objs().forEach(function (o) { try { Object.keys(JSON.parse(norm_(o['ผูกตัวชี้วัด']) || '{}') || {}).forEach(function (k) { u[k] = 1; }); } catch (e) {} }); } catch (e) {}
  return u;
}
function stNewId_(items, subId, cat) {
  var used = usedItemIds_(), pf = ITEM_PFX_[cat] || 'IT', base = subId + '-' + pf;
  items.forEach(function (o) { used[o['รหัสรายการ']] = 1; });
  if (/^(MID|FINAL|ATT)$/.test(pf) && !used[base]) return base;
  for (var k = 1; ; k++) { var c = base + (pf === 'EX' ? ('0' + k).slice(-2) : k); if (!used[c]) return c; }
}
function stCols_() { ['กลุ่ม', 'คิดเป็น', 'ส่วนย่อย', 'หัวข้อ'].forEach(function (h) { ensureCol_(SH.item, h); }); }
/** เพิ่ม/แก้ งานหรือการสอบ — x = { id?, subId, name, topic, cat, period, full, as ('' = คะแนนดิบ), grp, parts: [{ name, max, ind }] | null } */
function adminItemSave(tok, x) {
  auth_(tok);
  var name = norm_(x.name), full = num_(x.full), cat = norm_(x.cat), period = norm_(x.period), as = norm_(x.as) === '' ? null : num_(x.as);
  if (!name) throw new Error('กรุณาใส่ชื่อรายการ');
  if (!ITEM_PFX_[cat]) throw new Error('กรุณาเลือกประเภท');
  if (PERIODS.indexOf(period) < 0) throw new Error('กรุณาเลือกช่วงคะแนน');
  if (!(full > 0)) throw new Error('คะแนนเต็มต้องเป็นตัวเลขมากกว่า 0');
  if (as !== null && !(as > 0)) throw new Error('"คิดเป็น" ต้องเป็นตัวเลขมากกว่า 0');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    stCols_();
    var items = table_(SH.item).objs(), id = norm_(x.id), row, subId;
    if (id) {
      var cur = items.filter(function (o) { return o['รหัสรายการ'] === id; })[0];
      if (!cur) throw new Error('ไม่พบรายการ ' + id);
      subId = cur['รหัสรายวิชา']; row = { 'รหัสรายการ': id };
    } else {
      subId = norm_(x.subId); stSub_(subId); id = stNewId_(items, subId, cat);
      row = { 'รหัสรายการ': id, 'รหัสรายวิชา': subId, 'ประกาศ': 'ปิด' };
    }
    var grp = norm_(x.grp);
    if (grp && !grpDefs_(stSub_(subId)).some(function (g) { return g.id === grp; })) throw new Error('ไม่พบกลุ่มคะแนนที่เลือก');
    row['ชื่อรายการ'] = name; row['หัวข้อ'] = norm_(x.topic); row['หมวด'] = cat; row['ช่วง'] = period;
    row['คะแนนเต็ม'] = String(full); row['คิดเป็น'] = String(as !== null ? as : full); row['กลุ่ม'] = grp;
    if (x.parts) row['ส่วนย่อย'] = stParts_(x.parts);
    upsert_(SH.item, [row]);
    clearCache_();
    return { id: id, data: adminData_() };
  } finally { lock.releaseLock(); }
}
function stGroups_(list) {
  var seen = {};
  return (list || []).map(function (g, i) {
    var o = { id: norm_(g.id) || ('g' + Date.now().toString(36) + i), name: norm_(g.name), period: norm_(g.period), score: num_(g.score) || 0,
              how: g.how === 'avg' ? 'avg' : 'sum', count: g.count === 'all' ? 'all' : 'done', miss: g.miss === 'skip' ? 'skip' : 'zero',
              round: Math.max(0, Math.min(2, Math.floor(num_(g.round) == null ? 2 : num_(g.round)))), drop: Math.max(0, Math.floor(num_(g.drop) || 0)), auto: g.auto ? 'แบบฝึกหัด' : '' };
    if (!o.name) throw new Error('กรุณาใส่ชื่อกลุ่มคะแนน');
    if (PERIODS.indexOf(o.period) < 0) throw new Error('กลุ่ม "' + o.name + '": กรุณาเลือกช่วงคะแนน');
    if (!(o.score > 0)) throw new Error('กลุ่ม "' + o.name + '": คะแนนของกลุ่มต้องมากกว่า 0');
    if (seen[o.id]) throw new Error('รหัสกลุ่มซ้ำ'); seen[o.id] = 1;
    return o;
  });
}
/** บันทึกสัดส่วนช่วง/กลุ่มคะแนน — x = { w: { ช่วง: คะแนน }?, groups: [...]?, assign: { รหัสรายการ: id กลุ่ม | '' }?, asReset: bool } */
function adminStructSave(tok, subId, x) {
  auth_(tok); subId = norm_(subId); x = x || {};
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var s = stSub_(subId), row = { 'รหัสรายวิชา': subId };
    if (x.w) PERIODS.forEach(function (p) { if (x.w[p] != null) { var v = num_(x.w[p]); if (v == null || v < 0) throw new Error('สัดส่วน ' + p + ' ต้องเป็นตัวเลข'); row[p] = String(v); } });
    var G = x.groups ? stGroups_(x.groups) : grpDefs_(s), ok = {};
    G.forEach(function (g) { ok[g.id] = 1; });
    if (x.groups) { ensureCol_(SH.sub, 'กลุ่มคะแนน'); row['กลุ่มคะแนน'] = G.length ? JSON.stringify(G) : ''; }
    upsert_(SH.sub, [row]);
    var up = [], A = x.assign || {};
    stCols_();
    table_(SH.item).objs().forEach(function (it) {
      if (it['รหัสรายวิชา'] !== subId) return;
      var id = it['รหัสรายการ'], cur = norm_(it['กลุ่ม']), nx = A[id] != null ? norm_(A[id]) : cur, r = null;
      if (nx && !ok[nx]) nx = '';
      if (nx !== cur) r = { 'รหัสรายการ': id, 'กลุ่ม': nx };
      if (x.asReset && !nx && norm_(it['คิดเป็น']) !== norm_(it['คะแนนเต็ม'])) (r = r || { 'รหัสรายการ': id })['คิดเป็น'] = norm_(it['คะแนนเต็ม']);
      if (r) up.push(r);
    });
    if (up.length) upsert_(SH.item, up);
    clearCache_();
    return adminData_();
  } finally { lock.releaseLock(); }
}
/** คัดลอกโครงสร้าง (สัดส่วน · กลุ่ม · รายการ ไม่รวมคะแนน) ไปอีกวิชา — มีรายการอยู่แล้วต้องส่ง add = true (เพิ่มต่อท้าย) */
function adminStructCopy(tok, fromId, toId, add) {
  auth_(tok);
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var A = stSub_(norm_(fromId)), B = stSub_(norm_(toId)), items = table_(SH.item).objs();
    if (A['รหัสรายวิชา'] === B['รหัสรายวิชา']) throw new Error('เลือกวิชาปลายทางที่ไม่ใช่วิชาเดิม');
    var mine = items.filter(function (it) { return it['รหัสรายวิชา'] === B['รหัสรายวิชา']; });
    if (mine.length && !add) return { need: mine.length };
    var map = {}, GA = grpDefs_(A), GB = grpDefs_(B), names = {};
    GB.forEach(function (g) { names[g.name] = g.id; });
    GA.forEach(function (g, i) {
      if (names[g.name]) { map[g.id] = names[g.name]; return; }
      var n = JSON.parse(JSON.stringify(g)); n.id = 'g' + Date.now().toString(36) + i; map[g.id] = n.id; GB.push(n);
    });
    var row = { 'รหัสรายวิชา': B['รหัสรายวิชา'], 'กลุ่มคะแนน': GB.length ? JSON.stringify(GB) : '' };
    if (!mine.length) PERIODS.forEach(function (p) { row[p] = norm_(A[p]); });
    ensureCol_(SH.sub, 'กลุ่มคะแนน'); upsert_(SH.sub, [row]);
    stCols_();
    var hasAtt = mine.some(function (it) { return it['หมวด'] === 'เข้าเรียน'; }), all = items.slice(), rows = [];
    items.forEach(function (it) {
      if (it['รหัสรายวิชา'] !== A['รหัสรายวิชา'] || it['ประกาศ'] === 'ซ่อน') return;
      if (it['หมวด'] === 'เข้าเรียน' && hasAtt) return;
      var id = stNewId_(all, B['รหัสรายวิชา'], it['หมวด']), r = { 'รหัสรายการ': id, 'รหัสรายวิชา': B['รหัสรายวิชา'], 'ประกาศ': 'ปิด' };
      ['ชื่อรายการ', 'หัวข้อ', 'หมวด', 'ช่วง', 'คะแนนเต็ม', 'คิดเป็น', 'ส่วนย่อย', 'หน่วย'].forEach(function (h) { if (it[h] != null) r[h] = it[h]; });
      r['กลุ่ม'] = map[norm_(it['กลุ่ม'])] || '';
      all.push(r); rows.push(r);
    });
    if (rows.length) upsert_(SH.item, rows);
    clearCache_();
    return { n: rows.length, data: adminData_() };
  } finally { lock.releaseLock(); }
}

/* ---------- ดึงเวลาเรียนจาก SPK CARE (หน้า "ตารางเวลาเรียน" ของครู) ---------- */

var SPK = 'https://spk-care.com/';
// รหัสในตาราง SPK CARE → สถานะในสมุดคะแนน (1 = มาเรียน, 0 = ไม่มาเรียน/ขาด, ก = ทำกิจกรรม นับว่ามา)
var SPK_MAP = { '1': 'มา', 'ก': 'มา', 'ส': 'สาย', 'ล': 'ลา', 'ข': 'ขาด', 'น': 'ขาด', '0': 'ขาด' };
var TH_MON = { 'ม.ค.': 1, 'ก.พ.': 2, 'มี.ค.': 3, 'เม.ย.': 4, 'พ.ค.': 5, 'มิ.ย.': 6, 'ก.ค.': 7, 'ส.ค.': 8, 'ก.ย.': 9, 'ต.ค.': 10, 'พ.ย.': 11, 'ธ.ค.': 12 };

/** เมนู: ครูพิมพ์ชื่อผู้ใช้/รหัสผ่าน SPK CARE เอง (เก็บใน Script Properties ไม่อยู่ในชีต) — ดึงข้อมูลเฉพาะตอนกดปุ่มเท่านั้น */
function setupSpk() {
  var ui = SpreadsheetApp.getUi(), p = PropertiesService.getScriptProperties();
  var u = ui.prompt('เชื่อม SPK CARE (1/2)', 'ชื่อผู้ใช้ SPK CARE', ui.ButtonSet.OK_CANCEL);
  if (u.getSelectedButton() !== ui.Button.OK) return;
  var w = ui.prompt('เชื่อม SPK CARE (2/2)', 'รหัสผ่าน SPK CARE', ui.ButtonSet.OK_CANCEL);
  if (w.getSelectedButton() !== ui.Button.OK) return;
  p.setProperties({ SPK_USER: u.getResponseText().trim(), SPK_PASS: w.getResponseText() });
  try { spkLogin_(); } catch (e) { ui.alert(e.message); return; }
  ui.alert('เชื่อม SPK CARE สำเร็จ ✓\nดึงเวลาเรียนได้ที่หน้าครู ปุ่ม 🔄 ดึงตอนนี้\nกำลังดึงข้อมูลครั้งแรก…');
  ui.alert(spkSyncAll_().join('\n') || 'ไม่พบวิชาที่ตรงกัน');
}

function cookies_(res, jar) {
  var h = res.getAllHeaders()['Set-Cookie']; if (!h) return jar;
  (Array.isArray(h) ? h : [h]).forEach(function (c) { var kv = String(c).split(';')[0], i = kv.indexOf('='); if (i > 0) jar[kv.slice(0, i).trim()] = kv.slice(i + 1); });
  return jar;
}
function cookieStr_(jar) { return Object.keys(jar).map(function (k) { return k + '=' + jar[k]; }).join('; '); }

function spkLogin_() {
  var p = PropertiesService.getScriptProperties(), user = p.getProperty('SPK_USER'), pass = p.getProperty('SPK_PASS');
  if (!user || !pass) throw new Error('ยังไม่ได้ตั้งบัญชี SPK CARE — ที่ชีต เมนู Sir\'Earth Class → เชื่อม SPK CARE');
  var jar = {}, o = { followRedirects: false, muteHttpExceptions: true };
  cookies_(UrlFetchApp.fetch(SPK + 'login.php', o), jar);
  cookies_(UrlFetchApp.fetch(SPK + 'check_login.php', { method: 'post', payload: { txtUsername: user, txtPassword: pass },
    headers: { Cookie: cookieStr_(jar) }, followRedirects: false, muteHttpExceptions: true }), jar);
  var s = { jar: jar };
  var html = spkPost_(s, null);
  if (html.indexOf("name='cIndex'") < 0) throw new Error('เข้าสู่ระบบ SPK CARE ไม่สำเร็จ — ตรวจสอบชื่อผู้ใช้/รหัสผ่าน (เมนู เชื่อม SPK CARE)');
  s.first = html;
  return s;
}

function spkPost_(s, payload) {
  var o = { headers: { Cookie: cookieStr_(s.jar) }, followRedirects: false, muteHttpExceptions: true };
  if (payload) { o.method = 'post'; o.payload = payload; }
  var r = UrlFetchApp.fetch(SPK + 'viewAttendanceTeacher.php', o); cookies_(r, s.jar);
  return r.getContentText('UTF-8');
}

function spkOptions_(html, name) {
  var m = html.match(new RegExp("<select[^>]*name='" + name + "'[^>]*>([\\s\\S]*?)</select>")), out = [];
  if (!m) return out;
  m[1].replace(/<option value='([^']*)'[^>]*>([^<]*)<\/option>/g, function (_, v, t) { out.push({ v: v, t: norm_(t) }); });
  return out;
}

function spkDate_(day, mon) {
  var m = TH_MON[norm_(mon)]; if (!m) return '';
  var now = new Date(), y = now.getFullYear(), d = new Date(y, m - 1, +day);
  if (d - now > 7 * 864e5) y--;                    // ตารางไม่มีปี: ถ้าเลยวันนี้ไปมาก แปลว่าเป็นปีที่แล้ว
  return y + '-' + ('0' + m).slice(-2) + '-' + ('0' + day).slice(-2);
}

/** แปลงตาราง SPK เป็น { cols:[{date,p}], rows:[{no,name,vals:{k:code}}] } */
function spkTable_(html) {
  var cols = [], per = {}, rows = [];
  html.replace(/<th class='text-center smallText'>\s*(\d+)\s*<br>\s*([^<\s]+)\s*<br>/g, function (_, d, m) {
    var date = spkDate_(d, m); per[date] = (per[date] || 0) + 1; cols.push({ date: date, p: per[date] });
  });
  var body = (html.split('<tbody')[1] || '').split('</tbody>')[0];
  body.split(/<tr>/).forEach(function (tr) {
    var nm = tr.match(/<th[^>]*>\s*(\d+)\.\s*([^<]*)<\/th>/); if (!nm) return;
    var vals = {};
    tr.replace(/name\s*=\s*'col(\d+)'\s+value='([^']*)'/g, function (_, k, v) { vals[k] = norm_(v); });
    rows.push({ no: +nm[1], name: norm_(nm[2]), vals: vals });
  });
  return { cols: cols, rows: rows };
}

function nameKey_(s) { return norm_(s).replace(/^(นาย|นางสาว|นาง|เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|น\.ส\.)\s*/, '').replace(/\s+/g, ''); }

/** ดึงทุกวิชา/ทุกห้องที่ตรงกับสมุดคะแนน (ภาคเรียนล่าสุดของแต่ละรหัสวิชา) */
function spkSyncAll_(onlySubId) {
  var s = spkLogin_(), out = [];
  var subs = table_(SH.sub).objs().filter(function (x) { return x['รหัสรายวิชา'] && x['สถานะ'] !== 'ปิด'; });
  subs.sort(function (a, b) { return termKey_(b['ภาคเรียน']) - termKey_(a['ภาคเรียน']); });
  var seen = {}, latest = subs.length ? termKey_(subs[0]['ภาคเรียน']) : 0;   // ดึงเฉพาะภาคเรียนล่าสุด
  subs = subs.filter(function (x) { var c = norm_(x['รหัสวิชา']); if (seen[c]) return false; seen[c] = 1;
    return onlySubId ? x['รหัสรายวิชา'] === onlySubId : termKey_(x['ภาคเรียน']) === latest; });
  var courses = spkOptions_(s.first, 'cIndex');
  subs.forEach(function (sub) {
    var c = courses.filter(function (o) { return o.t.replace(/\s/g, '') === norm_(sub['รหัสวิชา']).replace(/\s/g, ''); })[0];
    if (!c) { out.push(sub['รหัสวิชา'] + ': ไม่พบวิชานี้ใน SPK CARE'); return; }
    var html = spkPost_(s, { cIndex: c.v, actionCode: '2' });
    spkOptions_(html, 'sClass').forEach(function (cl) {
      var room = 'ม.' + cl.t, page = spkPost_(s, { cIndex: c.v, sClass: cl.v, actionCode: '3' });
      out.push(sub['รหัสวิชา'] + ' ' + room + ': ' + spkApply_(sub, room, spkTable_(page)));
    });
  });
  clearCache_();
  PropertiesService.getScriptProperties().setProperty('SPK_LAST', Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'));
  return out;
}

function spkApply_(sub, room, T) {
  var subId = sub['รหัสรายวิชา'];
  var stu = table_(SH.stu).objs().filter(function (o) { return o['ภาคเรียน'] === sub['ภาคเรียน'] && o['ห้อง'] === room; });
  if (!stu.length) return 'ไม่มีห้องนี้ในรายชื่อนักเรียนของสมุดคะแนน — ข้าม';
  var byName = {}, byNo = {};
  stu.forEach(function (o) { byName[nameKey_(o['ชื่อ – สกุล'])] = o['เลขประจำตัว']; byNo[+o['เลขที่']] = o['เลขประจำตัว']; });
  var miss = [], unk = {};
  var ids = T.rows.map(function (r) { var id = byName[nameKey_(r.name)] || byNo[r.no]; if (!id) miss.push(r.no + '. ' + r.name); return id; });
  var stamp = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
  var sessions = T.cols.map(function (col, k) {
    var x = { 'รหัสรายวิชา': subId, 'ห้อง': room, 'วันที่': col.date, 'คาบที่': String(col.p), 'จำนวนคาบ': '1', 'ขาด': [], 'สาย': [], 'ลา': [], 'บันทึกเมื่อ': stamp + ' (SPK)', 'ที่มา': 'SPK' };
    T.rows.forEach(function (r, i) {
      var v = r.vals[k], st = SPK_MAP[v];
      if (!ids[i] || v === undefined || v === '') return;
      if (!st) { unk[v] = 1; return; }
      if (st !== 'มา') x[st].push(ids[i]);
    });
    ['ขาด', 'สาย', 'ลา'].forEach(function (h) { x[h] = x[h].join(' '); });
    return x;
  }).filter(function (x) { return x['วันที่']; });
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    attSheet_();
    // ดึงแล้วทับข้อมูลเดิมของห้องนี้ทั้งหมด (รวมที่ครูแก้เอง/ลบไว้)
    removeRows_(ATT_SH, function (r, t) { return t.get(r, 'รหัสรายวิชา') === subId && t.get(r, 'ห้อง') === room; });
    if (sessions.length) upsert_(ATT_SH, sessions);
    var note = recalcAttendance_(subId, room);
  } finally { lock.releaseLock(); }
  return sessions.length + ' คาบ · ' + note + (miss.length ? ' · ⚠️ จับคู่ชื่อไม่ได้: ' + miss.join(', ') : '') +
    (Object.keys(unk).length ? ' · ⚠️ รหัสสถานะที่ไม่รู้จัก: ' + Object.keys(unk).join(', ') : '');
}

/** ปุ่มในหน้าครู */
function adminSyncSpk(tok, subId, keep, full) {   // keep = ดึงอัตโนมัติ (คงคาบที่ครูแก้เอง/ลบไว้) · full = ดึงย้อนหลังทั้งหมด
  auth_(tok);
  var lines = smartSyncAll_(subId, !!full, !!keep);
  return { lines: lines, last: PropertiesService.getScriptProperties().getProperty('SPK_LAST') };
}

/** ครูที่ปรึกษาของแต่ละห้องจาก SPK Pro (ss_config/directory · อ่านเอกสารเดียว) → { 'ม.2/11': 'นายก, นางสาวข' } */
function adminSpkAdvisors(tok, rooms) {
  auth_(tok);
  var s = smartLogin_(), d = fsGetMany_(s, ['ss_config/directory'])['ss_config/directory'];
  if (!d || !d.t) throw new Error('ไม่พบรายชื่อครูใน SPK Pro');
  var want = {}, out = {}; (rooms || []).forEach(function (r) { want[norm_(r)] = 1; });
  Object.keys(d.t).forEach(function (k) {
    var t = d.t[k] || {}, nm = norm_(t.name), r = norm_(t.homeroom).replace(/\s/g, '');
    if (!nm || !r || t.deleted || t.disabled) return;
    if (!/^ม\./.test(r)) r = 'ม.' + r;
    if (rooms && rooms.length && !want[r]) return;
    (out[r] = out[r] || []).push(nm);
  });
  Object.keys(out).forEach(function (r) { out[r] = out[r].sort(function (a, b) { return a.localeCompare(b, 'th'); }).join(', '); });
  return out;
}

/** ข้อมูลรายวันของ 1 ห้องจาก SPK Pro (ใช้ทำ ปพ.5) → { days: { วันที่: { abs, leave: ขาด/ลาทั้งวันและไม่มีคาบใดบันทึกว่ามา, skip: { คาบ: [หนีเรียน] } } }, hol: { วันที่: ชื่อวันหยุด } } */
function adminSpkDays(tok, room, dates) {
  auth_(tok);
  var m = String(room || '').match(/(\d)\s*\/\s*(\d{1,2})/); if (!m) throw new Error('ไม่รู้จักห้อง ' + room);
  var ck = m[1] + '-' + (+m[2]), seen = {}, out = { days: {}, hol: {} };
  dates = (dates || []).map(String).filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d) && !seen[d] && (seen[d] = 1); }).slice(0, 120);
  if (!dates.length) return out;
  var paths = ['ss_duty_cfg/main']; dates.forEach(function (d) { paths.push('ss_daily/' + d + '_' + ck, 'ss_period/' + d + '_' + ck); });
  var docs = fsGetMany_(smartLogin_(), paths, { 'ss_duty_cfg/main': ['holidays'] });
  ((docs['ss_duty_cfg/main'] || {}).holidays || []).forEach(function (h) { if (h && seen[h.date]) out.hol[h.date] = norm_(h.name) || 'วันหยุด'; });
  dates.forEach(function (d) {
    var e = (docs['ss_daily/' + d + '_' + ck] || {}).e || {}, pd = docs['ss_period/' + d + '_' + ck] || {}, came = {}, r = { n: Object.keys(e).length, abs: [], leave: [], skip: {} };
    Object.keys(pd).forEach(function (k) {
      var p = k.match(/^p(\d+)$/), x = pd[k]; if (!p || !x || typeof x !== 'object') return;
      Object.keys(x).forEach(function (id) { if (/^(ok|act|late)$/.test(x[id])) came[id] = 1; else if (x[id] === 'skip') { came[id] = 1; (r.skip[p[1]] = r.skip[p[1]] || []).push(id); } });
    });
    Object.keys(e).forEach(function (id) { var t = e[id] && e[id].st; if (!came[id] && (t === 'abs' || t === 'leave')) r[t].push(id); });
    out.days[d] = r;
  });
  return out;
}

/* ---------- สรุปคะแนนรายคน (หน้าครู) ---------- */
function adminSummary(tok, subId, room) {
  auth_(tok);
  var sub = table_(SH.sub).objs().filter(function (s) { return s['รหัสรายวิชา'] === subId; })[0];
  if (!sub) throw new Error('ไม่พบรายวิชา ' + subId);
  var ids = {};
  table_(SH.stu).objs().forEach(function (o) { if (o['ภาคเรียน'] === sub['ภาคเรียน'] && o['ห้อง'] === room) ids[o['เลขประจำตัว']] = 1; });
  var items = {}; table_(SH.item).objs().forEach(function (it) { if (it['รหัสรายวิชา'] === subId) items[it['รหัสรายการ']] = 1; });
  var sc = table_(SH.sc), out = {};
  sc.rows.forEach(function (r) {
    var id = sc.get(r, 'เลขประจำตัว'), it = sc.get(r, 'รหัสรายการ');
    if (!ids[id] || !items[it]) return;
    (out[id] = out[id] || {})[it] = { s: sc.get(r, 'คะแนน'), st: sc.get(r, 'สถานะ') };
  });
  return out;
}

/* ---------- คาบที่ลบไว้ (กู้คืนได้) ---------- */
function adminDeleted(tok, subId, room) {
  auth_(tok); attSheet_();
  return table_(ATT_SH).objs().filter(function (o) { return o['รหัสรายวิชา'] === subId && o['ห้อง'] === room && srcOf_(o) === 'ลบ'; })
    .map(function (o) { return { date: o['วันที่'], p: +o['คาบที่'] || 1 }; })
    .sort(function (a, b) { return a.date === b.date ? b.p - a.p : (a.date < b.date ? 1 : -1); });
}

/** กู้คืน: เอาเครื่องหมาย "ลบ" ออก แล้วดึงจาก SPK CARE ใหม่ (ถ้าเชื่อมไว้) */
function adminRestoreSession(tok, x) {
  auth_(tok);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    attSheet_();
    removeRows_(ATT_SH, function (r, t) { return t.get(r, 'รหัสรายวิชา') === x.subId && t.get(r, 'ห้อง') === x.room && t.get(r, 'วันที่') === x.date &&
      (+t.get(r, 'คาบที่') || 1) === (+x.p || 1) && t.get(r, 'ที่มา') === 'ลบ'; });
  } finally { lock.releaseLock(); }
  var note = '';
  if (PropertiesService.getScriptProperties().getProperty('SPK_USER')) {
    try { note = spkSyncAll_(x.subId).filter(function (l) { return l.indexOf(x.room + ':') >= 0; }).join(' '); } catch (e) { note = e.message; }
  } else { recalcAttendance_(x.subId, x.room); clearCache_(); }
  return { note: note, sessions: sessionsOf_(x.subId, x.room).reverse(), deleted: adminDeleted(tok, x.subId, x.room) };
}

/* ---------- ดึงเวลาเรียนจาก SPK Pro (Firebase: ss_subjects / ss_sessions / ss_period / ss_daily) ---------- */

var SMART = { key: 'AIzaSyCyjqbIFbG365X_O8w04Padi5eH6BITKTU', project: 'spk-score-system', domain: 'smartspk.app' };
var SMART_MAP = { ok: 'มา', act: 'มา', late: 'สาย', leave: 'ลา', abs: 'ขาด', skip: 'ขาด' };

/** เมนู: ครูพิมพ์ชื่อผู้ใช้/อีเมล + รหัสผ่าน SPK Pro เอง (เก็บใน Script Properties) — ดึงเฉพาะตอนกดปุ่ม */
function setupSmart() {
  var ui = SpreadsheetApp.getUi(), p = PropertiesService.getScriptProperties();
  var u = ui.prompt('เชื่อม SPK Pro (1/2)', 'ชื่อผู้ใช้หรืออีเมลที่ใช้เข้า SPK Pro', ui.ButtonSet.OK_CANCEL);
  if (u.getSelectedButton() !== ui.Button.OK) return;
  var w = ui.prompt('เชื่อม SPK Pro (2/2)', 'รหัสผ่าน SPK Pro', ui.ButtonSet.OK_CANCEL);
  if (w.getSelectedButton() !== ui.Button.OK) return;
  p.setProperties({ SMART_USER: u.getResponseText().trim(), SMART_PASS: w.getResponseText() }); p.deleteProperty('SMART_EMAIL');
  try { smartLogin_(); } catch (e) { ui.alert(e.message); return; }
  p.deleteProperty('SPK_USER'); p.deleteProperty('SPK_PASS');   // เลิกใช้บัญชี SPK CARE
  ui.alert('เชื่อม SPK Pro สำเร็จ ✓\nกำลังดึงข้อมูลครั้งแรก…');
  try { ui.alert(smartSyncAll_(null, true).join('\n') || 'ไม่พบวิชาที่ตรงกัน'); } catch (e) { ui.alert(e.message); }
}

function fsVal_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return +v.integerValue;
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fsVal_);
  if ('mapValue' in v) { var o = {}, f = v.mapValue.fields || {}; for (var k in f) o[k] = fsVal_(f[k]); return o; }
  return null;
}
function fsDoc_(d) { var o = fsVal_({ mapValue: { fields: d.fields || {} } }); o._id = String(d.name).split('/').pop(); return o; }
/* ชื่อไม่ซ้ำกับ fsBase_ ใน Fire.gs (ของ sirearth-class) */
function smBase_() { return 'https://firestore.googleapis.com/v1/projects/' + SMART.project + '/databases/(default)/documents'; }

function smartLogin_() {   // หน้าเว็บ: ใช้บัญชี SPK Pro ที่ครูเชื่อมไว้ในเครื่องนี้ (api-gh.js)
  if (!SPK_) throw new Error('ยังไม่ได้เชื่อม SPK Pro ในเครื่องนี้');
  return SPK_.au;
}
var SMART_NEWSTU_ = 0;
var SMART_QUOTA_ = 'SPK Pro ไม่ให้อ่านข้อมูลชั่วคราว — ส่วนใหญ่เกิดจากโควตาการอ่านรายวันของ SPK Pro เต็ม (รีเซ็ตราว 15:00 น.) ข้อมูลเดิมในสมุดคะแนนยังอยู่ครบ ลองกดดึงใหม่หลัง 15:00 น.';
function smartErr_(what, code) { return new Error(code === 403 || code === 429 ? SMART_QUOTA_ + ' (' + what + ' ' + code + ')' : 'อ่าน ' + what + ' จาก SPK Pro ไม่ได้ (' + code + ')'); }

function fsQuery_(s, col, field, value) {
  var r = UrlFetchApp.fetch(smBase_() + ':runQuery', { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + s.token },
    payload: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }],
      where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } } } }) });
  if (r.getResponseCode() !== 200) throw smartErr_(col, r.getResponseCode());
  return JSON.parse(r.getContentText()).filter(function (x) { return x.document; }).map(function (x) { return fsDoc_(x.document); });
}

/** อ่านหลายเอกสารพร้อมกัน — masks (ถ้ามี) = { path: [ฟิลด์ที่ต้องการ] } ดึงมาเฉพาะฟิลด์นั้น (เช่น เฉพาะคาบที่ครูสอน) */
function fsGetMany_(s, paths, masks) {
  var out = {}, groups = {}, reqs = [];
  paths.forEach(function (p) { var f = masks && masks[p] ? masks[p].slice().sort() : null, k = f ? f.join('|') : ''; (groups[k] = groups[k] || { f: f, p: [] }).p.push(p); });
  Object.keys(groups).forEach(function (k) {
    var g = groups[k];
    for (var i = 0; i < g.p.length; i += 100) {
      var body = { documents: g.p.slice(i, i + 100).map(function (p) { return 'projects/' + SMART.project + '/databases/(default)/documents/' + p; }) };
      if (g.f) body.mask = { fieldPaths: g.f };
      reqs.push({ url: smBase_() + ':batchGet', method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + s.token }, payload: JSON.stringify(body) });
    }
  });
  UrlFetchApp.fetchAll(reqs).forEach(function (r) {   /* ยิงพร้อมกันทุกคำขอ (เร็วกว่าทีละคำขอ) */
    if (r.getResponseCode() !== 200) throw smartErr_('ข้อมูลเช็กชื่อ', r.getResponseCode());
    JSON.parse(r.getContentText()).forEach(function (x) { if (x.found) { var n = x.found.name.split('/documents/')[1]; out[n] = fsDoc_(x.found); } });
  });
  return out;
}

/** ดึงทุกวิชา/ทุกห้องของภาคเรียนล่าสุดจาก SPK Pro แล้วทับข้อมูลเช็กชื่อเดิม */
function smartSyncAll_(onlySubId, full, keep) {
  var RP = PropertiesService.getScriptProperties();
  SMART_NEWSTU_ = RP.getProperty('ROSTER_NEW') ? 1 : 0; RP.deleteProperty('ROSTER_NEW');   // Daily Math เพิ่งอัปเดตรายชื่อ → คิดเวลาเรียนใหม่
  var s = smartLogin_(), out = [], last = PropertiesService.getScriptProperties().getProperty('SPK_LAST');
  /* ดึงเฉพาะ 14 วันก่อนการดึงครั้งล่าสุดเป็นต้นไป (คาบเก่ากว่านั้นเก็บไว้เหมือนเดิม) — ประหยัดโควตา SPK Pro */
  var cut = !full && last ? Utilities.formatDate(new Date(new Date(last.slice(0, 10) + 'T00:00:00+07:00').getTime() - 14 * 864e5), 'Asia/Bangkok', 'yyyy-MM-dd') : '';
  var subs = table_(SH.sub).objs().filter(function (x) { return x['รหัสรายวิชา'] && x['สถานะ'] !== 'ปิด'; });
  subs.sort(function (a, b) { return termKey_(b['ภาคเรียน']) - termKey_(a['ภาคเรียน']); });
  var seen = {}, latest = subs.length ? termKey_(subs[0]['ภาคเรียน']) : 0;
  subs = subs.filter(function (x) { var c = norm_(x['รหัสวิชา']); if (seen[c]) return false; seen[c] = 1;
    return onlySubId ? x['รหัสรายวิชา'] === onlySubId : termKey_(x['ภาคเรียน']) === latest; });
  var mine = fsQuery_(s, 'ss_subjects', 'tid', s.uid), allStu = table_(SH.stu).objs();
  var plan = [], ttRows = [];
  subs.forEach(function (sub) {
    var code = norm_(sub['รหัสวิชา']).replace(/\s/g, '');
    var ms = mine.filter(function (m) { return String(m.code || '').replace(/\s/g, '') === code; });
    if (!ms.length) { out.push(sub['รหัสวิชา'] + ': ไม่พบวิชานี้ใน SPK Pro (เมนู ลงทะเบียนวิชาที่สอน)'); return; }
    var tt = {};   // ตารางสอนของครู (ห้อง → [[วัน 0=จันทร์, คาบ, จำนวนคาบ]]) ใช้ให้หน้าเช็กชื่อแสดงเฉพาะคาบที่สอน
    ms.forEach(function (m) { (m.slots || []).forEach(function (sl) { var c = 'ม.' + m.level + '/' + sl.room; (tt[c] = tt[c] || []).push([+sl.day || 0, +sl.period || 1, +sl.len || 1]); }); });
    Object.keys(tt).forEach(function (c) { tt[c].sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); });
    var tj = Object.keys(tt).length ? JSON.stringify(tt, Object.keys(tt).sort()) : '';
    if (tj && tj !== norm_(sub['ตารางสอน'])) ttRows.push({ 'รหัสรายวิชา': sub['รหัสรายวิชา'], 'ตารางสอน': tj });
    var sess = [];
    ms.forEach(function (m) { sess = sess.concat(fsQuery_(s, 'ss_sessions', 'subjId', m._id)); });
    /* อ่านเฉพาะคาบที่ครูสอน (ss_period) และเฉพาะนักเรียนห้องนั้น (ss_daily) ไม่ดึงทั้งเอกสาร */
    var paths = {}, masks = {}, byRoom = {};
    allStu.forEach(function (o) { if (o['ภาคเรียน'] === sub['ภาคเรียน']) (byRoom[o['ห้อง']] = byRoom[o['ห้อง']] || []).push('e.`' + String(o['เลขประจำตัว']).replace(/`/g, '') + '`'); });
    sess.forEach(function (x) {
      if (cut && String(x.date) < cut) return;
      var pk = 'ss_period/' + x.date + '_' + x.ck, dk = 'ss_daily/' + x.date + '_' + x.ck;
      paths[pk] = 1; paths[dk] = 1;
      var m = masks[pk] = masks[pk] || []; (x.periods || []).forEach(function (p) { if (m.indexOf('p' + p) < 0) m.push('p' + p); });
      if (!m.length) delete masks[pk];
      if (byRoom[x.cls] && byRoom[x.cls].length) masks[dk] = byRoom[x.cls];
    });
    var docs = fsGetMany_(s, Object.keys(paths), masks);
    var rooms = norm_(sub['ห้องที่สอน']).split(/[\s,]+/).filter(String).map(function (r) { return /^ม\./.test(r) ? r : 'ม.' + r; });
    sess.forEach(function (x) { if (rooms.indexOf(x.cls) < 0) rooms.push(x.cls); });
    plan.push({ sub: sub, rooms: rooms, sess: sess, docs: docs });
  });
  if (ttRows.length) { ensureCol_(SH.sub, 'ตารางสอน'); upsert_(SH.sub, ttRows); }
  // รายชื่อนักเรียนจาก SPK Pro → ชีตนักเรียน (ก่อนคิดเวลาเรียน)
  var byTerm = {};
  plan.forEach(function (p) { var t = p.sub['ภาคเรียน']; byTerm[t] = byTerm[t] || []; p.rooms.forEach(function (r) { if (byTerm[t].indexOf(r) < 0) byTerm[t].push(r); }); });
  Object.keys(byTerm).forEach(function (t) { try { out.unshift(smartRoster_(s, t, byTerm[t])); } catch (e) { if (e.spkWait) throw e; out.unshift('รายชื่อ ⚠️ ' + e.message); } });
  plan.forEach(function (p) {
    p.rooms.forEach(function (room) {
      var mineSess = p.sess.filter(function (x) { return x.cls === room; });
      out.push(p.sub['รหัสวิชา'] + ' ' + room + ': ' + smartApply_(p.sub, room, mineSess, p.docs, cut, keep));
    });
  });
  clearCache_();
  PropertiesService.getScriptProperties().setProperty('SPK_LAST', Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm'));
  return out;
}

/** ซิงก์รายชื่อจาก SPK Pro ลงชีตนักเรียน (เฉพาะห้องที่สอน) — เก็บ PIN เดิม สร้าง PIN 4 หลักให้คนใหม่ · เอาคนที่ลาออก/ย้ายออกใน SPK Pro ออก (คะแนนเดิมยังเก็บไว้) */
function smartRoster_(s, term, rooms) {
  var lv = {};
  rooms.forEach(function (r) { var m = String(r).match(/ม\.(\d)/); if (m) lv['ss_roster/L' + m[1]] = 1; });
  var docs = fsGetMany_(s, Object.keys(lv)), list = [];
  Object.keys(docs).forEach(function (k) {
    var m = docs[k].s || {};
    Object.keys(m).forEach(function (id) { var x = m[id]; if (x && x.id && (!x.status || x.status === 'active') && rooms.indexOf(x.cls) >= 0) list.push(x); });
  });
  if (!list.length) return 'รายชื่อ ' + term + ': ไม่พบห้องที่สอนใน SPK Pro';
  var pins = {}, used = {}, made = 0;
  table_(SH.stu).objs().forEach(function (o) { var p = norm_(o['PIN']); if (p) { pins[norm_(o['เลขประจำตัว'])] = p; used[p] = 1; } });
  var rows = list.map(function (x) {
    var id = norm_(x.id), p = pins[id];
    if (!p) { do { p = ('000' + Math.floor(Math.random() * 10000)).slice(-4); } while (p === '0000' || p === '1234' || used[p]); pins[id] = p; used[p] = 1; made++; }
    return { 'ภาคเรียน': term, 'เลขประจำตัว': id, 'ห้อง': x.cls, 'เลขที่': String(x.no || ''), 'ชื่อ – สกุล': (x.prefix || '') + norm_(x.name), 'PIN': p };
  });
  /* รายชื่อเหมือนเดิมทุกคน → ไม่ต้องเขียนซ้ำ */
  var cur = {}, cols = ['ห้อง', 'เลขที่', 'ชื่อ – สกุล', 'PIN'];
  table_(SH.stu).objs().forEach(function (o) { if (o['ภาคเรียน'] === term) cur[norm_(o['เลขประจำตัว'])] = cols.map(function (c) { return norm_(o[c]); }).join('|'); });
  var diff = rows.filter(function (r) { return cur[r['เลขประจำตัว']] !== cols.map(function (c) { return norm_(r[c]); }).join('|'); });
  /* คนที่ไม่อยู่ในห้องที่สอนแล้ว (ลาออก/ย้ายออก/ย้ายไปห้องที่ไม่ได้สอน) → เอาออกจากภาคเรียนนี้
     ดูเฉพาะห้องที่ SPK Pro มีรายชื่อ · ถ้าหายเกิน 5 คนพร้อมกันถือว่าข้อมูลผิดปกติ ไม่ลบเอง */
  var inSpk = {}, hasRoom = {}, gone = {}, goneTxt = '';
  list.forEach(function (x) { inSpk[norm_(x.id)] = 1; hasRoom[x.cls] = 1; });
  table_(SH.stu).objs().forEach(function (o) { var id = norm_(o['เลขประจำตัว']); if (o['ภาคเรียน'] === term && hasRoom[o['ห้อง']] && id && !inSpk[id]) gone[id] = norm_(o['ชื่อ – สกุล']) + ' ' + o['ห้อง']; });
  var goneIds = Object.keys(gone);
  if (goneIds.length > 5) { goneTxt = ' · ⚠️ ไม่พบใน SPK Pro ' + goneIds.length + ' คน (ไม่ลบให้ กรุณาตรวจรายชื่อ)'; goneIds = []; }
  if (goneIds.length) {
    var lk = LockService.getScriptLock(); lk.waitLock(30000);
    try { removeRows_(SH.stu, function (r, t) { return t.get(r, 'ภาคเรียน') === term && gone[t.get(r, 'เลขประจำตัว')]; }); } finally { lk.releaseLock(); }
    SMART_NEWSTU_ += goneIds.length;   // ให้คิดเวลาเรียนใหม่
    goneTxt = ' · เอาออก ' + goneIds.length + ' (' + goneIds.map(function (i) { return gone[i]; }).join(', ') + ')';
  }
  if (!diff.length) return 'รายชื่อ ' + term + ': ' + rows.length + ' คน' + (goneTxt || ' · ไม่มีอะไรเปลี่ยน');
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try { var res = upsert_(SH.stu, diff); } finally { lock.releaseLock(); }
  SMART_NEWSTU_ += res.added || 0;
  return 'รายชื่อ ' + term + ': ' + rows.length + ' คน · เพิ่มใหม่ ' + res.added + (made ? ' · สร้าง PIN ใหม่ ' + made : '') + goneTxt;
}

function smartApply_(sub, room, sess, docs, cut, keep) {
  var subId = sub['รหัสรายวิชา'];
  var stu = table_(SH.stu).objs().filter(function (o) { return o['ภาคเรียน'] === sub['ภาคเรียน'] && o['ห้อง'] === room; });
  if (!stu.length) return 'ไม่มีห้องนี้ในรายชื่อนักเรียนของสมุดคะแนน — ข้าม';
  var ids = stu.map(function (o) { return o['เลขประจำตัว']; }), stamp = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
  var rows = [], seen = {};
  var dk = function (v) { return v instanceof Date ? Utilities.formatDate(v, 'Asia/Bangkok', 'yyyy-MM-dd') : String(v || '').slice(0, 10); };
  if (cut) sess = sess.filter(function (x) { return String(x.date) >= cut; });
  sess.forEach(function (x) {
    var pd = docs['ss_period/' + x.date + '_' + x.ck] || {}, dd = (docs['ss_daily/' + x.date + '_' + x.ck] || {}).e || {};
    (x.periods || []).forEach(function (p) {
      var key = x.date + '|' + p; if (seen[key]) return; seen[key] = 1;
      var marks = pd['p' + p] || {}, r = { 'ขาด': [], 'สาย': [], 'ลา': [] };
      ids.forEach(function (id) {
        var st = marks[id];
        if (!st) { var d = dd[id] && dd[id].st; st = d === 'abs' ? 'abs' : d === 'leave' ? 'leave' : ''; }   // ไม่ได้เช็กรายคาบ → ใช้การมาโรงเรียน
        var g = SMART_MAP[st]; if (g && g !== 'มา') r[g].push(id);
      });
      rows.push({ 'รหัสรายวิชา': subId, 'ห้อง': room, 'วันที่': x.date, 'คาบที่': String(p), 'จำนวนคาบ': '1',
        'ขาด': r['ขาด'].join(' '), 'สาย': r['สาย'].join(' '), 'ลา': r['ลา'].join(' '), 'บันทึกเมื่อ': stamp + ' (SPK Pro)', 'ที่มา': 'SPK' });
    });
  });
  /* ข้อมูลเท่าเดิม (และไม่มีนักเรียนใหม่) → ไม่ต้องเขียนซ้ำ ไม่ต้องคิดคะแนนใหม่ */
  attSheet_();
  var mineRows = table_(ATT_SH).objs().filter(function (o) { return o['รหัสรายวิชา'] === subId && o['ห้อง'] === room; }), held = {}, nHeld = 0;
  if (keep) {   // ดึงอัตโนมัติ: คาบที่ครูเช็กเอง/ลบไว้ในแอป คงไว้ ไม่ทับด้วยข้อมูล SPK (กดดึงเองจากปุ่ม = แทนที่ทั้งหมดเหมือนเดิม)
    mineRows.forEach(function (o) {
      var s = srcOf_(o); if (s === 'SPK') return;
      var p0 = +o['คาบที่'] || 1, n = s === 'ลบ' ? 1 : Math.max(1, +o['จำนวนคาบ'] || 1);
      for (var q = 0; q < n; q++) held[dk(o['วันที่']) + '|' + (p0 + q)] = 1;
    });
    rows = rows.filter(function (o) { if (held[o['วันที่'] + '|' + o['คาบที่']]) { nHeld++; return false; } return true; });
  }
  var heldTxt = nHeld ? ' · คงคาบที่แก้เอง/ลบไว้ ' + nHeld + ' คาบ' : '';
  var inScope = function (o) { return (!cut || dk(o['วันที่']) >= cut) && (!keep || srcOf_(o) === 'SPK'); };
  var ls = function (v) { return String(v || '').split(/\s+/).filter(String).sort().join(' '); };
  var sig = function (o, src) { return [dk(o['วันที่']), String(o['คาบที่']), ls(o['ขาด']), ls(o['สาย']), ls(o['ลา']), src].join('|'); };
  var before = mineRows.filter(inScope).map(function (o) { return sig(o, srcOf_(o)); }).sort().join('\n');
  if (!SMART_NEWSTU_ && before === rows.map(function (o) { return sig(o, 'SPK'); }).sort().join('\n')) return rows.length + ' คาบ · ไม่มีอะไรเปลี่ยน' + heldTxt;
  /* กันข้อมูลหาย: ถ้า SPK Pro ส่งคาบมาน้อยกว่าครึ่งของที่มีอยู่ ถือว่าข้อมูลมาไม่ครบ ไม่เขียนทับ (การเข้าเรียนและคะแนนคงเดิม) */
  var had = mineRows.filter(function (o) { return inScope(o) && srcOf_(o) === 'SPK'; }).length;
  if (keep && had >= 3 && rows.length < had / 2) return '⚠️ SPK Pro ส่งมา ' + rows.length + ' คาบ จากเดิม ' + had + ' คาบ — ไม่เขียนทับให้ กรุณาตรวจใน SPK Pro';
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    removeRows_(ATT_SH, function (r, t) { return t.get(r, 'รหัสรายวิชา') === subId && t.get(r, 'ห้อง') === room &&
      inScope({ 'วันที่': t.get(r, 'วันที่'), 'ที่มา': t.get(r, 'ที่มา'), 'บันทึกเมื่อ': t.get(r, 'บันทึกเมื่อ') }); });
    if (rows.length) upsert_(ATT_SH, rows);
    var note = recalcAttendance_(subId, room);
  } finally { lock.releaseLock(); }
  return rows.length + ' คาบ' + (cut ? ' (ตั้งแต่ ' + cut + ')' : '') + ' · ' + note + heldTxt;
}

/* ---------- ดึงจาก SPK Pro อัตโนมัติทุกวัน (ครูเปิด/ปิดเองจากเมนู) ---------- */
function smartDaily() {
  var p = PropertiesService.getScriptProperties();
  try { smartSyncAll_(null, false, true); if (isFs_()) { fsFlush_(); fsViews_(); } p.deleteProperty('SMART_ERR'); }
  catch (e) { p.setProperty('SMART_ERR', Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') + ' ' + e.message); console.error(e); }
}

function toggleSmartAuto() {
  var ui = SpreadsheetApp.getUi();
  var ts = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'smartDaily'; });
  if (ts.length) {
    if (ui.alert('ปิดการดึงอัตโนมัติ', 'ตอนนี้ดึงจาก SPK Pro อัตโนมัติทุกวันเวลาประมาณ 18:00 น.\nต้องการปิดหรือไม่?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
    ts.forEach(function (t) { ScriptApp.deleteTrigger(t); });
    ui.alert('ปิดการดึงอัตโนมัติแล้ว — ยังกดปุ่ม 🔄 ดึง ในหน้าครูได้ตามปกติ');
    return;
  }
  if (!PropertiesService.getScriptProperties().getProperty('SMART_USER')) { ui.alert('กรุณาตั้งบัญชีก่อน: เมนู Sir\'Earth Class → เชื่อม SPK Pro'); return; }
  ScriptApp.newTrigger('smartDaily').timeBased().everyDays(1).atHour(18).inTimezone('Asia/Bangkok').create();
  ui.alert('เปิดการดึงอัตโนมัติแล้ว ✓\nระบบจะดึงเวลาเรียนจาก SPK Pro ทุกวัน ช่วง 18:00–19:00 น. และทับข้อมูลเช็กชื่อเดิมทุกห้อง\n(ปิดได้จากเมนูเดิม)');
}

/* ================= นักเรียนส่งงาน (ไฟล์เก็บใน Google Drive ของครู) ================= */
var SUBM_SH = 'ส่งงาน', SUBM_HEAD = ['รหัสรายการ', 'ชื่อรายการ', 'เลขประจำตัว', 'ห้อง', 'เลขที่', 'ชื่อ – สกุล', 'ส่งเมื่อ', 'จำนวนหน้า', 'ไฟล์', 'เปิดไฟล์'];

function submSheet_() {
  KEYS[SUBM_SH] = ['รหัสรายการ', 'เลขประจำตัว'];
  if (isFs_()) return null;
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(SUBM_SH);
  if (!sh) {
    sh = ss.insertSheet(SUBM_SH);
    sh.getRange(1, 1, 1, SUBM_HEAD.length).setValues([SUBM_HEAD]).setFontWeight('bold');
    sh.setFrozenRows(1); forget_(SUBM_SH);
  }
  return sh;
}
function submRows_(cached) { try { return table_(SUBM_SH, cached).objs(); } catch (e) { return []; } }

function sheetEnsureCol_(name, h) {
  var sh = SpreadsheetApp.getActive().getSheetByName(name), w = sh.getLastColumn();
  if (sh.getRange(1, 1, 1, w).getDisplayValues()[0].map(norm_).indexOf(h) < 0) { sh.getRange(1, w + 1).setValue(h).setFontWeight('bold'); forget_(name); }
}

function childFolder_(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function stuAuth_(tok) {
  if (isFs_() && String(tok || '').length > 100) return fbStudent_(tok);
  var id = tok ? CacheService.getScriptCache().get('stu_' + tok) : null;
  if (!id) throw new Error('SESSION หมดเวลา กรุณาออกแล้วเข้าสู่ระบบใหม่');
  return id;
}

/** ครูเปิด/ปิดรับงานของรายการ · opt = { due: 'yyyy-MM-dd HH:mm' หรือ '' , group: true/false } (ไม่ส่ง = คงเดิม) */
function adminSetSubmit(tok, itemId, open, opt) {
  auth_(tok);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    ensureCol_(SH.item, 'รับส่งงาน'); ensureCol_(SH.item, 'กำหนดส่ง'); ensureCol_(SH.item, 'งานกลุ่ม'); ensureCol_(SH.item, 'หน้าที่ต้องส่ง');
    var row = { 'รหัสรายการ': norm_(itemId), 'รับส่งงาน': open ? 'เปิด' : 'ปิด' };
    if (opt && opt.due != null) {
      var d = norm_(opt.due).replace('T', ' ');
      if (d && !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(d)) throw new Error('รูปแบบกำหนดส่งไม่ถูกต้อง');
      row['กำหนดส่ง'] = d;
    }
    if (opt && opt.group != null) row['งานกลุ่ม'] = opt.group ? 'กลุ่ม' : '';
    if (opt && opt.pages != null) { var pgn = parseInt(opt.pages, 10); row['หน้าที่ต้องส่ง'] = pgn > 0 && pgn < 1000 ? String(pgn) : ''; }   // จำนวนหน้าที่ต้องส่ง ('' = ไม่กำหนด)
    upsert_(SH.item, [row]);
    clearCache_();
    var it = table_(SH.item).objs().filter(function (o) { return o['รหัสรายการ'] === norm_(itemId); })[0] || {};
    return { open: it['รับส่งงาน'] === 'เปิด', due: norm_(it['กำหนดส่ง']), group: it['งานกลุ่ม'] === 'กลุ่ม', pages: +it['หน้าที่ต้องส่ง'] || 0 };
  } finally { lock.releaseLock(); }
}

/** 'yyyy-MM-dd HH:mm' (เวลาไทย) → Date */
function dueDate_(s) {
  var m = norm_(s).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 7, +m[5])) : null;
}
function duePassed_(it) { var d = dueDate_(it['กำหนดส่ง']); return !!d && new Date().getTime() > d.getTime(); }

/** นักเรียนส่งงานเป็น PDF ไฟล์เดียว (หน้าเว็บรวมรูป/ไฟล์ให้แล้ว) — ส่งใหม่จะแทนที่งานเดิม
 *  เก็บที่ โฟลเดอร์หลัก/งานนักเรียน/<รหัสวิชา ภาคเรียน>/<ชื่อแบบฝึก>/<ห้อง>/<ชื่อแบบฝึก>_<ห้อง>_เลขที่NN_<ชื่อ>.pdf */
function submitWork(tok, itemId, pdf, members) {
  var id = stuAuth_(tok); itemId = norm_(itemId);
  if (!pdf || !pdf.data) throw new Error('กรุณาเลือกไฟล์ก่อนส่ง');
  var it = table_(SH.item).objs().filter(function (o) { return o['รหัสรายการ'] === itemId; })[0];
  if (!it || it['รับส่งงาน'] !== 'เปิด') throw new Error('รายการนี้ปิดรับงานแล้ว');
  if (duePassed_(it)) throw new Error('เลยกำหนดส่งแล้ว (' + norm_(it['กำหนดส่ง']) + ' น.) ระบบปิดรับงาน');
  var sub = table_(SH.sub).objs().filter(function (s) { return s['รหัสรายวิชา'] === it['รหัสรายวิชา']; })[0] || {};
  var me = table_(SH.stu).objs().filter(function (o) { return o['เลขประจำตัว'] === id && o['ภาคเรียน'] === sub['ภาคเรียน']; })[0];
  if (!me) throw new Error('ไม่พบชื่อในรายวิชานี้');
  var group = [me];
  if (it['งานกลุ่ม'] === 'กลุ่ม' && members && members.length) {
    var want = {}; members.forEach(function (x) { want[norm_(x)] = 1; });
    table_(SH.stu).objs().forEach(function (o) {
      if (want[o['เลขประจำตัว']] && o['เลขประจำตัว'] !== id && o['ภาคเรียน'] === me['ภาคเรียน'] && o['ห้อง'] === me['ห้อง']) group.push(o);
    });
    group.sort(function (a, b) { return (+a['เลขที่'] || 0) - (+b['เลขที่'] || 0); });
  }
  var cfg = config_();
  if (!cfg.folder) throw new Error('ครูยังไม่ได้ตั้งโฟลเดอร์หลัก (ชีตตั้งค่า B5)');
  var safe = function (t) { return norm_(t).replace(/[\/\\:*?"<>|#]/g, '-'); };
  var itName = safe(it['ชื่อรายการ']) || itemId, room = safe(me['ห้อง']);
  var folder = childFolder_(childFolder_(childFolder_(childFolder_(DriveApp.getFolderById(folderId_(cfg.folder)), 'งานนักเรียน'),
    safe(sub['รหัสวิชา']) + ' ' + safe(sub['ภาคเรียน'])), itName), room);
  var fname = group.length > 1
    ? itName + '_' + room + '_กลุ่มเลขที่' + group.map(function (o) { return ('0' + o['เลขที่']).slice(-2); }).join('-') + '_ส่งโดย_' + norm_(me['ชื่อ – สกุล']) + '.pdf'
    : itName + '_' + room + '_เลขที่' + ('0' + me['เลขที่']).slice(-2) + '_' + norm_(me['ชื่อ – สกุล']) + '.pdf';
  var stamp = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm');
  var bytes = Utilities.base64Decode(String(pdf.data));
  if (bytes.length > 25 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 25 MB');
  var fp = cleanFp_(pdf.fp) + ' f' + Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, bytes).slice(0, 8).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  var file = folder.createFile(Utilities.newBlob(bytes, 'application/pdf', fname));
  var ids = [file.getId()], url = file.getUrl();
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    submSheet_(); ensureCol_(SUBM_SH, 'ส่งโดย'); ensureCol_(SUBM_SH, 'สมาชิกกลุ่ม'); ensureCol_(SUBM_SH, 'ลายนิ้วมือ');
    ['ขนาด', 'ครั้งที่ส่ง', 'หักคะแนน', 'เหตุผลหัก', 'ไม่ตรวจ', 'ตรวจสอบแล้ว', 'หารคะแนน'].forEach(function (h) { ensureCol_(SUBM_SH, h); });
    var gids = group.map(function (o) { return o['เลขประจำตัว']; }), inG = {}; gids.forEach(function (g) { inG[g] = 1; });
    var oldFiles = {}, prevN = 0, fsize = 0; try { fsize = file.getSize(); } catch (e) {}
    submRows_().forEach(function (o) { if (o['รหัสรายการ'] === itemId && inG[o['เลขประจำตัว']]) { prevN = Math.max(prevN, +o['ครั้งที่ส่ง'] || 1); norm_(o['ไฟล์']).split(/[\s,]+/).filter(String).forEach(function (f) { oldFiles[f] = 1; }); } });
    upsert_(SUBM_SH, group.map(function (o) {
      return { 'รหัสรายการ': itemId, 'ชื่อรายการ': it['ชื่อรายการ'], 'เลขประจำตัว': o['เลขประจำตัว'], 'ห้อง': o['ห้อง'], 'เลขที่': o['เลขที่'], 'ชื่อ – สกุล': o['ชื่อ – สกุล'],
        'ส่งเมื่อ': stamp, 'จำนวนหน้า': String(+pdf.pages || ''), 'ไฟล์': ids.join(' '), 'เปิดไฟล์': url,
        'ส่งโดย': group.length > 1 ? id : '', 'สมาชิกกลุ่ม': group.length > 1 ? gids.join(' ') : '', 'ลายนิ้วมือ': fp.trim(),
        'ขนาด': fsize ? String(fsize) : '', 'ครั้งที่ส่ง': String(prevN + 1), 'หักคะแนน': '', 'เหตุผลหัก': '', 'ไม่ตรวจ': '', 'ตรวจสอบแล้ว': '', 'หารคะแนน': '' };   // ส่งใหม่ = ไฟล์ใหม่ → ล้างผลตรวจสอบเดิม
    }));
    // ลบไฟล์เก่าที่ไม่มีใครอ้างถึงแล้ว (กันลบไฟล์ของกลุ่มอื่น)
    submRows_().forEach(function (o) { if (o['รหัสรายการ'] === itemId) norm_(o['ไฟล์']).split(/[\s,]+/).forEach(function (f) { delete oldFiles[f]; }); });
    Object.keys(oldFiles).forEach(function (f) { try { DriveApp.getFileById(f).setTrashed(true); } catch (e) {} });
    clearCache_();
    if (isFs_()) fsPatchSent_(group, itemId, id, stamp, +pdf.pages || 1);
  } finally { lock.releaseLock(); }
  return { at: stamp, n: +pdf.pages || 1, name: fname, by: group.length > 1 ? norm_(me['ชื่อ – สกุล']) : '',
    members: group.length > 1 ? group.map(function (o) { return o['เลขที่'] + '. ' + norm_(o['ชื่อ – สกุล']); }) : [] };
}

/** นักเรียนเปิดดูไฟล์งานที่ตัวเองส่ง (รวมงานกลุ่มที่มีชื่อตัวเอง) — ไฟล์ยังเป็นส่วนตัวใน Drive ของครู ไม่ได้แชร์ลิงก์ */
function stuWorkFile(tok, itemId) {
  var id = String(stuAuth_(tok)); itemId = norm_(itemId);
  var row = submRows_().filter(function (o) { return o['รหัสรายการ'] === itemId && String(o['เลขประจำตัว']) === id; })[0];
  var fid = row ? norm_(row['ไฟล์']).split(/[\s,]+/).filter(String)[0] : '';
  if (!fid) throw new Error('ไม่พบไฟล์งานที่ส่ง');
  var f = DriveApp.getFileById(fid);
  if (f.isTrashed()) throw new Error('ไฟล์นี้ถูกลบแล้ว');
  if (f.getSize() > 25 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 25 MB');
  return { b64: Utilities.base64Encode(f.getBlob().getBytes()), mime: f.getMimeType(), name: f.getName() };
}

/* ================= ครูอัปโหลดกระดาษคำตอบรายคน / ไฟล์ข้อสอบ-เฉลย (เก็บใน Drive แชร์แบบมีลิงก์ดูได้) ================= */
function safeName_(t) { return norm_(t).replace(/[\/\\:*?"<>|#]/g, '-'); }
function itemSub_(itemId) {
  var it = table_(SH.item).objs().filter(function (o) { return o['รหัสรายการ'] === norm_(itemId); })[0];
  if (!it) throw new Error('ไม่พบรายการ ' + itemId);
  var sub = table_(SH.sub).objs().filter(function (s) { return s['รหัสรายวิชา'] === it['รหัสรายวิชา']; })[0] || {};
  return { it: it, sub: sub };
}
function upFolder_(x, room) {
  var cfg = config_();
  if (!cfg.folder) throw new Error('ยังไม่ได้ตั้งโฟลเดอร์หลัก (ชีตตั้งค่า B5)');
  var f = childFolder_(childFolder_(childFolder_(DriveApp.getFolderById(folderId_(cfg.folder)), 'กระดาษคำตอบ'),
    safeName_(x.sub['รหัสวิชา']) + ' ' + safeName_(x.sub['ภาคเรียน'])), safeName_(x.it['ชื่อรายการ']) || x.it['รหัสรายการ']);
  return room ? childFolder_(f, safeName_(room)) : f;
}
function putPdf_(folder, name, b64) {
  var old = folder.getFilesByName(name); while (old.hasNext()) { try { old.next().setTrashed(true); } catch (e) {} }
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(String(b64)), 'application/pdf', name));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
  catch (e1) { try { file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e2) {} }
  return file.getId();
}
/** กระดาษคำตอบของนักเรียน 1 คน → คืน id ไฟล์ (ยังไม่ผูกกับคะแนน) */
function adminUploadSheet(tok, itemId, stuId, b64) {
  auth_(tok);
  var x = itemSub_(itemId), id = norm_(stuId);
  var me = table_(SH.stu).objs().filter(function (o) { return o['เลขประจำตัว'] === id && o['ภาคเรียน'] === x.sub['ภาคเรียน']; })[0];
  if (!me) throw new Error('ไม่พบนักเรียน ' + id);
  var name = (safeName_(x.it['ชื่อรายการ']) || itemId) + '_' + safeName_(me['ห้อง']) + '_เลขที่' + ('0' + me['เลขที่']).slice(-2) + '_' + norm_(me['ชื่อ – สกุล']) + '.pdf';
  return putPdf_(upFolder_(x, me['ห้อง']), name, b64);
}
/** ผูกไฟล์กับคะแนนทีเดียว: map = { เลขประจำตัว: idไฟล์ } */
function adminLinkSheets(tok, itemId, map) {
  auth_(tok); itemId = norm_(itemId);
  var rows = Object.keys(map || {}).map(function (id) { return { 'รหัสรายการ': itemId, 'เลขประจำตัว': id, 'ไฟล์ 1': map[id] }; });
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try { if (rows.length) upsert_(SH.sc, rows); clearCache_(); } finally { lock.releaseLock(); }
  return rows.length;
}
/** ไฟล์ข้อสอบ/เฉลยของรายการ (นักเรียนทุกคนเห็น) — b64 ว่าง = ลบ */
function adminSetExamFile(tok, itemId, b64, fname) {
  auth_(tok);
  var x = itemSub_(itemId), id = '';
  if (b64) id = putPdf_(upFolder_(x, null), (safeName_(x.it['ชื่อรายการ']) || itemId) + '_ข้อสอบ-เฉลย.pdf', b64);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    ensureCol_(SH.item, 'ไฟล์ข้อสอบ');
    if (!b64 && x.it['ไฟล์ข้อสอบ']) { try { DriveApp.getFileById(x.it['ไฟล์ข้อสอบ']).setTrashed(true); } catch (e) {} }
    upsert_(SH.item, [{ 'รหัสรายการ': x.it['รหัสรายการ'], 'ไฟล์ข้อสอบ': id }]);
    clearCache_();
  } finally { lock.releaseLock(); }
  return { id: id };
}

/* ================= ตรวจข้อสอบด้วยเครื่อง (กระดาษคำตอบ Newton Press) ================= */
function adminSaveOmr(tok, itemId, code) {
  auth_(tok);
  var x = itemSub_(itemId);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { ensureCol_(SH.item, 'แม่แบบตรวจ'); upsert_(SH.item, [{ 'รหัสรายการ': x.it['รหัสรายการ'], 'แม่แบบตรวจ': String(code || '') }]); clearCache_(); }
  finally { lock.releaseLock(); }
  return true;
}
/** บันทึกผลตรวจ: x = { itemId, qmax:[..], parts:'ชื่อ:เต็ม | …', full:null|ตัวเลข, rows:[{ id, score, qs:[..], ps:[..] }] } */
function adminSaveGraded(tok, x) {
  auth_(tok);
  var it = itemSub_(x.itemId).it, id = it['รหัสรายการ'];
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    ensureCol_(SH.sc, 'รายข้อ'); ensureCol_(SH.sc, 'รายส่วน');
    var ind = {}, ps = String(x.parts || ''); parts_(it['ส่วนย่อย']).forEach(function (p) { if (p.ind) ind[p.name] = p.ind; });   // คงตัวชี้วัดที่ผูกไว้กับพาร์ทชื่อเดิม
    if (Object.keys(ind).length) ps = parts_(ps).map(function (p) { return p.name + ':' + p.max + (ind[p.name] ? ':' + ind[p.name] : ''); }).join(' | ');
    var row = { 'รหัสรายการ': id, 'คะแนนเต็มรายข้อ': (x.qmax || []).join(','), 'ส่วนย่อย': ps };
    if (x.full != null && Number(x.full) > 0) row['คะแนนเต็ม'] = String(x.full);
    upsert_(SH.item, [row]);
    var rows = (x.rows || []).filter(function (r) { return /^\d{4,6}$/.test(String(r.id)); }).map(function (r) {
      return { 'รหัสรายการ': id, 'เลขประจำตัว': String(r.id), 'คะแนน': String(r.score), 'สถานะ': '', 'รายข้อ': (r.qs || []).join(','), 'รายส่วน': (r.ps || []).join(',') };
    });
    if (rows.length) upsert_(SH.sc, rows, ['ไฟล์ 1', 'ไฟล์ 2']);
    clearCache_();
  } finally { lock.releaseLock(); }
  return rows.length;
}

/* ================= ✨ ให้ AI (Claude) ตรวจงานที่นักเรียนส่ง — ครูตรวจทานก่อนบันทึกทุกครั้ง ================= */
var AI_MODEL = 'claude-sonnet-5-5';
function aiKey_() { return PropertiesService.getScriptProperties().getProperty('ANTHROPIC_KEY') || ''; }
/** สถานะ AI ของรายการ: มีคีย์ไหม · เกณฑ์ · ไฟล์เฉลย */
function adminAiInfo(tok, itemId) {
  auth_(tok);
  var it = table_(SH.item).objs().filter(function (o) { return o['รหัสรายการ'] === norm_(itemId); })[0] || {};
  var r = null; try { r = JSON.parse(it['เกณฑ์ AI'] || 'null'); } catch (e) {}
  var d = {}; try { d = JSON.parse(it['ร่าง Claude'] || '{}') || {}; } catch (e) {}
  return { hasKey: !!aiKey_(), model: AI_MODEL, rubric: r, key: it['เฉลย AI'] || '', keyFallback: it['ไฟล์ข้อสอบ'] || '', queue: it['คิว Claude'] || '', draft: d };
}
/** หน้าแรกครู: สถานะทุกรายการของวิชา (ใครมีคะแนนแล้ว · ใครส่งงานแล้ว · ประกาศ · รับงาน · คิว Claude) */
function adminTodo(tok, subId) {
  auth_(tok);
  var out = {};
  table_(SH.item).objs().forEach(function (o) {
    if (o['รหัสรายวิชา'] !== subId) return;
    var d = {}; try { d = JSON.parse(o['ร่าง Claude'] || '{}') || {}; } catch (e) {}
    out[o['รหัสรายการ']] = { sc: [], sub: [], pub: o['ประกาศ'] === 'เปิด', open: o['รับส่งงาน'] === 'เปิด', due: norm_(o['กำหนดส่ง']), omr: !!o['แม่แบบตรวจ'], q: o['คิว Claude'] || '', dn: Object.keys(d) };
  });
  var sc = table_(SH.sc);
  sc.rows.forEach(function (r) { var x = out[sc.get(r, 'รหัสรายการ')]; if (x && (norm_(sc.get(r, 'คะแนน')) !== '' || norm_(sc.get(r, 'สถานะ')) !== '')) x.sc.push(String(sc.get(r, 'เลขประจำตัว'))); });
  submRows_().forEach(function (o) { var x = out[o['รหัสรายการ']]; if (!x) return; var sid = String(o['เลขประจำตัว']), fl = norm_(o['ไฟล์']).split(/[\s,]+/).filter(String)[0]; x.sub.push(sid); if (fl) (x.fl = x.fl || {})[sid] = fl; });
  return out;
}
/* ----- ตรวจโดย Claude ในแชต (ไม่ใช้ API · ไม่มีค่าใช้จ่าย) ----- */
function aiSetItem_(itemId, row) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { Object.keys(row).forEach(function (k) { ensureCol_(SH.item, k); }); row['รหัสรายการ'] = norm_(itemId); upsert_(SH.item, [row]); clearCache_(); } finally { lock.releaseLock(); }
}
/** state: 'รอตรวจ' | 'ตรวจแล้ว' | '' (ยกเลิก) */
function adminQueue(tok, itemId, state) {
  auth_(tok); itemSub_(itemId);
  var v = state ? state + '|' + Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') : '';
  aiSetItem_(itemId, { 'คิว Claude': v });
  return v;
}
function adminQueueList(tok) {
  auth_(tok);
  return table_(SH.item).objs().filter(function (o) { return /^รอตรวจ/.test(o['คิว Claude'] || ''); }).map(function (o) { return { id: o['รหัสรายการ'], q: o['คิว Claude'] }; });
}
/** อ่านไฟล์งาน/เฉลย (PDF หรือรูป) ให้หน้าครูแสดงบนจอ */
function adminFileB64(tok, fileId) {
  auth_(tok);
  var f = DriveApp.getFileById(norm_(fileId)), mt = f.getMimeType();
  if (!/pdf|image/.test(mt)) throw new Error('ไฟล์นี้ไม่ใช่ PDF/รูป');
  if (f.getSize() > 25 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 25 MB');
  return { b64: Utilities.base64Encode(f.getBlob().getBytes()), mime: mt, name: f.getName() };
}
/** บันทึกผลตรวจร่าง (ยังไม่ลงคะแนน) map = { เลขประจำตัว: {criteria,total,note,flag,file} } · replace=true ล้างของเดิม */
function adminAiDraft(tok, itemId, map, replace) {
  auth_(tok);
  var it = itemSub_(itemId).it, d = {};
  if (!replace) try { d = JSON.parse(it['ร่าง Claude'] || '{}') || {}; } catch (e) {}
  Object.keys(map || {}).forEach(function (k) { if (map[k]) d[k] = map[k]; else delete d[k]; });
  var s = JSON.stringify(d); if (s.length > (isFs_() ? 600000 : 48000)) throw new Error('ผลตรวจยาวเกินไป ลดความยาวเหตุผลลง');
  aiSetItem_(itemId, { 'ร่าง Claude': s });
  return Object.keys(d).length;
}
/** ครูวางคีย์ Claude API เอง (เก็บในคุณสมบัติสคริปต์ ไม่ส่งกลับไปหน้าเว็บ) · ส่ง '' = ลบ */
function adminSetAiKey(tok, key) {
  auth_(tok); key = norm_(key);
  if (key && !/^sk-ant-[\w-]{20,}$/.test(key)) throw new Error('รูปแบบคีย์ไม่ถูกต้อง (ต้องขึ้นต้นด้วย sk-ant-)');
  var p = PropertiesService.getScriptProperties(); if (key) p.setProperty('ANTHROPIC_KEY', key); else p.deleteProperty('ANTHROPIC_KEY');
  return { hasKey: !!key };
}
/** บันทึกเกณฑ์ (JSON) และไฟล์เฉลยของครู (PDF, ไม่แชร์ให้นักเรียน) */
function adminSetAiConf(tok, itemId, rubric, keyB64, keyName) {
  auth_(tok);
  var x = itemSub_(itemId), row = { 'รหัสรายการ': x.it['รหัสรายการ'] };
  if (rubric) row['เกณฑ์ AI'] = JSON.stringify(rubric);
  if (keyB64) {
    var f = childFolder_(upFolder_(x, null), 'เฉลยสำหรับ AI (ไม่แชร์)'), nm = (safeName_(x.it['ชื่อรายการ']) || itemId) + '_เฉลยครู.pdf';
    var old = f.getFilesByName(nm); while (old.hasNext()) { try { old.next().setTrashed(true); } catch (e) {} }
    row['เฉลย AI'] = f.createFile(Utilities.newBlob(Utilities.base64Decode(String(keyB64)), 'application/pdf', nm)).getId();
  } else if (keyB64 === '') row['เฉลย AI'] = '';
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { ensureCol_(SH.item, 'เกณฑ์ AI'); ensureCol_(SH.item, 'เฉลย AI'); upsert_(SH.item, [row]); clearCache_(); } finally { lock.releaseLock(); }
  return { key: row['เฉลย AI'] != null ? row['เฉลย AI'] : (x.it['เฉลย AI'] || '') };
}
/** ตรวจงาน 1 ไฟล์ของนักเรียน → { criteria:[{name,max,score,reason}], total, note, flag } (ยังไม่บันทึก) */
function adminAiGrade(tok, itemId, stuId) {
  auth_(tok);
  var key = aiKey_(); if (!key) throw new Error('ยังไม่ได้ใส่คีย์ Claude API');
  var x = itemSub_(itemId), it = x.it, id = norm_(stuId);
  var sb = submRows_().filter(function (o) { return o['รหัสรายการ'] === it['รหัสรายการ'] && o['เลขประจำตัว'] === id; })[0];
  if (!sb) throw new Error('นักเรียนยังไม่ได้ส่งงาน');
  var fid = norm_(sb['ไฟล์']).split(/[\s,]+/).filter(String)[0]; if (!fid) throw new Error('ไม่พบไฟล์งาน');
  var rub = null; try { rub = JSON.parse(it['เกณฑ์ AI'] || 'null'); } catch (e) {}
  if (!rub || !rub.length) throw new Error('ยังไม่ได้บันทึกเกณฑ์การให้คะแนน');
  var full = num_(it['คะแนนเต็ม']) || 0, b64 = function (fileId) { return Utilities.base64Encode(DriveApp.getFileById(fileId).getBlob().getBytes()); };
  var content = [], keyId = it['เฉลย AI'] || it['ไฟล์ข้อสอบ'] || '';
  if (keyId) {
    content.push({ type: 'text', text: 'ไฟล์ที่ 1: เฉลย/ต้นฉบับของครู (ใช้เทียบความถูกต้อง)' });
    content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: b64(keyId) }, cache_control: { type: 'ephemeral' } });
  }
  content.push({ type: 'text', text: (keyId ? 'ไฟล์ที่ 2' : 'ไฟล์') + ': งานของนักเรียน (ลายมือ สแกน/ถ่ายรูป)' });
  content.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: b64(fid) } });
  content.push({ type: 'text', text: 'ตรวจงานนี้ตามเกณฑ์ แล้วตอบเป็น JSON อย่างเดียว' });
  var sys = 'คุณเป็นครูคณิตศาสตร์ระดับมัธยมปลายที่ตรวจงานอย่างยุติธรรมและสม่ำเสมอ งานชื่อ "' + it['ชื่อรายการ'] + '" คะแนนเต็ม ' + full + '\n' +
    (keyId ? 'เทียบคำตอบและวิธีทำกับเฉลยของครู ถ้าวิธีต่างจากเฉลยแต่ถูกต้องทางคณิตศาสตร์ให้นับว่าถูก\n' : 'ไม่มีเฉลยแนบมา ให้แก้โจทย์เองอย่างระมัดระวังก่อนตัดสิน\n') +
    'เกณฑ์ (ให้คะแนนทีละ 0.5):\n' + rub.map(function (r, i) { return (i + 1) + ') ' + r.name + ' เต็ม ' + r.max + ' — ' + r.desc; }).join('\n') + '\n' +
    'ถ้าภาพเบลอ/อ่านไม่ออก/ไม่ใช่งานนี้ ให้ใส่เหตุผลใน flag และให้คะแนนเท่าที่ตัดสินได้จริง ห้ามเดา\n' +
    'ตอบ JSON รูปแบบนี้เท่านั้น: {"criteria":[{"name":"ชื่อเกณฑ์","score":0,"reason":"เหตุผลสั้น ๆ ระบุเลขข้อ"}],"note":"ข้อความถึงนักเรียน 1–2 ประโยค ชมสิ่งที่ทำดีและบอกสิ่งที่ควรแก้","flag":""}';
  var res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({ model: AI_MODEL, max_tokens: 1500, system: sys, messages: [{ role: 'user', content: content }] })
  });
  var code = res.getResponseCode(), body = res.getContentText(), j = null;
  try { j = JSON.parse(body); } catch (e) {}
  if (code !== 200) throw new Error('AI ตอบกลับผิดพลาด (' + code + '): ' + ((j && j.error && j.error.message) || body.slice(0, 160)));
  var txt = (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('');
  var m = txt.match(/\{[\s\S]*\}/), out = null; try { out = JSON.parse(m ? m[0] : txt); } catch (e) { throw new Error('อ่านผลจาก AI ไม่ได้: ' + txt.slice(0, 120)); }
  var crit = rub.map(function (r) {
    var g = (out.criteria || []).filter(function (c) { return norm_(c.name) === norm_(r.name); })[0] || {};
    var s = Math.max(0, Math.min(+r.max || 0, Math.round((+g.score || 0) * 2) / 2));
    return { name: r.name, max: +r.max || 0, score: s, reason: norm_(g.reason) };
  });
  var tot = crit.reduce(function (a, c) { return a + c.score; }, 0), mx = crit.reduce(function (a, c) { return a + c.max; }, 0);
  if (mx && full && Math.abs(mx - full) > 1e-9) tot = Math.round(tot / mx * full * 100) / 100;   // เกณฑ์รวมไม่เท่าคะแนนเต็ม → เทียบสัดส่วน
  var u = j.usage || {};
  return { criteria: crit, total: tot, note: norm_(out.note).slice(0, 300), flag: norm_(out.flag), file: fid,
    tokens: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0) };
}

/** หลังนักเรียนส่งงาน (Firestore): แก้หน้าของนักเรียนในกลุ่มให้ขึ้นว่าส่งแล้ว โดยไม่ต้องคำนวณใหม่ทั้งหมด */
function fsPatchSent_(group, itemId, byId, stamp, pages) {
  var gids = group.map(function (o) { return o['เลขประจำตัว']; }), me = group.filter(function (o) { return o['เลขประจำตัว'] === byId; })[0] || group[0];
  var label = function (o) { return o['เลขที่'] + '. ' + o['ชื่อ – สกุล']; }, docs = [];
  fsBatchGet_('v', gids).forEach(function (doc) {
    var data; try { data = JSON.parse(doc.j); } catch (e) { return; }
    (data.terms || []).forEach(function (t) { (t.subjects || []).forEach(function (s) { (s.items || []).forEach(function (o) {
      if (o.id !== itemId) return;
      o.sent = { at: stamp, n: pages };
      if (group.length > 1) { o.sent.members = group.map(label); o.sent.by = doc.id === byId ? 'คุณ' : label(me); }
    }); }); });
    docs.push({ c: 'v', id: doc.id, data: { j: JSON.stringify(data), at: Date.now() } });
  });
  if (docs.length) fsCommit_(docs);
}

/* ================= จัดการนักเรียน · ภาคเรียน · รายวิชา (ทำในแอปได้เลย ไม่ต้องแก้ชีต) ================= */
function mgPin_() { return String(1000 + Math.floor(Math.random() * 9000)); }
function mgRoomNorm_(r) {
  r = norm_(r).replace(/\s+/g, '');
  var m = r.match(/^(?:ม\.?)?(\d)\/(\d{1,2})$/); return m ? 'ม.' + m[1] + '/' + (+m[2]) : r;
}
/** ภาคเรียนทั้งหมด: นักเรียนแยกห้อง + รายวิชา */
function adminRoster(tok) {
  auth_(tok);
  var T = {}, get = function (t) { return T[t] = T[t] || { term: t, rooms: {}, subs: [] }; };
  table_(SH.stu).objs().forEach(function (o) {
    var t = o['ภาคเรียน']; if (!t || !o['เลขประจำตัว']) return;
    var R = get(t).rooms, r = o['ห้อง'] || '(ไม่ระบุห้อง)';
    (R[r] = R[r] || []).push({ id: o['เลขประจำตัว'], no: +o['เลขที่'] || 0, name: o['ชื่อ – สกุล'], pin: o['PIN'] || '' });
  });
  var items = table_(SH.item).objs();
  table_(SH.sub).objs().forEach(function (s) {
    if (!s['รหัสรายวิชา'] || !s['ภาคเรียน']) return;
    get(s['ภาคเรียน']).subs.push({ id: s['รหัสรายวิชา'], code: s['รหัสวิชา'], name: s['ชื่อวิชา'], teacher: s['ครูผู้สอน'] || '', status: s['สถานะ'] || 'เปิด',
      rooms: norm_(s['ห้องที่สอน']).split(',').map(norm_).filter(String), w: PERIODS.map(function (p) { return s[p] || ''; }),
      items: items.filter(function (it) { return it['รหัสรายวิชา'] === s['รหัสรายวิชา']; }).length });
  });
  return Object.keys(T).sort(function (a, b) { return termKey_(b) - termKey_(a); }).map(function (t) {
    var R = T[t].rooms;
    return { term: t, subs: T[t].subs, rooms: Object.keys(R).sort(function (a, b) { return a.localeCompare(b, 'th', { numeric: true }); }).map(function (r) {
      return { room: r, students: R[r].sort(function (a, b) { return a.no - b.no || (a.id < b.id ? -1 : 1); }) };
    }) };
  });
}
/** เพิ่ม/แก้นักเรียนของภาคเรียน rows=[{id, room, no, name, pin?}] · คนใหม่ได้ PIN อัตโนมัติ (ใช้ PIN เดิมถ้าเคยมี) */
function adminRosterSave(tok, term, rows) {
  auth_(tok); term = norm_(term);
  if (!/^\d\/\d{4}$/.test(term)) throw new Error('ภาคเรียนต้องเป็นรูปแบบ 1/2569');
  var pins = {}; table_(SH.stu).objs().forEach(function (o) { if (o['PIN'] && !pins[o['เลขประจำตัว']]) pins[o['เลขประจำตัว']] = o['PIN']; });
  var out = [], bad = [], fresh = 0;
  (rows || []).forEach(function (r) {
    var id = norm_(r.id).replace(/\D/g, ''), name = norm_(r.name), room = mgRoomNorm_(r.room);
    if (!/^\d{4,6}$/.test(id)) { bad.push((r.name || '?') + ': เลขประจำตัวไม่ถูกต้อง'); return; }
    if (!name || !room) { bad.push(id + ': ไม่มีชื่อหรือห้อง'); return; }
    var pin = norm_(r.pin) || pins[id]; if (!pin) { pin = mgPin_(); fresh++; } pins[id] = pin;
    out.push({ 'ภาคเรียน': term, 'เลขประจำตัว': id, 'ห้อง': room, 'เลขที่': String(+r.no || ''), 'ชื่อ – สกุล': name, 'PIN': pin });
  });
  if (out.length) upsert_(SH.stu, out);
  clearCache_();
  return { saved: out.length, fresh: fresh, bad: bad };
}
/** เอานักเรียนออกจากภาคเรียน (ลาออก/ย้ายออก) — คะแนนเดิมยังเก็บไว้ */
function adminRosterRemove(tok, term, ids) {
  auth_(tok); term = norm_(term); var k = {}; (ids || []).forEach(function (i) { k[norm_(i)] = 1; });
  removeRows_(SH.stu, function (r, t) { return t.get(r, 'ภาคเรียน') === term && k[t.get(r, 'เลขประจำตัว')]; });
  clearCache_(); return Object.keys(k).length;
}
/** ตั้ง PIN ใหม่ (ทุกภาคเรียนของคนนั้น) → คืน { เลขประจำตัว: PIN ใหม่ } */
function adminPinReset(tok, ids) {
  auth_(tok); var want = {}, out = {}; (ids || []).forEach(function (i) { want[norm_(i)] = mgPin_(); });
  var rows = table_(SH.stu).objs().filter(function (o) { return want[o['เลขประจำตัว']]; }).map(function (o) { out[o['เลขประจำตัว']] = want[o['เลขประจำตัว']]; return { 'ภาคเรียน': o['ภาคเรียน'], 'เลขประจำตัว': o['เลขประจำตัว'], 'PIN': want[o['เลขประจำตัว']] }; });
  if (rows.length) upsert_(SH.stu, rows);
  clearCache_(); return out;
}
/** สร้าง/แก้รายวิชา s = { id?, term, code, name, rooms:[], teacher, w:[4 ช่วง], status } */
function adminSubjectSave(tok, s) {
  auth_(tok); s = s || {};
  var term = norm_(s.term), code = norm_(s.code), name = norm_(s.name);
  if (!/^\d\/\d{4}$/.test(term)) throw new Error('ภาคเรียนต้องเป็นรูปแบบ 1/2569');
  if (!code || !name) throw new Error('กรุณาใส่รหัสวิชาและชื่อวิชา');
  var subs = table_(SH.sub).objs(), id = norm_(s.id);
  if (!id) {
    id = code + '-' + term.replace('/', '-');
    if (subs.some(function (x) { return x['รหัสรายวิชา'] === id; })) throw new Error('มีวิชา ' + code + ' ในภาคเรียน ' + term + ' แล้ว');
  } else if (!subs.some(function (x) { return x['รหัสรายวิชา'] === id; })) throw new Error('ไม่พบรายวิชา ' + id);
  var w = s.w || [], row = { 'รหัสรายวิชา': id, 'ภาคเรียน': term, 'รหัสวิชา': code, 'ชื่อวิชา': name,
    'ห้องที่สอน': (s.rooms || []).map(mgRoomNorm_).filter(String).join(', '), 'ครูผู้สอน': norm_(s.teacher), 'สถานะ': s.status === 'ปิด' ? 'ปิด' : 'เปิด' };
  PERIODS.forEach(function (p, i) { if (w[i] !== undefined) row[p] = norm_(w[i]); });
  upsert_(SH.sub, [row]); clearCache_();
  return id;
}
/** เปิดภาคเรียนใหม่: p = { from, to, mode: 'copy'|'promote'|'none', subs: [{ from: รหัสรายวิชาเดิม, code, name, rooms:[] }] } */
function adminTermCreate(tok, p) {
  auth_(tok); p = p || {};
  var from = norm_(p.from), to = norm_(p.to);
  if (!/^\d\/\d{4}$/.test(to)) throw new Error('ภาคเรียนใหม่ต้องเป็นรูปแบบ 1/2569');
  if (from === to) throw new Error('ภาคเรียนใหม่ต้องไม่ซ้ำกับภาคเดิม');
  var stu = table_(SH.stu).objs(), have = {}, rows = [], grad = 0;
  stu.forEach(function (o) { if (o['ภาคเรียน'] === to) have[o['เลขประจำตัว']] = 1; });
  var up = function (r) { var m = String(r).match(/^ม\.(\d)\/(\d+)$/); if (!m) return r; return +m[1] >= 6 ? null : 'ม.' + (+m[1] + 1) + '/' + m[2]; };
  if (p.mode === 'copy' || p.mode === 'promote') stu.forEach(function (o) {
    if (o['ภาคเรียน'] !== from || have[o['เลขประจำตัว']]) return;
    var r = p.mode === 'promote' ? up(o['ห้อง']) : o['ห้อง']; if (!r) { grad++; return; }
    rows.push({ 'ภาคเรียน': to, 'เลขประจำตัว': o['เลขประจำตัว'], 'ห้อง': r, 'เลขที่': o['เลขที่'], 'ชื่อ – สกุล': o['ชื่อ – สกุล'], 'PIN': o['PIN'] });
  });
  if (rows.length) upsert_(SH.stu, rows);
  var subs = table_(SH.sub).objs(), items = table_(SH.item).objs(), made = [], newItems = [], grpRows = [], p5 = null, p5Rows = [];
  (p.subs || []).forEach(function (x) {
    var src = subs.filter(function (s) { return s['รหัสรายวิชา'] === norm_(x.from); })[0] || {};
    var w = PERIODS.map(function (q) { return src[q] || ''; });
    var code = norm_(x.code || src['รหัสวิชา']), id = code + '-' + to.replace('/', '-');
    var fresh = !subs.some(function (s) { return s['รหัสรายวิชา'] === id; });
    if (fresh) adminSubjectSave(tok, { term: to, code: code, name: x.name || src['ชื่อวิชา'], rooms: x.rooms || [], teacher: src['ครูผู้สอน'], w: w });   // มีแล้ว = ข้าม
    made.push(id);
    var idMap = {};   // รหัสรายการเดิม → ใหม่
    if (fresh && x.items !== false && norm_(src['กลุ่มคะแนน'])) grpRows.push({ 'รหัสรายวิชา': id, 'กลุ่มคะแนน': norm_(src['กลุ่มคะแนน']) });   // กลุ่มคะแนน (เช่น แบบฝึกรวม 5 คะแนน) ตามวิชาเดิม
    if (x.items !== false) items.forEach(function (it) {   // คัดลอกโครงสร้างคะแนน (รายการสอบ/เวลาเรียน ไม่รวมแบบฝึก ไม่รวมคะแนน)
      if (it['รหัสรายวิชา'] !== src['รหัสรายวิชา'] || it['หมวด'] === EX_CAT) return;
      var o = {}; FS_ITEM_DEF.forEach(function (h) { if (it[h] !== undefined && !/ไฟล์|โฟลเดอร์/.test(h)) o[h] = it[h]; });
      o['รหัสรายการ'] = id + '-' + String(it['รหัสรายการ']).replace(/^.*-/, ''); o['รหัสรายวิชา'] = id; o['ประกาศ'] = 'ปิด';
      if (fresh && norm_(it['กลุ่ม'])) o['กลุ่ม'] = norm_(it['กลุ่ม']);   // อยู่ในกลุ่มคะแนนเดิม (คัดลอกกลุ่มไปด้วยด้านล่าง)
      if (!items.some(function (z) { return z['รหัสรายการ'] === o['รหัสรายการ']; })) newItems.push(o);
      idMap[it['รหัสรายการ']] = o['รหัสรายการ'];
    });
    if (fresh && code.replace(/\s/g, '') === norm_(src['รหัสวิชา']).replace(/\s/g, '')) {   // วิชาเดิม (สอนซ้ำปีถัดไป): คัดลอกคำอธิบายรายวิชา ตัวชี้วัด หน่วยกิต และการผูกตัวชี้วัด (ไม่รวมคุณลักษณะรายคน/วันเริ่ม/ครูที่ปรึกษา)
      if (!p5) p5 = pp5Rows_();
      var po = p5.filter(function (r) { return r['รหัสรายวิชา'] === src['รหัสรายวิชา']; })[0];
      if (po) {
        var m0 = pp5J_(po['ผูกตัวชี้วัด'], {}), m1 = {}; Object.keys(m0 || {}).forEach(function (k) { if (idMap[k]) m1[idMap[k]] = m0[k]; });
        p5Rows.push({ 'รหัสรายวิชา': id, 'คำอธิบาย': po['คำอธิบาย'] || '', 'ตัวชี้วัด': po['ตัวชี้วัด'] || '', 'ผูกตัวชี้วัด': JSON.stringify(m1), 'หน่วยกิต': po['หน่วยกิต'] || '',
          'แก้ไขเมื่อ': Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') });
      }
    }
  });
  if (grpRows.length) { ensureCol_(SH.sub, 'กลุ่มคะแนน'); upsert_(SH.sub, grpRows); }
  if (newItems.length) { stCols_(); upsert_(SH.item, newItems); }
  if (p5Rows.length) upsert_(PP5_SH, p5Rows);
  clearCache_();
  return { students: rows.length, graduated: grad, subjects: made, items: newItems.length, pp5: p5Rows.length };
}
/* ================= ข้อมูล ปพ.5 ของแต่ละรายวิชา (คำอธิบายรายวิชา ตัวชี้วัด ประเมินคุณลักษณะ) =================
 * เก็บแยกจากตารางรายวิชา (ตารางรายวิชาถูกแทนที่เมื่อซิงก์จากชีต) · แถว "__tpl" = ไฟล์แบบฟอร์ม ปพ.5 ของโรงเรียน */
var PP5_SH = 'ข้อมูล ปพ.5', PP5_HEAD = ['รหัสรายวิชา', 'คำอธิบาย', 'ตัวชี้วัด', 'ผูกตัวชี้วัด', 'คุณลักษณะ', 'หน่วยกิต', 'วันเริ่ม', 'ครูที่ปรึกษา', 'ไฟล์', 'ชื่อไฟล์', 'แก้ไขเมื่อ'];
function pp5Sheet_() {
  KEYS[PP5_SH] = ['รหัสรายวิชา'];
  if (isFs_()) return;
  var ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(PP5_SH);
  if (!sh) { sh = ss.insertSheet(PP5_SH); sh.getRange(1, 1, 1, PP5_HEAD.length).setValues([PP5_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); forget_(PP5_SH); }
  PP5_HEAD.forEach(function (h) { ensureCol_(PP5_SH, h); });
}
function pp5Rows_() { pp5Sheet_(); try { return table_(PP5_SH).objs(); } catch (e) { return []; } }
function pp5J_(s, d) { try { var v = JSON.parse(norm_(s) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
/** ข้อมูล ปพ.5 ของรายวิชา: { desc, outs:[ข้อความตัวชี้วัด], map:{รหัสรายการ:'1,2'}, attr:{เลขประจำตัว:'18 ตัว (0-3 หรือ -)'}, credit, start, adv:{ห้อง:ชื่อ}, tplName } */
function adminPp5Get(tok, subId) {
  auth_(tok); subId = norm_(subId);
  var rows = pp5Rows_(), o = rows.filter(function (r) { return r['รหัสรายวิชา'] === subId; })[0] || {}, t = rows.filter(function (r) { return r['รหัสรายวิชา'] === '__tpl'; })[0] || {};
  var dsc = norm_(o['คำอธิบาย']), dj = /^"/.test(dsc) ? pp5J_(dsc, dsc) : dsc;
  return { desc: String(dj || ''), outs: pp5J_(o['ตัวชี้วัด'], []), map: pp5J_(o['ผูกตัวชี้วัด'], {}), attr: pp5J_(o['คุณลักษณะ'], {}),
    credit: o['หน่วยกิต'] || '', start: o['วันเริ่ม'] || '', adv: pp5J_(o['ครูที่ปรึกษา'], {}), tplName: t['ชื่อไฟล์'] || '' };
}
/** บันทึกเฉพาะส่วนที่ส่งมา · attr/adv รวมกับของเดิม (ค่า null = ลบของคนนั้น/ห้องนั้น) */
function adminPp5Save(tok, subId, p) {
  auth_(tok); subId = norm_(subId); p = p || {};
  if (!subId || subId === '__tpl') throw new Error('ไม่พบรายวิชา');
  var cur = adminPp5Get(tok, subId), row = { 'รหัสรายวิชา': subId, 'แก้ไขเมื่อ': Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') };
  if (p.desc !== undefined) row['คำอธิบาย'] = JSON.stringify(String(p.desc == null ? '' : p.desc).replace(/\r/g, '').trim().slice(0, 6000));   // JSON: เก็บการขึ้นบรรทัดไว้
  if (p.outs !== undefined) row['ตัวชี้วัด'] = JSON.stringify((p.outs || []).map(function (x) { return norm_(x).slice(0, 500); }).filter(String).slice(0, 20));
  if (p.map !== undefined) { var m = {}; Object.keys(p.map || {}).forEach(function (k) { var v = norm_(p.map[k]).replace(/[^\d,]/g, ''); if (v) m[k] = v; }); row['ผูกตัวชี้วัด'] = JSON.stringify(m); }
  if (p.attr !== undefined) {
    var a = cur.attr; Object.keys(p.attr || {}).forEach(function (k) { var v = p.attr[k]; if (v == null || !/[0-3]/.test(v)) delete a[k]; else a[k] = String(v).replace(/[^0-3-]/g, '-').slice(0, 18); });
    row['คุณลักษณะ'] = JSON.stringify(a);
  }
  if (p.credit !== undefined) row['หน่วยกิต'] = norm_(p.credit);
  if (p.start !== undefined) row['วันเริ่ม'] = norm_(p.start);
  if (p.adv !== undefined) { var d = cur.adv; Object.keys(p.adv || {}).forEach(function (k) { if (norm_(p.adv[k])) d[k] = norm_(p.adv[k]); else delete d[k]; }); row['ครูที่ปรึกษา'] = JSON.stringify(d); }
  upsert_(PP5_SH, [row]);
  return adminPp5Get(tok, subId);
}
/** ไฟล์แบบฟอร์ม ปพ.5 ที่เก็บไว้ในระบบ (ใช้ได้ทุกเครื่อง) */
function adminPp5Tpl(tok) { auth_(tok); var t = pp5Rows_().filter(function (r) { return r['รหัสรายวิชา'] === '__tpl'; })[0] || {}; return { b64: t['ไฟล์'] || '', name: t['ชื่อไฟล์'] || '' }; }
function adminPp5SetTpl(tok, b64, name) {
  auth_(tok); b64 = String(b64 || '');
  if (!isFs_()) throw new Error('เก็บแบบฟอร์มในระบบได้เฉพาะเมื่อใช้ Firebase');
  if (!b64 || b64.length > 900000) throw new Error('ไฟล์แบบฟอร์มใหญ่เกิน 650 KB');
  upsert_(PP5_SH, [{ 'รหัสรายวิชา': '__tpl', 'ไฟล์': b64, 'ชื่อไฟล์': norm_(name) || 'ปพ.5.xlsx', 'แก้ไขเมื่อ': Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') }]);
  return norm_(name);
}
/* ================= ตรวจงานซ้ำ (ส่งไฟล์ของเพื่อน) =================
 * ลายนิ้วมือ = แฮชของเส้นลายมือ/รูปถ่ายในไฟล์ (หน้าเว็บคำนวณตอนส่ง) + แฮชทั้งไฟล์ (f…)
 * งาน 2 ชิ้นที่มีลายนิ้วมือร่วมกัน = เนื้อหาเดียวกัน แม้ชื่อไฟล์/ลำดับในไฟล์ต่างกัน */
function cleanFp_(t) {
  var u = {}; norm_(t).split(/\s+/).forEach(function (x) { if (/^(n0|[sj][0-9a-f]{16})$/.test(x)) u[x] = 1; /* n0 = ตรวจแล้วแต่ไม่มีเส้นลายมือแยก (เช่น สแกน) */ });
  return Object.keys(u).sort().slice(0, 60).join(' ');
}
/** คืน { เลขประจำตัว: ['ม.6-3 เลขที่ 5 ชื่อ', …] } เฉพาะคนที่รอยลายมือในไฟล์เป็นเส้นเดียวกับของคนอื่น (ไม่นับสมาชิกกลุ่มเดียวกัน)
 *  พื้นใบงาน = ลายนิ้วมือที่มีในงานตั้งแต่ 4 ชิ้นขึ้นไป (หรือเกิน 40%) เช่น แบบฝึกที่ครูแจกให้เขียนทับ → ตัดออกก่อนเทียบ
 *  "ไฟล์เดียวกัน" = เป็นไฟล์เดียวกันทั้งไฟล์ หรือรอยเขียนตรงกันตั้งแต่ 80% ของไฟล์ที่ใหญ่กว่า
 *  "บางหน้า" (ป้ายลงท้าย ~) = รอยเขียนตรงกันตั้งแต่ 3 หน้า และตั้งแต่ 60% ของไฟล์ที่เล็กกว่า
 *  เขียนเนื้อหาเหมือนกันด้วยลายมือตัวเอง ไม่นับว่าซ้ำ */
function submDups_(rows) {
  var F = {}, by = {};   // ไฟล์ → { rows:[], toks:{}, fs:{} } · ลายนิ้วมือ → { ไฟล์: 1 }
  rows.forEach(function (o) {
    var fk = norm_(o['ไฟล์']) || o['เลขประจำตัว'], f = F[fk] || (F[fk] = { rows: [], toks: {}, fs: {} }); f.rows.push(o);
    norm_(o['ลายนิ้วมือ']).split(/\s+/).forEach(function (t) { if (!t || t === 'n0') return; if (/^f/.test(t)) f.fs[t] = 1; else f.toks[t] = 1; });
  });
  var keys = Object.keys(F), N = keys.filter(function (k) { return Object.keys(F[k].toks).length; }).length;   // นับเฉพาะไฟล์ที่มีลายนิ้วมือ
  keys.forEach(function (fk) { Object.keys(F[fk].toks).forEach(function (t) { (by[t] = by[t] || {})[fk] = 1; }); });
  var lim = Math.max(3, N * 0.4), out = {};
  keys.forEach(function (fk) {
    var own = {}; Object.keys(F[fk].toks).forEach(function (t) { var g = Object.keys(by[t]).length; if (!(g >= 4 || g > lim || (N >= 3 && g === N))) own[t] = 1; });
    F[fk].own = own; F[fk].n = Object.keys(own).length;
  });
  var same = function (A, B) {   // 2 = ไฟล์เดียวกัน · 1 = บางหน้า · 0 = ไม่ซ้ำ
    for (var t in A.fs) if (B.fs[t]) return 2;
    if (!A.n || !B.n) return 0;
    var sh = 0; for (var k in A.own) if (B.own[k]) sh++;
    return 0;   // ธ.ค. 2569: ไม่ตัดสินจากเส้นลายมือในไฟล์แล้ว (แจ้งผิดเมื่อหลายคนเขียนทับไฟล์ฉบับเดียวกัน) — ป้ายอัตโนมัติ = ไฟล์เดียวกันทุกไบต์เท่านั้น ที่เหลือใช้ปุ่มตรวจไฟล์ซ้ำในหน้าครู
  };
  keys.forEach(function (fk) {
    var lab = [];
    keys.forEach(function (k) { var lv = k !== fk ? same(F[fk], F[k]) : 0; if (lv) F[k].rows.forEach(function (o) { lab.push(norm_(o['ห้อง']) + ' เลขที่ ' + norm_(o['เลขที่']) + ' ' + norm_(o['ชื่อ – สกุล']) + (lv === 1 ? ' ~' : '')); }); });
    if (lab.length) F[fk].rows.forEach(function (o) { out[o['เลขประจำตัว']] = lab; });
  });
  return out;
}
/** ครูบันทึกผลตรวจสอบงานที่ส่ง (การ์ด 🔔): หักคะแนน + เหตุผล · ไม่ให้ Claude ตรวจ · ตรวจสอบแล้ว — ids = เลขประจำตัว (งานกลุ่มส่งมาทั้งกลุ่ม) */
function adminSubFlag(tok, itemId, ids, f) {
  auth_(tok); itemId = norm_(itemId); f = f || {};
  ['หักคะแนน', 'เหตุผลหัก', 'ไม่ตรวจ', 'ตรวจสอบแล้ว', 'หารคะแนน'].forEach(function (h) { ensureCol_(SUBM_SH, h); });
  var want = {}; [].concat(ids || []).forEach(function (i) { want[String(i)] = 1; });
  var d = Math.round((+f.ded || 0) * 100) / 100; if (!(d >= 0 && d <= 1000)) throw new Error('คะแนนที่หักไม่ถูกต้อง');
  var dv = Math.round(+f.div || 1); if (!(dv >= 1 && dv <= 50)) throw new Error('ตัวหารคะแนนไม่ถูกต้อง');
  var rows = [];
  submRows_().forEach(function (o) {
    if (o['รหัสรายการ'] !== itemId || !want[String(o['เลขประจำตัว'])]) return;
    rows.push({ 'รหัสรายการ': itemId, 'เลขประจำตัว': o['เลขประจำตัว'], 'หักคะแนน': d ? String(d) : '', 'เหตุผลหัก': norm_(f.note).slice(0, 200), 'ไม่ตรวจ': f.skip ? '1' : '', 'ตรวจสอบแล้ว': f.chk ? '1' : '', 'หารคะแนน': dv > 1 ? String(dv) : '' });
  });
  if (rows.length) { upsert_(SUBM_SH, rows); clearCache_(); }
  return rows.length;
}
/** ขนาดไฟล์ของงานที่ส่งก่อนมีคอลัมน์ "ขนาด" (อ่านจาก Drive ครั้งเดียวแล้วเก็บ) — ทำงานฝั่ง Apps Script เท่านั้น */
function adminFileSizes(tok, itemId) {
  auth_(tok); itemId = norm_(itemId); ensureCol_(SUBM_SH, 'ขนาด');
  var rows = [], out = {}, memo = {}, t0 = new Date().getTime();
  submRows_().forEach(function (o) {
    if (o['รหัสรายการ'] !== itemId || +o['ขนาด'] > 0 || new Date().getTime() - t0 > 200000) return;
    var f = norm_(o['ไฟล์']).split(/[\s,]+/).filter(String)[0]; if (!f) return;
    if (memo[f] == null) { try { memo[f] = DriveApp.getFileById(f).getSize(); } catch (e) { memo[f] = 0; } }
    if (memo[f] > 0) { rows.push({ 'รหัสรายการ': itemId, 'เลขประจำตัว': o['เลขประจำตัว'], 'ขนาด': String(memo[f]) }); out[o['เลขประจำตัว']] = memo[f]; }
  });
  if (rows.length) { upsert_(SUBM_SH, rows); clearCache_(); }
  return out;
}
/** ครูกด "ตรวจงานซ้ำ": เก็บลายนิ้วมือที่หน้าเว็บคำนวณจากไฟล์เดิม (งานที่ส่งก่อนมีระบบนี้) map = { เลขประจำตัว: 'sxxxx jxxxx' } */
function adminSetPrints(tok, itemId, map) {
  auth_(tok); itemId = norm_(itemId); ensureCol_(SUBM_SH, 'ลายนิ้วมือ');
  var rows = [];
  submRows_().forEach(function (o) {
    if (o['รหัสรายการ'] !== itemId || !map || map[o['เลขประจำตัว']] == null) return;
    var keep = norm_(o['ลายนิ้วมือ']).split(/\s+/).filter(function (t) { return /^f/.test(t); });
    var v = (cleanFp_(map[o['เลขประจำตัว']]) + ' ' + keep.join(' ')).trim();
    if (v !== norm_(o['ลายนิ้วมือ'])) rows.push({ 'รหัสรายการ': itemId, 'เลขประจำตัว': o['เลขประจำตัว'], 'ลายนิ้วมือ': v });
  });
  if (rows.length) { upsert_(SUBM_SH, rows); clearCache_(); }
  return rows.length;
}

/** ครูลบงานที่นักเรียนส่ง (ทั้งกลุ่มที่ใช้ไฟล์เดียวกัน) · ไฟล์ย้ายไปถังขยะของ Drive · คืน { ids: [เลขประจำตัวที่ลบ] } */
function adminDeleteSubmission(tok, itemId, stuId) {
  auth_(tok); itemId = norm_(itemId); stuId = norm_(stuId);
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var rows = submRows_().filter(function (o) { return o['รหัสรายการ'] === itemId; });
    var me = rows.filter(function (o) { return o['เลขประจำตัว'] === stuId; })[0];
    if (!me) throw new Error('ไม่พบงานที่ส่งของเลขประจำตัว ' + stuId);
    var files = norm_(me['ไฟล์']).split(/[\s,]+/).filter(String), same = {};
    files.forEach(function (f) { same[f] = 1; });
    var kill = {}; kill[stuId] = 1;
    rows.forEach(function (o) { if (norm_(o['ไฟล์']).split(/[\s,]+/).some(function (f) { return same[f]; })) kill[o['เลขประจำตัว']] = 1; });
    removeRows_(SUBM_SH, function (r, t) { return t.get(r, 'รหัสรายการ') === itemId && kill[t.get(r, 'เลขประจำตัว')]; });
    files.forEach(function (f) { try { DriveApp.getFileById(f).setTrashed(true); } catch (e) {} });
    clearCache_();
    return { ids: Object.keys(kill) };
  } finally { lock.releaseLock(); }
}

/* ================= 📚 สื่อการสอน (ไฟล์อยู่ใน Google Drive · ตาราง "สื่อการสอน" แยกตามรหัสวิชา) =================
 * แถว: รหัสสื่อ | รหัสวิชา | ชื่อ | หัวข้อ | ประเภท (สื่อ/ใบงาน/ข้อสอบ/เฉลย) | ชนิด | ไฟล์ (id Drive) | ลิงก์ | ห้อง ('' = ครูเท่านั้น · * = ทุกห้อง · ม.5/2,ม.5/4)
 *      | ดาวน์โหลด (ได้) | แชร์ (ลิงก์) | ขนาด | ลำดับ | เพิ่มเมื่อ · แถว F:รหัสวิชา = โฟลเดอร์ Drive ของวิชา */
var MEDIA_SH = 'สื่อการสอน', MEDIA_LIB = 'คลัง', MEDIA_TYPES = ['สื่อ', 'ใบงาน', 'ข้อสอบ', 'เฉลย'];
/** อ่านตารางสื่อใหม่จาก Firestore (กันอัปโหลดพร้อมกันหลายไฟล์แล้วเขียนทับกัน) — เฉพาะฝั่ง Apps Script */
function mediaFresh_() { if (isFs_() && BK_() !== 'fsc' && !FSW_[MEDIA_SH]) { delete FSD_[MEDIA_SH]; FS_TC_ = {}; } }
/** เขียนลง Firestore ก่อนปลดล็อก — ไม่งั้นคำขออื่นที่อ่านระหว่างนี้จะเขียนทับแถวที่เพิ่งเพิ่ม */
function mediaCommit_() { if (isFs_() && BK_() !== 'fsc') fsFlush_(); }
function mediaRows_() { try { return table_(MEDIA_SH, true).objs(); } catch (e) { return []; } }
function mediaKind_(mime, name) {
  mime = String(mime || ''); name = String(name || '').toLowerCase();
  if (/google-apps\.presentation/.test(mime)) return 'gslides';
  if (/google-apps\.document/.test(mime)) return 'gdoc';
  if (/google-apps\.spreadsheet/.test(mime)) return 'gsheet';
  if (/pdf/.test(mime) || /\.pdf$/.test(name)) return 'pdf';
  if (/presentation|powerpoint|keynote/.test(mime) || /\.(pptx?|key)$/.test(name)) return 'slide';
  if (/wordprocessing|msword|opendocument\.text/.test(mime) || /\.docx?$/.test(name)) return 'doc';
  if (/spreadsheet|excel|csv/.test(mime) || /\.(xlsx?|csv)$/.test(name)) return 'sheet';
  if (/^image\//.test(mime)) return 'image';
  if (/^video\//.test(mime)) return 'video';
  if (/^audio\//.test(mime)) return 'audio';
  return 'file';
}
/** 🪄 เดาประเภทจากชื่อไฟล์ (ไม่เจอคำ → ดูชื่อโฟลเดอร์) เฉลย > ข้อสอบ > ใบงาน > สื่อ — ต้องตรงกับ medGuessType ในหน้าครู */
function mediaType_(name, folder) {
  var one = function (t) {
    var n = String(t || '').replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[_.]+/g, ' ');
    return /เฉลย|answer|\bans(wer)?[\s_-]*key\b|\bkeys?\b|solutions?|\bsol\b|\bans\b/i.test(n) ? 'เฉลย'
      : /ข้อสอบ|แบบทดสอบ|สอบ\s*(ย่อย|กลาง|ปลาย|แก้|เก็บ|ซ่อม)|กลางภาค|ปลายภาค|ก่อนเรียน|หลังเรียน|\bpre-?test|\bpost-?test|\bexams?\b|\bquiz|\btests?\b|\bmidterm|\bfinal exam/i.test(n) ? 'ข้อสอบ'
      : /ใบงาน|แบบฝึก|ใบกิจกรรม|กิจกรรมที่|การบ้าน|worksheet|exercise|homework|assignment|\bhw\b|\bws\b|practice/i.test(n) ? 'ใบงาน'
      : /สรุป|ใบความรู้|สไลด์|เนื้อหา|บทเรียน|คลิป|วิดีโอ|slides?|summary|notes?|lecture|video/i.test(n) ? 'สื่อ' : '';
  };
  var f = String(folder || '').split(/\s+\/\s+/).reverse(), r = one(name);   // ดูชื่อไฟล์ก่อน แล้วค่อยดูโฟลเดอร์จากชั้นในสุด
  for (var i = 0; !r && i < f.length; i++) r = one(f[i]);
  return r || 'สื่อ';
}
function mediaOut_(o) {
  return { id: o['รหัสสื่อ'], name: o['ชื่อ'] || '', topic: o['หัวข้อ'] || '', type: o['ประเภท'] || 'สื่อ', kind: o['ชนิด'] || 'file', file: o['ไฟล์'] || '', url: o['ลิงก์'] || '',
           vis: norm_(o['ห้อง']), manual: o['ตั้งเอง'] === 'ใช่', tags: o['แท็ก'] || '', dl: o['ดาวน์โหลด'] === 'ได้', shared: o['แชร์'] === 'ลิงก์', size: +o['ขนาด'] || 0, order: +o['ลำดับ'] || 0, at: o['เพิ่มเมื่อ'] || '' };
}
function mediaNeedFs_() { if (!isFs_()) throw new Error('เมนูสื่อการสอนใช้ได้เมื่อเปิดระบบ Firebase'); }
/** รายการสื่อของวิชา (รหัสวิชา เช่น ค32102) */
function adminMedia(tok, code) {
  auth_(tok); code = norm_(code);
  var rows = mediaRows_().filter(function (o) { return o['รหัสวิชา'] === code; }), f = rows.filter(function (o) { return o['รหัสสื่อ'] === 'F:' + code; })[0];
  return { code: code, folder: f ? f['ไฟล์'] : '', folders: rows.filter(function (o) { return /^P:/.test(o['รหัสสื่อ']) && o['หัวข้อ']; }).map(function (o) { return o['หัวข้อ']; }),
           list: rows.filter(function (o) { return !/^[FPV]:/.test(o['รหัสสื่อ']); }).map(mediaOut_) };
}
function mediaVis_(v) {
  v = norm_(v); if (v === '*' || !v) return v;
  return v.split(',').map(norm_).filter(String).map(function (r) { return /^ม\./.test(r) ? r : 'ม.' + r; }).join(',');
}
/** แก้รายละเอียด (ได้หลายรายการ) หรือเพิ่มลิงก์ — x = { ids?: [..], id?, name?, topic?, type?, vis?, dl?, url? } */
function adminMediaSave(tok, code, x) {
  auth_(tok); mediaNeedFs_(); code = norm_(code); x = x || {};
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var have = {}, rows = [];
    mediaRows_().forEach(function (o) { if (o['รหัสวิชา'] === code) have[o['รหัสสื่อ']] = o; });
    var ids = x.ids || (x.id ? [x.id] : []);
    if (!ids.length) {   // 🔗 เพิ่มลิงก์
      var url = norm_(x.url); if (!/^https?:\/\//i.test(url)) throw new Error('ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://');
      if (!norm_(x.name)) throw new Error('กรุณาใส่ชื่อ');
      var fid = (url.match(/\/(?:file|presentation|document|spreadsheets)\/d\/([\w-]{20,})/) || [])[1];
      var kind = /youtu\.?be/i.test(url) ? 'video' : /presentation\/d\//.test(url) ? 'gslides' : /document\/d\//.test(url) ? 'gdoc' : /spreadsheets\/d\//.test(url) ? 'gsheet' : fid ? 'file' : 'link';
      ids = ['L' + Date.now().toString(36) + Math.floor(Math.random() * 1e4)];
      have[ids[0]] = { 'รหัสสื่อ': ids[0], 'รหัสวิชา': code, 'ชนิด': kind, 'ลิงก์': fid && kind !== 'video' ? '' : url, 'ไฟล์': fid && kind !== 'video' ? fid : '', 'เพิ่มเมื่อ': Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') };
      rows.push(have[ids[0]]);
    }
    ids.forEach(function (id) {
      var cur = have[id]; if (!cur) throw new Error('ไม่พบสื่อ ' + id);
      var r = rows.indexOf(cur) >= 0 ? cur : { 'รหัสสื่อ': id };
      if (x.name != null && ids.length === 1) { if (!norm_(x.name)) throw new Error('กรุณาใส่ชื่อ'); r['ชื่อ'] = norm_(x.name); }
      if (x.topic != null) r['หัวข้อ'] = mediaPath_(x.topic);
      if (x.type != null) {
        var ty = MEDIA_TYPES.indexOf(norm_(x.type)) >= 0 ? norm_(x.type) : mediaType_(norm_(x.name != null ? x.name : cur['ชื่อ']), norm_(x.topic != null ? x.topic : cur['หัวข้อ']));
        if (ids.length === 1 && rows.indexOf(cur) < 0 && ty !== cur['ประเภท']) r['ตั้งเอง'] = 'ใช่';   // ครูเปลี่ยนเอง → จัดอัตโนมัติจะไม่ทับ
        r['ประเภท'] = ty;
      }
      if (x.vis != null) r['ห้อง'] = mediaVis_(x.vis);
      if (x.dl != null) r['ดาวน์โหลด'] = x.dl ? 'ได้' : '';
      if (x.order != null) r['ลำดับ'] = String(+x.order || 0);
      if (rows.indexOf(r) < 0) rows.push(r);
    });
    if (x.vis != null && code === MEDIA_LIB) {   // จำห้องที่เคยเปิดให้เห็น → สร้างหน้านักเรียนห้องนั้นใหม่เมื่อซ่อน
      var mk = have['V:' + code] || {}, R = {};
      (norm_(mk['ห้อง']) + ',' + mediaVis_(x.vis)).split(',').forEach(function (r) { if (norm_(r)) R[norm_(r)] = 1; });
      rows.push({ 'รหัสสื่อ': 'V:' + code, 'รหัสวิชา': code, 'ห้อง': Object.keys(R).join(',') });
    }
    if (rows.length) upsert_(MEDIA_SH, rows);
    return adminMedia(tok, code);
  } finally { lock.releaseLock(); }
}
/** เอาออกจากรายการ (ไฟล์ใน Drive ยังอยู่) */
function adminMediaDel(tok, code, ids) {
  auth_(tok); mediaNeedFs_(); code = norm_(code); var k = {}; (ids || []).forEach(function (id) { k[id] = 1; });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { removeRows_(MEDIA_SH, function (r, t) { return t.get(r, 'รหัสวิชา') === code && k[t.get(r, 'รหัสสื่อ')]; }); }
  finally { lock.releaseLock(); }
  return adminMedia(tok, code);
}
function mediaFolder_(code) {
  var f = mediaRows_().filter(function (o) { return o['รหัสสื่อ'] === 'F:' + code; })[0];
  if (f && f['ไฟล์']) return DriveApp.getFolderById(f['ไฟล์']);
  var cfg = config_(); if (!cfg.folder) throw new Error('ยังไม่ได้ตั้งโฟลเดอร์หลักของระบบ');
  var top = childFolder_(DriveApp.getFolderById(folderId_(cfg.folder)), 'สื่อการสอน');
  return code === MEDIA_LIB ? top : childFolder_(top, safeName_(code));
}
/** แชร์ลิงก์ (ดูได้) + กันดาวน์โหลดถ้าไม่อนุญาต */
function mediaShareFile_(fid, dl) {
  var f = DriveApp.getFileById(fid), ok = true;
  try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
  catch (e1) { try { f.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e2) { ok = false; } }
  try { Drive.Files.update({ copyRequiresWriterPermission: !dl }, fid); } catch (e3) {}
  return ok;
}
/** ⬆️ อัปโหลดไฟล์จากเครื่อง → โฟลเดอร์วิชา (หัวข้อ = โฟลเดอร์ย่อย) · meta = { topic, type, vis, dl } */
function adminMediaUpload(tok, code, b64, name, mime, meta) {
  auth_(tok); mediaNeedFs_(); code = norm_(code); meta = meta || {}; name = safeName_(name) || 'ไฟล์';
  var folder = mediaFolder_(code);   // หัวข้อ "หน่วย 1 / ใบงาน" → โฟลเดอร์ซ้อน
  norm_(meta.topic).split(/\s+\/\s+/).forEach(function (t) { if (norm_(t)) folder = childFolder_(folder, safeName_(t)); });
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(String(b64)), mime || 'application/octet-stream', name));
  var vis = mediaVis_(meta.vis), type = MEDIA_TYPES.indexOf(norm_(meta.type)) >= 0 ? norm_(meta.type) : mediaType_(name, meta.hint || norm_(meta.topic)), sh = '';
  sh = mediaShareFile_(file.getId(), !!meta.dl) ? 'ลิงก์' : '';   // แชร์แบบมีลิงก์ทันที → ครูเปิดดูได้เร็ว (นักเรียนเห็นเฉพาะไฟล์ที่ครูเปิดให้ห้อง)
  var row = { 'รหัสสื่อ': 'D:' + file.getId(), 'รหัสวิชา': code, 'ชื่อ': name.replace(/\.[^.]{1,5}$/, ''), 'หัวข้อ': mediaPath_(meta.topic), 'ประเภท': type, 'ชนิด': mediaKind_(mime, name),
              'ไฟล์': file.getId(), 'ห้อง': vis, 'ดาวน์โหลด': meta.dl ? 'ได้' : '', 'แชร์': sh, 'ขนาด': String(file.getSize()), 'เพิ่มเมื่อ': Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { mediaFresh_(); upsert_(MEDIA_SH, [row]); mediaCommit_(); } finally { lock.releaseLock(); }
  return { id: row['รหัสสื่อ'] };
}
/** 📁 ดึงไฟล์ทั้งหมดจากโฟลเดอร์ Drive ของวิชา (โฟลเดอร์ย่อย = หัวข้อ) · folderUrl = เชื่อมโฟลเดอร์ที่มีอยู่แล้ว (ไม่ใส่ = โฟลเดอร์ของระบบ) */
function adminMediaScan(tok, code, folderUrl) {
  auth_(tok); mediaNeedFs_(); code = norm_(code);
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    mediaFresh_();
    if (norm_(folderUrl)) {
      var fid = folderId_(folderUrl), fd;
      try { fd = DriveApp.getFolderById(fid); fd.getName(); } catch (e) { throw new Error('เปิดโฟลเดอร์นี้ไม่ได้ — ตรวจลิงก์โฟลเดอร์ Google Drive'); }
      upsert_(MEDIA_SH, [{ 'รหัสสื่อ': 'F:' + code, 'รหัสวิชา': code, 'ไฟล์': fid, 'ชื่อ': fd.getName() }]);
    }
    var root = mediaFolder_(code), have = {}, rows = [], t0 = Date.now(), more = false;
    mediaRows_().forEach(function (o) { if (o['ไฟล์']) have[o['ไฟล์']] = 1; });
    var walk = function (folder, topic) {
      var fs = folder.getFiles();
      while (fs.hasNext()) {
        if (rows.length >= 300 || Date.now() - t0 > 240000) { more = true; return; }
        var f = fs.next(), id = f.getId(); if (have[id] || f.isTrashed()) continue; have[id] = 1;
        var nm = f.getName(), type = mediaType_(nm, topic);
        rows.push({ 'รหัสสื่อ': 'D:' + id, 'รหัสวิชา': code, 'ชื่อ': nm.replace(/\.[^.]{1,5}$/, ''), 'หัวข้อ': topic, 'ประเภท': type, 'ชนิด': mediaKind_(f.getMimeType(), nm),
          'ไฟล์': id, 'ห้อง': '', 'ดาวน์โหลด': '', 'แชร์': mediaShareFile_(id, false) ? 'ลิงก์' : '', 'ขนาด': String(f.getSize() || 0),
          'เพิ่มเมื่อ': Utilities.formatDate(f.getDateCreated(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm') });
      }
      var subs = folder.getFolders(); while (subs.hasNext() && !more) { var s = subs.next(); walk(s, topic ? topic + ' / ' + s.getName() : s.getName()); }
    };
    walk(root, '');
    if (rows.length) upsert_(MEDIA_SH, rows);
    mediaCommit_();
    return { added: rows.length, more: more, folder: root.getName(), url: root.getUrl() };
  } finally { lock.releaseLock(); }
}
/** แชร์ไฟล์ให้นักเรียนเปิดได้ (เรียกเมื่อเปิดให้ห้องเห็น / เปลี่ยนสิทธิ์ดาวน์โหลด) */
function adminMediaShare(tok, code, ids) {
  auth_(tok); mediaNeedFs_(); code = norm_(code); var k = {}; (ids || []).forEach(function (id) { k[id] = 1; });
  var rows = [], fail = 0;
  mediaRows_().forEach(function (o) {
    if (o['รหัสวิชา'] !== code || !k[o['รหัสสื่อ']] || !o['ไฟล์']) return;
    var ok = false; try { ok = mediaShareFile_(o['ไฟล์'], o['ดาวน์โหลด'] === 'ได้'); } catch (e) { ok = false; }
    if (ok) rows.push({ 'รหัสสื่อ': o['รหัสสื่อ'], 'แชร์': 'ลิงก์' }); else fail++;
  });
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { mediaFresh_(); if (rows.length) upsert_(MEDIA_SH, rows); mediaCommit_(); } finally { lock.releaseLock(); }
  return { ok: rows.length, fail: fail };
}
/** 🪄 จัดประเภทใหม่จากชื่อไฟล์/โฟลเดอร์ (ข้ามไฟล์ที่ครูตั้งเอง) · path = เฉพาะโฟลเดอร์นี้ ('' = ทั้งหมด) · force = ทับที่ตั้งเองด้วย */
function adminMediaAuto(tok, code, path, force) {
  auth_(tok); mediaNeedFs_(); code = norm_(code); path = norm_(path);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var rows = [], n = {};
    mediaRows_().forEach(function (o) {
      if (o['รหัสวิชา'] !== code || /^[FPV]:/.test(o['รหัสสื่อ'])) return;
      var t = o['หัวข้อ'] || ''; if (path && t !== path && t.indexOf(path + ' / ') !== 0) return;
      if (o['ตั้งเอง'] === 'ใช่' && !force) return;
      var ty = mediaType_(o['ชื่อ'] || '', t);
      if (ty !== (o['ประเภท'] || 'สื่อ')) { rows.push({ 'รหัสสื่อ': o['รหัสสื่อ'], 'ประเภท': ty, 'ตั้งเอง': force ? '' : o['ตั้งเอง'] || '' }); n[ty] = (n[ty] || 0) + 1; }
    });
    if (rows.length) upsert_(MEDIA_SH, rows);
    var r = adminMedia(tok, code); r.changed = rows.length; r.by = n; return r;
  } finally { lock.releaseLock(); }
}
/** บันทึกผลการจัดอัตโนมัติที่ครูเลือก: [{ id, type?, topic?, tags? }] */
function adminMediaApply(tok, code, list) {
  auth_(tok); mediaNeedFs_(); code = norm_(code);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var have = {}; mediaRows_().forEach(function (o) { if (o['รหัสวิชา'] === code) have[o['รหัสสื่อ']] = o; });
    var rows = (list || []).filter(function (x) { return have[x.id]; }).map(function (x) {
      var r = { 'รหัสสื่อ': x.id };
      if (x.type && MEDIA_TYPES.indexOf(x.type) >= 0) r['ประเภท'] = x.type;
      if (x.topic != null) r['หัวข้อ'] = mediaPath_(x.topic);
      if (x.tags != null) r['แท็ก'] = norm_(x.tags);
      if (x.name) r['ชื่อ'] = norm_(x.name);
      return r;
    });
    if (rows.length) upsert_(MEDIA_SH, rows);
    return adminMedia(tok, code);
  } finally { lock.releaseLock(); }
}
/** ย้ายสื่อเดิมที่ผูกรายวิชาไว้ → คลังสื่อของครู (ทำครั้งเดียว) */
function adminMediaMigrate(tok) {
  auth_(tok); mediaNeedFs_();
  var old = mediaRows_().filter(function (o) { return o['รหัสวิชา'] !== MEDIA_LIB && !/^[FV]:/.test(o['รหัสสื่อ']); });
  if (!old.length) return 0;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var k = {}; old.forEach(function (o) { k[o['รหัสสื่อ']] = 1; });
    removeRows_(MEDIA_SH, function (r, t) { return k[t.get(r, 'รหัสสื่อ')]; });
    upsert_(MEDIA_SH, old.map(function (o) {
      var c = {}; for (var h in o) c[h] = o[h]; c['รหัสวิชา'] = MEDIA_LIB;
      if (/^P:/.test(o['รหัสสื่อ'])) c['รหัสสื่อ'] = 'P:' + MEDIA_LIB + ':' + o['หัวข้อ'];
      return c;
    }));
    return old.length;
  } finally { lock.releaseLock(); }
}
/* ---------- 📁 จัดการโฟลเดอร์ในแอป (หัวข้อ "หน่วย 1 / ใบงาน") ---------- */
function mediaPath_(p) { return norm_(p).split(/\s+\/\s+/).map(norm_).filter(String).join(' / '); }
function mediaUnder_(t, path) { t = t || ''; return !path || t === path || t.indexOf(path + ' / ') === 0; }
/** x = { op: 'add', path } สร้างโฟลเดอร์ว่าง · { op: 'rename', from, to } · { op: 'del', path } เอาทุกไฟล์ในโฟลเดอร์ออกจากรายการ */
function adminMediaFolder(tok, code, x) {
  auth_(tok); mediaNeedFs_(); code = norm_(code); x = x || {};
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var rows = mediaRows_().filter(function (o) { return o['รหัสวิชา'] === code && !/^[FV]:/.test(o['รหัสสื่อ']); }), out = { ids: [] };
    if (x.op === 'add') {
      var p = mediaPath_(x.path); if (!p) throw new Error('กรุณาใส่ชื่อโฟลเดอร์');
      upsert_(MEDIA_SH, [{ 'รหัสสื่อ': 'P:' + code + ':' + p, 'รหัสวิชา': code, 'หัวข้อ': p }]);
    } else if (x.op === 'rename') {
      var from = mediaPath_(x.from), to = mediaPath_(x.to); if (!from || !to) throw new Error('กรุณาใส่ชื่อโฟลเดอร์');
      if (mediaUnder_(to, from) && to !== from) throw new Error('ย้ายโฟลเดอร์ไปไว้ในตัวเองไม่ได้');
      var up = [], kill = {};
      rows.forEach(function (o) {
        var t = o['หัวข้อ'] || ''; if (!mediaUnder_(t, from)) return;
        var nt = to + t.slice(from.length);
        if (/^P:/.test(o['รหัสสื่อ'])) { kill[o['รหัสสื่อ']] = 1; up.push({ 'รหัสสื่อ': 'P:' + code + ':' + nt, 'รหัสวิชา': code, 'หัวข้อ': nt }); }
        else { up.push({ 'รหัสสื่อ': o['รหัสสื่อ'], 'หัวข้อ': nt }); out.ids.push(o['รหัสสื่อ']); }
      });
      if (Object.keys(kill).length) removeRows_(MEDIA_SH, function (r, t) { return kill[t.get(r, 'รหัสสื่อ')]; });
      if (up.length) upsert_(MEDIA_SH, up);
    } else if (x.op === 'del') {
      var dp = mediaPath_(x.path), k = {}; if (!dp) throw new Error('เลือกโฟลเดอร์ก่อน');
      rows.forEach(function (o) { if (mediaUnder_(o['หัวข้อ'], dp)) { k[o['รหัสสื่อ']] = 1; if (!/^P:/.test(o['รหัสสื่อ'])) out.ids.push(o['รหัสสื่อ']); } });
      removeRows_(MEDIA_SH, function (r, t) { return t.get(r, 'รหัสวิชา') === code && k[t.get(r, 'รหัสสื่อ')]; });
    } else throw new Error('ไม่รู้จักคำสั่ง');
    var r = adminMedia(tok, code); r.ids = out.ids; return r;
  } finally { lock.releaseLock(); }
}
/** 🗂 ย้ายไฟล์ใน Google Drive ให้อยู่ในโฟลเดอร์ตรงกับในแอป (เรียกทีละชุด) */
function adminMediaOrganize(tok, code, ids) {
  auth_(tok); mediaNeedFs_(); code = norm_(code); var k = {}; (ids || []).forEach(function (id) { k[id] = 1; });
  var root = mediaFolder_(code), cache = {}, res = { moved: 0, same: 0, fail: 0, skip: 0, errs: [] };
  var dirOf = function (topic) {
    var p = mediaPath_(topic); if (cache[p]) return cache[p];
    var f = root; p.split(' / ').forEach(function (t) { if (t) f = childFolder_(f, safeName_(t)); });
    return (cache[p] = f);
  };
  mediaRows_().forEach(function (o) {
    if (o['รหัสวิชา'] !== code || !k[o['รหัสสื่อ']]) return;
    if (!o['ไฟล์']) { res.skip++; return; }
    try {
      var f = DriveApp.getFileById(o['ไฟล์']), to = dirOf(o['หัวข้อ']), ps = f.getParents(), here = false;
      while (ps.hasNext()) if (ps.next().getId() === to.getId()) here = true;
      if (here) res.same++; else { f.moveTo(to); res.moved++; }
    } catch (e) { res.fail++; if (res.errs.length < 5) res.errs.push((o['ชื่อ'] || o['ไฟล์']) + ': ' + e.message); }
  });
  return res;
}
/** 🗑 ย้ายไฟล์ใน Google Drive ไปถังขยะ (กู้คืนได้ 30 วัน) — เรียกก่อนเอาออกจากรายการ */
function adminMediaTrash(tok, code, ids) {
  auth_(tok); mediaNeedFs_(); code = norm_(code); var k = {}; (ids || []).forEach(function (id) { k[id] = 1; });
  var res = { ok: 0, fail: 0, skip: 0 };
  mediaRows_().forEach(function (o) {
    if (o['รหัสวิชา'] !== code || !k[o['รหัสสื่อ']]) return;
    if (!o['ไฟล์'] || !/^D:/.test(o['รหัสสื่อ'])) { res.skip++; return; }   // ลิงก์ของคนอื่น ไม่ลบ
    try { DriveApp.getFileById(o['ไฟล์']).setTrashed(true); res.ok++; } catch (e) { res.fail++; }
  });
  return res;
}
/** เปิด/พิมพ์สื่อบนจอครู: PDF/รูป ส่งตรง · Google Docs/Slides/Sheets แปลงเป็น PDF */
function adminMediaPdf(tok, fileId) {
  auth_(tok);
  var f = DriveApp.getFileById(norm_(fileId)), mt = f.getMimeType(), b;
  if (/pdf|image/.test(mt)) b = f.getBlob();
  else if (/google-apps\.(document|presentation|spreadsheet|drawing)/.test(mt)) b = f.getAs('application/pdf');
  else throw new Error('ไฟล์ชนิดนี้เปิดเป็น PDF ไม่ได้ — กด "เปิดใน Drive"');
  var by = b.getBytes(); if (by.length > 25 * 1024 * 1024) throw new Error('ไฟล์ใหญ่เกิน 25 MB — กด "เปิดใน Drive"');
  return { b64: Utilities.base64Encode(by), mime: b.getContentType(), name: f.getName() };
}

/**
 * Sir'Earth Class — เก็บข้อมูลใน Firebase (Firestore) แทน Google Sheet
 * ------------------------------------------------------------
 * ตาราง (ชื่อเดิม คอลัมน์เดิม) เก็บเป็นเอกสารย่อย ๆ ใน Firestore:
 *   นักเรียน → stu/{ภาคเรียน|ห้อง}   รายวิชา → sub/all   รายการคะแนน → item/{รหัสรายการ}
 *   คะแนน → sc/{รหัสรายการ}        เช็กชื่อ → att/{รหัสรายวิชา|ห้อง}   ส่งงาน → subm/{รหัสรายการ}
 *   ตั้งค่า → cfg/main (ครู) + pub/main (สาธารณะ)   หน้านักเรียน → v/{เลขประจำตัว} (คำนวณไว้ล่วงหน้า)
 * เอกสาร = { k: คีย์, rows: [ {คอลัมน์: ค่า}, ... ] }
 * BACKEND (คุณสมบัติสคริปต์): sheet = ใช้ชีตแบบเดิม · fs = ใช้ Firestore  (หน้าเว็บบน GitHub ใช้ Firestore โดยตรง = fsc)
 * โค้ดไฟล์นี้ใช้ร่วมกันทั้ง Apps Script และหน้าเว็บ (หน้าเว็บโหลดเป็น core.js)
 */

var FB = { project: 'sirearth-class', apiKey: 'AIzaSyCSGxk3LxnkbXgHyXxGxXlcrC9TJEJwKCM', teacher: 'sattrawood@sopit.ac.th', stuDomain: 'stu.sirearth.app' };
var FS_COLL = { 'นักเรียน': 'stu', 'รายวิชา': 'sub', 'รายการคะแนน': 'item', 'คะแนน': 'sc', 'เช็กชื่อ': 'att', 'ส่งงาน': 'subm', 'ข้อมูล ปพ.5': 'pp5', 'สื่อการสอน': 'media' };
var BACKEND_ = null;
function BK_() {
  if (!BACKEND_) {
    BACKEND_ = 'sheet';
    try { BACKEND_ = PropertiesService.getScriptProperties().getProperty('BACKEND') || 'sheet'; } catch (e) {}
  }
  KEYS['ส่งงาน'] = KEYS['ส่งงาน'] || ['รหัสรายการ', 'เลขประจำตัว'];
  return BACKEND_;
}
function isFs_() { return BK_() !== 'sheet'; }

/* ---------- ตัวเลือกที่เก็บ (ชีต / Firestore) ---------- */
function table_(name, cached) { return isFs_() ? fsTable_(name) : sheetTable_(name, cached); }
function upsert_(name, rows, keepIfBlank) { return isFs_() ? fsUpsert_(name, rows, keepIfBlank) : sheetUpsert_(name, rows, keepIfBlank); }
function removeRows_(name, pred) { return isFs_() ? fsRemoveRows_(name, pred) : sheetRemoveRows_(name, pred); }
function ensureCol_(name, h) { if (!isFs_()) sheetEnsureCol_(name, h); }
function config_() { return isFs_() ? fsConfig_() : sheetConfig_(); }

/* ---------- ข้อมูลใน Firestore ระหว่างทำงาน ---------- */
var FSD_ = {};      // ชื่อตาราง → { chunks: { คีย์: [แถว] } }
var FSW_ = {};      // ชื่อตาราง → { คีย์ที่แก้: 1 }
var FS_OUT_ = [];   // เอกสารที่เขียนไป (ส่งกลับให้หน้าเว็บอัปเดตแคช)
var FS_SCOPE_ = null; // จำกัดการโหลด: { ชื่อตาราง: [คีย์] } (Apps Script เท่านั้น)
var FS_CFG_ = null;
var FS_VIEW_ = {};  // เลขประจำตัวที่ต้องสร้างหน้าใหม่
var FS_VIEW_ALL_ = false;

function fsChunk_(name, o) {
  if (name === 'นักเรียน') return norm_(o['ภาคเรียน']) + '|' + norm_(o['ห้อง']);
  if (name === 'รายวิชา') return 'all';
  if (name === 'เช็กชื่อ') return norm_(o['รหัสรายวิชา']) + '|' + norm_(o['ห้อง']);
  if (name === 'ข้อมูล ปพ.5') return norm_(o['รหัสรายวิชา']) || '_';
  if (name === 'สื่อการสอน') return norm_(o['รหัสวิชา']) || '_';
  return norm_(o['รหัสรายการ']) || '_';
}
function fsDocId_(k) { k = String(k || '_').replace(/\//g, '∕'); return k === '.' || k === '..' ? '_' + k : k; }

function fsData_(name) {
  var d = FSD_[name];
  if (d) return d;
  if (BK_() === 'fsc') return (FSD_[name] = { chunks: {} });      // หน้าเว็บ: ข้อมูลมาจากตัวฟังของ Firestore
  d = FSD_[name] = { chunks: {} };
  var coll = FS_COLL[name], keys = FS_SCOPE_ && FS_SCOPE_[name];
  var docs = keys ? fsBatchGet_(coll, keys.map(fsDocId_)) : fsList_(coll);
  docs.forEach(function (doc) { if (doc && doc.rows) d.chunks[doc.k != null ? doc.k : doc.id] = doc.rows; });
  return d;
}

var FS_TC_ = {};    // แคชตารางที่ประกอบแล้ว (ล้างเมื่อมีการเขียน)
function fsTable_(name) {
  if (FS_TC_[name]) return FS_TC_[name];
  var d = fsData_(name), headers = [], H = {}, src = [];
  Object.keys(d.chunks).forEach(function (k) {
    d.chunks[k].forEach(function (o) {
      for (var h in o) if (H[h] === undefined) { H[h] = headers.length; headers.push(h); }
      src.push(o);
    });
  });
  var rows = src.map(function (o) { return headers.map(function (h) { return o[h] == null ? '' : String(o[h]); }); });
  var objs = null;
  return (FS_TC_[name] = {
    sh: null, headers: headers, H: H, rows: rows, src: src,
    get: function (r, h) { return H[h] === undefined ? '' : norm_(r[H[h]]); },
    objs: function () {
      if (!objs) objs = src.map(function (o) { var x = {}; headers.forEach(function (h) { x[h] = norm_(o[h]); }); return x; });
      return objs.map(function (o) { var x = {}; for (var h in o) x[h] = o[h]; return x; });
    }
  });
}

function fsDirty_(name, key, stuId) { (FSW_[name] = FSW_[name] || {})[key] = 1; FS_TC_ = {}; fsAffect_(name, key, stuId); }
var FS_PER_STU = { 'คะแนน': 1, 'ส่งงาน': 1 };   // แก้แถวของนักเรียนคนไหน กระทบหน้าของคนนั้นคนเดียว

function fsUpsert_(name, incoming, keepIfBlank) {
  var d = fsData_(name), keys = KEYS[name], idx = {}, added = 0, updated = 0;
  var keyOf = function (o) { return keys.map(function (h) { return norm_(o[h]); }).join('|'); };
  Object.keys(d.chunks).forEach(function (ck) { d.chunks[ck].forEach(function (o) { idx[keyOf(o)] = { o: o, ck: ck }; }); });
  incoming.forEach(function (o) {
    var k = keyOf(o); if (!k.replace(/\|/g, '')) return;
    var hit = idx[k], r;
    if (!hit) { r = {}; added++; } else { r = hit.o; updated++; }
    Object.keys(o).forEach(function (h) {
      if (o[h] === undefined) return;
      if (keepIfBlank && keepIfBlank.indexOf(h) >= 0 && norm_(o[h]) === '' && norm_(r[h]) !== '') return;
      r[h] = o[h] == null ? '' : String(o[h]);
    });
    var ck = fsChunk_(name, r);
    if (!hit) { (d.chunks[ck] = d.chunks[ck] || []).push(r); idx[k] = { o: r, ck: ck }; }
    else if (hit.ck !== ck) {      // ย้ายกลุ่ม (เช่น นักเรียนย้ายห้อง)
      d.chunks[hit.ck] = d.chunks[hit.ck].filter(function (x) { return x !== r; }); fsDirty_(name, hit.ck);
      (d.chunks[ck] = d.chunks[ck] || []).push(r); hit.ck = ck;
    }
    fsDirty_(name, ck, FS_PER_STU[name] ? norm_(r['เลขประจำตัว']) : null);
  });
  fsFlush_();
  return { added: added, updated: updated };
}

function fsRemoveRows_(name, pred) {
  var t = fsTable_(name), d = fsData_(name), n = 0, bad = {};
  t.src.forEach(function (o, i) { if (pred(t.rows[i], t)) bad[i] = o; });
  var kill = []; Object.keys(bad).forEach(function (i) { kill.push(bad[i]); });
  if (!kill.length) return 0;
  Object.keys(d.chunks).forEach(function (ck) {
    var before = d.chunks[ck].length;
    d.chunks[ck] = d.chunks[ck].filter(function (o) { return kill.indexOf(o) < 0; });
    if (d.chunks[ck].length !== before) { n += before - d.chunks[ck].length; fsDirty_(name, ck); }
    if (FS_PER_STU[name]) { (FSW_[name] = FSW_[name] || {})[ck] = 1; }
  });
  fsFlush_();
  return n;
}

/** แทนทั้งตาราง (ใช้ตอนซิงก์/ย้ายข้อมูล) */
function fsReplace_(name, objs) {
  var d = fsData_(name), old = d.chunks, nu = {};
  objs.forEach(function (o) { var r = {}; for (var h in o) if (h) r[h] = o[h] == null ? '' : String(o[h]); var ck = fsChunk_(name, r); (nu[ck] = nu[ck] || []).push(r); });
  d.chunks = nu;
  Object.keys(old).concat(Object.keys(nu)).forEach(function (ck) { fsDirty_(name, ck); });
  fsFlush_();
}

/** เขียนเอกสารที่แก้ทั้งหมด */
function fsFlush_() {
  var docs = [];
  Object.keys(FSW_).forEach(function (name) {
    var d = FSD_[name];
    Object.keys(FSW_[name]).forEach(function (ck) {
      var rows = d.chunks[ck];
      if (rows && !rows.length) { delete d.chunks[ck]; rows = null; }
      docs.push({ c: FS_COLL[name], id: fsDocId_(ck), k: ck, rows: rows || null });
    });
  });
  FSW_ = {};
  if (docs.length) fsSink_(docs);
}

/* ---------- ตั้งค่า ---------- */
function fsConfig_() {
  if (FS_CFG_) return FS_CFG_;
  var c = BK_() === 'fsc' ? (FSD_.__cfg || {}) : (fsGetDoc_('cfg', 'main') || {});
  FS_CFG_ = { title: c.title || "Sir'Earth Class", org: c.org || '', open: c.open !== false, folder: c.folder || '', contact: c.contact || '' };
  return FS_CFG_;
}
function fsSetConfig_(c) {
  FS_CFG_ = null;
  fsSink_([{ c: 'cfg', id: 'main', data: { title: c.title, org: c.org, open: !!c.open, folder: c.folder || '', contact: c.contact || '' } },
           { c: 'pub', id: 'main', data: { title: c.title, org: c.org, open: !!c.open, contact: c.contact || '' } }]);
}

/* ---------- หน้านักเรียน (คำนวณไว้ล่วงหน้า) ---------- */
function fsAffect_(name, key, stuId) {
  if (name === 'ข้อมูล ปพ.5') return;   // ไม่กระทบหน้านักเรียน
  if (name === 'รายวิชา') { FS_VIEW_ALL_ = true; return; }
  if (stuId) { (FS_VIEW_.__s = FS_VIEW_.__s || {})[stuId] = 1; return; }
  (FS_VIEW_.__k = FS_VIEW_.__k || []).push([name, key]);
}
/** สร้างหน้าของนักเรียนที่ได้รับผลกระทบใหม่ · คืนจำนวนหน้า */
function fsViews_(only) {
  var pend = FS_VIEW_.__k || [], per = FS_VIEW_.__s || {}, all = FS_VIEW_ALL_ || only === 'all'; FS_VIEW_ = {}; FS_VIEW_ALL_ = false;
  if (!pend.length && !all && !only && !Object.keys(per).length) return 0;
  var stu = fsTable_('นักเรียน').objs(), want = {};
  Object.keys(per).forEach(function (id) { want[id] = 1; });
  if (all) stu.forEach(function (o) { want[o['เลขประจำตัว']] = 1; });
  else if (only && only.length) only.forEach(function (id) { want[id] = 1; });
  else {
    var subs = table_(SH.sub).objs(), items = table_(SH.item).objs(), subOf = {}, itemSub = {};
    subs.forEach(function (s) { subOf[s['รหัสรายวิชา']] = s; });
    items.forEach(function (it) { itemSub[it['รหัสรายการ']] = it['รหัสรายวิชา']; });
    var addRooms = function (s, room) {
      if (!s) return; var rooms = room ? [room] : (s['ห้องที่สอน'] || '').split(',').map(norm_);
      stu.forEach(function (o) { if (o['ภาคเรียน'] === s['ภาคเรียน'] && rooms.indexOf(o['ห้อง']) >= 0) want[o['เลขประจำตัว']] = 1; });
    };
    pend.forEach(function (p) {
      var name = p[0], key = p[1];
      if (name === 'นักเรียน') stu.forEach(function (o) { if (fsChunk_(name, o) === key) want[o['เลขประจำตัว']] = 1; });
      else if (name === 'เช็กชื่อ') { var a = key.split('|'); addRooms(subOf[a[0]], a.slice(1).join('|')); }
      else if (name === 'สื่อการสอน') {
        if (key !== 'คลัง') subs.forEach(function (s) { if (s['รหัสวิชา'] === key) addRooms(s); });
        else {   // คลังสื่อ: ห้องที่เคยเปิดให้เห็น (เก็บในแถว V:คลัง) + ห้องที่เห็นตอนนี้
          var R = {}; table_('สื่อการสอน').objs().forEach(function (o) { if (o['รหัสวิชา'] === 'คลัง') norm_(o['ห้อง']).split(',').forEach(function (r) { if (norm_(r)) R[norm_(r)] = 1; }); });
          stu.forEach(function (o) { if (R['*'] || R[o['ห้อง']]) want[o['เลขประจำตัว']] = 1; });
        }
      }
      else addRooms(subOf[itemSub[key]]);
    });
  }
  var mineOf = {};
  stu.forEach(function (o) { var id = o['เลขประจำตัว']; if (want[id]) (mineOf[id] = mineOf[id] || []).push({ term: o['ภาคเรียน'], room: o['ห้อง'], no: o['เลขที่'], name: o['ชื่อ – สกุล'] }); });
  var docs = Object.keys(mineOf).map(function (id) { return { c: 'v', id: id, data: { j: JSON.stringify(studentData_(id, mineOf[id])), at: Date.now() } }; });
  if (docs.length) fsSink_(docs, true);
  return docs.length;
}

/** หน้าของนักเรียนที่คำนวณไว้แล้ว (ใช้ตอนเข้าผ่านแอปเส้นคิด) */
function fsViewOf_(id, mine) {
  var d = BK_() === 'fs' ? fsGetDoc_('v', id) : null;
  if (d && d.j) try { return JSON.parse(d.j); } catch (e) {}
  return studentData_(id, mine);
}

/* ================= ส่วนของ Apps Script (Firestore REST + Firebase Auth) ================= */
function fsBase_() { return 'https://firestore.googleapis.com/v1/projects/' + FB.project + '/databases/(default)/documents'; }
function fsHdr_() { return { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': FB.project }; }
function fsReq_(url, method, body) {
  var o = { method: method || 'get', headers: fsHdr_(), muteHttpExceptions: true };
  if (body) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
  var res = UrlFetchApp.fetch(url, o), code = res.getResponseCode(), txt = res.getContentText();
  if (code === 404) return null;
  if (code >= 300) throw new Error('Firestore ' + code + ': ' + txt.slice(0, 300));
  return txt ? JSON.parse(txt) : {};
}
function fsEnc_(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return isFinite(v) && Math.floor(v) === v ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(fsEnc_) } };
  if (typeof v === 'object') { var f = {}; for (var k in v) f[k] = fsEnc_(v[k]); return { mapValue: { fields: f } }; }
  return { stringValue: String(v) };
}
function fsDec_(v) {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fsDec_);
  if ('mapValue' in v) { var o = {}, f = v.mapValue.fields || {}; for (var k in f) o[k] = fsDec_(f[k]); return o; }
  if ('timestampValue' in v) return v.timestampValue;
  return null;
}
function fsDocOut_(doc) {
  if (!doc || !doc.fields) return null;
  var o = {}; for (var k in doc.fields) o[k] = fsDec_(doc.fields[k]);
  o.id = doc.name.split('/').pop(); return o;
}
function fsList_(coll) {
  var out = [], tok = '';
  do {
    var r = fsReq_(fsBase_() + '/' + coll + '?pageSize=300' + (tok ? '&pageToken=' + encodeURIComponent(tok) : '')) || {};
    (r.documents || []).forEach(function (d) { out.push(fsDocOut_(d)); });
    tok = r.nextPageToken || '';
  } while (tok);
  return out;
}
function fsGetDoc_(coll, id) { return fsDocOut_(fsReq_(fsBase_() + '/' + coll + '/' + encodeURIComponent(id))); }
function fsBatchGet_(coll, ids) {
  if (!ids.length) return [];
  var pre = 'projects/' + FB.project + '/databases/(default)/documents/' + coll + '/';
  var r = fsReq_(fsBase_() + ':batchGet', 'post', { documents: ids.map(function (id) { return pre + id; }) }) || [];
  return r.map(function (x) { return x.found ? fsDocOut_(x.found) : null; }).filter(Boolean);
}
/** เขียน/ลบเอกสาร (ทีละไม่เกิน 400) */
function fsCommit_(docs) {
  var pre = 'projects/' + FB.project + '/databases/(default)/documents/';
  for (var i = 0; i < docs.length; i += 400) {
    var writes = docs.slice(i, i + 400).map(function (d) {
      var name = pre + d.c + '/' + d.id;
      if (d.rows === null && !d.data) return { 'delete': name };
      var data = d.data || { k: d.k, rows: d.rows, at: Date.now() }, f = {};
      for (var k in data) f[k] = fsEnc_(data[k]);
      return { update: { name: name, fields: f } };
    });
    fsReq_(fsBase_() + ':commit', 'post', { writes: writes });
  }
}
/** ปลายทางการเขียน: Apps Script เขียนทันที · หน้าเว็บ (fsc) แทนที่ฟังก์ชันนี้ */
var fsSink_ = function (docs, isView) {
  fsCommit_(docs);
  if (!isView) docs.forEach(function (d) { if (d.rows !== undefined) FS_OUT_.push(d); });
};

/* ---------- ยืนยันตัวตนด้วย Firebase ---------- */
function fbUser_(idToken) {
  if (!idToken || String(idToken).length < 100) throw new Error('SESSION: หมดเวลาเข้าสู่ระบบ กรุณาเข้าใหม่');
  var c = CacheService.getScriptCache(), key = 'fb_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(idToken))).slice(0, 40);
  var hit = c.get(key); if (hit) return JSON.parse(hit);
  var res = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FB.apiKey,
    { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: String(idToken) }), muteHttpExceptions: true });
  var j = {}; try { j = JSON.parse(res.getContentText()); } catch (e) {}
  var u = j.users && j.users[0];
  if (!u || !u.email) throw new Error('SESSION: หมดเวลาเข้าสู่ระบบ กรุณาเข้าใหม่');
  var out = { email: String(u.email).toLowerCase(), verified: !!u.emailVerified };
  c.put(key, JSON.stringify(out), 1800);
  return out;
}
function fbTeacher_(tok) { var u = fbUser_(tok); if (u.email !== FB.teacher || !u.verified) throw new Error('บัญชีนี้ไม่ใช่บัญชีครู'); return u; }
function fbStudent_(tok) {
  var u = fbUser_(tok), m = u.email.match(/^(\d{4,6})@/);
  if (!m || u.email.split('@')[1] !== FB.stuDomain) throw new Error('SESSION หมดเวลา กรุณาออกแล้วเข้าสู่ระบบใหม่');
  return m[1];
}

/* ---------- บัญชีนักเรียน (เลขประจำตัว + PIN) ---------- */
function fbAdmin_(path, body) {
  return { url: 'https://identitytoolkit.googleapis.com/v1/projects/' + FB.project + path, method: 'post', contentType: 'application/json',
    headers: fsHdr_(), payload: JSON.stringify(body), muteHttpExceptions: true };
}
function fbPinHash_(id, pin) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'se-pin:' + id + ':' + pin)).slice(0, 16); }
/** สร้าง/อัปเดตบัญชีนักเรียนให้ตรงกับ PIN ในตาราง (เฉพาะที่เปลี่ยน) · คืน { created, updated, failed } */
function fbSyncAccounts_() {
  var pins = {};
  fsTable_('นักเรียน').objs().forEach(function (o) { var id = o['เลขประจำตัว'], p = norm_(o['PIN']); if (/^\d{4,6}$/.test(id) && p && !pins[id]) pins[id] = p; });
  var meta = fsGetDoc_('meta', 'auth') || {}, known = meta.h || {}, todo = [];
  Object.keys(pins).forEach(function (id) { var h = fbPinHash_(id, pins[id]); if (known[id] !== h) todo.push({ id: id, h: h }); });
  var out = { created: 0, updated: 0, failed: [] };
  for (var i = 0; i < todo.length; i += 40) {
    var part = todo.slice(i, i + 40);
    var reqs = part.map(function (t) { return fbAdmin_('/accounts', { localId: 's' + t.id, email: t.id + '@' + FB.stuDomain, password: 'se-' + pins[t.id] }); });
    var res = UrlFetchApp.fetchAll(reqs), again = [];
    res.forEach(function (r, k) {
      var t = part[k];
      if (r.getResponseCode() < 300) { out.created++; known[t.id] = t.h; }
      else if (/DUPLICATE_LOCAL_ID|EMAIL_EXISTS/.test(r.getContentText())) again.push(t);
      else out.failed.push(t.id + ': ' + r.getContentText().slice(0, 120));
    });
    if (again.length) {
      UrlFetchApp.fetchAll(again.map(function (t) { return fbAdmin_('/accounts:update', { localId: 's' + t.id, email: t.id + '@' + FB.stuDomain, password: 'se-' + pins[t.id] }); }))
        .forEach(function (r, k) { var t = again[k]; if (r.getResponseCode() < 300) { out.updated++; known[t.id] = t.h; } else out.failed.push(t.id + ': ' + r.getContentText().slice(0, 120)); });
    }
  }
  fsCommit_([{ c: 'meta', id: 'auth', data: { h: known, at: Date.now() } }]);
  return out;
}

/* ---------- ย้ายข้อมูล / ซิงก์จากชีต ---------- */
var FS_ITEM_DEF = ['รหัสรายการ', 'รหัสรายวิชา', 'ชื่อรายการ', 'หมวด', 'หัวข้อ', 'ช่วง', 'วันที่', 'คะแนนเต็ม', 'คิดเป็น', 'หน่วย', 'ส่วนย่อย', 'คะแนนเต็มรายข้อ', 'ชื่อไฟล์ 1', 'ชื่อไฟล์ 2', 'โฟลเดอร์ PDF'];
function sheetObjs_(name) { try { return sheetTable_(name).objs(); } catch (e) { return []; } }
function fsUseRest_() { BACKEND_ = 'fs'; FSD_ = {}; FSW_ = {}; FS_SCOPE_ = null; FS_CFG_ = null; MEMO_ = {}; KEYS['ส่งงาน'] = KEYS['ส่งงาน'] || ['รหัสรายการ', 'เลขประจำตัว']; }

/** ย้ายข้อมูลทั้งหมดจากชีต → Firestore (แทนที่ของเดิมใน Firestore) */
function migrateToFirebase() {
  MEMO_ = {};
  var cfg = sheetConfig_(), T = {};
  ['นักเรียน', 'รายวิชา', 'รายการคะแนน', 'คะแนน', 'เช็กชื่อ', 'ส่งงาน'].forEach(function (n) { T[n] = sheetObjs_(n); });
  fsUseRest_();
  fsSetConfig_(cfg);
  Object.keys(T).forEach(function (n) { fsReplace_(n, T[n]); });
  var acc = fbSyncAccounts_(), v = fsViews_('all');
  var msg = 'ย้ายแล้ว: นักเรียน ' + T['นักเรียน'].length + ' · รายวิชา ' + T['รายวิชา'].length + ' · รายการ ' + T['รายการคะแนน'].length +
    ' · คะแนน ' + T['คะแนน'].length + ' · เช็กชื่อ ' + T['เช็กชื่อ'].length + ' · ส่งงาน ' + T['ส่งงาน'].length +
    '\nบัญชีนักเรียน: สร้าง ' + acc.created + ' · อัปเดต ' + acc.updated + (acc.failed.length ? ' · ผิดพลาด ' + acc.failed.length + ' (' + acc.failed.slice(0, 3).join(' / ') + ')' : '') +
    '\nหน้านักเรียน: ' + v;
  Logger.log(msg); return msg;
}

/** ซิงก์ข้อมูลหลักจากชีต (นักเรียน · รายวิชา · รายการคะแนน · ตั้งค่า) → Firestore — คะแนน/เช็กชื่อ/ส่งงานไม่ถูกแตะ */
function syncSheetToFirebase() {
  MEMO_ = {};
  var cfg = sheetConfig_(), stu = sheetObjs_('นักเรียน'), sub = sheetObjs_('รายวิชา'), items = sheetObjs_('รายการคะแนน');
  fsUseRest_();
  fsSetConfig_(cfg);
  fsUpsert_('นักเรียน', stu);   // รวมกับข้อมูลในแอป (ไม่ลบนักเรียน/วิชาที่เพิ่มในแอป)
  // รายวิชา/รายการคะแนน: แก้ในแอป (📐 โครงสร้างคะแนน · ⚙️ จัดการ) เป็นหลัก → จากชีตเพิ่มเฉพาะที่ยังไม่มีในแอป ไม่ทับของเดิม
  var hs = {}; fsTable_('รายวิชา').objs().forEach(function (o) { hs[o['รหัสรายวิชา']] = 1; });
  var nsub = sub.filter(function (o) { return o['รหัสรายวิชา'] && !hs[o['รหัสรายวิชา']]; });
  if (nsub.length) fsUpsert_('รายวิชา', nsub);
  var have = {}; fsTable_('รายการคะแนน').objs().forEach(function (o) { have[o['รหัสรายการ']] = o; });
  var rows = items.filter(function (o) { return o['รหัสรายการ'] && !have[o['รหัสรายการ']]; });
  if (rows.length) fsUpsert_('รายการคะแนน', rows);
  var acc = fbSyncAccounts_(), v = fsViews_('all');
  try { PropertiesService.getScriptProperties().setProperty('BK_SH_HASH', bkMasterHash_(SpreadsheetApp.getActive())); PropertiesService.getScriptProperties().deleteProperty('BK_WARN'); } catch (e) {}   // ดึงเข้าแอปแล้ว → สำรองครั้งถัดไปทับชีตหลักได้
  return 'ซิงก์แล้ว: นักเรียน ' + stu.length + ' · รายวิชาใหม่ ' + nsub.length + ' · รายการใหม่ ' + rows.length + ' · บัญชีใหม่ ' + acc.created + ' · เปลี่ยน PIN ' + acc.updated +
    (acc.failed.length ? ' · ผิดพลาด ' + acc.failed.length : '') + ' · หน้านักเรียน ' + v;
}
function adminSyncSheet(tok) { auth_(tok); return syncSheetToFirebase(); }
/** สร้าง/อัปเดตบัญชีเข้าสู่ระบบของนักเรียนให้ตรงกับรายชื่อและ PIN ในแอป */
function adminSyncAccounts(tok) { auth_(tok); if (!isFs_()) throw new Error('ใช้ได้เมื่อเปิดระบบ Firebase'); return fbSyncAccounts_(); }
/** สำรองข้อมูลในแอปทั้งหมดลง Google Sheet */
function adminBackupSheet(tok) { auth_(tok); return backupFirebaseToSheet(); }

/** สำรองข้อมูลจาก Firestore กลับลงชีต (คะแนน · เช็กชื่อ · ส่งงาน · รายการคะแนน) */
function backupFirebaseToSheet() {
  fsUseRest_();
  var T = {}; ['นักเรียน', 'รายวิชา', 'รายการคะแนน', 'คะแนน', 'เช็กชื่อ', 'ส่งงาน'].forEach(function (n) { T[n] = fsTable_(n); });   // ข้อมูล ปพ.5 (มีไฟล์แบบฟอร์มยาวเกินช่องชีต) ไม่สำรอง
  var master = SpreadsheetApp.getActive(), bk = null, P = PropertiesService.getScriptProperties();
  try { bk = bkSheetFile_(); } catch (e) { console.error(e); }
  var write = function (ss, n) {
    var t = T[n], sh = ss.getSheetByName(n) || ss.insertSheet(n);
    var old = sh.getLastRow() ? sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getDisplayValues()[0].map(norm_).filter(String) : [];
    var head = old.slice(); t.headers.forEach(function (h) { if (head.indexOf(h) < 0) head.push(h); });
    if (!head.length) head = ['(ว่าง)'];
    var vals = [head].concat(t.objs().map(function (o) { return head.map(function (h) { var v = o[h] == null ? '' : o[h]; return typeof v === 'string' && v.length > 49000 ? '(ยาว ' + v.length + ' ตัวอักษร เกินช่องชีต — ข้อมูลเต็มอยู่ในไฟล์สำรองรายวัน .json)' : v; }); }));   // ช่องชีตรับได้ 50,000 ตัวอักษร (เช่น ร่างผลตรวจของ Claude)
    sh.clearContents();
    sh.getRange(1, 1, vals.length, head.length).setNumberFormat('@').setValues(vals);
  };
  /* ชีตหลัก (นักเรียน/รายวิชา/รายการคะแนน) ถูกแก้หลังสำรองครั้งก่อน และยังไม่ได้กด "ดึงจาก Google Sheet" → ไม่ทับ เก็บสำรองในไฟล์แยกอย่างเดียว */
  var h0 = P.getProperty('BK_SH_HASH') || '', skip = !!h0 && h0 !== bkMasterHash_(master);
  Object.keys(T).forEach(function (n) {
    if (bk) write(bk, n);
    if (!(skip && BK_MASTER.indexOf(n) >= 0)) write(master, n);
  });
  if (skip) P.setProperty('BK_WARN', 'ชีตนักเรียน/รายวิชา/รายการคะแนนในไฟล์ Google Sheet มีการแก้ไขที่ยังไม่ได้ดึงเข้าแอป ระบบจึงไม่ทับ — กด "ดึงจาก Google Sheet" ในหน้าแรก');
  else { P.deleteProperty('BK_WARN'); P.setProperty('BK_SH_HASH', bkMasterHash_(master)); }
  return 'สำรองแล้ว' + (bk ? ' (ไฟล์สำรองแยก' + (skip ? ' · ชีตหลักไม่ทับเพราะมีการแก้ที่ยังไม่ได้ดึงเข้าแอป' : ' + ชีตหลัก') + ')' : ' (ชีตหลัก)') + ': นักเรียน ' + T['นักเรียน'].objs().length + ' แถว · รายวิชา ' + T['รายวิชา'].objs().length + ' วิชา · คะแนน ' + T['คะแนน'].objs().length + ' แถว';
}
var BK_MASTER = ['นักเรียน', 'รายวิชา', 'รายการคะแนน'];
/** ลายนิ้วมือของชีตหลักที่ครูแก้ได้ (ใช้ดูว่าแก้หลังสำรองครั้งก่อนหรือไม่) */
function bkMasterHash_(ss) {
  var s = BK_MASTER.map(function (n) { var sh = ss.getSheetByName(n); return sh && sh.getLastRow() ? JSON.stringify(sh.getDataRange().getDisplayValues()) : ''; }).join('\u0001');
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}
/** สเปรดชีตสำรองแยก (ในโฟลเดอร์ "สำรองข้อมูล Sir'Earth Class") — สร้างครั้งแรกอัตโนมัติ เก็บสภาพล่าสุด (ย้อนหลังรายวันอยู่ในไฟล์ .json) */
function bkSheetFile_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('BK_SS'), ss = null;
  if (id) { try { if (!DriveApp.getFileById(id).isTrashed()) ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create("สำรอง Sir'Earth Class (ตาราง)"); ss.getSheets()[0].setName('นักเรียน');
    DriveApp.getFileById(ss.getId()).moveTo(bkFolder_()); P.setProperty('BK_SS', ss.getId());
  }
  return ss;
}

/** สลับระบบ: 'fs' = ใช้ Firebase · 'sheet' = กลับไปใช้ชีต */
function setBackendFs() { PropertiesService.getScriptProperties().setProperty('BACKEND', 'fs'); return 'BACKEND = fs'; }
function setBackendSheet() { PropertiesService.getScriptProperties().setProperty('BACKEND', 'sheet'); return 'BACKEND = sheet'; }

/** โค้ดระบบสำหรับหน้าเว็บครู (ไฟล์ Core.html สร้างจาก รหัส.gs + AdminApi.gs + Fire.gs) */
function getCore() { return HtmlService.createHtmlOutputFromFile('Core').getContent().replace(/^\s*<script>\s*/, '').replace(/\s*<\/script>\s*$/, ''); }

/* ===== ส่วนของหน้าเว็บ: ตัวแทนบริการของ Apps Script + เชื่อม Firestore (ต่อท้าย Code.gs + Admin.gs + Fire.gs) ===== */
BACKEND_ = 'fsc';
KEYS['ส่งงาน'] = KEYS['ส่งงาน'] || ['รหัสรายการ', 'เลขประจำตัว'];
KEYS['ข้อมูล ปพ.5'] = ['รหัสรายวิชา'];

var CORE = { db: null, ready: null, pending: [], viewHash: {}, listeners: [], base: {}, inflight: 0, srvSeen: {} };   // base: 'coll/id' → แถวล่าสุดที่เซิร์ฟเวอร์ยืนยันแล้ว (JSON)
var COLL_NAME = {}; Object.keys(FS_COLL).forEach(function (n) { COLL_NAME[FS_COLL[n]] = n; });

/** เริ่มฟังข้อมูลทุกตาราง · คืน Promise เมื่อข้อมูลครบทุกตารางแล้ว */
CORE.start = function (db) {
  CORE.db = db;
  if (CORE.ready) return CORE.ready;
  var names = Object.keys(FS_COLL), waiting = names.length + 1, gen = CORE.gen = (CORE.gen || 0) + 1;
  /* ตัวฟังที่หลุด (เช่น เครื่องพักนาน สิทธิ์หมดอายุชั่วคราว) Firestore จะปิดถาวร → ต่อใหม่เอง ไม่ให้หน้าจอค้างข้อมูลเก่า */
  var watch = function (sub, started) {
    var wait = 3000, go = function () {
      if (CORE.gen !== gen) return;
      CORE.listeners.push(sub(function () { wait = 3000; }, function (e) {
        if (!started()) { bad0(e); return; }
        console.warn('ต่อตัวฟังใหม่', e && e.code); setTimeout(go, wait); wait = Math.min(wait * 2, 60000);
      }));
    };
    go();
  }, bad0 = function () {};
  CORE.ready = new Promise(function (ok, bad) {
    var done = function () { if (--waiting === 0) ok(); }; bad0 = bad;
    setTimeout(function () { if (waiting > 0) { waiting = 0; ok(); } }, 8000);   // ออฟไลน์: ใช้ข้อมูลในเครื่องไปก่อน
    names.forEach(function (name) {
      var first = true;
      watch(function (live, fail) { return db.collection(FS_COLL[name]).onSnapshot({ includeMetadataChanges: true }, function (snap) {
        live(); var ch = {}, srv = !snap.metadata.fromCache; if (srv) CORE.srvSeen[name] = 1;
        snap.forEach(function (doc) { var d = doc.data(); if (d && d.rows) ch[d.k != null ? d.k : doc.id] = d.rows; });
        try { snap.docChanges({ includeMetadataChanges: true }).forEach(function (c) {   // จำสถานะล่าสุดของเซิร์ฟเวอร์ ไว้รวมการแก้ไขตอนบันทึก
          var bk = FS_COLL[name] + '/' + c.doc.id;
          if (c.type === 'removed') { CORE.base[bk] = 'null'; return; }
          if (c.doc.metadata.hasPendingWrites) return;
          var d = c.doc.data(); CORE.base[bk] = JSON.stringify(d && d.rows ? d.rows : null);
        }); } catch (e) { console.warn(e); }
        var before = FSD_[name] ? FSD_[name].chunks : null;
        FSD_[name] = { chunks: ch }; FS_TC_ = {};
        if (!first && !snap.metadata.hasPendingWrites && CORE.onRemote) CORE.onRemote(name, before, ch);
        if (first && (srv || snap.size)) { first = false; done(); }
      }, fail); }, function () { return !first; });
    });
    watch(function (live, fail) { return db.collection('cfg').doc('main').onSnapshot(function (doc) {
      live(); FSD_.__cfg = doc.exists ? doc.data() : {}; FS_CFG_ = null;
      if (waiting > 0 && (!doc.metadata.fromCache || doc.exists)) { if (!CORE._cfgDone) { CORE._cfgDone = 1; done(); } }
    }, fail); }, function () { return !!CORE._cfgDone; });
  });
  CORE.ready.then(CORE.healSoon, function () {});
  return CORE.ready;
};
CORE.stop = function () { CORE.gen = (CORE.gen || 0) + 1; CORE.listeners.forEach(function (u) { try { u(); } catch (e) {} }); CORE.listeners = []; CORE.ready = null; FSD_ = {}; CORE._cfgDone = 0; CORE.base = {}; CORE.srvSeen = {}; };

/** ปลายทางการเขียนในหน้าเว็บ: เก็บไว้ก่อน แล้วส่งรวดเดียวหลังคำสั่งทำงานเสร็จ */
fsSink_ = function (docs, isView) {
  docs.forEach(function (d) {
    if (isView) { if (CORE.viewHash[d.id] === d.data.j) return; CORE.viewHash[d.id] = d.data.j; }
    CORE.pending.push(d);
  });
};
/** รวมแถว 3 ทาง: base = ที่เห็นล่าสุดจากเซิร์ฟเวอร์ · mine = ในเครื่อง (แก้แล้ว) · srv = บนเซิร์ฟเวอร์ตอนนี้
 *  ช่องที่เครื่องนี้แก้ = ใช้ของเครื่องนี้ · ช่องอื่น/แถวใหม่จากที่อื่น (เช่น นักเรียนส่งงาน อีกเครื่องลงคะแนน) = เก็บไว้ ไม่ทับหาย */
CORE.merge = function (name, base, mine, srv) {
  var K = KEYS[name] || [], key = function (o) { var k = K.map(function (h) { return norm_(o[h]); }).join('|'); return k.replace(/\|/g, '') ? k : 'J' + JSON.stringify(o); };
  var v = function (o, h) { return o && o[h] != null ? String(o[h]) : ''; }, B = {}, S = {}, M = {}, out = [];
  (base || []).forEach(function (o) { B[key(o)] = o; });
  (srv || []).forEach(function (o) { S[key(o)] = o; });
  (mine || []).forEach(function (m) {
    var k = key(m), b = B[k], s = S[k]; M[k] = 1;
    if (!s) { if (b && K.length && Object.keys(m).concat(Object.keys(b)).every(function (h) { return v(m, h) === v(b, h); })) return; out.push(m); return; }   // ถูกลบที่อื่น และเครื่องนี้ไม่ได้แก้ → ลบตาม
    var r = {}, hs = {}; [m, s, b || {}].forEach(function (o) { Object.keys(o).forEach(function (h) { hs[h] = 1; }); });
    Object.keys(hs).forEach(function (h) { var x = (!b || v(m, h) !== v(b, h)) && m[h] !== undefined ? m[h] : s[h]; if (x !== undefined) r[h] = x; });
    out.push(r);
  });
  (srv || []).forEach(function (s) { var k = key(s); if (!M[k] && !B[k]) out.push(s); });   // แถวใหม่จากที่อื่น
  return out;
};
/** สถานะสำหรับป้ายบนแถบหัว: pend = ชุดบันทึกที่ยังไม่ถึงเซิร์ฟเวอร์ · cache = ยังใช้ข้อมูลในเครื่อง (ยังไม่ได้ข้อมูลล่าสุดครบ) */
CORE.status = function () {
  return { pend: CORE.inflight + (Object.keys(CORE.viewBad).length ? 1 : 0), cache: Object.keys(CORE.srvSeen).length < Object.keys(FS_COLL).length, online: typeof navigator === 'undefined' || navigator.onLine !== false };
};
CORE.commit = function () {
  var p = CORE._commit();
  if (p !== CORE._idle) { CORE.inflight++; var dn = function () { CORE.inflight = Math.max(0, CORE.inflight - 1); }; p.then(dn, dn); }
  return p;
};
CORE._idle = Promise.resolve(0);
/* หน้านักเรียน (v) คำนวณจากข้อมูล ณ ขณะนั้น ห้ามค้างในคิวออฟไลน์: 25 ธ.ค. 2569 เครื่องที่พักไว้ส่งหน้าเก่าช้าไป 14 ชม. ทับหน้าใหม่ งานหายทั้ง ม.6
 * → ส่งด้วย transaction (ไม่เข้าคิวในเครื่อง) · ส่งไม่ได้หรือเก่าเกิน 1 นาที = ทิ้ง แล้วคำนวณใหม่จากข้อมูลล่าสุดเมื่อออนไลน์ */
CORE.viewBad = {}; CORE.viewWait = 3000;
CORE.viewLater = function (docs) {
  docs.forEach(function (d) { CORE.viewBad[d.id] = 1; delete CORE.viewHash[d.id]; });
  if (!Object.keys(CORE.viewBad).length || CORE._vt) return;
  var gen = CORE.gen;
  CORE._vt = setTimeout(function () {
    CORE._vt = null; if (CORE.gen !== gen) { CORE.viewBad = {}; return; }
    var ids = Object.keys(CORE.viewBad); if (!ids.length) return;
    CORE.viewWait = Math.min(CORE.viewWait * 2, 60000);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { CORE.viewLater([]); return; }
    CORE.db.collection('cfg').doc('main').get({ source: 'server' }).then(function () {   // ติดต่อเซิร์ฟเวอร์ได้จริงก่อน
      CORE.viewBad = {}; ids.forEach(function (id) { delete CORE.viewHash[id]; });
      MEMO_ = {}; FS_TC_ = {}; FS_CFG_ = null; fsViews_(ids); return CORE.commit();
    }).catch(function (e) { console.warn('สร้างหน้านักเรียนใหม่ไม่สำเร็จ', e); CORE.viewLater(ids.map(function (id) { return { id: id }; })); });
  }, CORE.viewWait);
};
CORE.putViews = function (docs) {
  if (!docs.length) return Promise.resolve(0);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) { CORE.viewLater(docs); return Promise.resolve(0); }
  var jobs = [];
  for (var i = 0; i < docs.length; i += 450) (function (part) {
    jobs.push(CORE.db.runTransaction(function (t) {
      if (part.some(function (d) { return Date.now() - d.data.at > 60000; })) return Promise.reject(new Error('หน้านักเรียนที่คำนวณไว้เก่าเกินไป'));
      part.forEach(function (d) { t.set(CORE.db.collection('v').doc(d.id), d.data); });
      return Promise.resolve();
    }).then(function () { CORE.viewWait = 3000; }, function (e) { console.warn('ส่งหน้านักเรียนไม่สำเร็จ จะลองใหม่', e); CORE.viewLater(part); }));
  })(docs.slice(i, i + 450));
  return Promise.all(jobs);
};
/** เทียบหน้านักเรียนบนเซิร์ฟเวอร์กับข้อมูลจริง แล้วเขียนใหม่เฉพาะหน้าที่ไม่ตรง (หน้าครูเรียกเองไม่เกินทุก 3 ชม. ต่อเครื่อง) */
CORE.healViews = function () {
  return CORE.db.collection('v').get({ source: 'server' }).then(function (q) {
    if (CORE.status().cache) return 0;
    q.forEach(function (d) { CORE.viewHash[d.id] = d.data().j; });
    MEMO_ = {}; FS_TC_ = {}; FS_CFG_ = null; fsViews_('all');
    var n = CORE.pending.filter(function (d) { return d.c === 'v'; }).length; if (n) console.warn('แก้หน้านักเรียนที่ไม่ตรงข้อมูลจริง ' + n + ' หน้า');
    return CORE.commit().then(function () { return n; });
  });
};
CORE.healSoon = function () {
  if (typeof localStorage === 'undefined') return; var gen = CORE.gen;
  setTimeout(function () {
    try { if (CORE.gen !== gen || CORE.status().cache || !CORE.status().online || Date.now() - (+localStorage.getItem('se_heal') || 0) < 108e5) return; } catch (e) { return; }
    CORE.healViews().then(function () { try { localStorage.setItem('se_heal', String(Date.now())); } catch (e) {} }).catch(function (e) { console.warn(e); });
  }, 6000);
};
CORE._commit = function () {
  var docs = CORE.pending; CORE.pending = [];
  if (!docs.length) return CORE._idle;
  var db = CORE.db, rowDocs = [], other = [], seen = {};
  for (var i = docs.length - 1; i >= 0; i--) { var d = docs[i], id = d.c + '/' + d.id; if (seen[id]) continue; seen[id] = 1; (!d.data && COLL_NAME[d.c] ? rowDocs : other).unshift(d); }
  var isV = function (d) { return d.c === 'v'; }, notV = function (d) { return d.c !== 'v'; };
  var batchAll = function (list) {
    var jobs = [];
    for (var i = 0; i < list.length; i += 450) {
      var b = db.batch();
      list.slice(i, i + 450).forEach(function (d) {
        var ref = db.collection(d.c).doc(d.id);
        if (d.rows === null && !d.data) b['delete'](ref);
        else b.set(ref, d.data || { k: d.k, rows: d.rows, at: Date.now() });
      });
      jobs.push(b.commit());
    }
    return Promise.all(jobs);
  };
  /* ออฟไลน์ / งานใหญ่: เขียนแบบเดิม (Firestore เก็บคิวไว้ส่งเมื่อออนไลน์) */
  if (!rowDocs.length || rowDocs.length > 400 || (typeof navigator !== 'undefined' && navigator.onLine === false)) return batchAll(rowDocs.concat(other.filter(notV))).then(function () { return CORE.putViews(other.filter(isV)); }).then(function () { return docs.length; });
  /* ออนไลน์: อ่านของบนเซิร์ฟเวอร์ใหม่แล้วรวมกับที่แก้ในเครื่อง (กันข้อมูลจากเครื่องอื่น/นักเรียนส่งงาน ถูกทับหาย) */
  var merged = [];
  return db.runTransaction(function (t) {
    merged = [];
    return Promise.all(rowDocs.map(function (d) { return t.get(db.collection(d.c).doc(d.id)); })).then(function (snaps) {
      rowDocs.forEach(function (d, i) {
        var sd = snaps[i].exists ? snaps[i].data() : null, srv = sd && sd.rows ? sd.rows : null, bs = CORE.base[d.c + '/' + d.id];
        var base = bs ? JSON.parse(bs) : null, out = CORE.merge(COLL_NAME[d.c], base, d.rows || [], srv || []), ref = db.collection(d.c).doc(d.id);
        if (!out.length) t['delete'](ref); else t.set(ref, { k: d.k, rows: out, at: Date.now() });
        if (JSON.stringify(out) !== JSON.stringify(d.rows || [])) merged.push({ d: d, rows: out });
      });
    });
  }).then(function () {
    if (merged.length) {   // มีข้อมูลจากที่อื่นรวมเข้ามา → ปรับแคชในเครื่อง แล้วสร้างหน้านักเรียนที่เกี่ยวข้องใหม่
      merged.forEach(function (x) { var name = COLL_NAME[x.d.c], D = FSD_[name] = FSD_[name] || { chunks: {} }; if (x.rows.length) D.chunks[x.d.k] = x.rows; else delete D.chunks[x.d.k]; fsAffect_(name, x.d.k); });
      FS_TC_ = {}; MEMO_ = {}; FS_CFG_ = null;
      try { fsViews_(); } catch (e) { console.warn(e); }
      var nv = CORE.pending; CORE.pending = [];
      var ids = {}; nv.forEach(function (d) { ids[d.c + '/' + d.id] = 1; });
      other = other.filter(function (d) { return !ids[d.c + '/' + d.id]; }).concat(nv);
    }
    var vs = other.filter(isV), ot = other.filter(notV);
    return Promise.resolve(ot.length ? batchAll(ot) : null).then(function () { return CORE.putViews(vs); });
  }, function (e) {
    if (e && /unavailable|deadline-exceeded/.test(e.code || '')) { CORE.viewLater(other.filter(isV)); return batchAll(rowDocs.concat(other.filter(notV))); }   // เน็ตหลุดกลางทาง → เขียนแบบเดิม (เข้าคิวออฟไลน์) · หน้านักเรียนสร้างใหม่เมื่อออนไลน์
    throw e;
  }).then(function () { return docs.length; });
};

/** รันคำสั่งของระบบในเครื่อง (ข้อมูลจากแคช) แล้วบันทึกลง Firestore */
CORE.run = function (fn, args) {
  MEMO_ = {}; FS_CFG_ = null; FS_TC_ = {};
  var f = CORE.fns[fn]; if (!f) throw new Error('ไม่รู้จักคำสั่ง ' + fn);
  var r = f.apply(null, args || []);
  fsFlush_(); fsViews_();
  return { r: r, save: CORE.commit() };
};
/** รันบนสำเนาข้อมูล: สำเร็จจึงใช้และบันทึก · ผิดพลาดกลางทางหรือ dry (ดูก่อน) = คืนข้อมูลเดิมทั้งหมด ไม่เขียนอะไรเลย */
CORE.tx = function (fn, args, dry) {
  var cp = function (x) { return JSON.parse(JSON.stringify(x)); }, ok = false, r, D = {};
  var b = { d: FSD_, w: FSW_, v: FS_VIEW_, a: FS_VIEW_ALL_, p: CORE.pending, h: CORE.viewHash };
  Object.keys(b.d).forEach(function (n) { D[n] = n === '__cfg' ? b.d[n] : cp(b.d[n]); });
  FSD_ = D; FSW_ = cp(b.w); FS_VIEW_ = cp(b.v); CORE.pending = []; CORE.viewHash = Object.assign({}, b.h);
  MEMO_ = {}; FS_CFG_ = null; FS_TC_ = {};
  try {
    r = CORE.fns[fn].apply(null, args || []); fsFlush_();
    if (dry) return { r: r, diff: CORE.diff(b.d, FSD_) };
    fsViews_(); ok = true;
  } finally {
    if (!ok) { FSD_ = b.d; FSW_ = b.w; FS_VIEW_ = b.v; FS_VIEW_ALL_ = b.a; CORE.pending = b.p; CORE.viewHash = b.h; }
    else CORE.pending = b.p.concat(CORE.pending);
    MEMO_ = {}; FS_CFG_ = null; FS_TC_ = {};
  }
  return { r: r, save: CORE.commit() };
};
/** แถวที่ต่างกันทุกตาราง (ไม่นับเวลาบันทึก) → { rows: [{ t, a: แถวเดิม|null, b: แถวใหม่|null }], n: { ตาราง: จำนวนแถวที่เทียบ } } */
CORE.diff = function (A, B) {
  var out = { rows: [], n: {} }, names = {}; Object.keys(A).concat(Object.keys(B)).forEach(function (t) { if (t !== '__cfg') names[t] = 1; });
  Object.keys(names).forEach(function (t) {
    var K = KEYS[t], map = function (d) { var o = {}, c = d && d.chunks || {}; Object.keys(c).forEach(function (ck) { c[ck].forEach(function (r) { o[K ? K.map(function (h) { return norm_(r[h]); }).join('|') : ck + JSON.stringify(r)] = r; }); }); return o; };
    var sig = function (r) { return r ? JSON.stringify(Object.keys(r).filter(function (h) { return h !== 'บันทึกเมื่อ' && norm_(r[h]) !== ''; }).sort().map(function (h) { return [h, norm_(r[h])]; })) : ''; };
    var a = map(A[t]), b = map(B[t]), ks = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (k) { ks[k] = 1; });
    ks = Object.keys(ks); out.n[t] = ks.length;
    ks.forEach(function (k) { if (sig(a[k]) !== sig(b[k])) out.rows.push({ t: t, a: a[k] || null, b: b[k] || null }); });
  });
  return out;
};
/** คำสั่งที่ต้องอ่าน SPK Pro: อ่านจากหน้าเว็บโดยตรง · au = { token, uid } ของบัญชี SPK Pro · dry = ดูก่อน ไม่บันทึก */
CORE.spkRun = function (fn, args, au, dry) {
  var cache = {}, n = 0, t0 = Date.now();
  var go = function () {
    if (CORE.status().cache) {   // ต้องได้ข้อมูลล่าสุดของแอปก่อน กันเขียนทับด้วยข้อมูลเก่าในเครื่อง
      if (Date.now() - t0 > 12000) throw new Error('ยังเชื่อมต่อฐานข้อมูลไม่สำเร็จ');
      return new Promise(function (ok) { setTimeout(ok, 400); }).then(go);
    }
    var r, need; SPK_ = { au: au, cache: cache, dry: !!dry };
    try { r = CORE.tx(fn, args, dry); } catch (e) { if (!e || !e.spkWait) throw e; need = e.spkWait; } finally { SPK_ = null; }
    if (!need) return r;
    if (++n > 60) throw new Error('อ่าน SPK Pro ไม่สำเร็จ');
    if (CORE.onSpk) CORE.onSpk(n);
    return Promise.all(need.map(function (q) {
      var ac = typeof AbortController === 'undefined' ? null : new AbortController(), tm = ac && setTimeout(function () { ac.abort(); }, 25000), end = function () { clearTimeout(tm); };
      return fetch(q.url, { signal: ac ? ac.signal : undefined, method: String(q.method || 'get').toUpperCase(), headers: Object.assign({}, q.headers, q.contentType ? { 'Content-Type': q.contentType } : {}), body: q.payload })
        .then(function (x) { return x.text().then(function (t) { cache[q.k] = { c: x.status, t: t }; }); })
        .then(end, function (e) { end(); throw new Error(e && e.name === 'AbortError' ? 'SPK Pro ไม่ตอบกลับภายใน 25 วินาที (รอบที่ ' + n + ')' : 'อ่าน SPK Pro ไม่ได้: ' + (e && e.message || e)); });
    })).then(go);
  };
  return Promise.resolve().then(go);
};
/** ใส่ผลการเขียนจาก Apps Script ลงแคช แล้วสร้างหน้านักเรียนที่เกี่ยวข้อง */
CORE.applyRemote = function (w) {
  FS_TC_ = {};
  (w || []).forEach(function (d) {
    var name = COLL_NAME[d.c]; if (!name) return;
    var D = FSD_[name] = FSD_[name] || { chunks: {} };
    if (d.rows) D.chunks[d.k] = d.rows; else delete D.chunks[d.k];
    fsAffect_(name, d.k);
  });
  fsViews_(); return CORE.commit();
};
/** สร้างหน้านักเรียนใหม่ตามข้อมูลที่เปลี่ยนจากที่อื่น (เช่น นักเรียนส่งงาน) */
CORE.onRemote = function (name, before, after) {
  var keys = {}; Object.keys(before || {}).concat(Object.keys(after)).forEach(function (k) {
    if (JSON.stringify((before || {})[k]) !== JSON.stringify(after[k])) keys[k] = 1;
  });
  var ks = Object.keys(keys); if (!ks.length) return;
  if (name === 'ส่งงาน') {   // นักเรียนส่งงาน: Apps Script แก้หน้านักเรียนให้แล้ว — สร้างใหม่เฉพาะคนที่แถวเปลี่ยน กันหน้าที่สร้างจากแคชเก่าทับสถานะ "ส่งแล้ว"
    ks.forEach(function (k) {
      var by = function (L) { var o = {}; (L || []).forEach(function (r) { o[norm_(r['เลขประจำตัว'])] = JSON.stringify(r); }); return o; }, a = by((before || {})[k]), b = by(after[k]);
      Object.keys(a).concat(Object.keys(b)).forEach(function (id) { if (id && a[id] !== b[id]) fsAffect_(name, k, id); });
    });
  } else ks.forEach(function (k) { fsAffect_(name, k); });
  clearTimeout(CORE._rt); CORE._rt = setTimeout(function () { try { fsViews_(); CORE.commit(); } catch (e) { console.warn(e); } }, 1500);
};
CORE.rebuildAll = function () { fsViews_('all'); return CORE.commit(); };

/* คำสั่งที่ทำในเครื่องได้ (ไม่ต้องใช้ Drive) */
CORE.fns = {
  adminSessions: adminSessions, adminSaveAttendance: adminSaveAttendance, adminDeleteSession: adminDeleteSession,
  adminMoveSession: adminMoveSession, adminDeleted: adminDeleted, adminRestoreSession: adminRestoreSession,
  adminScores: adminScores, adminSaveScores: adminSaveScores, adminSaveItem: adminSaveItem, adminDeleteItem: adminDeleteItem,
  adminSetSubmit: adminSetSubmit, adminSummary: adminSummary, adminSaveOmr: adminSaveOmr, adminSaveGraded: adminSaveGraded,
  adminAiInfo: adminAiInfo, adminSetAiConf: adminSetAiConf, adminQueue: adminQueue, adminQueueList: adminQueueList,
  adminTodo: adminTodo, adminAiDraft: adminAiDraft, adminLinkSheets: adminLinkSheets, adminSetPrints: adminSetPrints, adminSubFlag: adminSubFlag, adminPp5Get: adminPp5Get, adminPp5Save: adminPp5Save, adminPp5Tpl: adminPp5Tpl, adminPp5SetTpl: adminPp5SetTpl,
  adminMedia: adminMedia, adminMediaSave: adminMediaSave, adminMediaDel: adminMediaDel, adminMediaAuto: adminMediaAuto, adminMediaFolder: adminMediaFolder, adminMediaMigrate: adminMediaMigrate, adminMediaApply: adminMediaApply,
  adminItemSave: adminItemSave, adminStructSave: adminStructSave, adminStructCopy: adminStructCopy,
  adminRoster: adminRoster, adminRosterSave: adminRosterSave, adminRosterRemove: adminRosterRemove, adminPinReset: adminPinReset, adminSubjectSave: adminSubjectSave, adminTermCreate: adminTermCreate,
  adminSyncSpk: adminSyncSpk, adminSpkAdvisors: adminSpkAdvisors, adminSpkDays: adminSpkDays,   // ผ่าน CORE.spkRun เท่านั้น
  adminData: function () { return adminData_(); }
};
/* ต้องทำที่ Apps Script (ใช้ Drive / เว็บภายนอก) */
CORE.remote = function (fn, args) {
  if (fn === 'adminSetAiConf') return !!(args && args[3]);   // อัปโหลดไฟล์เฉลย
  return /^(submitWork|adminUploadSheet|adminSetExamFile|adminFileB64|adminFileSizes|adminSyncSpk|adminSpkAdvisors|adminAiGrade|adminSetAiKey|adminSyncSheet|adminMediaUpload|adminMediaScan|adminMediaShare|adminMediaPdf|adminMediaOrganize|adminMediaTrash|getPage|login)$/.test(fn);
};
return CORE;

};