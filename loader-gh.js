/* โหลดหน้าเว็บ — เปิดครั้งต่อไปแสดงทันทีจากแคช
   SE_GH = 1 (ตั้งใน html): อ่านจากโฟลเดอร์ app/ บน GitHub (สร้างด้วย build.py ใน repo sirearth-src) · ไม่ตั้ง: อ่านจาก Google Apps Script แบบเดิม */
(function () {
  var me = document.currentScript, page = me.getAttribute('data-page'), key = (window.SE_GH ? (window.SE_UI2 ? 'gh2_' : 'gh_') : '') + 'gb_page_' + page, shown = false;
  /* ชุดหน้าตา 2026-12 (การ์ดและปุ่มนูนมีเงาล่าง ชุดเดียวกับปลูกเงิน): ใส่ทับสไตล์ของหน้าที่โหลดมาจาก Apps Script · ไม่ต้องการแล้วให้ลบ THEME และบรรทัด seTheme */
  var THEME = "body{background:linear-gradient(180deg,#e6edff 0,var(--bg) 280px) no-repeat,var(--bg)}.card{border-radius:20px;box-shadow:0 3px 0 #d3dcee,0 14px 26px -22px rgba(30,58,138,.5)}.stu{border-radius:16px;box-shadow:0 2px 0 #d9e1ef}.primary,.save button{border-radius:14px;box-shadow:0 3px 0 #153aa3;transition:transform .08s}.rooms button,.tools button,.st button{box-shadow:0 2px 0 #d3dcee;transition:transform .08s}.rooms button.on{box-shadow:0 2px 0 #153aa3}.icon-btn{box-shadow:0 2px 0 rgba(0,0,0,.2);transition:transform .08s}.primary:active,.save button:active,.rooms button:active,.tools button:active,.st button:active,.icon-btn:active{transform:translateY(2px);box-shadow:none}.bottom-nav{border-top:0;box-shadow:0 -3px 0 #d3dcee,0 -12px 26px -18px rgba(30,58,138,.55)}.bottom-nav button{border-radius:14px}.bottom-nav button.on{background:var(--primary-soft);box-shadow:inset 0 -3px 0 #c3d3fb}input[type=password],input[type=date],input.tx,select{border-radius:12px}";
  function fix(h) {
    return h.replace(/https:\/\/script\.google\.com\/[^"'\s<>]*?\/exec\?page=admin/g, window.SE_ADMIN || 'admin.html')
      .replace(/https:\/\/script\.google\.com\/[^"'\s<>]*?\/exec/g, './')
      .replace(/<head>/i, '<head><script src="api-gh.js"><\/script>')
      .replace(/<\/head>/i, '<style id="seTheme">' + THEME + '</style></head>');
  }
  function show(h) {
    shown = true; cur = h; document.open(); document.write(fix(h)); document.close(); when(addUpd);
    ['keydown', 'pointerdown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { window.__seTouched = true; }, { capture: true, once: true }); });
  }
  /* ปุ่มอัปเดตบนแถบหัว (ข้างปุ่มจัดการระบบ/ออกจากระบบ): แตะเพื่อตรวจ · มีเวอร์ชันใหม่ = สีเหลือง + จุดแดง แตะเพื่อโหลดหน้าใหม่ */
  var cur = null, has = false, btn = null, busy = false;
  function tip(t) { var el = document.getElementById('seUpdTip'); if (!el) { el = document.createElement('div'); el.id = 'seUpdTip'; document.body.appendChild(el); } el.textContent = t; clearTimeout(tip._t); tip._t = setTimeout(function () { el.remove(); }, 2600); }
  function paint() { if (!btn) return; btn.className = 'icon-btn' + (has ? ' has' : ''); btn.title = has ? 'มีเวอร์ชันใหม่ แตะเพื่ออัปเดต' : 'ตรวจหาอัปเดต'; btn.setAttribute('aria-label', btn.title);
    btn.innerHTML = '<span class="ic">🔄</span>' + (has ? '<span class="lbl">อัปเดต</span><span class="dot"></span>' : ''); }
  function addUpd() {
    var bar = document.querySelector('.topbar .in'); if (document.getElementById('seUpd')) return; if (!bar) { addUpd.n = (addUpd.n || 0) + 1; if (addUpd.n < 20) setTimeout(addUpd, 300); return; }
    var st = document.createElement('style');
    st.textContent = '#seUpd{position:relative;display:inline-flex;align-items:center;justify-content:center;font-size:20px}#seUpd.has{background:#ffd966!important;color:#3a2b05!important;font-weight:700;animation:seUpdP 1.6s ease-in-out infinite}#seUpd .lbl{font-size:15px;margin-left:4px;white-space:nowrap}#seUpd .dot{position:absolute;top:-2px;right:-2px;width:11px;height:11px;border-radius:50%;background:#e03131;border:2px solid #fff}#seUpd.spin .ic{display:inline-block;animation:seUpdS 1s linear infinite}@keyframes seUpdP{50%{box-shadow:0 0 0 5px rgba(255,217,102,.5)}}@keyframes seUpdS{to{transform:rotate(360deg)}}@media (min-width:600px){#seUpd.has{width:auto;padding:0 10px}}@media (max-width:599px){#seUpd .lbl{display:none}}#seUpdTip{position:fixed;right:12px;top:calc(env(safe-area-inset-top,0px) + 70px);z-index:2000;background:#1d2433;color:#fff;border-radius:12px;padding:4px 14px;font-size:15px;box-shadow:0 8px 20px -8px rgba(0,0,0,.5)}';
    document.head.appendChild(st);
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'seUpd';
    var ref = document.getElementById('uMgB') || document.getElementById('logoutBtn') || document.getElementById('logout');
    bar.insertBefore(btn, ref && ref.parentNode === bar ? ref : null); paint();
    btn.onclick = function (e) { e.stopPropagation(); if (has) { btn.innerHTML = '<span class="lbl" style="display:inline">กำลังอัปเดต…</span>'; location.reload(); } else check(true); };
  }
  function check(manual) {
    if (busy || has || !cur) return; if (!navigator.onLine) { if (manual) tip('ออฟไลน์อยู่ ตรวจอัปเดตไม่ได้'); return; }
    busy = true; if (manual && btn) btn.classList.add('spin');
    google.script.run.withSuccessHandler(function (h) { busy = false; if (btn) btn.classList.remove('spin'); try { localStorage.setItem(key, h); } catch (e) {}
      var found = function () { has = true; paint(); if (manual) tip('มีเวอร์ชันใหม่ แตะปุ่มสีเหลืองเพื่ออัปเดต'); };
      if (h !== cur) { found(); return; }
      /* หน้าเว็บเท่าเดิม → ตรวจโค้ดระบบ (core) ของหน้าครูด้วย เพราะ Apps Script อาจอัปเดตเฉพาะ Core */
      var fb = window.SE_FB, cs = fb && fb.coreStale ? fb.coreStale() : Promise.resolve(false);
      cs.then(function (st) { if (st) found(); else if (manual) tip('✓ เป็นเวอร์ชันล่าสุดแล้ว'); }); })
      .withFailureHandler(function () { busy = false; if (btn) btn.classList.remove('spin'); if (manual) tip('ตรวจอัปเดตไม่สำเร็จ ลองใหม่อีกครั้ง'); }).getPage(page);
  }
  setInterval(function () { check(false); }, 30 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(false); });
  function when(f) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); }
  var cached = null; try { cached = localStorage.getItem(key); } catch (e) {}
  var t0 = Date.now();
  if (window.SE_GH && !/-(test|new)/.test(location.pathname)) try { localStorage.removeItem('gb_page_' + page); if (page === 'Admin') localStorage.removeItem('se_core'); } catch (e) {}   // ล้างแคชชุดเดิมจาก Apps Script
  google.script.run.withSuccessHandler(function (h) {
    try { localStorage.setItem(key, h); } catch (e) {}
    if (!shown) when(function () { show(h); });
    else if (cached && h !== cached) {   // มีหน้าเวอร์ชันใหม่: ถ้ายังไม่ได้เริ่มพิมพ์อะไร โหลดใหม่ให้ทันที
      if (Date.now() - t0 < 8000 && !window.__seTouched) location.reload(); else { has = true; paint(); }
    }
  }).withFailureHandler(function () {
    if (!shown) when(function () { var el = document.getElementById('ld'); if (el) el.innerHTML = 'โหลดไม่สำเร็จ<br><button onclick="location.reload()">ลองใหม่</button>'; });
  }).getPage(page);
  if (cached) when(function () { show(cached); });
})();
