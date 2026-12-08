/* TAPAK SR BENGKULU — halaman (view). Semua data sudah disaring server sesuai peran; filter/cari/urut di browser (tanpa jaringan). */
(function () {
  'use strict';
  const HE = window.HE, S = HE.S, esc = HE.esc, ic = HE.ic;
  const V = HE.V = {};
  HE.T = {};

  // ============================================================
  // KOMPONEN TABEL (cari/filter/urut/paginasi + kartu di ponsel)
  // ============================================================
  function Tabel(o) {
    const st = S.ui['t_' + o.id] = S.ui['t_' + o.id] || { page: 1, sort: o.sort || null, dir: o.dir || 1, f: {} };
    const T = {
      st,
      rows() {
        let r = o.data().filter(x => !o.filter || o.filter(x, st.f));
        if (st.sort) {
          const c = o.kolom.find(k => k.k === st.sort);
          const g = c && (c.sv || (x => x[c.k]));
          if (g) r = r.slice().sort((a, b) => { const A = g(a), B = g(b); return (A > B ? 1 : A < B ? -1 : 0) * st.dir; });
        }
        return r;
      },
      inner() {
        const all = T.rows(), per = o.perHal || 10, pages = Math.max(1, Math.ceil(all.length / per));
        if (st.page > pages) st.page = pages;
        const rows = o.semua ? all : all.slice((st.page - 1) * per, st.page * per);
        if (!all.length) return '<div class="empty">' + ic('inbox') + (o.kosong || 'Tidak ada data sesuai filter.') + '</div>';
        const head = o.kolom.map(c => '<th class="' + (c.k ? 's ' : '') + (c.r ? 'r' : '') + '" ' + (c.k ? 'data-s="' + c.k + '"' : '') + ' style="' + (c.w ? 'min-width:' + c.w + 'px' : '') + '">' +
          esc(c.l) + (st.sort === c.k ? (st.dir > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('');
        const body = rows.map(x => '<tr>' + o.kolom.map(c => '<td class="' + (c.r ? 'r' : '') + '">' + c.v(x) + '</td>').join('') + '</tr>').join('');
        return '<div class="tw desk"><table class="t"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody>' + (o.kaki ? o.kaki(all) : '') + '</table></div>' +
          (o.kartu ? '<div class="mcards">' + rows.map(o.kartu).join('') + '</div>' : '') +
          (o.semua ? '' : '<div class="pg"><span class="muted sm num">Menampilkan ' + rows.length + ' dari ' + all.length + ' baris</span>' +
            '<span class="row"><button class="btn sm" data-pg="-1" ' + (st.page <= 1 ? 'disabled' : '') + '>' + ic('chevron_left', 's18') + '</button>' +
            '<span class="sm num">' + st.page + ' / ' + pages + '</span><button class="btn sm" data-pg="1" ' + (st.page >= pages ? 'disabled' : '') + '>' + ic('chevron_right', 's18') + '</button></span></div>');
      },
      html() { return '<div id="tb-' + o.id + '">' + T.inner() + '</div>'; },
      refresh() { const el = document.getElementById('tb-' + o.id); if (el) { el.innerHTML = T.inner(); if (o.bind) o.bind(el); } },
      bind() {
        const el = document.getElementById('tb-' + o.id);
        if (!el) return;
        el.onclick = e => {
          const s = e.target.closest('[data-s]');
          if (s) { st.dir = st.sort === s.dataset.s ? -st.dir : 1; st.sort = s.dataset.s; return T.refresh(); }
          const p = e.target.closest('[data-pg]');
          if (p) { st.page += +p.dataset.pg; return T.refresh(); }
          if (o.klik) o.klik(e);
        };
        if (o.bind) o.bind(el);
      }
    };
    HE.T[o.id] = T;
    return T;
  }
  /** Pasang input filter: elemen dengan data-f="kunci" mengisi st.f[kunci]. */
  function pasangFilter(T) {
    document.querySelectorAll('[data-f]').forEach(el => {
      el.value = T.st.f[el.dataset.f] || el.value;
      const h = () => { T.st.f[el.dataset.f] = el.value; T.st.page = 1; T.refresh(); };
      el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', h);
    });
  }
  const cocok = (x, q, fields) => !q || fields.some(f => String(x[f] || '').toLowerCase().indexOf(q.toLowerCase()) > -1);
  const opsi = (arr, sel, semua) => (semua ? '<option value="">' + esc(semua) + '</option>' : '') + arr.map(a => { const v = typeof a === 'object' ? a.v : a, l = typeof a === 'object' ? a.l : a; return '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('');
  const jenisList = () => String(S.boot.settings.JENIS_ALAT || '').split(',').map(s => s.trim()).filter(String);
  const lokasiList = () => (S.boot.lokasi || []).filter(l => l.aktif).map(l => l.nama);
  const STATUS_LIST = ['Aktif', 'Peringatan', 'Kritis', 'Lewat Tempo', 'Menunggu Validasi', 'Akan Dihentikan', 'Dihentikan', 'Diperpanjang'];
  const tombolUnduh = (id) => '<button class="glass" data-tour="unduh" id="' + (id || 'btn-unduh') + '">' + ic('download', 's18') + 'Unduh Laporan</button>';

  /** Pilihan unduh Excel/PDF. */
  async function menuUnduh(judul, fnExcel, fnPdf) {
    const v = await HE.modal({
      judul: 'Unduh ' + judul, body: '<p style="margin:0" class="muted">Data mengikuti filter & periode yang sedang tampil.</p>',
      tombol: [{ l: ic('table_view', 's18') + ' Excel (.xlsx)', v: 'x' }, { l: ic('picture_as_pdf', 's18') + ' PDF (A4 landscape)', cls: 'p', v: 'p' }]
    });
    try { if (v === 'x') await fnExcel(); if (v === 'p') await fnPdf(); } catch (e) { HE.toast(e.message, true); }
  }

  /** Estimasi biaya di browser (rumus sama dengan server, untuk simulasi form). */
  HE.estimasi = function (k, mulai, akhir, qty, harga) {
    let a = HE.dn(mulai), b = HE.dn(akhir);
    if (b < a) return 0;
    if (HE.jam(k)) {
      // Sewa per jam: kuantiti × jam × tarif, disebar merata di jendela kontrak; tidak bertambah setelah tanggal selesai.
      const km = HE.dn(k.periode_mulai), ke = HE.dn(k.periode_selesai);
      a = Math.max(a, km); b = Math.min(b, ke);
      if (b < a || !(ke >= km)) return 0;
      return Math.round(qty * (+k.durasi_sewa || 0) * harga * (b - a + 1) / (ke - km + 1));
    }
    if (k.basis_prorata === 'Hari Kalender Aktual') {
      let tot = 0;
      for (let d = a; d <= b; d++) { const dt = new Date(d * 864e5); tot += harga / new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate(); }
      return Math.round(qty * tot);
    }
    return Math.round(qty * harga * (b - a + 1) / 30);
  };
  const tambahBulan = (s) => { const [y, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(y, m, Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()))); return t.toISOString().slice(0, 10); };

  // ============================================================
  // LOGIN OTP
  // ============================================================
  V.login = () => '<div class="login"><div class="card">' +
    HE.logo('masuk') +
    '<div class="app-id masuk">' + HE.mark(48) + '<div><h1>TAPAK <span>SR BENGKULU</span></h1><p class="muted">Telusur Alat Proyek &amp; Kinerja</p></div></div>' +
    '<p class="muted" style="margin:0 0 20px">Monitoring &amp; peringatan dini sewa alat proyek. Kode masuk dikirim ke Gmail Anda.</p>' +
    '<form id="f-email" class="f" style="gap:12px"><div class="f"><label for="in-email">Email Gmail terdaftar</label>' +
    '<input id="in-email" class="in" type="email" inputmode="email" autocomplete="email" required placeholder="nama@gmail.com" value="' + esc(localStorage.getItem('heews_email') || '') + '"></div>' +
    '<button class="btn p lg" type="submit">' + ic('mail', 's18') + ' Kirim kode masuk</button></form>' +
    '<form id="f-otp" class="f hidden" style="gap:12px"><p id="otp-info" class="note i" style="margin:0"></p><div class="f"><label for="in-otp">Kode 6 digit</label>' +
    '<input id="in-otp" class="in otp num" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\\d{6}" required></div>' +
    '<button class="btn p lg" type="submit">' + ic('login', 's18') + ' Masuk</button><button class="btn" type="button" id="btn-ganti">Ganti email / kirim ulang</button></form>' +
    '<p class="muted sm" style="margin:20px 0 0">Sesi berlaku 7 hari per perangkat. Hanya email yang didaftarkan Cost Control yang dapat masuk.</p></div></div>';
  V.loginAfter = () => {
    const fe = document.getElementById('f-email'), fo = document.getElementById('f-otp');
    let email = '';
    fe.onsubmit = async e => {
      e.preventDefault();
      const b = fe.querySelector('button'); HE.sibuk(b, true);
      email = document.getElementById('in-email').value.trim().toLowerCase();
      try {
        const j = await HE.api('auth.requestOtp', { email });
        if (!j.success) return HE.toast(j.message, true);
        document.getElementById('otp-info').textContent = j.message;
        fe.classList.add('hidden'); fo.classList.remove('hidden');
        document.getElementById('in-otp').focus();
      } catch (er) { HE.toast(er.message, true); } finally { HE.sibuk(b, false); }
    };
    fo.onsubmit = async e => {
      e.preventDefault();
      const b = fo.querySelector('button[type=submit]'); HE.sibuk(b, true);
      try {
        const j = await HE.api('auth.verifyOtp', { email, kode: document.getElementById('in-otp').value.trim(), perangkat: navigator.userAgent });
        if (!j.success) { HE.toast(j.message, true); return; }
        HE.masuk(j.token, j.boot);
      } catch (er) { HE.toast(er.message, true); } finally { if (b.isConnected) HE.sibuk(b, false); }
    };
    document.getElementById('btn-ganti').onclick = () => { fo.classList.add('hidden'); fe.classList.remove('hidden'); };
    document.getElementById('in-otp').addEventListener('input', e => { if (/^\d{6}$/.test(e.target.value)) fo.requestSubmit(); });
  };

  // ============================================================
  // DASHBOARD (PRD 7.2)
  // ============================================================
  const aktifKini = k => k.periode_mulai <= S.boot.today && k.status_ews !== 'Dihentikan' && (k.status_ews !== 'Diperpanjang' || k.sisa_hari >= 0);
  function trenTotal(per) {
    const t = (S.boot.tren || []).find(x => x.periode === per);
    if (!t) return null;
    return Object.keys(t.lokasi).reduce((a, l) => a + t.lokasi[l].realisasi, 0);
  }
  V.dashboard = () => {
    const b = S.boot, kont = b.kontrak, aktif = kont.filter(aktifKini);
    const isUnit = k => HE.sat(k) === 'Unit';
    const unit = aktif.filter(isUnit).reduce((a, k) => a + k.kuantiti, 0), nonUnit = aktif.filter(k => !isUnit(k)).length;
    const noAktif = [...new Set(aktif.map(k => k.nomor_kontrak))];
    const antre = HE.antrean();
    const kr = antre.filter(k => k.status_ews === 'Kritis' || k.status_ews === 'Lewat Tempo').length, pr = antre.filter(k => k.status_ews === 'Peringatan').length;
    const res = HE.resume(S.periode);
    const real = res ? res.total.realisasi : null, lalu = trenTotal(HE.geserPer(S.periode, -1));
    const delta = real != null && lalu ? (real - lalu) / lalu * 100 : null;
    const nk = nilaiKontrak(aktif);
    const u = b.user;
    const kpi = (lbl, val, icn, bawah, red) => '<article class="card kpi"><div class="t"><div><p class="lbl">' + lbl + '</p><p class="val num" style="' + (red ? 'color:var(--err)' : '') + '">' + val + '</p></div>' +
      '<div class="ic ' + (red ? 'red' : '') + '">' + ic(icn) + '</div></div><div class="row">' + bawah + '</div></article>';
    const html =
      '<section class="g4 kpi5" data-tour="kpi" aria-label="Ringkasan Metrik Utama">' +
      kpi('Total Unit Aktif', unit + ' Unit', 'precision_manufacturing', '<span class="b b-n">' + [...new Set(aktif.map(k => k.jenis_alat))].length + ' jenis alat</span>' + (nonUnit ? '<span class="muted sm">+ ' + nonUnit + ' baris set/m²/lot</span>' : '')) +
      kpi('Kontrak Aktif', noAktif.length + ' Kontrak', 'description', '<span class="b b-aktif">' + [...new Set(aktif.map(k => k.lokasi_proyek))].length + ' Lokasi</span><span class="muted sm">' + [...new Set(aktif.map(k => k.vendor))].length + ' vendor</span>') +
      kpi('Unit dalam H-5 / Kritis', antre.filter(k => k.status_ews !== 'Menunggu Validasi' && isUnit(k)).reduce((a, k) => a + k.kuantiti, 0) + ' Unit', 'warning', '<span class="b b-kritis">' + kr + ' Kritis/Lewat</span><span class="b b-peringatan">' + pr + ' Peringatan</span>', true) +
      kpi('Realisasi Cut-off ' + HE.per(S.periode), real == null ? '<span class="sk" style="display:inline-block;width:120px;height:28px"></span>' : HE.rpS(real), 'payments',
        (delta == null ? '<span class="muted sm">' + (res && !res.final ? 'Belum final' : '') + '</span>' : '<span class="b ' + (delta > 0 ? 'b-peringatan' : 'b-ok') + ' num">' + (delta > 0 ? '+' : '') + delta.toFixed(1).replace('.', ',') + '%</span><span class="muted sm">vs ' + HE.per(HE.geserPer(S.periode, -1)) + ' (' + HE.rpS(lalu) + ')</span>')) +
      kartuNilai(nk) +
      '</section>' +
      '<section class="card" data-tour="h5" aria-label="Antrean Peringatan Dini H-5"><div class="ch"><div><div class="row"><h2>Antrean Peringatan Dini H-5</h2>' +
      (antre.length ? '<span class="b b-kritis num">' + antre.filter(k => k.status_ews !== 'Menunggu Validasi').length + ' Perlu Keputusan</span>' : '') + '</div>' +
      '<p class="sub">' + (HE.bisaAjukan() ? 'Ajukan keputusan Lanjutkan atau Hentikan Sewa sebelum masa sewa berakhir (H-0).' : 'Kontrak yang berakhir ≤ 5 hari dan status keputusannya.') + '</p></div>' +
      '<a class="btn" href="#/h5">Lihat semua (' + antre.length + ')</a></div>' + daftarH5(antre.slice(0, 5)) + '</section>' +
      '<section class="g12"><article class="card c8"><div class="ch"><div><h2>Tren Biaya Bulanan per Proyek</h2><p class="sub">Realisasi cut-off 25 (garis tegas) · Prognosa 26–akhir bulan (putus-putus)</p></div><span class="b b-n">12 periode</span></div><div class="chart"><canvas id="ch-tren" aria-label="Grafik tren biaya bulanan per proyek"></canvas></div></article>' +
      '<article class="card c4"><h2>Komposisi Biaya per Jenis Alat</h2><p class="sub">Realisasi cut-off ' + HE.per(S.periode) + '</p><div class="chart s" style="margin-top:12px"><canvas id="ch-jenis"></canvas></div><ul class="legend" id="lg-jenis"></ul></article></section>' +
      '<section class="g12"><article class="card c6"><div class="ch"><div><h2>Biaya per Lokasi Proyek</h2><p class="sub">Realisasi ' + (res ? HE.tgl(res.rentang.mulai) + ' – ' + HE.tgl(res.rentang.akhir) : '') + '</p></div><b class="num" style="color:var(--brand)">' + (real != null ? HE.rpS(real) : '') + '</b></div><div class="chart m"><canvas id="ch-lokasi"></canvas></div></article>' +
      '<article class="card c6"><h2>Status Kontrak EWS</h2><p class="sub">Sebaran ' + kont.length + ' baris kontrak hari ini (' + HE.tgl(b.today) + ')</p><div class="g12" style="margin-top:12px;align-items:center"><div class="c6"><div class="chart s"><canvas id="ch-status"></canvas></div></div><ul class="legend c6" id="lg-status" style="border:0"></ul></div></article></section>';
    return {
      title: 'Selamat datang kembali, ' + esc(u.nama.split(' ')[0]) + '!',
      sub: 'Pantauan kontrak sewa alat berat, antrean H-5, dan realisasi biaya cut-off berjalan.' + (HE.isADM() ? ' Lokasi: ' + esc(u.lokasi.join(', ')) : ''),
      acts: HE.pilihPeriode() + tombolUnduh(), html,
      after() {
        pasangH5();
        document.getElementById('btn-unduh').onclick = () => unduhResume();
        grafikDashboard(res);
      }
    };
  };
  /**
   * Nilai kontrak berjalan (Revisi 1.1): per baris = sewa sepanjang periode kontrak (basis prorata baris)
   * + mobilisasi + demobilisasi. "Terpakai" = akrual s.d. hari ini; kontrak lewat tempo tetap bertambah
   * sehingga persentase bisa > 100% (sinyal untuk Cost Control).
   */
  function nilaiKontrak(rows) {
    const t = HE.dn(S.boot.today);
    let nilai = 0, pakai = 0, lewat = 0, md = 0;
    rows.forEach(k => {
      const mob = +k.biaya_mobilisasi || 0, demob = +k.biaya_demobilisasi || 0;
      const v = HE.nilaiBaris(k);
      // akhir efektif sama dengan server: off-hire > selesai; terbuka & lewat tempo → terus dihitung s.d. hari ini
      const end = k.tanggal_offhire ? HE.dn(k.tanggal_offhire) : (k.penutupan !== 'Diperpanjang' && HE.dn(k.periode_selesai) < t ? t : HE.dn(k.periode_selesai));
      const sampai = Math.min(t, end);
      let p = sampai >= HE.dn(k.periode_mulai) ? HE.estimasi(k, k.periode_mulai, HE.sd(sampai), k.kuantiti, k.harga_sewa_bulan) : 0;
      if (HE.dn(k.periode_mulai) <= t) p += mob;
      if (end <= t && (k.tanggal_offhire || k.penutupan === 'Diperpanjang')) p += demob;
      if (k.status_ews === 'Lewat Tempo') lewat += Math.max(0, p - v);
      nilai += v; pakai += p; md += mob + demob;
    });
    return { nilai, pakai, sisa: nilai - pakai, pct: nilai ? pakai / nilai * 100 : 0, lewat, md, n: rows.length };
  }
  function kartuNilai(nk) {
    const pct = Math.round(nk.pct), lebih = nk.pct > 100;
    return '<article class="card kpi wide" title="' + esc(HE.rp(nk.nilai)) + '"><div class="t"><div><p class="lbl">Nilai Kontrak Berjalan</p><p class="val num">' + HE.rpS(nk.nilai) + '</p></div>' +
      '<div class="ic">' + ic('description') + '</div></div>' +
      '<div style="display:grid;gap:6px"><div class="bar-p" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Nilai kontrak terpakai"><i style="width:' + Math.min(100, pct) + '%;' + (lebih ? 'background:var(--err)' : '') + '"></i></div>' +
      '<div class="row sm" style="justify-content:space-between"><span><b class="num" style="' + (lebih ? 'color:var(--err)' : '') + '">' + pct + '%</b> terpakai · <span class="num">' + HE.rpS(nk.pakai) + '</span></span>' +
      '<span class="muted">Sisa <b class="num" style="color:var(--text)">' + HE.rpS(Math.max(0, nk.sisa)) + '</b></span></div>' +
      '<div class="muted sm">' + nk.n + ' baris aktif per ' + HE.tgl(S.boot.today) + (nk.md ? ' · termasuk mob/demob ' + HE.rpS(nk.md) : '') +
      (nk.lewat ? ' · <span style="color:var(--err)">lewat tempo +' + HE.rpS(nk.lewat) + ' di luar nilai kontrak</span>' : '') + '</div></div></article>';
  }
  function grafikDashboard(res) {
    const tren = S.boot.tren || [], lok = [...new Set(tren.flatMap(t => Object.keys(t.lokasi)))].sort();
    const pal = ['#0037B0', '#2563EB', '#4D5B94', '#93B4FB', '#0EA5E9', '#1D2C63', '#60A5FA', '#7C3AED'];
    const ds = [];
    lok.forEach((l, i) => {
      const c = pal[i % pal.length];
      ds.push({ label: l + ' · Realisasi', data: tren.map(t => (t.lokasi[l] || {}).realisasi || 0), borderColor: c, backgroundColor: c, borderWidth: 2.5, tension: .3, pointRadius: 3 });
      ds.push({ label: l + ' · Prognosa', data: tren.map(t => (t.lokasi[l] || {}).prognosa || 0), borderColor: c, backgroundColor: c, borderDash: [6, 5], borderWidth: 1.5, tension: .3, pointRadius: 0 });
    });
    HE.chart('ch-tren', { type: 'line', data: { labels: tren.map(t => HE.per(t.periode)), datasets: ds }, options: {
      responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, filter: it => /Realisasi/.test(it.text) || lok.length < 3 } },
        tooltip: { callbacks: { label: c => c.dataset.label + ': ' + HE.rp(c.parsed.y) } } },
      scales: { y: { grid: { color: '#E2E8F0' }, ticks: { callback: v => HE.rpS(v) } }, x: { grid: { display: false } } } } });
    if (!res) return;
    const rows = res.rows;
    const byJ = {}, byL = {};
    rows.forEach(r => { byJ[r.jenis_alat] = (byJ[r.jenis_alat] || 0) + (+r.biaya_realisasi || 0); byL[r.lokasi_proyek] = (byL[r.lokasi_proyek] || 0) + (+r.biaya_realisasi || 0); });
    const jk = Object.keys(byJ).filter(k => byJ[k]).sort((a, b) => byJ[b] - byJ[a]), tot = jk.reduce((a, k) => a + byJ[k], 0) || 1;
    // Revisi 1.4: jumlah unit per jenis = kuantiti baris yang AKTIF pada tanggal acuan (akhir realisasi atau hari ini).
    // Dihitung pada satu tanggal agar baris pecahan (perpanjangan/off-hire sebagian) tidak terhitung ganda.
    const acuan = res.rentang.akhir < S.boot.today ? res.rentang.akhir : S.boot.today, acN = HE.dn(acuan);
    const unitJ = {};
    S.boot.kontrak.forEach(k => {
      if (HE.dn(k.periode_mulai) > acN || HE.akhirEfektif(k, S.boot.today) < acN) return;
      const u = unitJ[k.jenis_alat] = unitJ[k.jenis_alat] || {};
      u[HE.sat(k)] = (u[HE.sat(k)] || 0) + (+k.kuantiti || 0);
    });
    const teksUnit = j => { const u = unitJ[j]; return u ? Object.keys(u).map(s => u[s].toLocaleString('id-ID') + ' ' + s).join(' · ') : '0 aktif'; };
    const pj = ['#0037B0', '#2563EB', '#93B4FB', '#DCE1FF', '#4D5B94', '#0EA5E9', '#1D2C63'];
    HE.chart('ch-jenis', { type: 'doughnut', data: { labels: jk, datasets: [{ data: jk.map(k => byJ[k]), backgroundColor: pj, borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => c.label + ' (' + teksUnit(c.label) + '): ' + HE.rp(c.parsed) } } } } });
    const lj = document.getElementById('lg-jenis');
    if (lj) lj.innerHTML = jk.length ? jk.map((k, i) => '<li><span><i style="background:' + pj[i % pj.length] + '"></i>' + esc(k) + '<span class="unit">' + esc(teksUnit(k)) + '</span></span><b class="num">' + Math.round(byJ[k] / tot * 100) + '% · ' + HE.rpS(byJ[k]) + '</b></li>').join('') +
      '<li class="muted sm" style="border:0">Jumlah = alat aktif per ' + HE.tgl(acuan) + '</li>' : '<li class="muted">Belum ada biaya pada periode ini.</li>';
    const lk = Object.keys(byL).sort((a, b) => byL[b] - byL[a]);
    HE.chart('ch-lokasi', { type: 'bar', data: { labels: lk, datasets: [{ data: lk.map(k => byL[k]), backgroundColor: ['#0037B0', '#2563EB', '#4D5B94', '#93B4FB', '#0EA5E9'], borderRadius: 6, barThickness: 22 }] },
      options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => HE.rp(c.parsed.x) } } }, scales: { x: { grid: { color: '#E2E8F0' }, ticks: { callback: v => HE.rpS(v) } }, y: { grid: { display: false } } } } });
    const byS = {};
    S.boot.kontrak.forEach(k => { byS[k.status_ews] = (byS[k.status_ews] || 0) + 1; });
    const sk = Object.keys(HE.STAT_WARNA).filter(s => byS[s]);
    HE.chart('ch-status', { type: 'doughnut', data: { labels: sk, datasets: [{ data: sk.map(s => byS[s]), backgroundColor: sk.map(s => HE.STAT_WARNA[s]), borderWidth: 0 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { display: false } } } });
    const ls = document.getElementById('lg-status');
    if (ls) ls.innerHTML = sk.map(s => '<li><span><i style="background:' + HE.STAT_WARNA[s] + '"></i>' + esc(s) + '</span><b class="num">' + byS[s] + '</b></li>').join('');
  }

  // ---------- Daftar H-5 (dipakai dashboard & halaman H-5) ----------
  function aksiH5(k, besar) {
    if (k.status_ews === 'Menunggu Validasi') return HE.isCC() ? '<a class="btn ' + (besar ? 'lg' : '') + '" href="#/validasi">' + ic('fact_check', 's18') + ' Validasi</a>' : '<span class="muted sm">Menunggu Cost Control</span>';
    if (!HE.bisaAjukan()) return '<span class="muted sm">—</span>';
    return '<a class="btn p ' + (besar ? 'lg' : '') + '" href="#/keputusan/' + encodeURIComponent(k.id_sistem) + '?j=Lanjutkan">Lanjutkan</a>' +
      '<a class="btn d ' + (besar ? 'lg' : '') + '" href="#/keputusan/' + encodeURIComponent(k.id_sistem) + '?j=Hentikan">Hentikan</a>';
  }
  function daftarH5(list) {
    if (!list.length) return '<div class="empty">' + ic('verified_user') + 'Tidak ada kontrak dalam masa H-5. Semua aman.</div>';
    // Sewa per jam tidak bertambah otomatis per bulan → estimasi +1 bulan tidak berlaku
    const est = k => HE.jam(k) ? null : HE.estimasi(k, HE.sd(HE.dn(k.periode_selesai) + 1), tambahBulan(k.periode_selesai), k.kuantiti, k.harga_sewa_bulan);
    const estT = (k, pendek) => est(k) === null ? '<span class="muted">per jam</span>' : (pendek ? HE.rpS(est(k)) + '/bln' : HE.rp(est(k)));
    return '<div class="tw desk"><table class="t"><thead><tr><th>Alat & Kontrak</th><th>Lokasi Proyek</th><th style="min-width:150px">Status & Batas</th><th class="r">Est. +1 Bulan</th><th class="r">Keputusan</th></tr></thead><tbody>' +
      list.map(k => '<tr><td><span class="b1">' + esc(k.nama_alat) + ' (' + esc(HE.qty(k)) + ')</span><span class="mono muted">' + esc(k.nomor_kontrak) + ' · ' + esc(k.vendor) + '</span></td>' +
        '<td>' + esc(k.lokasi_proyek) + '</td><td><div style="display:flex;flex-direction:column;gap:4px;align-items:flex-start">' + HE.badge(k.status_ews, k) + '<span class="sm muted num">' + HE.tgl(k.periode_selesai) + '</span></div></td>' +
        '<td class="r"><span class="b1 num">' + estT(k) + '</span><span class="sm muted num">' + HE.rpS(k.harga_sewa_bulan) + ' / ' + esc(HE.sat(k).toLowerCase()) + ' / ' + HE.perDur(k) + '</span></td>' +
        '<td class="r"><div class="acts-c">' + aksiH5(k) + '</div></td></tr>').join('') + '</tbody></table></div>' +
      '<div class="mcards">' + list.map(k => '<article class="mc"><div class="top"><div style="min-width:0"><h3>' + esc(k.nama_alat) + ' (' + esc(HE.qty(k)) + ')</h3><p class="mono muted" style="margin:0">' + esc(k.nomor_kontrak) + '</p></div>' + HE.badge(k.status_ews, k) + '</div>' +
        '<div class="row sm" style="justify-content:space-between"><span>' + esc(k.lokasi_proyek) + ' · ' + HE.tgl(k.periode_selesai) + '</span><b class="num">' + estT(k, 1) + '</b></div>' +
        '<div class="two">' + aksiH5(k, true) + '</div></article>').join('') + '</div>';
  }
  function pasangH5() { }

  // ============================================================
  // ANTREAN H-5
  // ============================================================
  V.h5 = () => {
    const st = S.ui.h5f = S.ui.h5f || 'all';
    const a = HE.antrean();
    const n = s => a.filter(k => k.status_ews === s).length;
    const pills = [['all', 'Semua', a.length], ['Kritis', 'Kritis', n('Kritis')], ['Lewat Tempo', 'Lewat Tempo', n('Lewat Tempo')], ['Peringatan', 'Peringatan', n('Peringatan')], ['Menunggu Validasi', 'Menunggu', n('Menunggu Validasi')]]
      .map(p => '<button class="pill ' + (st === p[0] ? 'on' : '') + '" data-h5="' + p[0] + '">' + p[1] + ' (' + p[2] + ')</button>').join('');
    return {
      title: 'Antrean H-5', sub: 'Kontrak yang berakhir ≤ 5 hari, lewat tempo, atau menunggu validasi. Hitung mundur per ' + HE.tgl(S.boot.today) + ' (WIB).',
      html: '<section class="card" data-tour="h5"><div class="row" style="margin-bottom:16px">' + pills + '</div>' + daftarH5(a.filter(k => st === 'all' || k.status_ews === st)) + '</section>' +
        '<div class="note i">' + ic('info', 's18') + '<span><b>Aturan:</b> Peringatan = sisa 2–5 hari, Kritis = sisa 0–1 hari, Lewat Tempo = melewati tanggal selesai tanpa keputusan disetujui (biaya <b>tetap dihitung</b>). Eskalasi email ke Cost Control & Pimpinan dikirim H-1 pukul 06.00.</span></div>',
      after() { document.querySelectorAll('[data-h5]').forEach(b => b.onclick = () => { S.ui.h5f = b.dataset.h5; HE.render(); }); }
    };
  };

  // ============================================================
  // FORM KEPUTUSAN H-5 (Lanjutkan / Hentikan)
  // ============================================================
  V.keputusan = (r) => {
    const k = HE.idx()[r.id];
    if (!k) return { title: 'Kontrak tidak ditemukan', html: '<div class="card empty">Kontrak tidak ada atau bukan di lokasi Anda. <a href="#/h5">Kembali</a></div>' };
    if (!HE.bisaAjukan()) return { title: 'Tidak diizinkan', html: '<div class="card empty">Peran Anda hanya dapat melihat.</div>' };
    const blok = k.status_ews === 'Menunggu Validasi' ? 'Kontrak ini sudah punya ajuan yang menunggu validasi.' :
      ['Dihentikan', 'Akan Dihentikan', 'Diperpanjang'].indexOf(k.status_ews) > -1 ? 'Kontrak ini sudah memiliki keputusan yang disetujui.' : '';
    const mode = r.q.j === 'Hentikan' ? 'Hentikan' : 'Lanjutkan';
    const qOpt = Array.from({ length: k.kuantiti }, (_, i) => k.kuantiti - i).map(q => '<option value="' + q + '">' + q + ' ' + esc(HE.sat(k)) + (q === k.kuantiti ? ' (Seluruhnya)' : ' (Sebagian — pecah baris otomatis)') + '</option>').join('');
    const html = '<section class="card"><div class="g4" style="gap:16px">' +
      '<div><p class="lbl muted sm" style="margin:0">Jenis & Nama Alat</p><b>' + esc(k.nama_alat) + ' (' + esc(HE.qty(k)) + ')</b><div class="mono muted">' + esc(k.id_sistem) + '</div></div>' +
      '<div><p class="muted sm" style="margin:0">Nomor Kontrak & Vendor</p><div class="mono">' + esc(k.nomor_kontrak) + '</div><div class="sm muted">' + esc(k.vendor) + '</div></div>' +
      '<div><p class="muted sm" style="margin:0">Lokasi Proyek</p><b>' + esc(k.lokasi_proyek) + '</b><div class="sm muted">Periode: ' + HE.tgl(k.periode_mulai) + ' – ' + HE.tgl(k.periode_selesai) + '</div></div>' +
      '<div><p class="muted sm" style="margin:0">Tarif Sewa Saat Ini</p><b class="num">' + HE.rp(k.harga_sewa_bulan) + '</b><div class="sm muted">' + (HE.jam(k) ? 'per ' + esc(HE.sat(k).toLowerCase()) + ' / jam · kontrak ' + HE.durTeks(k) : 'per ' + esc(HE.sat(k).toLowerCase()) + ' / bulan (Basis ' + esc(k.basis_prorata) + ')') + '</div></div></div></section>' +
      (blok ? '<div class="note w">' + ic('warning', 's18') + esc(blok) + '</div>' :
      '<section class="card"><p class="sm" style="margin:0 0 8px;font-weight:500">Pilih Tindakan Keputusan</p>' +
      '<div class="seg" role="tablist"><button type="button" data-m="Lanjutkan" class="' + (mode === 'Lanjutkan' ? 'on' : '') + '">' + ic('update') + 'Lanjutkan Sewa</button>' +
      '<button type="button" data-m="Hentikan" class="stop ' + (mode === 'Hentikan' ? 'on' : '') + '">' + ic('stop_circle') + 'Hentikan Sewa</button></div>' +
      '<form id="f-kep" style="margin-top:20px;display:flex;flex-direction:column;gap:16px">' +
      (mode === 'Lanjutkan'
        ? '<div class="fg"><div class="f"><label>Tanggal Selesai Baru</label><input class="in" type="date" name="tanggal_selesai_baru" min="' + HE.sd(HE.dn(k.periode_selesai) + 1) + '" value="' + tambahBulan(k.periode_selesai) + '" required></div>' +
          '<div class="f"><label>Kuantiti yang Dilanjutkan (maks. ' + k.kuantiti + ')</label><select class="in" name="kuantiti_terdampak">' + qOpt + '</select></div>' +
          '<div class="f"><label>Nomor Adendum (opsional)</label><input class="in mono" name="nomor_adendum" placeholder="ADD/045-01/XII/2026"></div>' +
          (HE.jam(k) ? '<div class="f"><label>Tambahan Jam per ' + esc(HE.sat(k).toLowerCase()) + ' *</label><input class="in num" type="number" min="1" step="any" name="durasi_tambahan" required placeholder="mis. 100"><span class="hint">Jam sewa tambahan untuk periode perpanjangan.</span></div>' : '') +
          '<div class="f"><label>Konfirmasi / Ubah Tarif per ' + (HE.jam(k) ? 'Jam' : 'Bulan') + ' (IDR)</label><input class="in num" name="harga_baru" inputmode="numeric" value="' + k.harga_sewa_bulan + '"><span class="hint">Tarif baru berlaku mulai ' + HE.tgl(HE.sd(HE.dn(k.periode_selesai) + 1)) + '.</span></div>' +
          '<div class="f full"><label>Catatan Lapangan</label><textarea class="in" rows="3" name="catatan" placeholder="Alasan perpanjangan atau rencana pekerjaan…"></textarea></div></div>' +
          '<div class="estim"><div><b style="font-size:13px;color:var(--text)">Estimasi Biaya Perpanjangan</b><div class="sm muted" id="est-ket"></div></div><b class="num" id="est">-</b></div>'
        : '<div class="fg"><div class="f"><label>Tanggal Off-hire (hari terakhir dikenai biaya)</label><input class="in" type="date" name="tanggal_offhire" min="' + k.periode_mulai + '" value="' + (k.periode_selesai < S.boot.today ? S.boot.today : k.periode_selesai) + '" required></div>' +
          '<div class="f"><label>Kuantiti yang Dihentikan (maks. ' + k.kuantiti + ')</label><select class="in" name="kuantiti_terdampak">' + qOpt + '</select></div>' +
          '<div class="f full"><label>Lampiran Berita Acara Off-hire (opsional · PDF/foto ≤ 5 MB)</label><div class="drop">' + ic('upload_file') + '<input type="file" id="f-ba" accept="application/pdf,image/*" capture="environment"></div></div>' +
          '<div class="f full"><label>Catatan Lapangan</label><textarea class="in" rows="3" name="catatan" placeholder="Kondisi demobilisasi unit dan catatan serah terima…"></textarea></div></div>') +
      '<div class="row" style="justify-content:flex-end;border-top:1px solid var(--line);padding-top:16px"><a class="btn lg" href="#/h5">Batal</a>' +
      '<button type="submit" class="btn lg ' + (mode === 'Lanjutkan' ? 'p' : 'dd') + '">' + ic(mode === 'Lanjutkan' ? 'send' : 'stop_circle', 's18') + (mode === 'Lanjutkan' ? ' Ajukan Perpanjangan' : ' Ajukan Penghentian Sewa') + '</button></div></form></section>');
    return {
      title: 'Ajukan Keputusan Sewa H-5', sub: '<a href="#/h5" style="color:#fff">' + ic('arrow_back', 's18') + ' Kembali ke Antrean</a>',
      acts: HE.badge(k.status_ews, k).replace('class="b', 'style="font-size:12px;padding:6px 12px" class="b') + '<span class="glass" style="cursor:default">Berakhir ' + HE.tgl(k.periode_selesai) + '</span>',
      html,
      after() {
        if (blok) return;
        document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => HE.go('keputusan/' + encodeURIComponent(k.id_sistem) + '?j=' + b.dataset.m));
        const f = document.getElementById('f-kep');
        const hitung = () => {
          if (mode !== 'Lanjutkan') return;
          const d = HE.formData(f);
          const mulai = HE.sd(HE.dn(k.periode_selesai) + 1), akhir = d.tanggal_selesai_baru || mulai;
          const h = Number(String(d.harga_baru).replace(/\D/g, '')) || k.harga_sewa_bulan;
          const hari = HE.dn(akhir) - HE.dn(mulai) + 1;
          if (HE.jam(k)) {
            const j = +d.durasi_tambahan || 0;
            document.getElementById('est').textContent = HE.rp(Math.round(+d.kuantiti_terdampak * j * h));
            document.getElementById('est-ket').textContent = d.kuantiti_terdampak + ' ' + HE.sat(k) + ' × ' + j + ' jam × ' + HE.rpS(h) + '/jam, ' + HE.tgl(mulai) + ' – ' + HE.tgl(akhir);
            return;
          }
          document.getElementById('est').textContent = HE.rp(HE.estimasi(k, mulai, akhir, +d.kuantiti_terdampak, h));
          document.getElementById('est-ket').textContent = d.kuantiti_terdampak + ' ' + HE.sat(k) + ' × ' + Math.max(0, hari) + ' hari (' + HE.tgl(mulai) + ' – ' + HE.tgl(akhir) + ') × ' + HE.rpS(h) + '/bln, basis ' + k.basis_prorata;
        };
        f.addEventListener('input', hitung); hitung();
        f.onsubmit = async e => {
          e.preventDefault();
          const d = HE.formData(f);
          d.id_sistem = k.id_sistem; d.jenis = mode;
          if (mode === 'Lanjutkan') { d.harga_baru = Number(String(d.harga_baru).replace(/\D/g, '')); if (d.harga_baru === k.harga_sewa_bulan) d.harga_baru = ''; }
          const btn = f.querySelector('[type=submit]'); HE.sibuk(btn, true);
          try {
            if (mode === 'Hentikan') d.lampiran_url = await HE.unggah(document.getElementById('f-ba'));
          } catch (er) { HE.sibuk(btn, false); return HE.toast(er.message, true); }
          // Optimistic UI: status langsung "Menunggu Validasi", kembali ke antrean tanpa menunggu server
          const snap = JSON.stringify(S.boot);
          k.status_ews = 'Menunggu Validasi';
          S.boot.keputusan.push({ id_keputusan: '(mengirim…)', id_sistem: k.id_sistem, jenis: mode, kuantiti_terdampak: +d.kuantiti_terdampak, status_validasi: 'Menunggu', diajukan_oleh: S.boot.user.email, waktu_ajuan: 'baru saja', tanggal_selesai_baru: d.tanggal_selesai_baru || '', tanggal_offhire: d.tanggal_offhire || '' });
          HE.go('h5');
          HE.toast('Mengirim ajuan ' + mode + '…');
          try {
            const j = await HE.tulis('keputusan.ajukan', d, { diam: true });
            if (!j.success) throw new Error(j.message);
            HE.toast(j.message);
          } catch (er) {
            S.boot = JSON.parse(snap); HE.render();
            HE.toast('Ajuan gagal: ' + er.message, true);
          }
        };
      }
    };
  };

  // ============================================================
  // KONTRAK
  // ============================================================
  V.kontrak = () => {
    const T = Tabel({
      id: 'kontrak', perHal: 12, sort: 'sisa_hari',
      data: () => S.boot.kontrak,
      filter: (k, f) => cocok(k, f.q, ['id_sistem', 'nomor_kontrak', 'nama_alat', 'vendor', 'lokasi_proyek', 'jenis_alat']) && (!f.lok || k.lokasi_proyek === f.lok) && (!f.jenis || k.jenis_alat === f.jenis) && (!f.st || k.status_ews === f.st),
      kolom: [
        { k: 'nomor_kontrak', l: 'ID & Nomor Kontrak', v: k => '<span class="mono" style="color:var(--primary)">' + esc(k.id_sistem) + (k.id_induk ? ' <span class="b b-n">Pecahan</span>' : '') + '</span><span class="b1">' + esc(k.nomor_kontrak) + '</span><span class="sm muted">' + esc(k.vendor) + (k.id_induk ? ' · Induk ' + esc(k.id_induk) : '') + '</span>' },
        { k: 'nama_alat', l: 'Alat & Kuantiti', v: k => '<span class="b1">' + esc(k.nama_alat) + '</span><span class="sm muted">' + esc(k.jenis_alat) + ' · ' + esc(HE.qty(k)) + '</span>' },
        { k: 'lokasi_proyek', l: 'Lokasi Proyek', v: k => esc(k.lokasi_proyek) },
        { k: 'periode_selesai', l: 'Periode Sewa', v: k => '<span class="b1 num" style="font-weight:400">' + HE.tgl(k.periode_mulai) + ' – ' + HE.tgl(k.periode_selesai) + '</span><span class="sm muted">' + (k.tanggal_offhire ? 'Off-hire: ' + HE.tgl(k.tanggal_offhire) : k.jangka_waktu + ' hari · Basis ' + esc(k.basis_prorata)) + '</span>' },
        { k: 'harga_sewa_bulan', l: 'Tarif / Satuan / Durasi', r: 1, v: k => '<b class="num">' + HE.rp(k.harga_sewa_bulan) + '</b><span class="sm muted" style="display:block">per ' + esc(HE.sat(k).toLowerCase()) + ' / ' + HE.perDur(k) + (HE.jam(k) ? ' · ' + HE.durTeks(k) : '') + (k.biaya_mobilisasi || k.biaya_demobilisasi ? ' · mob/demob ' + HE.rpS((k.biaya_mobilisasi || 0) + (k.biaya_demobilisasi || 0)) : '') + '</span>' },
        { k: 'sisa_hari', l: 'Status EWS', w: 150, v: k => HE.badge(k.status_ews, k) },
        { l: 'Aksi', r: 1, v: k => '<div class="acts-c">' + aksiKontrak(k) + '</div>' }
      ],
      kartu: k => '<article class="mc"><div class="top"><div style="min-width:0"><span class="mono" style="color:var(--primary)">' + esc(k.id_sistem) + '</span><h3>' + esc(k.nama_alat) + ' (' + esc(HE.qty(k)) + ')</h3><p class="mono muted" style="margin:0">' + esc(k.nomor_kontrak) + '</p></div>' + HE.badge(k.status_ews, k) + '</div>' +
        '<div class="row sm" style="justify-content:space-between;border-top:1px solid var(--line);padding-top:6px"><span>' + esc(k.lokasi_proyek) + '</span><b class="num">' + HE.rpS(k.harga_sewa_bulan) + '/' + HE.perDur(k) + '</b></div><div class="acts-c" style="justify-content:flex-start">' + aksiKontrak(k, 1) + '</div></article>',
      klik: e => {
        const b = e.target.closest('[data-k]'); if (!b) return;
        const k = HE.idx()[b.dataset.id];
        if (b.dataset.k === 'ubah') formKontrak(k);
        if (b.dataset.k === 'detail') detailKontrak(k);
        if (b.dataset.k === 'arsip') arsipKontrak(k);
      }
    });
    return {
      title: 'Master Daftar Kontrak Sewa', sub: 'Seluruh line item kontrak alat berat, periode sewa, tarif bulanan, dan status EWS.',
      acts: tombolUnduh(),
      html: '<section class="card"><div class="tools"><div class="flt">' +
        '<div class="search">' + ic('search') + '<input class="in" data-f="q" placeholder="Cari kontrak, alat, vendor, lokasi…"></div>' +
        '<select class="in" data-f="lok" aria-label="Filter lokasi">' + opsi(lokasiList(), '', 'Semua Lokasi') + '</select>' +
        '<select class="in" data-f="jenis" aria-label="Filter jenis alat">' + opsi(jenisList(), '', 'Semua Jenis Alat') + '</select>' +
        '<select class="in" data-f="st" aria-label="Filter status">' + opsi(STATUS_LIST, '', 'Semua Status EWS') + '</select></div>' +
        (HE.isCC() ? '<div class="row"><button class="btn" id="btn-impor">' + ic('upload_file', 's18') + 'Impor Excel/CSV</button><button class="btn p" id="btn-tambah">' + ic('add', 's18') + 'Tambah Kontrak</button></div>' : '') +
        '</div>' + T.html() + '</section>',
      after() {
        T.bind(); pasangFilter(T);
        const bt = document.getElementById('btn-tambah'); if (bt) bt.onclick = () => formKontrakBaru();
        const bi = document.getElementById('btn-impor'); if (bi) bi.onclick = imporKontrak;
        document.getElementById('btn-unduh').onclick = () => menuUnduh('Daftar Kontrak', () => HE.ekspor.kontrakExcel(T.rows()), () => HE.ekspor.kontrakPdf(T.rows()));
      }
    };
  };
  function aksiKontrak(k, m) {
    const terbuka = ['Aktif', 'Peringatan', 'Kritis', 'Lewat Tempo'].indexOf(k.status_ews) > -1;
    let h = '';
    if (HE.bisaAjukan() && terbuka && k.sisa_hari <= 5) h += '<a class="btn p sm" href="#/keputusan/' + encodeURIComponent(k.id_sistem) + '">Keputusan</a>';
    h += '<button class="btn sm" data-k="detail" data-id="' + esc(k.id_sistem) + '">Detail</button>';
    if (HE.isCC()) h += '<button class="btn sm" data-k="ubah" data-id="' + esc(k.id_sistem) + '">Ubah</button><button class="btn sm" data-k="arsip" data-id="' + esc(k.id_sistem) + '" title="Arsip (soft delete)">' + ic('archive', 's18') + '</button>';
    return h;
  }
  const SATUAN = ['Unit', 'Set', 'Lot', 'm²', 'm³', 'Batang', 'Ton'];
  /** Riwayat lokasi: Master Lokasi + lokasi yang pernah dipakai kontrak (Revisi 1). */
  const riwayatLokasi = () => [...new Set((S.boot.lokasi || []).map(l => l.nama).concat(S.boot.kontrak.map(k => k.lokasi_proyek)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id'));
  const angkaBersih = v => String(v == null ? '' : v).replace(/\D/g, '');
  // ---------- Revisi 1.5: durasi sewa (Bulan | Jam) ----------
  /** Isian durasi + satuan. `at` = 'name' (form ubah) atau 'data-x' (daftar alat). */
  const durasiHtml = (at, x) => '<div class="f"><label>Durasi Sewa <span class="muted" style="font-weight:400">(ketik manual)</span></label>' +
    '<div style="display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:8px"><input class="in num" type="number" min="0" step="any" ' + at + '="durasi_sewa" placeholder="mis. 3 atau 200" value="' + esc(+x.durasi_sewa ? x.durasi_sewa : '') + '">' +
    '<select class="in" ' + at + '="satuan_durasi" aria-label="Satuan durasi">' + opsi(['Bulan', 'Jam'], x.satuan_durasi || 'Bulan') + '</select></div><span class="hint" ' + (at === 'name' ? 'id="h-dur"' : 'data-hdur') + '></span></div>';
  /** Tanggal selesai dari durasi bulan: bilangan bulat → bulan kalender (−1 hari); pecahan → ×30 hari. */
  const akhirDariBulan = (mulai, n) => {
    if (!mulai || !(n > 0)) return '';
    if (Math.floor(n) === n) { const [y, m, d] = mulai.split('-').map(Number); const t = Date.UTC(y, m - 1 + n, 1), dim = new Date(Date.UTC(y, m + n, 0)).getUTCDate(); return HE.sd(Math.round(t / 864e5) + Math.min(d, dim) - 2); }
    return HE.sd(HE.dn(mulai) + Math.round(n * 30) - 1);
  };
  /** Sinkron durasi ↔ tanggal & teks bantuan. get/set membaca/menulis isian; tgt = elemen yang baru diubah. */
  function sinkronDurasi(get, set, tgt, hint, lbDur) {
    const sat = get('satuan_durasi'), n = +get('durasi_sewa');
    const nama = tgt && (tgt.name || (tgt.dataset && tgt.dataset.x));
    if (sat === 'Bulan' && n > 0 && get('periode_mulai') && ['durasi_sewa', 'satuan_durasi', 'periode_mulai'].indexOf(nama) > -1) set('periode_selesai', akhirDariBulan(get('periode_mulai'), n));
    if (lbDur) lbDur.textContent = sat === 'Jam' ? 'Jam' : 'Bulan';
    const m = get('periode_mulai'), e = get('periode_selesai'), hari = m && e && e >= m ? HE.dn(e) - HE.dn(m) + 1 : 0;
    if (hint) hint.innerHTML = sat === 'Jam'
      ? (n > 0 ? '<b>' + n.toLocaleString('id-ID') + ' jam</b> per ' + esc(String(get('satuan') || 'unit').toLowerCase()) + (hari ? ' dalam ' + hari + ' hari (±' + (n / hari).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jam/hari)' : '') + '. Biaya disebar merata per hari.' : '<span style="color:var(--pend)">Wajib diisi untuk sewa per jam.</span>')
      : (n > 0 ? 'Tanggal selesai dihitung otomatis dari durasi (tetap bisa diubah).' : 'Opsional — isi untuk menghitung tanggal selesai.');
  }
  const kEst = (d, basis) => ({ basis_prorata: basis, satuan_durasi: d.satuan_durasi, durasi_sewa: +d.durasi_sewa || 0, periode_mulai: d.periode_mulai, periode_selesai: d.periode_selesai });

  function formKontrak(k) {
    const x = k || { basis_prorata: S.boot.settings.BASIS_PRORATA_DEFAULT || '30 Hari', kuantiti: 1, satuan: 'Unit' };
    const jl = jenisList();
    if (x.jenis_alat && jl.indexOf(x.jenis_alat) < 0) jl.push(x.jenis_alat);
    const lokH = riwayatLokasi();
    const body = '<form id="f-k" class="fg">' +
      '<div class="f"><label>Nomor Kontrak *</label><input class="in mono" name="nomor_kontrak" required value="' + esc(x.nomor_kontrak || '') + '" placeholder="SPK/045/ALAT/XII/2026"></div>' +
      '<div class="f"><label>Nomor Adendum</label><input class="in mono" name="nomor_adendum" value="' + esc(x.nomor_adendum || '') + '"></div>' +
      '<div class="f"><label>Tanggal Kontrak</label><input class="in" type="date" name="tanggal_kontrak" value="' + esc(x.tanggal_kontrak || '') + '"><span class="hint">Berlaku untuk semua alat di nomor kontrak ini.</span></div>' +
      '<div class="f"><label>Tanggal Adendum</label><input class="in" type="date" name="tanggal_adendum" value="' + esc(x.tanggal_adendum || '') + '"><span class="hint">Mengisi/mengubah adendum mengirim notifikasi WA.</span></div>' +
      '<div class="f"><label>Vendor *</label><input class="in" name="vendor" required list="dl-vendor" value="' + esc(x.vendor || '') + '"><datalist id="dl-vendor">' + [...new Set(S.boot.kontrak.map(a => a.vendor))].map(v => '<option value="' + esc(v) + '">').join('') + '</datalist></div>' +
      '<div class="f"><label>Nama / Tipe Alat *</label><input class="in" name="nama_alat" required value="' + esc(x.nama_alat || '') + '" placeholder="Excavator PC200 / Ringlock 2 m"></div>' +
      '<div class="f"><label>Jenis Alat *</label><select class="in" name="jenis_alat">' + opsi(jl, x.jenis_alat) + '<option value="__lain">+ Jenis lain (ketik sendiri)…</option></select>' +
        '<input class="in hidden" name="jenis_lain" maxlength="60" placeholder="Ketik jenis alat baru" style="margin-top:6px"><span class="hint" id="h-jenis"></span></div>' +
      '<div class="f"><label>Lokasi Proyek * <span class="muted" style="font-weight:400">(ketik atau pilih)</span></label><input class="in" name="lokasi_proyek" required maxlength="80" list="dl-lokasi" autocomplete="off" placeholder="' + (lokH.length ? 'Pilih dari riwayat atau ketik lokasi baru' : 'Ketik nama lokasi, mis. SR Bengkulu') + '" value="' + esc(x.lokasi_proyek || '') + '">' +
        '<datalist id="dl-lokasi">' + lokH.map(l => '<option value="' + esc(l) + '">').join('') + '</datalist><span class="hint" id="h-lok"></span></div>' +
      '<div class="f"><label>Kuantiti *</label><div style="display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:8px"><input class="in num" type="number" min="1" step="1" name="kuantiti" required value="' + esc(x.kuantiti) + '"><select class="in" name="satuan" aria-label="Satuan">' + opsi(SATUAN, x.satuan || 'Unit') + '</select></div><span class="hint">Perancah/bekisting biasanya per <b>Set</b> atau <b>m²</b>.</span></div>' +
      durasiHtml('name', x) +
      '<div class="f"><label>Harga Sewa per <span id="lb-sat">' + esc((x.satuan || 'Unit').toLowerCase()) + '</span> / <span id="lb-dur">' + (x.satuan_durasi === 'Jam' ? 'Jam' : 'Bulan') + '</span> (IDR) *</label><input class="in num" name="harga_sewa_bulan" inputmode="numeric" required value="' + esc(x.harga_sewa_bulan || '') + '"><span class="hint" id="h-rp"></span></div>' +
      '<div class="f"><label>Periode Mulai *</label><input class="in" type="date" name="periode_mulai" required value="' + esc(x.periode_mulai || '') + '"></div>' +
      '<div class="f"><label>Periode Selesai *</label><input class="in" type="date" name="periode_selesai" required value="' + esc(x.periode_selesai || '') + '"><span class="hint" id="h-jw"></span></div>' +
      '<div class="full" style="border-top:1px solid var(--line);padding-top:12px"><b>Mobilisasi & Demobilisasi</b><p class="sub" style="margin:2px 0 0">Biaya sekali bayar untuk <b>seluruh baris ini</b> (bukan per bulan). Mobilisasi dibukukan pada tanggal mulai, demobilisasi pada tanggal off-hire/selesai. Kosongkan bila sudah termasuk harga sewa.</p></div>' +
      '<div class="f"><label>Biaya Mobilisasi (IDR)</label><input class="in num" name="biaya_mobilisasi" inputmode="numeric" placeholder="0" value="' + esc(x.biaya_mobilisasi || '') + '"><span class="hint" id="h-mob"></span></div>' +
      '<div class="f"><label>Biaya Demobilisasi (IDR)</label><input class="in num" name="biaya_demobilisasi" inputmode="numeric" placeholder="0" value="' + esc(x.biaya_demobilisasi || '') + '"><span class="hint" id="h-demob"></span></div>' +
      '<div class="f"><label>Basis Prorata</label><select class="in" name="basis_prorata">' + opsi(['30 Hari', 'Hari Kalender Aktual'], x.basis_prorata) + '</select><span class="hint">⚠ Cek terhadap invoice periode parsial vendor.</span></div>' +
      '<div class="f"><label>Catatan</label><input class="in" name="catatan" value="' + esc(x.catatan || '') + '"></div>' +
      '<div class="estim full"><div><b style="font-size:13px;color:var(--text)">Perkiraan nilai kontrak baris ini</b><div class="sm muted" id="est-k-ket">Isi kuantiti, harga, dan periode.</div></div><b class="num" id="est-k">-</b></div></form>';
    HE.modal({
      judul: k ? 'Ubah Kontrak ' + k.id_sistem : 'Tambah Kontrak Sewa', lebar: 1, body,
      onOpen: el => {
        const f = el.querySelector('#f-k');
        const upd = (ev) => {
          sinkronDurasi(n => f[n].value, (n, v) => { f[n].value = v; }, ev && ev.target, el.querySelector('#h-dur'), el.querySelector('#lb-dur'));
          const d = HE.formData(f);
          const rp = (id, v) => { el.querySelector(id).textContent = angkaBersih(v) ? HE.rp(angkaBersih(v)) : ''; };
          rp('#h-rp', d.harga_sewa_bulan); rp('#h-mob', d.biaya_mobilisasi); rp('#h-demob', d.biaya_demobilisasi);
          el.querySelector('#lb-sat').textContent = d.satuan.toLowerCase();
          f.jenis_lain.classList.toggle('hidden', d.jenis_alat !== '__lain');
          el.querySelector('#h-jenis').textContent = d.jenis_alat === '__lain' ? 'Jenis baru akan ditambahkan ke daftar Pengaturan.' : '';
          const lv = d.lokasi_proyek.replace(/\s+/g, ' ').trim(), cocokL = lokH.find(l => l.toLowerCase() === lv.toLowerCase());
          el.querySelector('#h-lok').innerHTML = !lv ? '' : cocokL ? (cocokL !== lv ? 'Akan memakai lokasi yang sudah ada: <b>' + esc(cocokL) + '</b>' : '✓ Lokasi dari riwayat') : '<span style="color:var(--pend)">Lokasi baru: akan ditambahkan ke Master Lokasi.</span>' + (S.boot.pengguna && S.boot.pengguna.some(p => p.peran === 'Admin Proyek') ? ' Jangan lupa tugaskan Admin Proyeknya di Pengaturan → Pengguna.' : '');
          el.querySelector('#h-jw').textContent = d.periode_mulai && d.periode_selesai ? 'Jangka waktu: ' + (HE.dn(d.periode_selesai) - HE.dn(d.periode_mulai) + 1) + ' hari' : '';
          const h = +angkaBersih(d.harga_sewa_bulan), q = +d.kuantiti;
          if (h && q && d.periode_mulai && d.periode_selesai >= d.periode_mulai) {
            const sewa = HE.estimasi(kEst(d, d.basis_prorata), d.periode_mulai, d.periode_selesai, q, h), md = +angkaBersih(d.biaya_mobilisasi) + +angkaBersih(d.biaya_demobilisasi);
            el.querySelector('#est-k').textContent = HE.rp(sewa + md);
            el.querySelector('#est-k-ket').textContent = 'Sewa ' + HE.rp(sewa) + (md ? ' + mob/demob ' + HE.rp(md) : '') + (d.satuan_durasi === 'Jam' ? ' (' + q + ' × ' + (+d.durasi_sewa || 0) + ' jam × tarif)' : ' (basis ' + d.basis_prorata + ')');
          }
        };
        f.addEventListener('input', upd); f.addEventListener('change', upd); upd();
      },
      tombol: [{ l: 'Batal', v: null }, { l: ic('check', 's18') + ' Simpan', cls: 'p', aksi: async el => {
        const f = el.querySelector('#f-k');
        if (!f.reportValidity()) return false;
        const d = HE.formData(f);
        if (d.satuan_durasi === 'Jam' && !(+d.durasi_sewa > 0)) { HE.toast('Isi durasi sewa (jam).', true); f.durasi_sewa.focus(); return false; }
        if (d.jenis_alat === '__lain') {
          d.jenis_alat = d.jenis_lain.trim();
          if (!d.jenis_alat) { HE.toast('Ketik nama jenis alat baru.', true); f.jenis_lain.focus(); return false; }
          if (/,/.test(d.jenis_alat)) { HE.toast('Nama jenis alat tidak boleh mengandung koma.', true); return false; }
        }
        delete d.jenis_lain;
        ['harga_sewa_bulan', 'biaya_mobilisasi', 'biaya_demobilisasi'].forEach(n => { d[n] = angkaBersih(d[n]) || (n === 'harga_sewa_bulan' ? '' : 0); });
        if (k) d.id_sistem = k.id_sistem;
        const j = await HE.tulis('kontrak.save', { kontrak: d });
        return j.success ? true : false;
      } }]
    });
  }
  async function arsipKontrak(k) {
    if (!await HE.konfirmasi('Arsipkan kontrak?', 'Kontrak <b>' + esc(k.id_sistem) + '</b> (' + esc(k.nama_alat) + ') akan diarsipkan (soft delete) dan tercatat di Audit Log. Biaya historisnya tidak lagi dihitung.', 'Arsipkan', 'dd')) return;
    await HE.tulis('kontrak.archive', { id_sistem: k.id_sistem });
  }
  function detailKontrak(k) {
    const kel = S.boot.kontrak.filter(x => x.id_sistem === k.id_sistem || x.id_induk === (k.id_induk || k.id_sistem) || x.id_sistem === k.id_induk);
    const ids = kel.map(x => x.id_sistem);
    const dec = S.boot.keputusan.filter(d => ids.indexOf(d.id_sistem) > -1).sort((a, b) => String(b.waktu_ajuan).localeCompare(a.waktu_ajuan));
    const baris = (l, v) => '<div><div class="muted sm">' + l + '</div><div>' + v + '</div></div>';
    HE.modal({
      judul: k.id_sistem + ' · ' + k.nama_alat, lebar: 1,
      body: '<div class="g4" style="gap:12px">' + baris('Nomor Kontrak', '<span class="mono">' + esc(k.nomor_kontrak) + '</span>') + baris('Tgl Kontrak', k.tanggal_kontrak ? HE.tgl(k.tanggal_kontrak) : '-') + baris('Adendum', esc(k.nomor_adendum || '-') + (k.tanggal_adendum ? '<div class="sm muted">' + HE.tgl(k.tanggal_adendum) + '</div>' : '')) + baris('Vendor', esc(k.vendor)) + baris('Lokasi', esc(k.lokasi_proyek)) +
        baris('Periode', HE.tgl(k.periode_mulai) + ' – ' + HE.tgl(k.periode_selesai)) + baris('Kuantiti', esc(HE.qty(k))) + baris('Tarif', HE.rp(k.harga_sewa_bulan) + '/' + esc(HE.sat(k).toLowerCase()) + '/' + HE.perDur(k)) + baris('Durasi Sewa', HE.durTeks(k)) + baris('Mobilisasi', HE.rp(k.biaya_mobilisasi || 0)) + baris('Demobilisasi', HE.rp(k.biaya_demobilisasi || 0)) + baris('Status', HE.badge(k.status_ews, k)) + '</div>' +
        (k.catatan ? '<div class="note i">' + esc(k.catatan) + '</div>' : '') +
        '<h4 style="margin:8px 0 0">Baris terkait (pemecahan)</h4><div class="tw"><table class="t"><tr><th>ID</th><th>Qty</th><th>Periode</th><th>Status</th></tr>' +
        kel.map(x => '<tr><td class="mono">' + esc(x.id_sistem) + '</td><td>' + x.kuantiti + '</td><td class="num">' + HE.tgl(x.periode_mulai) + ' – ' + HE.tgl(x.tanggal_offhire || x.periode_selesai) + '</td><td>' + HE.badge(x.status_ews, x) + '</td></tr>').join('') + '</table></div>' +
        '<h4 style="margin:8px 0 0">Riwayat Keputusan</h4>' + (dec.length ? '<div class="tw"><table class="t"><tr><th>Ajuan</th><th>Jenis</th><th>Detail</th><th>Status</th></tr>' +
        dec.map(d => '<tr><td><span class="mono">' + esc(d.id_keputusan) + '</span><br><span class="sm muted">' + esc(d.diajukan_oleh) + '<br>' + esc(d.waktu_ajuan) + '</span></td><td>' + esc(d.jenis) + ' ' + d.kuantiti_terdampak + ' ' + esc(HE.sat(k)) + '</td><td class="sm">' +
          (d.jenis === 'Lanjutkan' ? 's.d. ' + HE.tgl(d.tanggal_selesai_baru) + (d.harga_baru ? '<br>Tarif ' + HE.rp(d.harga_baru) : '') : 'Off-hire ' + HE.tgl(d.tanggal_offhire)) + (d.catatan ? '<br><i>' + esc(d.catatan) + '</i>' : '') + (d.lampiran_url ? '<br><a href="' + esc(d.lampiran_url) + '" target="_blank" rel="noopener">Lampiran ' + ic('open_in_new', 's18') + '</a>' : '') + '</td>' +
          '<td><span class="b ' + (d.status_validasi === 'Disetujui' ? 'b-ok' : d.status_validasi === 'Ditolak' ? 'b-kritis' : 'b-menunggu') + '"><i></i>' + esc(d.status_validasi) + '</span>' + (d.alasan_penolakan ? '<div class="sm">' + esc(d.alasan_penolakan) + '</div>' : '') + (d.divalidasi_oleh ? '<div class="sm muted">' + esc(d.divalidasi_oleh) + '</div>' : '') + '</td></tr>').join('') + '</table></div>' : '<p class="muted" style="margin:0">Belum ada keputusan.</p>'),
      tombol: (HE.isCC() ? [{ l: ic('add', 's18') + ' Tambah alat ke kontrak ini', aksi: async () => { setTimeout(() => formKontrakBaru(k), 0); return true; } }] : []).concat([{ l: 'Tutup', v: 1 }])
    });
  }
  /**
   * Revisi 1.4 — Tambah kontrak dengan BANYAK alat sekaligus.
   * Header (nomor, tanggal, adendum, vendor, lokasi, basis) dipakai bersama; tiap alat punya
   * jenis, kuantiti/satuan, harga satuan, periode, dan mob/demob sendiri. Server membuat satu baris per alat.
   */
  function formKontrakBaru(pref) {
    pref = pref || {};
    const jl = jenisList(), lokH = riwayatLokasi();
    const kontrakAda = nomor => S.boot.kontrak.filter(a => a.nomor_kontrak.trim().toLowerCase() === String(nomor || '').trim().toLowerCase());
    let nAlat = 0;
    const itemHtml = (it) => {
      const n = ++nAlat;
      return '<div class="alat-item" data-n="' + n + '"><div class="alat-hd"><b>Alat <span class="no"></span></b><span class="num muted sm" data-est>-</span>' +
        '<button type="button" class="btn sm" data-hapus title="Hapus alat ini" aria-label="Hapus alat">' + ic('delete', 's18') + '</button></div><div class="fg">' +
        '<div class="f"><label>Nama / Tipe Alat *</label><input class="in" data-x="nama_alat" required value="' + esc(it.nama_alat || '') + '" placeholder="Excavator PC200 / Ringlock 2 m"></div>' +
        '<div class="f"><label>Jenis Alat *</label><select class="in" data-x="jenis_alat">' + opsi(jl, it.jenis_alat || '') + '<option value="__lain">+ Jenis lain (ketik sendiri)…</option></select>' +
          '<input class="in hidden" data-x="jenis_lain" maxlength="60" placeholder="Ketik jenis alat baru" style="margin-top:6px"></div>' +
        '<div class="f"><label>Kuantiti *</label><div style="display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:8px"><input class="in num" type="number" min="1" step="1" data-x="kuantiti" required value="' + esc(it.kuantiti || 1) + '"><select class="in" data-x="satuan" aria-label="Satuan">' + opsi(SATUAN, it.satuan || 'Unit') + '</select></div></div>' +
        durasiHtml('data-x', it) +
        '<div class="f"><label>Harga Sewa per <span data-lbsat>' + esc((it.satuan || 'Unit').toLowerCase()) + '</span> / <span data-lbdur>Bulan</span> (IDR) *</label><input class="in num" data-x="harga_sewa_bulan" inputmode="numeric" required value="' + esc(it.harga_sewa_bulan || '') + '"><span class="hint" data-rp></span></div>' +
        '<div class="f"><label>Periode Mulai *</label><input class="in" type="date" data-x="periode_mulai" required value="' + esc(it.periode_mulai || '') + '"></div>' +
        '<div class="f"><label>Periode Selesai *</label><input class="in" type="date" data-x="periode_selesai" required value="' + esc(it.periode_selesai || '') + '"><span class="hint" data-jw></span></div>' +
        '<div class="f"><label>Biaya Mobilisasi (IDR)</label><input class="in num" data-x="biaya_mobilisasi" inputmode="numeric" placeholder="0" value="' + esc(it.biaya_mobilisasi || '') + '"></div>' +
        '<div class="f"><label>Biaya Demobilisasi (IDR)</label><input class="in num" data-x="biaya_demobilisasi" inputmode="numeric" placeholder="0" value="' + esc(it.biaya_demobilisasi || '') + '"></div>' +
        '</div></div>';
    };
    const body = '<form id="f-kb" novalidate><div class="fg">' +
      '<div class="f"><label>Nomor Kontrak *</label><input class="in mono" name="nomor_kontrak" required value="' + esc(pref.nomor_kontrak || '') + '" placeholder="SPK/045/ALAT/XII/2026"><span class="hint" id="h-nk"></span></div>' +
      '<div class="f"><label>Nomor Adendum</label><input class="in mono" name="nomor_adendum" value="" placeholder="Kosongkan bila kontrak awal"></div>' +
      '<div class="f"><label>Tanggal Kontrak</label><input class="in" type="date" name="tanggal_kontrak" value="' + esc(pref.tanggal_kontrak || '') + '"></div>' +
      '<div class="f"><label>Tanggal Adendum</label><input class="in" type="date" name="tanggal_adendum" value=""></div>' +
      '<div class="f"><label>Vendor *</label><input class="in" name="vendor" required list="dl-vendor" value="' + esc(pref.vendor || '') + '"><datalist id="dl-vendor">' + [...new Set(S.boot.kontrak.map(a => a.vendor))].map(v => '<option value="' + esc(v) + '">').join('') + '</datalist></div>' +
      '<div class="f"><label>Lokasi Proyek * <span class="muted" style="font-weight:400">(ketik atau pilih)</span></label><input class="in" name="lokasi_proyek" required maxlength="80" list="dl-lokasi" autocomplete="off" placeholder="Pilih dari riwayat atau ketik lokasi baru" value="' + esc(pref.lokasi_proyek || '') + '">' +
        '<datalist id="dl-lokasi">' + lokH.map(l => '<option value="' + esc(l) + '">').join('') + '</datalist><span class="hint" id="h-lok"></span></div>' +
      '<div class="f"><label>Basis Prorata</label><select class="in" name="basis_prorata">' + opsi(['30 Hari', 'Hari Kalender Aktual'], pref.basis_prorata || S.boot.settings.BASIS_PRORATA_DEFAULT || '30 Hari') + '</select><span class="hint">⚠ Cek terhadap invoice periode parsial vendor.</span></div>' +
      '<div class="f"><label>Catatan</label><input class="in" name="catatan" value=""></div></div>' +
      '<div class="alat-sec"><div class="row" style="justify-content:space-between;align-items:center"><div><b>Daftar Alat</b><p class="sub" style="margin:2px 0 0">Satu kontrak boleh berisi beberapa alat dengan harga satuan berbeda. Mob/demob diisi per alat (sekali bayar).</p></div></div>' +
      '<div id="alat-list">' + itemHtml({ periode_mulai: '', periode_selesai: '' }) + '</div>' +
      '<button type="button" class="btn" id="btn-tambah-alat">' + ic('add', 's18') + 'Tambah Alat</button></div>' +
      '<div class="estim"><div><b style="font-size:13px;color:var(--text)">Perkiraan nilai kontrak (semua alat)</b><div class="sm muted" id="est-kb-ket">Isi kuantiti, harga, dan periode tiap alat.</div></div><b class="num" id="est-kb">-</b></div></form>';
    HE.modal({
      judul: pref.nomor_kontrak ? 'Tambah Alat · ' + pref.nomor_kontrak : 'Tambah Kontrak Sewa', lebar: 1, body,
      onOpen: el => {
        const f = el.querySelector('#f-kb'), list = el.querySelector('#alat-list');
        const items = () => [...list.querySelectorAll('.alat-item')];
        const nilaiItem = it => { const o = {}; it.querySelectorAll('[data-x]').forEach(i => { o[i.dataset.x] = i.value; }); return o; };
        const upd = (ev) => {
          const h = HE.formData(f);
          const ada = kontrakAda(h.nomor_kontrak);
          el.querySelector('#h-nk').innerHTML = ada.length ? '<span style="color:var(--pend)">Nomor ini sudah ada (' + ada.length + ' baris alat). Alat di bawah akan <b>ditambahkan</b> ke kontrak tersebut' + (h.nomor_adendum ? ' sebagai adendum' : '') + '.</span>' : '';
          const lv = (h.lokasi_proyek || '').replace(/\s+/g, ' ').trim(), cocokL = lokH.find(l => l.toLowerCase() === lv.toLowerCase());
          el.querySelector('#h-lok').innerHTML = !lv ? '' : cocokL ? (cocokL !== lv ? 'Akan memakai lokasi yang sudah ada: <b>' + esc(cocokL) + '</b>' : '✓ Lokasi dari riwayat') : '<span style="color:var(--pend)">Lokasi baru: akan ditambahkan ke Master Lokasi.</span>';
          let total = 0, lengkap = 0;
          const its = items();
          its.forEach((it, i) => {
            const fx = n => it.querySelector('[data-x="' + n + '"]');
            sinkronDurasi(n => fx(n).value, (n, v) => { fx(n).value = v; }, ev && it.contains(ev.target) ? ev.target : null, it.querySelector('[data-hdur]'), it.querySelector('[data-lbdur]'));
            it.querySelector('.no').textContent = (i + 1) + (its.length > 1 ? ' dari ' + its.length : '');
            it.querySelector('[data-hapus]').classList.toggle('hidden', its.length < 2);
            const d = nilaiItem(it);
            it.querySelector('[data-lbsat]').textContent = d.satuan.toLowerCase();
            it.querySelector('[data-x="jenis_lain"]').classList.toggle('hidden', d.jenis_alat !== '__lain');
            it.querySelector('[data-rp]').textContent = angkaBersih(d.harga_sewa_bulan) ? HE.rp(angkaBersih(d.harga_sewa_bulan)) : '';
            it.querySelector('[data-jw]').textContent = d.periode_mulai && d.periode_selesai ? (HE.dn(d.periode_selesai) - HE.dn(d.periode_mulai) + 1) + ' hari' : '';
            const hg = +angkaBersih(d.harga_sewa_bulan), q = +d.kuantiti;
            if (hg && q && d.periode_mulai && d.periode_selesai >= d.periode_mulai) {
              const v = HE.estimasi(kEst(d, h.basis_prorata), d.periode_mulai, d.periode_selesai, q, hg) + +angkaBersih(d.biaya_mobilisasi) + +angkaBersih(d.biaya_demobilisasi);
              it.querySelector('[data-est]').textContent = HE.rp(v); total += v; lengkap++;
            } else it.querySelector('[data-est]').textContent = '-';
          });
          el.querySelector('#est-kb').textContent = lengkap ? HE.rp(total) : '-';
          el.querySelector('#est-kb-ket').textContent = lengkap ? lengkap + ' dari ' + its.length + ' alat terhitung (basis ' + h.basis_prorata + ')' : 'Isi kuantiti, harga, dan periode tiap alat.';
        };
        f.addEventListener('input', upd); f.addEventListener('change', upd);
        f.nomor_kontrak.addEventListener('change', () => {
          // Lengkapi otomatis dari kontrak yang sudah ada (tanpa menimpa isian)
          const a = kontrakAda(f.nomor_kontrak.value)[0];
          if (!a) return;
          if (!f.vendor.value) f.vendor.value = a.vendor;
          if (!f.lokasi_proyek.value) f.lokasi_proyek.value = a.lokasi_proyek;
          if (!f.tanggal_kontrak.value && a.tanggal_kontrak) f.tanggal_kontrak.value = a.tanggal_kontrak;
          upd();
        });
        el.querySelector('#btn-tambah-alat').onclick = () => {
          const last = items().pop(), d = last ? nilaiItem(last) : {};
          list.insertAdjacentHTML('beforeend', itemHtml({ periode_mulai: d.periode_mulai, periode_selesai: d.periode_selesai, satuan: d.satuan, satuan_durasi: d.satuan_durasi, durasi_sewa: d.durasi_sewa }));
          upd();
          const baru = items().pop(); baru.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); baru.querySelector('[data-x="nama_alat"]').focus();
        };
        list.addEventListener('click', e => { const b = e.target.closest('[data-hapus]'); if (b && items().length > 1) { b.closest('.alat-item').remove(); upd(); } });
        upd();
      },
      tombol: [{ l: 'Batal', v: null }, { l: ic('check', 's18') + ' Simpan', cls: 'p', aksi: async el => {
        const f = el.querySelector('#f-kb');
        for (const n of ['nomor_kontrak', 'vendor', 'lokasi_proyek']) if (!f[n].value.trim()) { HE.toast('Lengkapi ' + n.replace(/_/g, ' ') + '.', true); f[n].focus(); return false; }
        const hdr = HE.formData(f);
        if (hdr.tanggal_adendum && !hdr.nomor_adendum.trim()) { HE.toast('Tanggal adendum diisi tetapi nomor adendum kosong.', true); return false; }
        const its = [...el.querySelectorAll('.alat-item')], out = [];
        for (let i = 0; i < its.length; i++) {
          const it = its[i], d = {};
          it.querySelectorAll('[data-x]').forEach(x => { d[x.dataset.x] = x.value; });
          const req = [...it.querySelectorAll('[required]')].find(x => !x.value.trim());
          if (req) { it.scrollIntoView({ block: 'nearest' }); req.focus(); HE.toast('Alat ke-' + (i + 1) + ': lengkapi kolom bertanda *.', true); return false; }
          if (d.periode_selesai < d.periode_mulai) { HE.toast('Alat ke-' + (i + 1) + ': tanggal selesai harus ≥ tanggal mulai.', true); return false; }
          if (d.satuan_durasi === 'Jam' && !(+d.durasi_sewa > 0)) { it.querySelector('[data-x=durasi_sewa]').focus(); HE.toast('Alat ke-' + (i + 1) + ': isi durasi sewa (jam).', true); return false; }
          if (d.jenis_alat === '__lain') {
            d.jenis_alat = d.jenis_lain.trim();
            if (!d.jenis_alat || /,/.test(d.jenis_alat)) { HE.toast('Alat ke-' + (i + 1) + ': ketik jenis alat baru (tanpa koma).', true); return false; }
          }
          delete d.jenis_lain;
          ['harga_sewa_bulan', 'biaya_mobilisasi', 'biaya_demobilisasi'].forEach(n => { d[n] = angkaBersih(d[n]) || (n === 'harga_sewa_bulan' ? '' : 0); });
          out.push(d);
        }
        const j = await HE.tulis('kontrak.save', { kontrak: hdr, items: out });
        return j.success ? true : false;
      } }]
    });
  }
  function imporKontrak() {
    let rows = null;
    HE.modal({
      judul: 'Impor Awal Kontrak dari Excel/CSV', lebar: 1,
      body: '<div class="note i">' + ic('info', 's18') + '<span>Baris pertama = judul kolom. Kolom dikenali otomatis: <b>Nomor Kontrak, Vendor, Nama Alat, Jenis Alat, Lokasi, Qty, Mulai, Selesai, Harga</b> (opsional: Adendum, Tanggal Kontrak, Tanggal Adendum, Satuan, Durasi, Satuan Durasi (Bulan/Jam — Jam: harga = per jam), Mobilisasi, Demobilisasi, Basis, Catatan). Tanggal boleh dd/mm/yyyy. Data yang sama (no. kontrak + alat + lokasi + tgl mulai) tidak digandakan.</span></div>' +
        '<div class="drop">' + ic('upload_file') + '<input type="file" id="f-imp" accept=".xlsx,.xls,.csv"></div><div id="imp-hasil"></div>',
      onOpen: el => {
        el.querySelector('#f-imp').onchange = async e => {
          const out = el.querySelector('#imp-hasil');
          out.innerHTML = '<p class="muted">Membaca berkas…</p>';
          try {
            rows = await HE.ekspor.bacaSheet(e.target.files[0]);
            const j = await HE.api('kontrak.import', { rows, dryRun: true });
            if (!j.success) throw new Error(j.message);
            out.innerHTML = '<div class="note ' + (j.galat.length ? 'w' : 'i') + '"><span><b>' + esc(j.message) + '</b>' + (j.lokasiBaru.length ? '<br>Lokasi baru akan dibuat: ' + esc(j.lokasiBaru.join(', ')) : '') +
              (j.galat.length ? '<br>' + j.galat.slice(0, 15).map(esc).join('<br>') + (j.galat.length > 15 ? '<br>…' : '') : '') + '</span></div>';
          } catch (er) { out.innerHTML = '<div class="note w">' + esc(er.message) + '</div>'; rows = null; }
        };
      },
      tombol: [{ l: 'Batal', v: null }, { l: 'Simpan Impor', cls: 'p', aksi: async () => {
        if (!rows) { HE.toast('Pilih berkas dan tunggu hasil pindai.', true); return false; }
        const j = await HE.tulis('kontrak.import', { rows, dryRun: false });
        return j.success;
      } }]
    });
  }

  // ============================================================
  // VALIDASI (Cost Control)
  // ============================================================
  V.validasi = () => {
    const idx = HE.idx();
    const pend = S.boot.keputusan.filter(d => d.status_validasi === 'Menunggu');
    const riw = S.boot.keputusan.filter(d => d.status_validasi !== 'Menunggu').sort((a, b) => String(b.waktu_validasi).localeCompare(a.waktu_validasi)).slice(0, 30);
    const potensi = (S.resumeCache[S.boot.periode] || {}).potensi || [];
    const kartu = d => {
      const k = idx[d.id_sistem] || {};
      const pot = potensi.find(p => p.id_keputusan === d.id_keputusan);
      const est = d.jenis === 'Lanjutkan' && k.periode_selesai ? HE.estimasi(k, HE.sd(HE.dn(k.periode_selesai) + 1), d.tanggal_selesai_baru, d.kuantiti_terdampak, d.harga_baru || k.harga_sewa_bulan) : 0;
      return '<article class="card" style="padding:16px"><div class="top row" style="justify-content:space-between;align-items:flex-start"><div><span class="b ' + (d.jenis === 'Lanjutkan' ? 'b-aktif' : 'b-kritis') + '"><i></i>' + esc(d.jenis) + ' Sewa</span>' +
        '<h3 style="margin:8px 0 2px">' + esc(k.nama_alat || d.id_sistem) + ' · ' + d.kuantiti_terdampak + ' dari ' + (k.kuantiti || '?') + ' ' + esc(HE.sat(k)) + '</h3><div class="mono muted">' + esc(k.nomor_kontrak || '') + ' · ' + esc(d.id_sistem) + '</div></div>' + (k.status_ews ? HE.badge(k.sisa_hari < 0 ? 'Lewat Tempo' : k.sisa_hari <= 1 ? 'Kritis' : 'Peringatan', k) : '') + '</div>' +
        '<div class="g4" style="gap:12px;margin-top:12px"><div><div class="muted sm">Lokasi</div>' + esc(k.lokasi_proyek || '-') + '</div><div><div class="muted sm">Periode saat ini</div><span class="num">' + HE.tgl(k.periode_mulai) + ' – ' + HE.tgl(k.periode_selesai) + '</span></div>' +
        '<div><div class="muted sm">' + (d.jenis === 'Lanjutkan' ? 'Selesai baru' : 'Off-hire') + '</div><b class="num">' + HE.tgl(d.tanggal_selesai_baru || d.tanggal_offhire) + '</b>' + (d.harga_baru ? '<div class="sm">Tarif baru ' + HE.rp(d.harga_baru) + '</div>' : '') + '</div>' +
        '<div><div class="muted sm">' + (d.jenis === 'Lanjutkan' ? 'Estimasi biaya perpanjangan' : 'Dampak biaya periode ini') + '</div><b class="num">' + (d.jenis === 'Lanjutkan' ? HE.rp(est) : pot ? HE.rp(pot.delta_realisasi + pot.delta_prognosa) : '-') + '</b></div></div>' +
        '<div class="note i" style="margin-top:12px"><span>Diajukan <b>' + esc(d.diajukan_oleh) + '</b> · ' + esc(d.waktu_ajuan) + (d.nomor_adendum ? ' · Adendum ' + esc(d.nomor_adendum) : '') + (d.catatan ? '<br>“' + esc(d.catatan) + '”' : '') +
        (d.lampiran_url ? '<br><a href="' + esc(d.lampiran_url) + '" target="_blank" rel="noopener">Lihat berita acara ' + ic('open_in_new', 's18') + '</a>' : '') + '</span></div>' +
        (d.kuantiti_terdampak < (k.kuantiti || 0) ? '<p class="sm muted" style="margin:8px 0 0">' + ic('info', 's18') + ' Sebagian unit → baris kontrak akan dipecah otomatis.</p>' : '') +
        '<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn d lg" data-v="tolak" data-id="' + esc(d.id_keputusan) + '">' + ic('cancel', 's18') + ' Tolak</button><button class="btn p lg" data-v="setuju" data-id="' + esc(d.id_keputusan) + '">' + ic('check', 's18') + ' Setujui</button></div></article>';
    };
    return {
      title: 'Validasi Keputusan H-5', sub: pend.length + ' ajuan menunggu validasi. Persetujuan langsung memperbarui data kontrak & tercatat di Audit Log.',
      html: (pend.length ? '<div style="display:flex;flex-direction:column;gap:16px">' + pend.map(kartu).join('') + '</div>' : '<div class="card empty">' + ic('fact_check') + 'Tidak ada ajuan yang menunggu validasi.</div>') +
        '<section class="card"><h2>Riwayat Validasi Terakhir</h2>' + (riw.length ? '<div class="tw" style="margin-top:12px"><table class="t"><tr><th>Ajuan</th><th>Alat</th><th>Keputusan</th><th>Hasil</th><th>Validator</th></tr>' +
        riw.map(d => { const k = idx[d.id_sistem] || {}; return '<tr><td class="mono">' + esc(d.id_keputusan) + '</td><td>' + esc(k.nama_alat || d.id_sistem) + '<div class="sm muted">' + esc(k.lokasi_proyek || '') + '</div></td><td>' + esc(d.jenis) + ' ' + d.kuantiti_terdampak + ' ' + esc(HE.sat(k)) + '</td><td><span class="b ' + (d.status_validasi === 'Disetujui' ? 'b-ok' : 'b-kritis') + '"><i></i>' + esc(d.status_validasi) + '</span>' + (d.alasan_penolakan ? '<div class="sm">' + esc(d.alasan_penolakan) + '</div>' : '') + '</td><td class="sm">' + esc(d.divalidasi_oleh) + '<br>' + esc(d.waktu_validasi) + '</td></tr>'; }).join('') + '</table></div>' : '<p class="muted">Belum ada.</p>') + '</section>',
      after() {
        document.querySelectorAll('[data-v]').forEach(b => b.onclick = async () => {
          const id = b.dataset.id;
          if (b.dataset.v === 'setuju') {
            if (!await HE.konfirmasi('Setujui ajuan?', 'Data kontrak akan diperbarui sekarang dan pengaju menerima notifikasi.', 'Setujui')) return;
            HE.sibuk(b, true);
            try { await HE.tulis('keputusan.validasi', { id_keputusan: id, setuju: true }); } catch (e) { HE.toast(e.message, true); } finally { if (b.isConnected) HE.sibuk(b, false); }
          } else {
            HE.modal({ judul: 'Tolak ajuan', body: '<div class="f"><label>Alasan penolakan (wajib, dikirim ke pengaju)</label><textarea class="in" rows="3" id="alasan" required></textarea></div>',
              tombol: [{ l: 'Batal', v: null }, { l: 'Tolak Ajuan', cls: 'dd', aksi: async el => {
                const a = el.querySelector('#alasan').value.trim();
                if (a.length < 3) { HE.toast('Isi alasan penolakan.', true); return false; }
                const j = await HE.tulis('keputusan.validasi', { id_keputusan: id, setuju: false, alasan: a });
                return j.success;
              } }] });
          }
        });
      }
    };
  };

  // ============================================================
  // TAGIHAN VENDOR (Output 1) + KONTROL KUMULATIF
  // ============================================================
  V.tagihan = () => {
    const tab = S.ui.tagTab = S.ui.tagTab || 'daftar';
    const T = Tabel({
      id: 'tagihan', sort: 'periode_tagih_selesai', dir: -1,
      data: () => S.boot.tagihan,
      filter: (t, f) => cocok(t, f.q, ['nomor_invoice', 'vendor', 'nomor_kontrak', 'lokasi_proyek']) && (!f.bb || t.bulan_buku === f.bb) && (!f.kat || t.kategori === f.kat),
      kolom: [
        { k: 'nomor_invoice', l: 'Invoice', v: t => '<span class="b1 mono">' + esc(t.nomor_invoice) + '</span><span class="sm muted">' + esc(t.vendor) + '</span>' },
        { k: 'nomor_kontrak', l: 'Kontrak & Lokasi', v: t => '<span class="mono">' + esc(t.nomor_kontrak) + '</span><div class="sm muted">' + esc(t.lokasi_proyek || '-') + '</div>' },
        { k: 'periode_tagih_selesai', l: 'Periode Tagih', v: t => '<span class="num">' + HE.tgl(t.periode_tagih_mulai) + ' – ' + HE.tgl(t.periode_tagih_selesai) + '</span>' },
        { k: 'bulan_buku', l: 'Bulan Buku', v: t => '<b>' + HE.per(t.bulan_buku) + '</b><div><span class="b ' + (t.kategori === 'Prognosa' ? 'b-peringatan' : 'b-aktif') + '"><i></i>' + esc(t.kategori) + '</span></div>' },
        { k: 'nilai_tagihan', l: 'Nilai', r: 1, v: t => '<b class="num">' + HE.rp(t.nilai_tagihan) + '</b>' },
        { l: 'Aksi', r: 1, v: t => '<div class="acts-c">' + (t.lampiran_url ? '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(t.lampiran_url) + '">' + ic('attach_file', 's18') + '</a>' : '') + (HE.isCC() ? '<button class="btn sm" data-t="ubah" data-id="' + esc(t.id_tagihan) + '">Ubah</button><button class="btn sm" data-t="hapus" data-id="' + esc(t.id_tagihan) + '">' + ic('delete', 's18') + '</button>' : '') + '</div>' }
      ],
      kaki: rows => '<tfoot><tr class="tot"><td colspan="4">Total (' + rows.length + ' invoice sesuai filter)</td><td class="r num">' + HE.rp(rows.reduce((a, t) => a + t.nilai_tagihan, 0)) + '</td><td></td></tr></tfoot>',
      kartu: t => '<article class="mc"><div class="top"><div><h3 class="mono">' + esc(t.nomor_invoice) + '</h3><div class="sm muted">' + esc(t.vendor) + ' · ' + esc(t.nomor_kontrak) + '</div></div><span class="b ' + (t.kategori === 'Prognosa' ? 'b-peringatan' : 'b-aktif') + '"><i></i>' + HE.per(t.bulan_buku) + '</span></div><div class="row" style="justify-content:space-between"><span class="sm num">' + HE.tgl(t.periode_tagih_mulai) + ' – ' + HE.tgl(t.periode_tagih_selesai) + '</span><b class="num">' + HE.rpS(t.nilai_tagihan) + '</b></div></article>',
      klik: e => { const b = e.target.closest('[data-t]'); if (!b) return; const t = S.boot.tagihan.find(x => x.id_tagihan === b.dataset.id); if (b.dataset.t === 'ubah') formTagihan(t); else hapusTagihan(t); }
    });
    const bbList = [...new Set(S.boot.tagihan.map(t => t.bulan_buku))].sort().reverse().map(p => ({ v: p, l: HE.per(p, 1) }));
    const kum = S.boot.kumulatif || [];
    const htmlKum = '<div class="note i" style="margin-bottom:16px">' + ic('info', 's18') + '<span>Akrual (dari kontrak) vs tagihan vendor yang dicatat, kumulatif sejak kontrak mulai. Selisih per bulan wajar (beda waktu); selisih yang <b>terus membesar 3 cut-off berturut-turut</b> ditandai untuk diperiksa. Output 1 (tagihan) dan Output 2 (resume) <b>tidak pernah dijumlahkan</b>.</span></div>' +
      '<div class="tw"><table class="t"><thead><tr><th>Kontrak</th><th>Lokasi</th>' + (kum[0] ? kum[0].titik.map(t => '<th class="r">Selisih s.d. ' + HE.per(t.periode) + '</th>').join('') : '') + '<th class="r">Akrual s.d. hari ini</th><th class="r">Tagihan</th><th class="r">Selisih Kumulatif</th><th>Tanda</th></tr></thead><tbody>' +
      kum.map(k => '<tr><td><span class="mono b1">' + esc(k.nomor_kontrak) + '</span><span class="sm muted">' + esc(k.vendor) + '</span></td><td class="sm">' + esc(k.lokasi) + '</td>' + k.titik.map(t => '<td class="r num sm">' + HE.rpS(t.selisih) + '</td>').join('') +
        '<td class="r num">' + HE.rp(k.akrual) + '</td><td class="r num">' + HE.rp(k.tagihan) + '</td><td class="r num"><b>' + HE.rp(k.selisih) + '</b></td><td>' + (k.periksa ? '<span class="b b-peringatan"><i></i>' + (k.tagihan ? 'Periksa' : 'Belum ditagih') + '</span>' : '<span class="b b-ok"><i></i>Wajar</span>') + '</td></tr>').join('') + '</tbody></table></div>';
    return {
      title: 'Tagihan Vendor', sub: 'Invoice dibukukan berdasarkan akhir periode tagih: ≤ tgl 25 → Bulan Berjalan; > tgl 25 → Prognosa (bulan berikutnya).',
      acts: tombolUnduh(),
      html: '<section class="card"><div class="tabs"><button data-tab="daftar" class="' + (tab === 'daftar' ? 'on' : '') + '">Daftar Tagihan</button><button data-tab="kum" class="' + (tab === 'kum' ? 'on' : '') + '">Kontrol Kumulatif</button></div>' +
        (tab === 'daftar' ? '<div class="tools"><div class="flt" style="grid-template-columns:2fr 1fr 1fr">' +
          '<div class="search">' + ic('search') + '<input class="in" data-f="q" placeholder="Cari invoice, vendor, kontrak…"></div>' +
          '<select class="in" data-f="bb">' + opsi(bbList, '', 'Semua Bulan Buku') + '</select><select class="in" data-f="kat">' + opsi(['Bulan Berjalan', 'Prognosa'], '', 'Semua Kategori') + '</select></div>' +
          (HE.isCC() ? '<button class="btn p" id="btn-tg">' + ic('add', 's18') + 'Catat Tagihan</button>' : '') + '</div>' + T.html() : htmlKum) + '</section>',
      after() {
        document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.ui.tagTab = b.dataset.tab; HE.render(); });
        if (tab === 'daftar') { T.bind(); pasangFilter(T); }
        const b = document.getElementById('btn-tg'); if (b) b.onclick = () => formTagihan(null);
        document.getElementById('btn-unduh').onclick = () => menuUnduh('Tagihan Vendor', () => HE.ekspor.tagihanExcel(T.rows(), kum), () => HE.ekspor.tagihanPdf(T.rows()));
      }
    };
  };
  function bulanBukuJS(sel) { if (!sel) return null; const [y, m, d] = sel.split('-').map(Number); const p = y + '-' + String(m).padStart(2, '0'); return d <= 25 ? { bb: p, kat: 'Bulan Berjalan' } : { bb: HE.geserPer(p, 1), kat: 'Prognosa' }; }
  function formTagihan(t, paksa) {
    const x = t || {};
    const nos = [...new Set(S.boot.kontrak.map(k => k.nomor_kontrak))].sort();
    HE.modal({
      judul: t ? 'Ubah Tagihan ' + t.nomor_invoice : 'Catat Tagihan Vendor', lebar: 1,
      body: '<form id="f-t" class="fg"><div class="f"><label>Nomor Invoice *</label><input class="in mono" name="nomor_invoice" required value="' + esc(x.nomor_invoice || '') + '"></div>' +
        '<div class="f"><label>Nomor Kontrak *</label><select class="in" name="nomor_kontrak" required>' + opsi(nos, x.nomor_kontrak, '— pilih —') + '</select></div>' +
        '<div class="f"><label>Vendor *</label><input class="in" name="vendor" required value="' + esc(x.vendor || '') + '"></div>' +
        '<div class="f"><label>Baris kontrak (opsional)</label><select class="in" name="id_sistem"><option value="">Seluruh kontrak</option></select></div>' +
        '<div class="f"><label>Periode Tagih Mulai *</label><input class="in" type="date" name="periode_tagih_mulai" required value="' + esc(x.periode_tagih_mulai || '') + '"></div>' +
        '<div class="f"><label>Periode Tagih Selesai *</label><input class="in" type="date" name="periode_tagih_selesai" required value="' + esc(x.periode_tagih_selesai || '') + '"><span class="hint" id="h-bb"></span></div>' +
        '<div class="f"><label>Nilai Tagihan (IDR) *</label><input class="in num" name="nilai_tagihan" inputmode="numeric" required value="' + esc(x.nilai_tagihan || '') + '"><span class="hint" id="h-nv"></span></div>' +
        '<div class="f"><label>Scan Invoice (opsional)</label><input type="file" id="f-inv" accept="application/pdf,image/*"></div>' +
        '<div class="f full"><label>Catatan</label><input class="in" name="catatan" value="' + esc(x.catatan || '') + '"></div></form>',
      onOpen: el => {
        const f = el.querySelector('#f-t'), selNo = f.nomor_kontrak, selId = f.id_sistem;
        const isiId = () => {
          const rows = S.boot.kontrak.filter(k => k.nomor_kontrak === selNo.value);
          selId.innerHTML = '<option value="">Seluruh kontrak</option>' + rows.map(k => '<option value="' + esc(k.id_sistem) + '"' + (k.id_sistem === x.id_sistem ? ' selected' : '') + '>' + esc(k.id_sistem + ' · ' + k.nama_alat + ' · ' + k.lokasi_proyek) + '</option>').join('');
          if (rows[0] && !f.vendor.value) f.vendor.value = rows[0].vendor;
        };
        selNo.onchange = isiId; isiId();
        const upd = () => { const d = HE.formData(f), bb = bulanBukuJS(d.periode_tagih_selesai); el.querySelector('#h-bb').innerHTML = bb ? 'Dibukukan ke <b>' + HE.per(bb.bb, 1) + '</b> (' + bb.kat + ')' : ''; el.querySelector('#h-nv').textContent = d.nilai_tagihan ? HE.rp(String(d.nilai_tagihan).replace(/\D/g, '')) : ''; };
        f.addEventListener('input', upd); upd();
      },
      tombol: [{ l: 'Batal', v: null }, { l: ic('check', 's18') + ' Simpan', cls: 'p', aksi: async el => {
        const f = el.querySelector('#f-t'); if (!f.reportValidity()) return false;
        const d = HE.formData(f); d.nilai_tagihan = String(d.nilai_tagihan).replace(/\D/g, '');
        if (t) d.id_tagihan = t.id_tagihan;
        d.lampiran_url = (await HE.unggah(el.querySelector('#f-inv'))) || x.lampiran_url || '';
        let j = await HE.tulis('tagihan.save', { tagihan: d }, { diam: true });
        if (!j.success && j.code === 'DUPLIKAT') {
          if (!await HE.konfirmasi('Kemungkinan duplikat', esc(j.message), 'Simpan tetap')) return false;
          j = await HE.tulis('tagihan.save', { tagihan: d, paksa: true }, { diam: true });
        }
        if (!j.success) { HE.toast(j.message, true); return false; }
        HE.toast(j.message); return true;
      } }]
    });
  }
  async function hapusTagihan(t) {
    if (!await HE.konfirmasi('Hapus tagihan?', 'Invoice <b>' + esc(t.nomor_invoice) + '</b> (' + HE.rp(t.nilai_tagihan) + ') akan diarsipkan.', 'Hapus', 'dd')) return;
    await HE.tulis('tagihan.archive', { id_tagihan: t.id_tagihan });
  }

  // ============================================================
  // RESUME BIAYA CUT-OFF 25 (Output 2)
  // ============================================================
  V.resume = () => {
    const res = HE.resume(S.periode);
    if (!res) return { title: 'Resume Biaya Cut-off 25', acts: HE.pilihPeriode(), html: '<section class="card"><div class="sk" style="height:24px;width:40%"></div><div class="sk" style="height:220px;margin-top:16px"></div></section>' };
    const f = S.ui.resF = S.ui.resF || { lok: '', jenis: '', q: '' };
    const rows = res.rows.filter(r => (!f.lok || r.lokasi_proyek === f.lok) && (!f.jenis || r.jenis_alat === f.jenis) && cocok(r, f.q, ['nomor_kontrak', 'nama_alat', 'id_sistem', 'vendor', 'jenis_alat']));
    const tot = rows.reduce((a, r) => ({ r: a.r + (+r.biaya_realisasi || 0), p: a.p + (+r.biaya_prognosa || 0) }), { r: 0, p: 0 });
    const byL = {};
    rows.forEach(r => { (byL[r.lokasi_proyek] = byL[r.lokasi_proyek] || []).push(r); });
    let body = '';
    Object.keys(byL).sort().forEach(l => {
      const g = byL[l], st = g.reduce((a, r) => ({ r: a.r + (+r.biaya_realisasi || 0), p: a.p + (+r.biaya_prognosa || 0) }), { r: 0, p: 0 });
      body += '<tr class="grp"><td colspan="7">' + ic('location_on', 's18') + ' ' + esc(l) + '</td></tr>' +
        g.sort((a, b) => String(a.nomor_kontrak).localeCompare(b.nomor_kontrak)).map(r => '<tr><td><span class="mono">' + esc(r.id_sistem) + '</span><div class="sm"><b>' + esc(r.vendor || '-') + '</b></div><div class="sm muted mono">' + esc(r.nomor_kontrak) + '</div></td><td>' + esc(r.nama_alat) +
          (r.jenis_baris === 'Penyesuaian' ? ' <span class="b b-menunggu">Penyesuaian ' + esc(r.periode_acuan) + '</span>' : '') + '<div class="sm muted">' + esc(r.jenis_alat) + '</div></td><td class="r num">' + r.kuantiti + ' <span class="sm muted">' + esc(r.satuan || '') + '</span>' + (+r.harga_sewa_bulan ? '<div class="sm muted">@ ' + HE.rpS(r.harga_sewa_bulan) + '/' + HE.perDur(r) + '</div>' : '') + '</td><td class="r num">' + r.hari_realisasi +
          '</td><td class="r num">' + HE.rp(r.biaya_realisasi) + (+r.mobdemob_realisasi ? '<div class="sm muted">termasuk mob/demob ' + HE.rpS(r.mobdemob_realisasi) + '</div>' : '') + '</td><td class="r num">' + r.hari_prognosa + '</td><td class="r num">' + HE.rp(r.biaya_prognosa) + (+r.mobdemob_prognosa ? '<div class="sm muted">termasuk mob/demob ' + HE.rpS(r.mobdemob_prognosa) + '</div>' : '') + '</td></tr>').join('') +
        '<tr class="sub"><td colspan="4">Subtotal ' + esc(l) + '</td><td class="r num">' + HE.rp(st.r) + '</td><td></td><td class="r num">' + HE.rp(st.p) + '</td></tr>';
    });
    const pot = res.potensi || [];
    const potT = pot.reduce((a, p) => a + p.delta_realisasi + p.delta_prognosa, 0);
    const kartu = (l, v, s, c) => '<article class="card kpi"><p class="lbl">' + l + '</p><p class="val num" style="font-size:24px;' + (c ? 'color:' + c : '') + '">' + v + '</p><div class="sm muted">' + s + '</div></article>';
    return {
      title: 'Resume Biaya Cut-off 25', sub: 'Realisasi ' + HE.tgl(res.rentang.mulai) + ' – ' + HE.tgl(res.rentang.akhir) + ' · Prognosa ' + HE.tgl(res.rentang.prognosa_mulai) + ' – ' + HE.tgl(res.rentang.prognosa_akhir),
      acts: HE.pilihPeriode() + tombolUnduh(),
      html: '<section class="g4">' + kartu('Realisasi', HE.rpS(tot.r), 'Pemakaian dalam periode cut-off') + kartu('Prognosa', HE.rpS(tot.p), '26 s.d. akhir ' + HE.per(S.periode)) +
        kartu('Realisasi + Prognosa', HE.rpS(tot.r + tot.p), 'Perkiraan biaya bulan ' + HE.per(S.periode, 1)) +
        '<article class="card kpi"><p class="lbl">Status Resume</p><p class="val" style="font-size:20px">' + (res.final ? '<span class="b b-ok" style="font-size:13px;padding:6px 12px"><i></i>FINAL · Terkunci</span>' : '<span class="b b-peringatan" style="font-size:13px;padding:6px 12px"><i></i>BERJALAN · Belum final</span>') + '</p><div class="sm muted">' + (res.final ? 'Snapshot ' + esc(res.waktu_snapshot) : 'Terbit otomatis ' + HE.tgl(res.rentang.akhir) + ' 07.00 WIB') + '</div></article></section>' +
        (pot.length ? '<div class="note p">' + ic('schedule', 's18') + '<span><b>Potensi (belum masuk angka di atas):</b> ' + pot.length + ' ajuan menunggu validasi akan mengubah biaya periode ini sebesar <b class="num">' + (potT >= 0 ? '+' : '') + HE.rp(potT) + '</b> bila disetujui. ' +
          pot.map(p => esc(p.jenis + ' ' + p.nama_alat + ' (' + p.lokasi_proyek + ')') + ': ' + HE.rpS(p.delta_realisasi + p.delta_prognosa)).join(' · ') + '</span></div>' : '') +
        '<section class="card"><div class="tools"><div class="flt" style="grid-template-columns:2fr 1fr 1fr"><div class="search">' + ic('search') + '<input class="in" id="rf-q" placeholder="Cari kontrak / alat…" value="' + esc(f.q) + '"></div>' +
        '<select class="in" id="rf-lok">' + opsi([...new Set(res.rows.map(r => r.lokasi_proyek))].sort(), f.lok, 'Semua Lokasi') + '</select><select class="in" id="rf-jenis">' + opsi([...new Set(res.rows.map(r => r.jenis_alat))].sort(), f.jenis, 'Semua Jenis') + '</select></div></div>' +
        (rows.length ? '<div class="tw"><table class="t"><thead><tr><th>ID / Vendor / Kontrak</th><th>Alat</th><th class="r">Volume & Harga Satuan</th><th class="r">Hari Real.</th><th class="r">Biaya Realisasi</th><th class="r">Hari Prog.</th><th class="r">Biaya Prognosa</th></tr></thead><tbody>' + body +
          '</tbody><tfoot><tr class="tot"><td colspan="4">TOTAL KESELURUHAN</td><td class="r num">' + HE.rp(tot.r) + '</td><td></td><td class="r num">' + HE.rp(tot.p) + '</td></tr></tfoot></table></div>' : '<div class="empty">' + ic('inbox') + 'Tidak ada biaya pada periode/filter ini.</div>') + '</section>' +
        '<div class="note i">' + ic('info', 's18') + '<span>Rumus: biaya = kuantiti × Σ tarif harian (harga ÷ 30, atau ÷ jumlah hari bulan kalender untuk basis aktual), dibulatkan per baris, ditambah biaya mobilisasi (pada tanggal mulai) dan demobilisasi (pada tanggal off-hire/selesai) bila jatuh di periode itu. Kontrak lewat tempo tanpa keputusan tetap dihitung. Koreksi data mundur setelah snapshot muncul sebagai baris <b>Penyesuaian</b> di resume bulan berikutnya.</span></div>',
      after() {
        const upd = () => { S.ui.resF = { q: document.getElementById('rf-q').value, lok: document.getElementById('rf-lok').value, jenis: document.getElementById('rf-jenis').value }; HE.render(); const q = document.getElementById('rf-q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); };
        let tm; document.getElementById('rf-q').oninput = () => { clearTimeout(tm); tm = setTimeout(upd, 250); };
        document.getElementById('rf-lok').onchange = upd; document.getElementById('rf-jenis').onchange = upd;
        document.getElementById('btn-unduh').onclick = () => unduhResume(rows);
      }
    };
  };
  function unduhResume(rows) {
    const res = HE.resume(S.periode);
    if (!res) return HE.toast('Data resume masih dimuat…');
    const r = rows || res.rows;
    menuUnduh('Resume Cut-off ' + HE.per(S.periode), () => HE.ekspor.resumeExcel(res, r), () => HE.ekspor.resumePdf(res, r));
  }

  // ============================================================
  // CRM & NOTIFIKASI (Cost Control) — gas-notifikasi-wa-crm
  // ============================================================
  V.crm = () => {
    const tab = S.ui.crmTab = S.ui.crmTab || 'kontak';
    const d = S.crm;
    if (!d) {
      HE.api('crm.list').then(j => { if (j.success) { S.crm = j.data; HE.render(); } else HE.toast(j.message, true); }).catch(e => HE.toast(e.message, true));
      return { title: 'CRM & Notifikasi', html: '<section class="card"><div class="sk" style="height:220px"></div></section>' };
    }
    const segs = [...new Set(d.kontak.map(k => k.segmen))].sort();
    const T = Tabel({
      id: 'crm', sort: 'nama',
      data: () => d.kontak,
      filter: (k, f) => cocok(k, f.q, ['nama', 'email', 'no_wa', 'tag', 'segmen']) && (!f.seg || k.segmen === f.seg),
      kolom: [
        { k: 'nama', l: 'Kontak', v: k => '<span class="b1">' + esc(k.nama) + '</span><span class="sm muted">' + esc(k.email || '-') + '</span>' },
        { k: 'segmen', l: 'Segmen / Sumber', v: k => '<span class="b b-n">' + esc(k.segmen) + '</span><div class="sm muted">' + esc(k.sumber) + '</div>' },
        { k: 'no_wa', l: 'WhatsApp', v: k => '<span class="mono">' + esc(k.no_wa || '-') + '</span><div>' + (k.status_wa ? '<span class="b ' + (k.status_wa === 'Terdaftar' ? 'b-ok' : 'b-kritis') + '"><i></i>' + esc(k.status_wa) + '</span>' : '') + (k.opt_out === 'YA' ? ' <span class="b b-akan"><i></i>Opt-out</span>' : '') + '</div>' },
        { k: 'tag', l: 'Tag', v: k => esc(k.tag || '') },
        { k: 'jumlah_pesan', l: 'Pesan', r: 1, v: k => '<span class="num">' + (k.jumlah_pesan || 0) + '</span><div class="sm muted">' + esc(k.terakhir_dihubungi || '') + '</div>' },
        { l: 'Aksi', r: 1, v: k => '<div class="acts-c"><button class="btn sm" data-c="int" data-id="' + esc(k.kontak_id) + '">' + ic('history', 's18') + '</button><button class="btn sm" data-c="ubah" data-id="' + esc(k.kontak_id) + '">Ubah</button></div>' }
      ],
      kartu: k => '<article class="mc"><div class="top"><div><h3>' + esc(k.nama) + '</h3><div class="sm muted">' + esc(k.segmen) + ' · ' + esc(k.no_wa || 'tanpa WA') + '</div></div><button class="btn sm" data-c="ubah" data-id="' + esc(k.kontak_id) + '">Ubah</button></div></article>',
      klik: e => { const b = e.target.closest('[data-c]'); if (!b) return; const k = d.kontak.find(x => x.kontak_id === b.dataset.id); if (b.dataset.c === 'ubah') formKontak(k); else interaksi(k); }
    });
    let html = '';
    if (tab === 'kontak') html = '<div class="tools"><div class="flt" style="grid-template-columns:2fr 1fr"><div class="search">' + ic('search') + '<input class="in" data-f="q" placeholder="Cari nama, email, WA, tag…"></div><select class="in" data-f="seg">' + opsi(segs, '', 'Semua Segmen') + '</select></div>' +
      '<div class="row"><button class="btn" id="c-sync">' + ic('sync', 's18') + 'Sinkron</button><button class="btn" id="c-val">' + ic('verified_user', 's18') + 'Cek nomor WA</button><button class="btn p" id="c-add">' + ic('person_add', 's18') + 'Kontak</button></div></div>' + T.html();
    if (tab === 'blast') html = '<div class="g12"><form class="c5" id="f-bl" style="display:flex;flex-direction:column;gap:12px"><h2>Kirim Blast WhatsApp</h2>' +
      '<div class="f"><label>Judul</label><input class="in" name="judul" required placeholder="Info jadwal demobilisasi"></div>' +
      '<div class="f"><label>Segmen sasaran</label><select class="in" name="segmen" multiple size="4">' + opsi(segs, '') + '</select><span class="hint">Kosongkan = semua segmen. Ctrl/⌘ untuk pilih banyak.</span></div>' +
      '<div class="f"><label>Tag (opsional)</label><input class="in" name="tag"></div>' +
      '<div class="f"><label>Pesan</label><textarea class="in" name="pesan" rows="5" required>Yth. {nama},\n</textarea><span class="hint">Variabel: {nama}, {perusahaan}. Opt-out & nomor tidak terdaftar otomatis dilewati.</span></div>' +
      '<button class="btn p lg" type="submit">' + ic('campaign', 's18') + ' Masukkan ke antrean</button></form>' +
      '<div class="c7"><h2>Riwayat Blast</h2><div class="tw" style="margin-top:12px"><table class="t"><tr><th>Blast</th><th class="r">Progres</th><th>Status</th><th></th></tr>' +
      (d.blast.length ? d.blast.map(b => '<tr><td><b>' + esc(b.judul) + '</b><div class="sm muted">' + esc(b.blast_id) + ' · ' + esc(b.tanggal) + '</div></td><td class="r num">' + b.terkirim + '/' + b.total + (b.gagal ? ' <span class="sm" style="color:var(--err)">(' + b.gagal + ' gagal)</span>' : '') + '</td><td><span class="b ' + (b.status === 'Selesai' ? 'b-ok' : b.status === 'Berjalan' ? 'b-menunggu' : 'b-akan') + '"><i></i>' + esc(b.status) + '</span></td><td>' + (b.status === 'Berjalan' ? '<button class="btn sm" data-stop="' + esc(b.blast_id) + '">Hentikan</button>' : '') + '</td></tr>').join('') : '<tr><td colspan="4" class="muted">Belum ada blast.</td></tr>') + '</table></div></div></div>';
    if (tab === 'antrean') html = '<div id="notif-st"><div class="sk" style="height:160px"></div></div>';
    return {
      title: 'CRM & Notifikasi', sub: 'Kontak internal & vendor, blast WhatsApp ber-batch (Fonnte), dan status antrean email/WA.',
      html: '<section class="card"><div class="tabs">' + [['kontak', 'Kontak (' + d.kontak.length + ')'], ['blast', 'Blast WA'], ['antrean', 'Antrean & Kuota']].map(t => '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>' + html + '</section>',
      after() {
        document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.ui.crmTab = b.dataset.tab; HE.render(); });
        const muat = async () => { const j = await HE.api('crm.list'); if (j.success) { S.crm = j.data; HE.render(); } };
        const aksi = async (btn, act, data) => { HE.sibuk(btn, true); try { const j = await HE.api(act, data || {}); HE.toast(j.message, !j.success); if (j.success) await muat(); } catch (e) { HE.toast(e.message, true); } finally { if (btn.isConnected) HE.sibuk(btn, false); } };
        if (tab === 'kontak') {
          T.bind(); pasangFilter(T);
          document.getElementById('c-sync').onclick = e => aksi(e.currentTarget, 'crm.sync');
          document.getElementById('c-val').onclick = e => aksi(e.currentTarget, 'crm.validasiWa');
          document.getElementById('c-add').onclick = () => formKontak(null);
        }
        if (tab === 'blast') {
          const f = document.getElementById('f-bl');
          f.onsubmit = async e => {
            e.preventDefault();
            const x = HE.formData(f); x.segmen = [...f.segmen.selectedOptions].map(o => o.value);
            if (!await HE.konfirmasi('Kirim blast?', 'Pesan akan dikirim bertahap per batch dengan jeda acak untuk menghindari pemblokiran nomor.', 'Kirim')) return;
            aksi(f.querySelector('[type=submit]'), 'crm.blast', x);
          };
          document.querySelectorAll('[data-stop]').forEach(b => b.onclick = () => aksi(b, 'crm.blastStop', { blast_id: b.dataset.stop }));
        }
        if (tab === 'antrean') HE.api('notif.status').then(j => {
          const el = document.getElementById('notif-st'); if (!el || !j.success) return;
          const x = j.data;
          el.innerHTML = '<div class="g4" style="margin-bottom:16px">' +
            '<div class="card"><div class="muted sm">Email terkirim hari ini</div><b class="num" style="font-size:22px">' + x.email_terpakai + ' / ' + x.email_batas + '</b><div class="sm muted">Sisa kuota Google: ' + (x.email_sisa_google ?? '-') + '</div></div>' +
            '<div class="card"><div class="muted sm">Antrean</div><b class="num" style="font-size:22px">' + (x.antrean.Antri || 0) + '</b><div class="sm muted">' + (x.antrean.Terkirim || 0) + ' terkirim · ' + (x.antrean.Gagal || 0) + ' gagal</div></div>' +
            '<div class="card"><div class="muted sm">Kanal</div><div>Email ' + (x.email_aktif ? '<span class="b b-ok">Aktif</span>' : '<span class="b b-akan">Mati</span>') + '</div><div style="margin-top:4px">WhatsApp ' + (x.wa_aktif ? '<span class="b b-ok">Aktif</span>' : '<span class="b b-akan">Mati</span>') + '</div></div>' +
            '<div class="card"><div class="muted sm">Prioritas kuota</div><div class="sm">OTP & eskalasi &gt; ringkasan &gt; notifikasi lain. Yang tertunda tetap terlihat di aplikasi.</div></div></div>' +
            '<div class="tw"><table class="t"><tr><th>Waktu</th><th>Kanal</th><th>Tujuan</th><th>Kejadian</th><th>Status</th></tr>' + x.terakhir.map(r => '<tr><td class="sm">' + esc(r.dibuat_pada) + '</td><td>' + esc(r.kanal) + '</td><td class="sm mono">' + esc(r.tujuan) + '</td><td class="sm">' + esc(r.event) + '</td><td><span class="b ' + (r.status === 'Terkirim' ? 'b-ok' : r.status === 'Antri' ? 'b-menunggu' : 'b-kritis') + '"><i></i>' + esc(r.status) + '</span>' + (r.respon ? '<div class="sm muted">' + esc(r.respon) + '</div>' : '') + '</td></tr>').join('') + '</table></div>';
        }).catch(e => HE.toast(e.message, true));
      }
    };
  };
  function formKontak(k) {
    const x = k || { segmen: 'Vendor' };
    HE.modal({ judul: k ? 'Ubah Kontak' : 'Tambah Kontak',
      body: '<form id="f-c" class="fg"><div class="f"><label>Nama *</label><input class="in" name="nama" required value="' + esc(x.nama || '') + '"></div><div class="f"><label>Segmen</label><input class="in" name="segmen" value="' + esc(x.segmen || '') + '" list="dl-seg"><datalist id="dl-seg"><option value="Vendor"><option value="Cost Control"><option value="Admin Proyek"><option value="Pimpinan"></datalist></div>' +
        '<div class="f"><label>No. WhatsApp</label><input class="in mono" name="no_wa" inputmode="tel" placeholder="0812xxxxxxxx" value="' + esc(x.no_wa || '') + '"></div><div class="f"><label>Email</label><input class="in" type="email" name="email" value="' + esc(x.email || '') + '"></div>' +
        '<div class="f"><label>Tag (pisah koma)</label><input class="in" name="tag" value="' + esc(x.tag || '') + '"></div><div class="f"><label>&nbsp;</label><label class="row"><input type="checkbox" name="opt_out" ' + (x.opt_out === 'YA' ? 'checked' : '') + '> Opt-out (tidak menerima blast)</label></div>' +
        '<div class="f full"><label>Catatan</label><input class="in" name="catatan" value="' + esc(x.catatan || '') + '"></div></form>',
      tombol: [{ l: 'Batal', v: null }, { l: 'Simpan', cls: 'p', aksi: async el => {
        const f = el.querySelector('#f-c'); if (!f.reportValidity()) return false;
        const d = HE.formData(f); if (k) d.kontak_id = k.kontak_id;
        const j = await HE.api('crm.save', { kontak: d });
        HE.toast(j.message, !j.success);
        if (j.success) { const l = await HE.api('crm.list'); if (l.success) { S.crm = l.data; HE.render(); } }
        return j.success;
      } }] });
  }
  function interaksi(k) {
    const list = S.crm.interaksi.filter(i => i.kontak_id === k.kontak_id);
    HE.modal({ judul: 'Interaksi · ' + k.nama, lebar: 1,
      body: '<form id="f-i" class="fg"><div class="f"><label>Kanal</label><select class="in" name="kanal">' + opsi(['Telepon', 'WA', 'Email', 'Kunjungan', 'Rapat']) + '</select></div><div class="f"><label>Arah</label><select class="in" name="arah">' + opsi(['Keluar', 'Masuk']) + '</select></div>' +
        '<div class="f full"><label>Ringkasan</label><textarea class="in" name="ringkasan" rows="2" required></textarea></div></form>' +
        '<div class="tw"><table class="t"><tr><th>Tanggal</th><th>Kanal</th><th>Ringkasan</th><th>Oleh</th></tr>' + (list.length ? list.map(i => '<tr><td class="sm">' + esc(i.tanggal) + '</td><td>' + esc(i.kanal) + ' ' + esc(i.arah) + '</td><td>' + esc(i.ringkasan) + '</td><td class="sm">' + esc(i.oleh) + '</td></tr>').join('') : '<tr><td colspan="4" class="muted">Belum ada interaksi.</td></tr>') + '</table></div>',
      tombol: [{ l: 'Tutup', v: null }, { l: 'Catat Interaksi', cls: 'p', aksi: async el => {
        const f = el.querySelector('#f-i'); if (!f.reportValidity()) return false;
        const d = HE.formData(f); d.kontak_id = k.kontak_id;
        const j = await HE.api('crm.interaksi', d); HE.toast(j.message, !j.success);
        if (j.success) { const l = await HE.api('crm.list'); if (l.success) S.crm = l.data; }
        return j.success;
      } }] });
  }

  // ============================================================
  // PANDUAN / FAQ (PRD 5.8) — isi sesuai peran
  // ============================================================
  V.panduan = () => {
    const P = HE.peran();
    const mod = [
      { t: '1. Membaca dashboard & arti warna status', r: 'all', i: ['<b>Aktif</b> (biru): sisa > 5 hari.', '<b>Peringatan</b> (kuning): sisa 2–5 hari, belum ada keputusan disetujui.', '<b>Kritis</b> (merah): sisa 0–1 hari.', '<b>Lewat Tempo</b> (merah tua): melewati tanggal selesai tanpa keputusan — biaya tetap dihitung.', '<b>Menunggu Validasi</b> (ungu): ajuan menunggu Cost Control.', '<b>Akan Dihentikan / Dihentikan</b> (abu-abu): off-hire disetujui.', '<b>Diperpanjang</b> (biru muda): baris lama ditutup, dilanjutkan baris baru.', 'Status dihitung ulang tiap hari pukul 06.00 WIB dan setiap Anda membuka aplikasi.'] },
      { t: '2. Input kontrak', r: 'Cost Control', i: ['Menu <b>Kontrak → Tambah Kontrak</b>. Satu baris = satu jenis alat + lokasi + periode.', 'Jangka waktu dihitung otomatis dari tanggal.', 'Data lama: <b>Impor Excel/CSV</b> → sistem memindai dulu (dry-run) sebelum menyimpan; impor ulang tidak menggandakan data.', 'Hapus = arsip (soft delete), tercatat di Audit Log.'] },
      { t: '3. Mengajukan Lanjutkan / Hentikan', r: 'ajukan', i: ['Buka <b>Antrean H-5</b> → tekan <b>Lanjutkan</b> atau <b>Hentikan</b>.', 'Lanjutkan: isi tanggal selesai baru, jumlah unit, tarif (bila berubah). Estimasi biaya muncul otomatis.', 'Hentikan: isi tanggal off-hire (hari terakhir dikenai biaya), jumlah unit, lampirkan foto/PDF berita acara.', 'Sebagian unit? Pilih jumlahnya — sistem memecah baris kontrak otomatis.', 'Status berubah ke <b>Menunggu Validasi</b> dan Cost Control menerima email.'] },
      { t: '4. Validasi ajuan', r: 'Cost Control', i: ['Menu <b>Validasi</b> menampilkan ajuan beserta estimasi dampak biaya.', '<b>Setujui</b> → data kontrak diperbarui otomatis, pengaju menerima email.', '<b>Tolak</b> → alasan wajib; status kembali Peringatan/Kritis, pengaju bisa mengajukan ulang.', 'H-1 pukul 06.00 sistem mengirim eskalasi ke Cost Control & Pimpinan bila belum ada keputusan tervalidasi.'] },
      { t: '5. Input tagihan vendor & aturan bulan buku', r: 'Cost Control', i: ['Menu <b>Tagihan Vendor → Catat Tagihan</b>.', 'Akhir periode tagih ≤ tgl 25 → <b>Bulan Berjalan</b>; > tgl 25 → <b>Prognosa</b> (bulan berikutnya). Contoh: tagihan 27 Nov–26 Des dibukukan ke Januari.', 'Nomor invoice ganda akan diperingatkan.', 'Tab <b>Kontrol Kumulatif</b> membandingkan akrual vs tagihan per kontrak.'] },
      { t: '6. Membaca Resume Realisasi/Prognosa & mengunduh', r: 'all', i: ['Pilih periode cut-off di kanan atas.', '<b>Realisasi</b> = 26 bulan lalu s.d. 25 bulan ini. <b>Prognosa</b> = 26 s.d. akhir bulan.', 'Sebelum tgl 25 angka bertanda <b>BERJALAN · belum final</b>. Tgl 25 pukul 07.00 resume dikunci & PDF dikirim email.', 'Tombol <b>Unduh Laporan</b> → Excel atau PDF (A4 landscape, subtotal per lokasi & per kontrak).'] }
    ].filter(m => m.r === 'all' || m.r === P || (m.r === 'ajukan' && HE.bisaAjukan()));
    const faq = [
      ['Bagaimana hitung mundur H-5?', 'Sisa hari = tanggal selesai − hari ini (hari kalender, WIB). H-5 berarti sisa 5 hari; H-0 adalah hari terakhir masa sewa.'],
      ['Mengapa periode cut-off 26–25?', 'Agar Cost Control mendapat angka biaya tanggal 25, sebelum tutup buku akhir bulan. Hari 26–akhir bulan ditampilkan sebagai Prognosa.'],
      ['Apa beda akrual (Resume) dan Tagihan Vendor?', 'Akrual dihitung dari pemakaian alat berdasarkan kontrak. Tagihan adalah invoice yang benar-benar diterima dari vendor. Keduanya laporan terpisah dan tidak pernah dijumlahkan.'],
      ['Mengapa angka per bulan keduanya bisa berbeda?', 'Vendor sering menagih dengan periode berbeda (mis. 5 Nov–4 Des) atau terlambat. Yang dipantau adalah selisih kumulatif — bila terus membesar, perlu diperiksa.'],
      ['Basis 30 hari vs hari kalender?', 'Basis 30 hari: tarif harian = harga ÷ 30 (bulan 31 hari jadi sedikit lebih mahal, Februari lebih murah). Basis aktual: harga ÷ jumlah hari bulan itu. Sesuaikan dengan cara vendor menagih.'],
      ['Saya tidak menerima kode OTP?', 'Periksa folder Spam/Promosi. Maksimal 3 permintaan kode per 15 menit. Pastikan email Anda didaftarkan Cost Control.'],
      ['Apakah aplikasi bisa dipasang di HP?', 'Ya. Buka Pengaturan → Pasang Aplikasi, atau menu browser → Tambahkan ke layar utama.']
    ];
    return {
      title: 'Panduan & FAQ', sub: 'Tutorial sesuai peran Anda (' + esc(P) + ').',
      acts: '<button class="glass" id="btn-tur">' + ic('help', 's18') + 'Ulangi tur singkat</button>',
      html: '<section class="card"><h2 style="margin-bottom:12px">Modul Tutorial</h2>' + mod.map((m, i) => '<details class="acc"' + (i === 0 ? ' open' : '') + '><summary>' + esc(m.t) + ic('expand_more') + '</summary><ol>' + m.i.map(x => '<li>' + x + '</li>').join('') + '</ol></details>').join('') + '</section>' +
        '<section class="card"><h2 style="margin-bottom:12px">FAQ</h2>' + faq.map(f => '<details class="acc"><summary>' + esc(f[0]) + ic('expand_more') + '</summary><p style="margin:0 0 14px">' + esc(f[1]) + '</p></details>').join('') + '</section>',
      after() { document.getElementById('btn-tur').onclick = () => { localStorage.removeItem('heews_tour'); HE.go('dashboard'); setTimeout(HE.tur, 400); }; }
    };
  };

  // ============================================================
  // PENGATURAN (profil semua peran; pengguna/lokasi/sistem/audit untuk Cost Control)
  // ============================================================
  V.pengaturan = () => {
    const tabs = [['profil', 'Profil & Perangkat']].concat(HE.isCC() ? [['pengguna', 'Pengguna'], ['lokasi', 'Lokasi'], ['sistem', 'Sistem & Notifikasi'], ['audit', 'Audit Log']] : []);
    let tab = S.ui.setTab || 'profil';
    if (!tabs.some(t => t[0] === tab)) tab = 'profil';
    const u = S.boot.user, st = S.boot.settings;
    let html = '';
    if (tab === 'profil') html = '<div class="g12"><form id="f-pr" class="c6" style="display:flex;flex-direction:column;gap:12px"><div class="row"><div class="av" style="width:56px;height:56px;background:var(--primary);color:#fff;font-size:18px">' + esc(HE.inisial(u.nama)) + '</div><div><h2>' + esc(u.nama) + '</h2><div class="mono muted">' + esc(u.email) + '</div></div></div>' +
      '<div class="f"><label>Nama Lengkap</label><input class="in" name="nama" value="' + esc(u.nama) + '"></div><div class="f"><label>No. WhatsApp (untuk notifikasi WA)</label><input class="in mono" name="no_wa" inputmode="tel" placeholder="0812xxxxxxxx" value="' + esc(u.no_wa || '') + '"></div>' +
      '<div class="fg"><div class="f"><label>Peran</label><input class="in" readonly value="' + esc(u.peran) + '"></div><div class="f"><label>Cakupan Lokasi</label><input class="in" readonly value="' + esc(HE.isADM() ? u.lokasi.join(', ') : 'Semua Lokasi') + '"></div></div>' +
      '<div class="row" style="justify-content:flex-end"><button class="btn p" type="submit">Simpan Profil</button></div></form>' +
      '<div class="c6" style="display:flex;flex-direction:column;gap:12px"><div class="note i">' + ic('verified_user', 's18') + '<span><b>Sesi login OTP aktif</b><br>Berlaku ' + st.MASA_SESI_HARI + ' hari per perangkat. Data tersinkron: ' + new Date(S.lastSync || Date.now()).toLocaleString('id-ID') + '.</span></div>' +
      '<button class="btn lg ' + (HE.terpasang() ? 'hidden' : '') + '" data-install id="btn-pasang">' + ic('install_mobile', 's18') + ' Pasang Aplikasi di HP / Desktop</button>' +
      '<button class="btn lg" id="btn-sync">' + ic('refresh', 's18') + ' Sinkron sekarang</button>' +
      '<button class="btn lg" id="btn-rev">' + ic('lock', 's18') + ' Keluar dari perangkat lain</button>' +
      '<button class="btn d lg" id="btn-out">' + ic('logout', 's18') + ' Keluar</button></div></div>';
    if (tab === 'pengguna') html = '<div class="row" style="justify-content:space-between;margin-bottom:12px"><p class="muted sm" style="margin:0">Menonaktifkan pengguna langsung membatalkan seluruh sesi OTP-nya.</p><button class="btn p" id="btn-u">' + ic('person_add', 's18') + 'Tambah Pengguna</button></div>' +
      '<div class="tw"><table class="t"><thead><tr><th>Nama & Email</th><th>Peran</th><th>Lokasi</th><th>WA</th><th>Status</th><th class="r">Aksi</th></tr></thead><tbody>' +
      (S.boot.pengguna || []).map(p => '<tr><td><span class="b1">' + esc(p.nama) + '</span><span class="mono muted">' + esc(p.email) + '</span></td><td><span class="b ' + (p.peran === 'Cost Control' ? 'b-aktif' : p.peran === 'Admin Proyek' ? 'b-peringatan' : 'b-menunggu') + '">' + esc(p.peran) + '</span></td><td class="sm">' + esc(p.lokasi || 'Semua Lokasi') + '</td><td class="mono sm">' + esc(p.no_wa || '-') + '</td>' +
        '<td><span class="b ' + (p.aktif ? 'b-ok' : 'b-akan') + '"><i></i>' + (p.aktif ? 'Aktif' : 'Nonaktif') + '</span></td><td class="r"><button class="btn sm" data-u="' + esc(p.email) + '">Ubah</button></td></tr>').join('') + '</tbody></table></div>';
    if (tab === 'lokasi') html = '<div class="g12"><div class="c7"><div class="tw"><table class="t"><tr><th>Kode</th><th>Nama Lokasi</th><th>Status</th><th></th></tr>' + S.boot.lokasi.map(l => '<tr><td class="mono">' + esc(l.kode) + '</td><td>' + esc(l.nama) + '</td><td><span class="b ' + (l.aktif ? 'b-ok' : 'b-akan') + '"><i></i>' + (l.aktif ? 'Aktif' : 'Nonaktif') + '</span></td><td class="r"><button class="btn sm" data-l="' + esc(l.nama) + '">' + (l.aktif ? 'Nonaktifkan' : 'Aktifkan') + '</button></td></tr>').join('') + '</table></div></div>' +
      '<form class="c5" id="f-l" style="display:flex;flex-direction:column;gap:12px"><h2>Tambah Lokasi</h2><div class="f"><label>Nama lokasi proyek</label><input class="in" name="nama" required></div><div class="f"><label>Kode (opsional)</label><input class="in mono" name="kode"></div><button class="btn p" type="submit">' + ic('add', 's18') + ' Tambah</button></form></div>';
    if (tab === 'sistem') {
      html = '<form id="f-s" style="display:flex;flex-direction:column;gap:16px"><div class="fg">' +
        '<div class="f"><label>Nama perusahaan (kop laporan)</label><input class="in" name="NAMA_PERUSAHAAN" value="' + esc(st.NAMA_PERUSAHAAN) + '"></div>' +
        '<div class="f"><label>URL aplikasi (GitHub Pages, untuk tautan email)</label><input class="in" name="APP_URL" value="' + esc(st.APP_URL || location.href.split('#')[0]) + '"></div>' +
        '<div class="f full"><label>Daftar jenis alat (pisah koma)</label><input class="in" name="JENIS_ALAT" value="' + esc(st.JENIS_ALAT) + '"></div>' +
        '<div class="f"><label>Basis prorata bawaan</label><select class="in" name="BASIS_PRORATA_DEFAULT">' + opsi(['30 Hari', 'Hari Kalender Aktual'], st.BASIS_PRORATA_DEFAULT) + '</select></div>' +
        '<div class="f"><label>Jam trigger harian EWS (WIB)</label><select class="in" name="JAM_TRIGGER_HARIAN">' + opsi([5, 6, 7, 8].map(h => ({ v: String(h), l: String(h).padStart(2, '0') + ':00 WIB' })), st.JAM_TRIGGER_HARIAN) + '</select></div>' +
        '<div class="f"><label>Masa berlaku sesi (hari)</label><select class="in" name="MASA_SESI_HARI">' + opsi(['1', '3', '7', '14'], String(st.MASA_SESI_HARI)) + '</select></div>' +
        '<div class="f"><label>Batas email per hari</label><input class="in num" type="number" min="10" max="1500" name="BATAS_KUOTA_EMAIL" value="' + esc(st.BATAS_KUOTA_EMAIL) + '"><span class="hint">Gmail biasa ±100 penerima/hari.</span></div>' +
        '<div class="f"><label>Notifikasi Email</label><select class="in" name="NOTIF_EMAIL_AKTIF">' + opsi(['YA', 'TIDAK'], st.NOTIF_EMAIL_AKTIF) + '</select></div>' +
        '<div class="f"><label>Notifikasi WhatsApp (Fonnte)</label><select class="in" name="NOTIF_WA_AKTIF">' + opsi(['YA', 'TIDAK'], st.NOTIF_WA_AKTIF) + '</select></div>' +
        '<div class="f"><label>WA per putaran (5 menit)</label><input class="in num" type="number" min="1" max="50" name="WA_UKURAN_BATCH" value="' + esc(st.WA_UKURAN_BATCH) + '"></div>' +
        '<div class="f"><label>Jeda antar pesan WA (detik)</label><input class="in num" type="number" min="2" max="15" name="WA_JEDA_DETIK" value="' + esc(st.WA_JEDA_DETIK) + '"></div></div>' +
        '<div class="row" style="justify-content:flex-end"><button class="btn p" type="submit">Simpan Pengaturan</button></div></form>' +
        '<hr style="border:0;border-top:1px solid var(--line);margin:20px 0"><div class="g12"><div class="c6"><h2>Token Fonnte (WhatsApp)</h2><p class="sub">Disimpan di Script Properties server, tidak pernah dikirim balik ke browser.</p><div id="tok-st" class="sm muted" style="margin:8px 0">Memuat…</div>' +
        '<div class="row"><input class="in mono" id="in-tok" type="password" autocomplete="off" placeholder="Tempel token baru" style="flex:1;min-width:180px"><button class="btn p" id="btn-tok">Simpan</button></div>' +
        '<div class="row" style="margin-top:8px"><input class="in mono" id="in-tes" placeholder="No. WA tes" style="flex:1;min-width:160px" value="' + esc(u.no_wa || '') + '"><button class="btn" id="btn-tes">' + ic('chat', 's18') + ' Kirim tes</button></div></div>' +
        '<div class="c6"><h2>Matriks Notifikasi</h2><p class="sub">Kanal per kejadian.</p><div id="mtx" class="sm muted" style="margin-top:8px">Memuat…</div></div></div>';
    }
    if (tab === 'audit') html = '<div class="tools"><div class="search" style="flex:1">' + ic('search') + '<input class="in" id="au-q" placeholder="Cari email, aksi, ID…"></div></div><div id="au-list"><div class="sk" style="height:200px"></div></div>';
    return {
      title: 'Profil & Pengaturan', sub: HE.isCC() ? 'Profil akun, pengguna & hak akses, master lokasi, jadwal EWS, dan kuota notifikasi.' : 'Profil akun dan perangkat.',
      html: '<section class="card"><div class="tabs">' + tabs.map(t => '<button data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div>' + html + '</section>',
      after() {
        document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.ui.setTab = b.dataset.tab; HE.render(); });
        if (tab === 'profil') {
          document.getElementById('f-pr').onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('[type=submit]'); HE.sibuk(b, true); try { await HE.tulis('profil.save', HE.formData(e.target)); } finally { if (b.isConnected) HE.sibuk(b, false); } };
          document.getElementById('btn-pasang').onclick = HE.pasang;
          document.getElementById('btn-sync').onclick = () => HE.sinkron(true);
          document.getElementById('btn-out').onclick = async () => { if (await HE.konfirmasi('Keluar?', 'Anda perlu kode OTP lagi untuk masuk.', 'Keluar', 'dd')) HE.keluar(); };
          document.getElementById('btn-rev').onclick = async e => {
            if (!await HE.konfirmasi('Keluar dari perangkat lain?', 'Semua sesi lain akan dicabut. Perangkat ini tetap masuk.', 'Cabut sesi lain')) return;
            const j = await HE.api('auth.revokeOthers'); if (j.success) { S.token = j.token; localStorage.setItem('heews_tok', j.token); } HE.toast(j.message, !j.success);
          };
        }
        if (tab === 'pengguna') {
          document.getElementById('btn-u').onclick = () => formPengguna(null);
          document.querySelectorAll('[data-u]').forEach(b => b.onclick = () => formPengguna(S.boot.pengguna.find(p => p.email === b.dataset.u)));
        }
        if (tab === 'lokasi') {
          document.getElementById('f-l').onsubmit = async e => { e.preventDefault(); const j = await HE.tulis('lokasi.save', HE.formData(e.target)); if (j.success) e.target.reset(); };
          document.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { const l = S.boot.lokasi.find(x => x.nama === b.dataset.l); HE.tulis('lokasi.save', { nama: l.nama, kode: l.kode, aktif: !l.aktif }); });
        }
        if (tab === 'sistem') {
          document.getElementById('f-s').onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('[type=submit]'); HE.sibuk(b, true); try { await HE.tulis('pengaturan.save', { pengaturan: HE.formData(e.target) }); } finally { if (b.isConnected) HE.sibuk(b, false); } };
          HE.api('rahasia.status').then(j => { const el = document.getElementById('tok-st'); if (el && j.success) el.innerHTML = j.data.FONNTE_TOKEN.ada ? 'Tersimpan: <span class="mono">' + esc(j.data.FONNTE_TOKEN.samaran) + '</span>' : 'Belum diisi.'; });
          document.getElementById('btn-tok').onclick = async e => { const v = document.getElementById('in-tok').value; if (!v) return; HE.sibuk(e.currentTarget, true); const j = await HE.api('rahasia.save', { kunci: 'FONNTE_TOKEN', nilai: v }); HE.toast(j.message, !j.success); HE.render(); };
          document.getElementById('btn-tes').onclick = async e => { const b = e.currentTarget; HE.sibuk(b, true); try { const j = await HE.api('notif.tesWa', { no_wa: document.getElementById('in-tes').value }); HE.toast(j.message, !j.success); } finally { HE.sibuk(b, false); } };
          HE.api('notif.status').then(j => {
            const el = document.getElementById('mtx'); if (!el || !j.success) return;
            const m = j.data.matriks;
            el.innerHTML = '<table class="t"><tr><th>Kejadian</th><th>Email</th><th>WA</th></tr>' + Object.keys(m).map(k => '<tr><td>' + esc(m[k].label) + '</td><td><input type="checkbox" data-mx="' + k + '|email"' + (m[k].email ? ' checked' : '') + '></td><td><input type="checkbox" data-mx="' + k + '|wa"' + (m[k].wa ? ' checked' : '') + '></td></tr>').join('') + '</table><button class="btn sm" id="btn-mx" style="margin-top:8px">Simpan matriks</button>';
            document.getElementById('btn-mx').onclick = () => {
              const o = {}; document.querySelectorAll('[data-mx]').forEach(c => { const [k, ch] = c.dataset.mx.split('|'); o[k] = o[k] || {}; o[k][ch] = c.checked; });
              HE.tulis('pengaturan.save', { pengaturan: { NOTIF_MATRIKS: o } });
            };
          });
        }
        if (tab === 'audit') {
          const muat = q => HE.api('audit.list', { q }).then(j => {
            const el = document.getElementById('au-list'); if (!el) return;
            el.innerHTML = j.success ? '<div class="tw"><table class="t"><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>ID / Kontrak</th><th>Perubahan</th></tr>' + j.data.map(a => '<tr><td class="sm">' + esc(a.waktu) + '</td><td class="sm">' + esc(a.email) + '</td><td><span class="b b-n">' + esc(a.aksi) + '</span></td><td class="mono sm">' + esc(a.id_sistem) + '<br>' + esc(a.nomor_kontrak) + '</td><td class="sm" style="max-width:420px;word-break:break-all">' + (a.nilai_lama ? '<span class="muted">Lama:</span> ' + esc(String(a.nilai_lama).slice(0, 200)) + '<br>' : '') + esc(String(a.nilai_baru).slice(0, 240)) + '</td></tr>').join('') + '</table></div>' : esc(j.message);
          });
          muat('');
          let tm; document.getElementById('au-q').oninput = e => { clearTimeout(tm); tm = setTimeout(() => muat(e.target.value), 400); };
        }
      }
    };
  };
  function formPengguna(p) {
    const x = p || { peran: 'Admin Proyek', aktif: true, lokasi: '' };
    const lokSel = String(x.lokasi || '').split(',').map(s => s.trim());
    HE.modal({ judul: p ? 'Ubah Pengguna' : 'Tambah Pengguna',
      body: '<form id="f-u" class="fg"><div class="f"><label>Email Gmail *</label><input class="in" type="email" name="email" required ' + (p ? 'readonly' : '') + ' value="' + esc(x.email || '') + '"></div><div class="f"><label>Nama *</label><input class="in" name="nama" required value="' + esc(x.nama || '') + '"></div>' +
        '<div class="f"><label>Peran</label><select class="in" name="peran">' + opsi(['Cost Control', 'Admin Proyek', 'Pimpinan'], x.peran) + '</select></div><div class="f"><label>No. WhatsApp</label><input class="in mono" name="no_wa" value="' + esc(x.no_wa || '') + '"></div>' +
        '<div class="f full" id="wrap-lok"><label>Lokasi ditugaskan (Admin Proyek)</label><div class="row">' + S.boot.lokasi.map(l => '<label class="pill" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" data-lok value="' + esc(l.nama) + '"' + (lokSel.indexOf(l.nama) > -1 ? ' checked' : '') + '>' + esc(l.nama) + '</label>').join('') + '</div></div>' +
        '<div class="f"><label class="row"><input type="checkbox" name="aktif" ' + (x.aktif ? 'checked' : '') + '> Akun aktif</label></div></form>',
      onOpen: el => { const f = el.querySelector('#f-u'); const t = () => el.querySelector('#wrap-lok').classList.toggle('hidden', f.peran.value !== 'Admin Proyek'); f.peran.onchange = t; t(); },
      tombol: [{ l: 'Batal', v: null }, { l: 'Simpan', cls: 'p', aksi: async el => {
        const f = el.querySelector('#f-u'); if (!f.reportValidity()) return false;
        const d = HE.formData(f); d.lokasi = [...el.querySelectorAll('[data-lok]:checked')].map(c => c.value);
        const j = await HE.tulis('pengguna.save', { pengguna: d });
        return j.success;
      } }] });
  }
})();
