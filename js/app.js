/* TAPAK SR BENGKULU (d/h HE-EWS) — inti SPA: API client, store + cache lokal (SWR), router, shell, komponen UI. */
(function () {
  'use strict';
  const HE = window.HE = {};
  const LS = { tok: 'heews_tok', boot: e => 'heews_boot_' + e, email: 'heews_email', tour: 'heews_tour' };
  const S = HE.S = { token: null, boot: null, periode: null, resumeCache: {}, charts: [], ui: {}, lastSync: 0, online: navigator.onLine };

  // ============================================================
  // UTILITAS FORMAT
  // ============================================================
  const esc = HE.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  HE.rp = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
  HE.rpS = n => {
    n = Number(n) || 0; const a = Math.abs(n), s = n < 0 ? '-' : '';
    if (a >= 1e12) return s + 'Rp ' + (a / 1e12).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' T';
    if (a >= 1e9) return s + 'Rp ' + (a / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' M';
    if (a >= 1e6) return s + 'Rp ' + (a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' Jt';
    return s + HE.rp(a);
  };
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BLN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  HE.tgl = s => { if (!s) return '-'; const p = String(s).slice(0, 10).split('-'); return p.length < 3 ? s : p[2] + ' ' + BLN[+p[1] - 1] + ' ' + p[0]; };
  HE.per = (p, panjang) => { const x = String(p).split('-'); return (panjang ? BLN_P : BLN)[+x[1] - 1] + ' ' + x[0]; };
  HE.dn = s => { const p = String(s).split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5); };
  HE.sd = n => new Date(n * 864e5).toISOString().slice(0, 10);
  HE.geserPer = (per, n) => { const p = per.split('-').map(Number); const t = p[0] * 12 + p[1] - 1 + n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  HE.rentang = per => { const pv = HE.geserPer(per, -1); const [y, m] = per.split('-').map(Number); return { mulai: pv + '-26', akhir: per + '-25', pAkhir: per + '-' + new Date(Date.UTC(y, m, 0)).getUTCDate() }; };
  HE.sat = k => (k && k.satuan) || 'Unit';
  HE.qty = k => k.kuantiti + ' ' + HE.sat(k);
  /** Revisi 1.5 — satuan durasi sewa: 'jam' atau 'bln' (default bulan). */
  HE.jam = k => !!k && k.satuan_durasi === 'Jam';
  HE.perDur = k => HE.jam(k) ? 'jam' : 'bln';
  HE.durTeks = k => k && +k.durasi_sewa ? (+k.durasi_sewa).toLocaleString('id-ID') + ' ' + (HE.jam(k) ? 'jam' : 'bulan') : '-';
  /**
   * Rumus bersama (sama dengan server Biaya.gs) — dipakai kartu dashboard & laporan rekap.
   * akhirEfektif: off-hire > (Diperpanjang → selesai) > terbuka & lewat tempo → terus berjalan > selesai.
   */
  HE.akhirEfektif = (k, today) => k.tanggal_offhire ? HE.dn(k.tanggal_offhire)
    : (k.penutupan === 'Diperpanjang' || HE.dn(k.periode_selesai) >= HE.dn(today)) ? HE.dn(k.periode_selesai) : Infinity;
  /** Nilai kontrak efektif satu baris: sewa mulai→(off-hire|selesai) + mobilisasi + demobilisasi. */
  HE.nilaiBaris = k => HE.estimasi(k, k.periode_mulai, k.tanggal_offhire || k.periode_selesai, k.kuantiti, k.harga_sewa_bulan) + (+k.biaya_mobilisasi || 0) + (+k.biaya_demobilisasi || 0);
  /** Akrual (biaya terpakai) satu baris s.d. tanggal `sampai` (inklusif). */
  HE.akrual = (k, sampai, today) => {
    const s = HE.dn(sampai), m = HE.dn(k.periode_mulai), e = HE.akhirEfektif(k, today);
    let v = 0;
    const b = Math.min(s, e);
    if (b >= m) v += HE.estimasi(k, k.periode_mulai, HE.sd(b), k.kuantiti, k.harga_sewa_bulan);
    if (m <= s) v += +k.biaya_mobilisasi || 0;
    if (isFinite(e) && e <= s) v += +k.biaya_demobilisasi || 0;
    return v;
  };
  /** Logo korporat (Revisi 1.3) di panel putih agar kontras di atas sidebar biru. */
  HE.APP = 'TAPAK'; HE.APP_SUB = 'SR BENGKULU'; HE.APP_KEPANJANGAN = 'Telusur Alat Proyek & Kinerja';
  // Logo perusahaan (KSO). Tanpa keterangan di bilah atas HP agar tetap terbaca.
  HE.logo = (kls) => '<span class="logos ' + (kls || '') + '"><img src="./img/logo-kso.png" alt="WIKA · WEGE · TMU" width="666" height="120">' +
    (kls === 'top' ? '' : '<small class="kso">WIKA-WEGE-TMU KSO</small>') + '</span>';
  HE.mark = (px) => '<img class="mark" src="./img/tapak.svg" alt="" width="' + (px || 36) + '" height="' + (px || 36) + '">';
  HE.inisial = n => String(n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const STAT = {
    'Aktif': 'aktif', 'Peringatan': 'peringatan', 'Kritis': 'kritis', 'Lewat Tempo': 'lewat', 'Menunggu Validasi': 'menunggu',
    'Akan Dihentikan': 'akan', 'Dihentikan': 'henti', 'Diperpanjang': 'panjang'
  };
  HE.STAT_WARNA = { 'Aktif': '#2563EB', 'Peringatan': '#F59E0B', 'Kritis': '#DC2626', 'Lewat Tempo': '#991B1B', 'Menunggu Validasi': '#7C3AED', 'Akan Dihentikan': '#94A3B8', 'Dihentikan': '#CBD5E1', 'Diperpanjang': '#0284C7' };
  HE.badge = (st, k) => {
    let t = st;
    if (k && (st === 'Peringatan' || st === 'Kritis')) t = st + ' H-' + k.sisa_hari;
    if (k && st === 'Lewat Tempo') t = 'Lewat Tempo +' + (-k.sisa_hari) + ' hr';
    return '<span class="b b-' + (STAT[st] || 'n') + '"><i></i>' + esc(t) + '</span>';
  };
  HE.ic = (n, cls) => '<span class="ms ' + (cls || '') + '" aria-hidden="true">' + n + '</span>';

  // ============================================================
  // PERAN
  // ============================================================
  HE.peran = () => (S.boot && S.boot.user && S.boot.user.peran) || '';
  HE.isCC = () => HE.peran() === 'Cost Control';
  HE.isADM = () => HE.peran() === 'Admin Proyek';
  HE.isPIM = () => HE.peran() === 'Pimpinan';
  HE.bisaAjukan = () => HE.isCC() || HE.isADM();

  // ============================================================
  // API CLIENT — POST text/plain (anti preflight CORS), dedup in-flight, timeout, retry baca
  // ============================================================
  const inflight = {};
  let writeEpoch = 0;
  HE.api = function (action, data, opt) {
    opt = opt || {};
    const baca = /^(boot|resume\.get|crm\.list|notif\.status|rahasia\.status|audit\.list|ping)$/.test(action);
    if (!baca) writeEpoch++;
    const key = writeEpoch + '|' + action + '|' + JSON.stringify(data || {});
    if (baca && inflight[key]) return inflight[key];
    const p = jalankan(action, data, baca ? 1 : 0, opt.timeout || 45000);
    if (baca) { inflight[key] = p; p.finally(() => delete inflight[key]); }
    return p;
  };
  async function jalankan(action, data, retry, timeout) {
    if (!window.GAS_URL || /GANTI_DENGAN/.test(window.GAS_URL)) throw new Error('GAS_URL di js/config.js belum diisi.');
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), timeout);
    try {
      const res = await fetch(window.GAS_URL, {
        method: 'POST', redirect: 'follow', signal: ctrl.signal,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, data: data || {}, token: S.token })
      });
      const j = await res.json();
      if (j.code === 'AUTH' && action !== 'auth.verifyOtp') { HE.keluar(true); throw new Error(j.message); }
      setOnline(true);
      return j;
    } catch (e) {
      if (e.name === 'AbortError') e = new Error('Server tidak merespons (timeout). Periksa sinyal lalu coba lagi.');
      else if (e instanceof TypeError) { setOnline(false); e = new Error('Tidak ada koneksi ke server.'); }
      if (retry > 0 && !/Sesi berakhir/.test(e.message)) { await new Promise(r => setTimeout(r, 800)); return jalankan(action, data, retry - 1, timeout); }
      throw e;
    } finally { clearTimeout(to); }
  }
  /** Panggil aksi tulis: tampilkan pesan, terapkan boot terbaru dari server. */
  HE.tulis = async function (action, data, opt) {
    opt = opt || {};
    const j = await HE.api(action, data);
    if (!j.success) { if (!opt.diam) HE.toast(j.message || 'Gagal.', true); return j; }
    if (j.boot) HE.setBoot(j.boot);
    if (j.message && !opt.diam) HE.toast(j.message);
    return j;
  };

  // ============================================================
  // STORE + CACHE LOKAL (stale-while-revalidate)
  // ============================================================
  function simpanLokal(k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { } }
  function bacaLokal(k, json) { try { const v = localStorage.getItem(k); return json ? (v ? JSON.parse(v) : null) : v; } catch (e) { return null; } }
  function hapusLokal(k) { try { localStorage.removeItem(k); } catch (e) { } }

  HE.setBoot = function (b, render) {
    if (!b) return;
    const lama = S.boot;
    S.boot = b;
    S.lastSync = Date.now();
    if (!S.periode || (lama && S.periode === lama.periode)) S.periode = b.periode;
    S.resumeCache = {};
    S.resumeCache[b.periode] = b.resume;
    simpanLokal(LS.boot(b.user.email), b);
    simpanLokal(LS.email, b.user.email);
    if (render !== false) HE.render();
  };
  HE.idx = () => {
    const m = {};
    (S.boot.kontrak || []).forEach(k => { m[k.id_sistem] = k; });
    return m;
  };

  /** Revalidasi diam-diam di latar. */
  HE.sinkron = async function (paksa) {
    if (!S.token || S._sync) return;
    if (!paksa && Date.now() - S.lastSync < 60e3) return;
    S._sync = true; tandaSync('busy');
    try {
      const j = await HE.api('boot');
      if (j.success) {
        const beda = !S.boot || JSON.stringify(j.boot) !== JSON.stringify(S.boot);
        if (beda) HE.setBoot(j.boot, !adaFormTerbuka()); else S.lastSync = Date.now();
      }
      tandaSync('');
    } catch (e) { tandaSync('off'); }
    finally { S._sync = false; }
  };
  function adaFormTerbuka() { return !!document.querySelector('.ov') || /^#\/(keputusan|kontrak-form)/.test(location.hash); }
  function tandaSync(st) {
    S.ui.sync = st;
    document.querySelectorAll('.sync').forEach(el => {
      el.className = 'sync ' + st;
      el.lastChild.textContent = st === 'busy' ? ' Menyinkron…' : st === 'off' ? ' Offline' : ' Tersinkron ' + jamSync();
    });
  }
  function jamSync() { return S.lastSync ? new Date(S.lastSync).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : ''; }
  function setOnline(v) { S.online = v; }

  // Polling adaptif: 2 menit saat aktif & terlihat, berhenti saat tab tersembunyi (gas-scale-turbo 4.3)
  let lastAct = Date.now();
  ['click', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (document.visibilityState !== 'visible' || !S.token) return;
    const diam = Date.now() - lastAct > 10 * 60e3;
    if (Date.now() - S.lastSync > (diam ? 10 : 2) * 60e3) HE.sinkron(true);
  }, 30e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') HE.sinkron(); });
  window.addEventListener('online', () => HE.sinkron(true));

  // ============================================================
  // ROUTER
  // ============================================================
  const NAV = [
    { r: 'dashboard', l: 'Dashboard', i: 'home' },
    { r: 'h5', l: 'Antrean H-5', i: 'notification_important', cnt: () => HE.antrean().filter(k => k.status_ews !== 'Menunggu Validasi').length },
    { r: 'kontrak', l: 'Kontrak', i: 'description' },
    { r: 'validasi', l: 'Validasi', i: 'fact_check', cc: 1, cnt: () => (S.boot.keputusan || []).filter(d => d.status_validasi === 'Menunggu').length, alt: 1 },
    { r: 'tagihan', l: 'Tagihan Vendor', i: 'receipt_long' },
    { r: 'resume', l: 'Resume Biaya', i: 'bar_chart' },
    { r: 'crm', l: 'CRM & Notifikasi', i: 'contacts', cc: 1 },
    { r: 'panduan', l: 'Panduan', i: 'help' },
    { r: 'pengaturan', l: 'Pengaturan', i: 'settings' }
  ];
  HE.antrean = () => (S.boot.kontrak || []).filter(k => ['Peringatan', 'Kritis', 'Lewat Tempo', 'Menunggu Validasi'].indexOf(k.status_ews) > -1)
    .sort((a, b) => a.sisa_hari - b.sisa_hari);
  function rute() {
    const h = location.hash.replace(/^#\/?/, '') || 'dashboard';
    const [path, qs] = h.split('?');
    const seg = path.split('/');
    const q = {};
    (qs || '').split('&').filter(Boolean).forEach(x => { const [k, v] = x.split('='); q[k] = decodeURIComponent(v || ''); });
    return { name: seg[0], id: seg[1] ? decodeURIComponent(seg[1]) : '', q };
  }
  HE.go = h => { if (location.hash === '#/' + h) HE.render(); else location.hash = '#/' + h; };
  window.addEventListener('hashchange', () => { tutupDrawer(); HE.render(); window.scrollTo(0, 0); });

  HE.render = function () {
    hancurkanChart();
    const root = document.getElementById('root');
    if (!S.token || !S.boot) { root.innerHTML = HE.V.login(); HE.V.loginAfter(); return; }
    const r = rute();
    const item = NAV.find(n => n.r === r.name);
    if (item && item.cc && !HE.isCC()) return HE.go('dashboard');
    const fn = HE.V[r.name] || HE.V.dashboard;
    let v;
    try { v = fn(r); } catch (e) { console.error(e); v = { title: 'Galat', html: '<div class="card empty">' + HE.ic('warning') + 'Terjadi kesalahan menampilkan halaman: ' + esc(e.message) + '</div>' }; }
    root.innerHTML = shell(r.name === 'keputusan' ? 'h5' : r.name, v);
    pasangShell();
    if (v.after) v.after();
    tandaSync(S.ui.sync || '');
    if (!S.boot.user.tutorial_selesai && !bacaLokal(LS.tour) && r.name === 'dashboard' && !S._tur) { S._tur = 1; setTimeout(HE.tur, 600); }
  };

  function shell(aktif, v) {
    const u = S.boot.user;
    const nav = NAV.filter(n => !n.cc || HE.isCC()).map(n => {
      const c = n.cnt ? n.cnt() : 0;
      return '<a href="#/' + n.r + '" class="' + (n.r === aktif ? 'on' : '') + '"><span class="l">' + HE.ic(n.i) + esc(n.l) + '</span>' +
        (c ? '<span class="cnt ' + (n.alt ? 'alt' : '') + ' num">' + c + '</span>' : '') + '</a>';
    }).join('');
    const h5 = HE.antrean().filter(k => k.status_ews !== 'Menunggu Validasi').length;
    const lok = HE.isADM() ? u.lokasi.join(', ') : 'Semua Lokasi';
    return '<div class="app">' +
      '<header class="topbar"><div class="brand" style="padding:0">' +
      HE.mark(32) + '<div><b style="font-size:14px">TAPAK</b><small>SR BENGKULU</small></div>' + HE.logo('top') + '</div>' +
      '<button class="iconbtn" id="btn-menu" aria-label="Buka menu navigasi" style="width:44px;height:44px">' + HE.ic('menu') + '</button></header>' +
      '<div class="drawer-bg" id="drawer-bg"></div>' +
      '<aside class="sidebar" id="sidebar" data-tour="nav"><div><div class="brand col">' + HE.logo() + '<div class="app-id">' + HE.mark(40) + '<div><b>TAPAK</b><small>SR BENGKULU</small><small class="kep">Telusur Alat Proyek &amp; Kinerja</small></div></div></div>' +
      '<nav class="nav" aria-label="Navigasi Utama">' + nav + '</nav></div>' +
      '<div class="me"><div class="av">' + esc(HE.inisial(u.nama)) + '</div><div style="min-width:0"><p class="n">' + esc(u.nama) + '</p><p class="r">' + esc(u.peran + ' · ' + lok) + '</p></div></div></aside>' +
      '<main class="main"><div class="band"></div><div class="wrap">' +
      '<header class="ph"><div><h1>' + esc(v.title) + '</h1>' + (v.sub ? '<p>' + v.sub + '</p>' : '') +
      '<div class="sync" style="margin-top:6px"><span class="dot"></span><span> Tersinkron</span></div></div>' +
      (v.acts ? '<div class="acts">' + v.acts + '</div>' : '') + '</header>' + v.html + '</div></main>' +
      '<nav class="bnav" aria-label="Navigasi Bawah Ponsel">' +
      bn('dashboard', 'home', 'Dashboard', aktif) + bn('h5', 'notification_important', 'H-5', aktif, h5) + bn('kontrak', 'description', 'Kontrak', aktif) +
      '<button id="btn-more" class="' + (['dashboard', 'h5', 'kontrak'].indexOf(aktif) < 0 ? 'on' : '') + '">' + HE.ic('more_horiz') + 'Lainnya</button></nav></div>';
  }
  function bn(r, i, l, aktif, dot) { return '<a href="#/' + r + '" class="' + (r === aktif ? 'on' : '') + '">' + HE.ic(i) + l + (dot ? '<span class="dot"></span>' : '') + '</a>'; }
  function pasangShell() {
    const sb = document.getElementById('sidebar'), bg = document.getElementById('drawer-bg');
    const buka = () => { sb.classList.add('open'); bg.classList.add('open'); };
    ['btn-menu', 'btn-more'].forEach(id => { const b = document.getElementById(id); if (b) b.onclick = buka; });
    bg.onclick = tutupDrawer;
    document.querySelectorAll('[data-per]').forEach(sel => { sel.onchange = () => { S.periode = sel.value; HE.render(); }; });
  }
  function tutupDrawer() { const sb = document.getElementById('sidebar'), bg = document.getElementById('drawer-bg'); if (sb) sb.classList.remove('open'); if (bg) bg.classList.remove('open'); }

  /** Pemilih periode cut-off (12 periode ke belakang + 1 ke depan). */
  HE.pilihPeriode = function () {
    const opts = [];
    for (let i = 1; i >= -11; i--) {
      const p = HE.geserPer(S.boot.periode, i), r = HE.rentang(p);
      opts.push('<option value="' + p + '"' + (p === S.periode ? ' selected' : '') + '>Cut-off: ' + HE.tgl(r.mulai).slice(0, 6) + ' – ' + HE.tgl(r.akhir) + '</option>');
    }
    return '<label class="glass">' + HE.ic('calendar_month', 's18') + '<select data-per aria-label="Pilih periode cut-off">' + opts.join('') + '</select></label>';
  };
  /** Resume untuk periode terpilih: dari boot / cache memori / ambil dari server. */
  HE.resume = function (per, cb) {
    if (S.resumeCache[per]) return S.resumeCache[per];
    HE.api('resume.get', { periode: per }).then(j => {
      if (j.success) { S.resumeCache[per] = j.data; if (cb) cb(); else HE.render(); }
      else HE.toast(j.message, true);
    }).catch(e => HE.toast(e.message, true));
    return null;
  };

  // ============================================================
  // KOMPONEN UI
  // ============================================================
  let toastT;
  HE.toast = function (msg, err) {
    const h = document.getElementById('toast-host');
    h.innerHTML = '<div class="toast ' + (err ? 'err' : '') + '" role="status" aria-live="polite">' + esc(msg) + '</div>';
    clearTimeout(toastT);
    toastT = setTimeout(() => { h.innerHTML = ''; }, err ? 6000 : 3500);
  };
  /** Modal generik. body: HTML; tombol: [{l, cls, v}] → resolve(v | null). onOpen(el) untuk pasang event. */
  HE.modal = function (o) {
    return new Promise(res => {
      const el = document.createElement('div');
      el.className = 'ov';
      el.innerHTML = '<div class="md ' + (o.lebar ? 'w' : '') + '" role="dialog" aria-modal="true"><header><h3>' + esc(o.judul) + '</h3>' +
        '<button class="btn sm" data-x aria-label="Tutup">' + HE.ic('close', 's18') + '</button></header><div class="bd">' + o.body + '</div>' +
        (o.tombol ? '<footer>' + o.tombol.map((t, i) => '<button class="btn ' + (t.cls || '') + '" data-i="' + i + '">' + t.l + '</button>').join('') + '</footer>' : '') + '</div>';
      document.body.appendChild(el);
      const tutup = v => { el.remove(); document.removeEventListener('keydown', k); res(v); };
      const k = e => { if (e.key === 'Escape') tutup(null); };
      document.addEventListener('keydown', k);
      el.addEventListener('click', async e => {
        if (e.target === el || e.target.closest('[data-x]')) return tutup(null);
        const b = e.target.closest('[data-i]');
        if (!b) return;
        const t = o.tombol[+b.dataset.i];
        if (t.aksi) {
          HE.sibuk(b, true);
          try { const r = await t.aksi(el); if (r !== false) tutup(r === undefined ? t.v : r); }
          catch (er) { HE.toast(er.message, true); }
          finally { if (b.isConnected) HE.sibuk(b, false); }
        } else tutup(t.v);
      });
      HE._modalEl = el;
      if (o.onOpen) o.onOpen(el);
      const f = el.querySelector('input,select,textarea');
      if (f && window.innerWidth > 640) f.focus();
    });
  };
  HE.konfirmasi = (judul, pesan, label, cls) => HE.modal({ judul, body: '<p style="margin:0">' + pesan + '</p>', tombol: [{ l: 'Batal', v: false }, { l: label || 'Ya', cls: cls || 'p', v: true }] });
  HE.sibuk = function (btn, on) {
    if (!btn) return;
    if (on) { btn.dataset.html = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Memproses…'; }
    else { btn.disabled = false; if (btn.dataset.html) btn.innerHTML = btn.dataset.html; }
  };
  /** Ambil nilai form berdasarkan atribut name. */
  HE.formData = el => {
    const o = {};
    el.querySelectorAll('[name]').forEach(f => { o[f.name] = f.type === 'checkbox' ? f.checked : f.value; });
    return o;
  };
  HE.chart = function (id, cfg) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!window.Chart) { el.parentElement.innerHTML = '<div class="empty sm">Grafik tidak termuat (offline).</div>'; return; }
    Chart.defaults.font.family = '"Inter", sans-serif';
    Chart.defaults.color = '#64748B';
    S.charts.push(new Chart(el, cfg));
  };
  function hancurkanChart() { S.charts.forEach(c => { try { c.destroy(); } catch (e) { } }); S.charts = []; }
  HE.bacaFile = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(f); });
  HE.unggah = async function (input) {
    const f = input && input.files && input.files[0];
    if (!f) return '';
    if (f.size > 5 * 1024 * 1024) throw new Error('Ukuran lampiran maksimal 5 MB.');
    const j = await HE.api('lampiran.upload', { nama: f.name, mime: f.type, base64: await HE.bacaFile(f) }, { timeout: 90000 });
    if (!j.success) throw new Error(j.message);
    return j.url;
  };
  HE.muatSkrip = (src) => new Promise((res, rej) => {
    if (document.querySelector('script[src="' + src + '"]')) return res();
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Gagal memuat pustaka (cek koneksi).'));
    document.head.appendChild(s);
  });

  // ============================================================
  // LOGIN / LOGOUT
  // ============================================================
  HE.masuk = function (token, boot) {
    S.token = token;
    simpanLokal(LS.tok, token);
    HE.setBoot(boot, false);
    if (!location.hash || location.hash === '#/') location.hash = '#/dashboard';
    HE.render();
  };
  HE.keluar = function (paksa) {
    if (S.token && !paksa) HE.api('auth.logout').catch(() => { });
    const e = S.boot && S.boot.user && S.boot.user.email;
    if (e) hapusLokal(LS.boot(e));
    hapusLokal(LS.tok);
    S.token = null; S.boot = null; S.periode = null;
    if (paksa) HE.toast('Sesi berakhir. Silakan masuk kembali.', true);
    HE.render();
  };

  // ============================================================
  // TUR PERTAMA KALI (PRD 5.8)
  // ============================================================
  HE.tur = function () {
    if (document.querySelector('.tour-box')) return;
    const langkah = [
      { sel: '[data-tour="kpi"]', t: 'Ringkasan', d: 'Empat angka utama: unit aktif, kontrak aktif, unit dalam H-5/Kritis, dan realisasi biaya cut-off berjalan.' },
      { sel: '[data-tour="h5"]', t: 'Antrean H-5', d: 'Kontrak yang berakhir ≤ 5 hari muncul di sini. ' + (HE.bisaAjukan() ? 'Tekan Lanjutkan atau Hentikan untuk mengajukan keputusan.' : 'Pantau status keputusan setiap kontrak.') },
      { sel: '[data-tour="nav"]', t: 'Menu', d: 'Pindah halaman tanpa memuat ulang. Di ponsel, menu ada di bawah layar dan tombol "Lainnya".' },
      { sel: '[data-tour="unduh"]', t: 'Unduh laporan', d: 'Unduh Excel/PDF sesuai periode cut-off yang dipilih.' },
      { sel: null, t: 'Panduan selalu tersedia', d: 'Buka menu Panduan kapan saja untuk tutorial lengkap & FAQ.' }
    ];
    let i = 0;
    const box = document.createElement('div');
    box.className = 'tour-box';
    document.body.appendChild(box);
    const bersih = () => document.querySelectorAll('.tour-hl').forEach(e => e.classList.remove('tour-hl'));
    const tampil = () => {
      bersih();
      const L = langkah[i];
      let el = L.sel && [...document.querySelectorAll(L.sel)].find(x => x.offsetParent !== null);
      if (el) { el.classList.add('tour-hl'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      box.innerHTML = '<div class="muted sm">Langkah ' + (i + 1) + ' dari ' + langkah.length + '</div><h3 style="margin:4px 0">' + esc(L.t) + '</h3><p style="margin:0 0 12px">' + esc(L.d) + '</p>' +
        '<div class="row" style="justify-content:space-between"><button class="btn sm" data-a="skip">Lewati</button><button class="btn p sm" data-a="next">' + (i === langkah.length - 1 ? 'Selesai' : 'Lanjut') + '</button></div>';
    };
    box.onclick = e => {
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'next' && i < langkah.length - 1) { i++; return tampil(); }
      bersih(); box.remove(); simpanLokal(LS.tour, '1'); S._tur = 0;
      S.boot.user.tutorial_selesai = true;
      HE.api('tutorial.done').catch(() => { });
    };
    tampil();
  };

  // ============================================================
  // PWA: service worker + tombol install (gas-pwa-github)
  // ============================================================
  S.installPrompt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installPrompt = e; document.querySelectorAll('[data-install]').forEach(b => b.classList.remove('hidden')); });
  HE.pasang = async function () {
    if (S.installPrompt) { S.installPrompt.prompt(); const r = await S.installPrompt.userChoice; if (r.outcome === 'accepted') HE.toast('Aplikasi dipasang di layar utama.'); S.installPrompt = null; return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    HE.modal({ judul: 'Pasang TAPAK di HP', body: ios
      ? '<ol style="margin:0;padding-left:20px;line-height:24px"><li>Buka halaman ini di <b>Safari</b>.</li><li>Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas).</li><li>Pilih <b>Tambahkan ke Layar Utama</b>.</li></ol>'
      : '<ol style="margin:0;padding-left:20px;line-height:24px"><li>Buka halaman ini di <b>Chrome</b>.</li><li>Ketuk menu <b>⋮</b> di kanan atas.</li><li>Pilih <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>.</li></ol><p class="muted sm">Jika sudah terpasang, buka dari ikon TAPAK di layar utama.</p>',
      tombol: [{ l: 'Mengerti', cls: 'p', v: 1 }] });
  };
  HE.terpasang = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  // ============================================================
  // MULAI
  // ============================================================
  HE.mulai = function () {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      // updateViaCache:'none' → sw.js selalu dicek ke server; versi baru aktif → halaman dimuat ulang sekali otomatis
      const adaLama = !!navigator.serviceWorker.controller;
      let sudah = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (adaLama && !sudah) { sudah = true; location.reload(); } });
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => { }); });
      }).catch(() => { });
    }
    S.token = bacaLokal(LS.tok);
    const email = bacaLokal(LS.email);
    const cached = email ? bacaLokal(LS.boot(email), true) : null;
    if (S.token && cached) {
      // Render instan dari cache lokal, lalu revalidasi di latar
      S.boot = cached; S.periode = cached.periode; S.resumeCache[cached.periode] = cached.resume; S.lastSync = 0;
      if (!location.hash) location.hash = '#/dashboard';
      HE.render();
      HE.sinkron(true);
    } else if (S.token) {
      document.getElementById('root').innerHTML = '<div class="login"><div class="card"><div class="row">' + '<span class="spin" style="width:18px;height:18px;border:2px solid var(--brand);border-right-color:transparent;border-radius:99px;animation:sp .7s linear infinite"></span> Memuat data…</div></div></div>';
      HE.api('boot').then(j => { if (j.success) HE.masuk(S.token, j.boot); else HE.keluar(true); }).catch(e => { HE.toast(e.message, true); HE.keluar(true); });
    } else {
      HE.render();
      // Pemanasan server (cold start GAS) selagi pengguna mengetik email
      if (window.GAS_URL && !/GANTI_DENGAN/.test(window.GAS_URL)) fetch(window.GAS_URL + '?action=ping').catch(() => { });
    }
  };
})();
