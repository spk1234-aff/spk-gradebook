/* Sir'Earth Class — เชื่อมหน้าเว็บกับ Firebase (ข้อมูล) + Google Apps Script (ไฟล์ใน Drive) แทน google.script.run */
(function () {
  if (window.SE_FB) return;
  var API = 'https://script.google.com/macros/s/AKfycbytfA0FUcixIlzJ1Im3ISGQLjE7mZeY4mZ1fmxa9yZS_lrHb2ngDJsx0nSvH0JGhAb-cg/exec';
  var CFG = { apiKey: 'AIzaSyCSGxk3LxnkbXgHyXxGxXlcrC9TJEJwKCM', authDomain: 'sirearth-class.firebaseapp.com', projectId: 'sirearth-class',
              messagingSenderId: '991820377436', appId: '1:991820377436:web:0efa36ba2dfa6e1c466599' };
  var TEACHER = 'sattrawood@sopit.ac.th', STU = 'stu.sirearth.app', SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var isAdmin = /admin/i.test(location.pathname);
  var FB = window.SE_FB = { on: true, admin: isAdmin };
  try { localStorage.removeItem('claude_snap_1230'); } catch (e) {}   // ลบสำเนาที่ใช้เทียบคะแนนตอนทดสอบ 30 ธ.ค. 2569
  var boot = null, coreP = null, auth = null, db = null, coreRan = null;   // coreRan = โค้ดระบบที่กำลังทำงานอยู่ในหน้านี้

  /* โค้ดหน้าเว็บ/ระบบ: SE_GH → ไฟล์ใน app/ บน GitHub Pages · ครั้งแรกที่ยังไม่มีในเครื่องแล้วโหลดไม่ได้ → ใช้ชุดสำรองจาก Apps Script */
  var GH = !!window.SE_GH, KP = GH ? (window.SE_UI2 ? 'gh2_gb_page_' : 'gh_gb_page_') : 'gb_page_', KC = GH ? 'gh_se_core' : 'se_core';
  function has(k) { try { return !!localStorage.getItem(k); } catch (e) { return false; } }
  function asset(fn, args) {
    if (!GH) return remote(fn, args, null);
    if (window.SE_UI2 && fn === 'getPage' && args[1] !== 1) {   // หน้าใหม่ = หน้าเดิม + ส่วนจัดหน้า (ครู Ui2.html · นักเรียน Stu2.html)
      var x2 = args[0] === 'Admin' ? 'Ui2.html' : 'Stu2.html';
      return Promise.all([asset(fn, [args[0], 1]), fetch('app/' + x2, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('โหลด ' + x2 + ' ไม่สำเร็จ (' + r.status + ')'); return r.text(); })
        .catch(function (e) { if (has(KP + args[0])) throw e; return ''; })])   // โหลดส่วนจัดหน้าไม่ได้และไม่มีของเก่าในเครื่อง → ใช้หน้าตาเดิม ยังส่งงานได้
        .then(function (x) { var i = x[0].lastIndexOf('</body>'); return i < 0 ? x[0] : x[0].slice(0, i) + x[1] + x[0].slice(i); });
    }
    var f = fn === 'getCore' ? 'core.js' : args[0] + '.html', k = fn === 'getCore' ? KC : KP + args[0];
    return fetch('app/' + f, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('โหลด ' + f + ' ไม่สำเร็จ (' + r.status + ')'); return r.text(); })
      .then(function (t) { if (t.length < 20000) throw new Error('ไฟล์ ' + f + ' ไม่สมบูรณ์'); return t; })
      .catch(function (e) { if (has(k)) throw e; return remote(fn, args, null); });
  }
  function load(src) {
    return new Promise(function (ok, bad) {
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { bad(new Error('โหลดไม่สำเร็จ ตรวจอินเทอร์เน็ต')); };
      document.head.appendChild(s);
    });
  }
  /** โหลด Firebase เมื่อจำเป็นครั้งแรก (หลังหน้าเว็บแสดงแล้ว) */
  function fb() {
    if (boot) return boot;
    boot = load(SDK + 'firebase-app-compat.js').then(function () {
      return Promise.all([load(SDK + 'firebase-auth-compat.js'), load(SDK + 'firebase-firestore-compat.js')]);
    }).then(function () {
      var app = firebase.apps.length ? firebase.app() : firebase.initializeApp(CFG);
      auth = app.auth(); db = app.firestore();
      var p = Promise.resolve();
      if (isAdmin) p = db.enablePersistence({ synchronizeTabs: true }).catch(function () {});
      else p = auth.setPersistence(firebase.auth.Auth.Persistence.SESSION).catch(function () {});
      return p.then(function () { return new Promise(function (ok) { var u = auth.onAuthStateChanged(function () { u(); ok(); }); }); });
    });
    return boot;
  }
  /** โค้ดระบบ (core) โหลดจาก Apps Script แล้วเก็บไว้ในเครื่อง — ครั้งต่อไปเปิดทันที แล้วอัปเดตเบื้องหลัง */
  function runCode(txt) { var s = document.createElement('script'); s.text = txt; document.head.appendChild(s); }
  function coreCode() {
    var cached = null; try { cached = localStorage.getItem(KC); } catch (e) {}
    var fresh = asset('getCore', []).then(function (txt) { try { localStorage.setItem(KC, txt); } catch (e) {} return txt; });
    if (!cached) return fresh;
    /* ใช้รุ่นล่าสุดก่อน (หน้าจอใหม่กับโค้ดระบบเก่าทำงานไม่ตรงกัน) · เน็ตช้าเกิน 4 วินาทีหรือออฟไลน์ → ใช้รุ่นที่เก็บไว้ในเครื่อง */
    return Promise.race([fresh, new Promise(function (ok) { setTimeout(function () { ok(cached); }, 4000); })]).catch(function () { return cached; });
  }
  function core() {
    if (coreP) return coreP;
    coreP = Promise.all([fb(), window.SE_CORE_FACTORY ? null : coreCode()]).then(function (a) {
      if (a[1] && !window.SE_CORE_FACTORY) { runCode(a[1]); coreRan = a[1]; }
      var c = window.SE_CORE || (window.SE_CORE = window.SE_CORE_FACTORY());
      return c.start(db).then(function () { return c; });
    });
    coreP.catch(function () { coreP = null; });
    return coreP;
  }
  function isTeacher(u) { return !!(u && String(u.email).toLowerCase() === TEACHER && u.emailVerified); }
  function sess() { return new Error('SESSION: หมดเวลาเข้าสู่ระบบ กรุณาเข้าใหม่'); }

  function remote(fn, args, tokPos) {
    var u = auth && auth.currentUser;
    var tk = (tokPos != null && u) ? u.getIdToken() : Promise.resolve(null);
    return tk.then(function (t) {
      if (tokPos != null) { if (!t) throw sess(); args = args.slice(); args[tokPos] = t; }
      var tries = 0;
      return (function go() {
        return fetch(API, { method: 'POST', body: JSON.stringify({ fn: fn, args: args, be: 'fs' }) }).then(function (r) { return r.json(); })
          .catch(function (e) { if (tries++ < 1 && /^get/.test(fn)) return new Promise(function (ok) { setTimeout(ok, 800); }).then(go); throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่'); });
      })();
    }).then(function (j) {
      if (!j.ok) throw new Error(j.e);
      if (j.w && window.SE_CORE) return window.SE_CORE.applyRemote(j.w).then(function () { return j.r; });
      return j.r;
    });
  }

  /* ----- นักเรียน ----- */
  function studentLogin(rawId, rawPin) {
    var id = String(rawId || '').replace(/\s/g, ''), pin = String(rawPin || '').replace(/\s/g, '');
    if (!/^\d{4,6}$/.test(id)) return Promise.resolve({ ok: false, msg: 'กรุณากรอกเลขประจำตัวนักเรียนเป็นตัวเลข' });
    if (!pin) return Promise.resolve({ ok: false, msg: 'กรุณากรอก PIN' });
    return fb().then(function () { return db.collection('pub').doc('main').get().catch(function () { return null; }); }).then(function (p) {
      if (p && p.exists && p.data().open === false) return { ok: false, msg: 'ระบบปิดชั่วคราว' };
      return auth.signInWithEmailAndPassword(id + '@' + STU, 'se-' + pin).then(function () {
        return db.collection('v').doc(id).get();
      }).then(function (v) {
        if (!v.exists) return { ok: false, msg: 'ยังไม่มีข้อมูลของเลขประจำตัวนี้ กรุณาติดต่อครู' };
        return { ok: true, tok: 'fb', data: JSON.parse(v.data().j) };
      }).catch(function (e) {
        var c = e && e.code || '';
        if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return { ok: false, msg: 'เลขประจำตัวหรือ PIN ไม่ถูกต้อง' };
        if (/too-many-requests/.test(c)) return { ok: false, msg: 'กรอก PIN ผิดหลายครั้ง กรุณารอสักครู่แล้วลองใหม่' };
        if (/network/.test(c)) return { ok: false, msg: 'เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่' };
        throw e;
      });
    });
  }

  /* ----- ครู ----- */
  function teacherData() { return core().then(function (c) { return { ok: true, token: 'fb', data: c.run('adminData', []).r }; }); }
  function teacherLogin() {
    return fb().then(function () {
      if (isTeacher(auth.currentUser)) return null;
      var pv = new firebase.auth.GoogleAuthProvider(); pv.setCustomParameters({ login_hint: TEACHER, prompt: 'select_account' });
      return auth.signInWithPopup(pv);
    }).then(function () {
      if (!isTeacher(auth.currentUser)) { var em = auth.currentUser && auth.currentUser.email; return auth.signOut().then(function () { return { ok: false, msg: 'บัญชี ' + (em || '') + ' ไม่ใช่บัญชีครูของระบบนี้' }; }); }
      return teacherData();
    }).catch(function (e) {
      var c = e && e.code || '';
      if (/popup-closed|cancelled-popup/.test(c)) return { ok: false, msg: 'ยกเลิกการเข้าสู่ระบบ' };
      if (/popup-blocked/.test(c)) return { ok: false, msg: 'เบราว์เซอร์บล็อกหน้าต่างเข้าสู่ระบบ กรุณาอนุญาตป๊อปอัปแล้วลองใหม่' };
      throw e;
    });
  }

  FB.whenTeacher = function (cb) { fb().then(function () { if (isTeacher(auth.currentUser)) cb(); }); };
  FB.signOut = function () { if (window.SE_CORE) window.SE_CORE.stop(); coreP = null; return fb().then(function () { return auth.signOut(); }); };
  FB.user = function () { return auth && auth.currentUser; };
  /** ปุ่มรีเฟรช: มีหน้าเว็บ/โค้ดระบบเวอร์ชันใหม่ไหม (ถ้ามี เก็บไว้แล้วให้หน้าเว็บโหลดใหม่) */
  FB.checkUpdate = function (page) {
    var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
    var a = asset('getPage', [page]).then(function (h) { var o = get(KP + page); if (!h || h === o) return false; put(KP + page, h); return !!o; });
    var b = !isAdmin ? false : asset('getCore', []).then(function (t) { var o = get(KC); if (!t || t === o) return false; put(KC, t); return !!o; });
    return Promise.all([a, b]).then(function (r) { return r[0] || r[1]; }, function () { return false; });
  };
  /** ปุ่มอัปเดตบนแถบหัว (ครู): โค้ดระบบที่ใช้อยู่เก่ากว่าบนเซิร์ฟเวอร์ไหม · ถ้าใหม่กว่า เก็บไว้ให้โหลดหน้าใหม่แล้วใช้ทันที */
  FB.coreStale = function () {
    if (!isAdmin || !coreRan) return Promise.resolve(false);
    return asset('getCore', []).then(function (t) {
      if (!t) return false; try { localStorage.setItem(KC, t); } catch (e) {} return t !== coreRan;
    }, function () { return false; });
  };
  /** นักเรียน: อ่านหน้าของตัวเองใหม่ (ยังเข้าสู่ระบบอยู่ในแท็บนี้) */
  function studentResume() {
    return fb().then(function () {
      var u = auth.currentUser, m = u && String(u.email).match(/^(\d{4,6})@stu[.]sirearth[.]app$/i);
      if (!m) return { ok: false };
      return db.collection('v').doc(m[1]).get().then(function (v) { return v.exists ? { ok: true, tok: 'fb', data: JSON.parse(v.data().j) } : { ok: false }; });
    });
  }

  /* ----- SPK Pro: อ่านจากหน้าเว็บโดยตรง (ครูเข้าระบบ SPK Pro เองครั้งเดียวต่อเครื่อง · ไม่เก็บรหัสผ่าน) · ยังไม่เชื่อมหรืออ่านไม่ได้ → ใช้ทางเดิมผ่าน Apps Script ----- */
  var SPK = { apiKey: 'AIzaSyCyjqbIFbG365X_O8w04Padi5eH6BITKTU', authDomain: 'spk-score-system.firebaseapp.com', projectId: 'spk-score-system', appId: '1:568980787667:web:daa2a6906b128271151f26' };
  var SPKFN = { adminSyncSpk: 1, adminSpkAdvisors: 1, adminSpkDays: 1 }, spkP = null;
  function spkAuth() {
    if (!spkP) spkP = fb().then(function () {
      var a = firebase.initializeApp(SPK, 'spk').auth();
      return new Promise(function (ok) { var u = a.onAuthStateChanged(function () { setTimeout(function () { u(); }, 0); ok(a); }); });
    });
    return spkP;
  }
  FB.spk = {
    user: function () { return spkAuth().then(function (a) { return a.currentUser ? a.currentUser.email : ''; }); },
    /** ดูก่อนว่าถ้าดึงตอนนี้จะเปลี่ยนอะไรบ้าง (ทั้งภาคเรียน) — ไม่บันทึกอะไร */
    preview: function () {
      return Promise.all([core(), spkAuth()]).then(function (x) {
        var c = x[0], u = x[1].currentUser; if (!isTeacher(auth.currentUser)) throw sess(); if (!u || !c.tx) throw new Error('ยังไม่ได้เชื่อม SPK Pro ในเครื่องนี้ หรือยังไม่ได้อัปเดตแอป');
        return u.getIdToken().then(function (t) { return c.spkRun('adminSyncSpk', ['fb', null, true, true], { token: t, uid: u.uid }, true); });
      }).then(function (o) { return { lines: o.r.lines, diff: o.diff }; });
    },
    signOut: function () { return spkAuth().then(function (a) { return a.signOut(); }); },
    signIn: function (user, pw) {
      user = String(user || '').trim().toLowerCase();
      var mail = user.indexOf('@') >= 0 ? Promise.resolve(user)
        : fetch('https://firestore.googleapis.com/v1/projects/' + SPK.projectId + '/databases/(default)/documents/ss_usernames/' + encodeURIComponent(user))
          .then(function (r) { return r.ok ? r.json() : null; }, function () { return null; })
          .then(function (d) { return d && d.fields && d.fields.email && d.fields.email.stringValue || user + '@smartspk.app'; });
      return Promise.all([spkAuth(), mail]).then(function (x) { return x[0].signInWithEmailAndPassword(x[1], pw); }).then(function (c) { return c.user.email; }, function (e) {
        var k = e && e.code || '';
        throw new Error(/invalid-credential|wrong-password|user-not-found|invalid-login|invalid-email/.test(k) ? 'ชื่อผู้ใช้หรือรหัสผ่าน SPK Pro ไม่ถูกต้อง' : /too-many/.test(k) ? 'ใส่รหัสผ่านผิดหลายครั้ง กรุณารอสักครู่แล้วลองใหม่' : /network/.test(k) ? 'เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่' : 'เชื่อม SPK Pro ไม่สำเร็จ ' + k);
      });
    }
  };
  function spkCall(c, fn, args) {
    return spkAuth().then(function (a) {
      var u = a.currentUser; if (!u || !c.spkRun || !c.fns[fn]) return null;
      return u.getIdToken().then(function (t) { return c.spkRun(fn, args, { token: t, uid: u.uid }); });
    }).catch(function (e) { console.warn('อ่าน SPK Pro จากหน้าเว็บไม่สำเร็จ → ใช้ทางสำรอง', fn, e); FB.spkErr = String(e && e.message || e); return null; })
      .then(function (o) { FB.spkVia = o ? 'web' : 'gas'; return o ? o.save.then(function () { return o.r; }) : remote(fn, args, 0); });
  }

  /** จัดเส้นทางคำสั่ง: ในเครื่อง (Firestore) หรือ Apps Script */
  function dispatch(fn, args) {
    if (fn === 'getPage') return asset(fn, args);
    if (fn === 'getInfo') return fb().then(function () { return db.collection('pub').doc('main').get(); }).then(function (d) { return d.exists ? d.data() : null; });
    if (fn === 'login') return studentLogin(args[0], args[1]);
    if (fn === 'stuResume') return studentResume();
    if (fn === 'submitWork' || fn === 'stuWorkFile' || fn === 'submitUpStart' || fn === 'submitUpChunk') return fb().then(function () { return remote(fn, args, 0); });
    if (fn === 'adminLogin') return teacherLogin();
    if (fn === 'adminResume') return fb().then(function () { if (!isTeacher(auth.currentUser)) throw sess(); return teacherData(); });
    if (fn === 'adminChangePassword') return Promise.reject(new Error('ตอนนี้เข้าสู่ระบบด้วยบัญชี Google แล้ว ไม่ต้องใช้รหัสผ่าน'));
    return core().then(function (c) {
      if (!isTeacher(auth.currentUser)) throw sess();
      if (SPKFN[fn]) return spkCall(c, fn, args);
      if (c.remote(fn, args) || !c.fns[fn]) return remote(fn, args, 0);
      var out = c.run(fn, args);
      return out.save.then(function () { return out.r; });
    });
  }
  function runner(h) {
    return new Proxy({}, { get: function (t, k) {
      if (k === 'withSuccessHandler') return function (f) { return runner({ s: f, f: h.f }); };
      if (k === 'withFailureHandler') return function (f) { return runner({ s: h.s, f: f }); };
      return function () {
        var args = [].slice.call(arguments);
        Promise.resolve().then(function () { return dispatch(k, args); })
          .then(function (r) { if (h.s) h.s(r); }, function (e) { console.error(k, e); if (h.f) h.f(e instanceof Error ? e : new Error(String(e))); });
      };
    } });
  }
  window.google = { script: { run: runner({}) } };
})();
