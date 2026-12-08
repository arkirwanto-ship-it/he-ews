/* TAPAK SR BENGKULU — ekspor Excel (SheetJS) & PDF (jsPDF + AutoTable). Pustaka dimuat lazy saat dibutuhkan. */
(function () {
  'use strict';
  const HE = window.HE, S = HE.S;
  const LIB = {
    xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
    jspdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
    at: 'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'
  };
  const E = HE.ekspor = {};
  const stamp = () => new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) + ' WIB';
  const namaFile = s => s.replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_');

  async function xlsx() { await HE.muatSkrip(LIB.xlsx); return window.XLSX; }
  async function pdf() { await HE.muatSkrip(LIB.jspdf); await HE.muatSkrip(LIB.at); return window.jspdf.jsPDF; }

  /** Baca .xlsx/.xls/.csv → array objek (judul kolom = baris 1). CSV dibaca sebagai teks agar dd/mm/yyyy tidak tertukar. */
  E.bacaSheet = async function (file) {
    if (!file) throw new Error('Pilih berkas.');
    const X = await xlsx();
    let wb;
    if (/\.csv$/i.test(file.name)) wb = X.read(await file.text(), { type: 'string', raw: true });
    else wb = X.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
    const rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { raw: true, defval: '' });
    return rows.map(r => {
      const o = {};
      Object.keys(r).forEach(k => {
        const v = r[k];
        o[k] = v instanceof Date ? v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0') : v;
      });
      return o;
    }).filter(o => Object.values(o).some(v => String(v).trim() !== ''));
  };

  /** Tulis workbook: sheets = [{nama, kolom:[{l, k, uang?}], rows}] */
  async function tulisXlsx(file, judul, sheets) {
    const X = await xlsx();
    const wb = X.utils.book_new();
    sheets.forEach(sh => {
      const aoa = [[S.boot.settings.NAMA_PERUSAHAAN + ' — ' + judul], ['Dicetak ' + stamp() + ' oleh ' + S.boot.user.nama], [], sh.kolom.map(c => c.l)]
        .concat(sh.rows.map(r => sh.kolom.map(c => typeof c.k === 'function' ? c.k(r) : r[c.k])));
      const ws = X.utils.aoa_to_sheet(aoa);
      ws['!cols'] = sh.kolom.map(c => ({ wch: c.w || (c.uang ? 16 : 18) }));
      sh.kolom.forEach((c, j) => {
        if (!c.uang) return;
        for (let i = 4; i < aoa.length; i++) { const cell = ws[X.utils.encode_cell({ r: i, c: j })]; if (cell && cell.t === 'n') cell.z = '#,##0'; }
      });
      ws['!autofilter'] = { ref: X.utils.encode_range({ r: 3, c: 0 }, { r: aoa.length - 1, c: sh.kolom.length - 1 }) };
      X.utils.book_append_sheet(wb, ws, sh.nama.slice(0, 31));
    });
    X.writeFile(wb, namaFile(file) + '.xlsx');
    HE.toast('Excel diunduh.');
  }

  /** PDF A4 landscape dengan kop, waktu cetak, nama pencetak, nomor halaman. body: baris autoTable (boleh ada baris grup/subtotal). */
  // Font standar jsPDF (Helvetica/WinAnsi) tidak punya glyph seperti – ≤ › → ganti ke ASCII
  const asc = v => typeof v === 'string' ? v.replace(/[–—]/g, '-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[·•]/g, '|').replace(/…/g, '...') : v;
  const tulisPdf = (file, judul, sub, head, body, kolUang) => tulisPdfMulti(file, judul, sub, [{ head, body, kolUang }]);
  /** PDF berisi beberapa bagian tabel berurutan: sections = [{ judul?, sub?, head, body, kolUang }]. */
  async function tulisPdfMulti(file, judul, sub, sections) {
    const J = await pdf();
    judul = asc(judul); sub = asc(sub);
    sections = sections.map(s => Object.assign({}, s, { judul: asc(s.judul || ''), sub: asc(s.sub || ''), head: s.head.map(asc),
      body: s.body.map(row => row.map(c => (c && typeof c === 'object') ? Object.assign({}, c, { content: asc(c.content) }) : asc(c))) }));
    const doc = new J({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    doc.setFillColor(0, 55, 176); doc.rect(0, 0, W, 18, 'F');
    doc.setTextColor(255); doc.setFontSize(13); doc.setFont('helvetica', 'bold');
    doc.text(S.boot.settings.NAMA_PERUSAHAAN || 'WIKA-WEGE-TMU KSO', 12, 8);
    doc.setFontSize(9); doc.setFont('helvetica', 'normal');
    doc.text('TAPAK SR BENGKULU · Telusur Alat Proyek & Kinerja', 12, 13.5);
    doc.setTextColor(15, 23, 42); doc.setFontSize(12); doc.setFont('helvetica', 'bold');
    doc.text(judul, 12, 26);
    doc.setFontSize(8.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(100, 116, 139);
    doc.text(sub, 12, 31);
    const H = doc.internal.pageSize.getHeight();
    const kaki = () => {
      doc.setFontSize(7.5); doc.setTextColor(100, 116, 139);
      doc.text('Dicetak ' + stamp() + ' oleh ' + S.boot.user.nama + ' (' + S.boot.user.peran + ')', 10, H - 6);
      doc.text('Hal. ' + doc.internal.getNumberOfPages(), W - 10, H - 6, { align: 'right' });
    };
    let y = 35;
    sections.forEach((s, i) => {
      if (i > 0) {
        y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y) + 10;
        if (y > H - 45) { doc.addPage(); y = 16; }
      }
      if (s.judul) {
        doc.setTextColor(0, 55, 176); doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.text(s.judul, 12, y); y += 4.5;
        if (s.sub) { doc.setTextColor(100, 116, 139); doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.text(s.sub, 12, y); y += 3.5; }
        y += 1.5;
      }
      doc.autoTable({
        startY: y, head: [s.head], body: s.body, theme: 'grid', margin: { left: 10, right: 10, bottom: 14 },
        styles: { fontSize: 7.5, cellPadding: 1.6, lineColor: [226, 232, 240], lineWidth: .1, textColor: [15, 23, 42] },
        headStyles: { fillColor: [0, 55, 176], textColor: 255, fontStyle: 'bold' },
        columnStyles: (s.kolUang || []).reduce((a, j) => { a[j] = { halign: 'right' }; return a; }, {}),
        didDrawPage: kaki
      });
    });
    doc.save(namaFile(file) + '.pdf');
    HE.toast('PDF diunduh.');
  }
  const gaya = {
    grp: { fillColor: [238, 243, 255], fontStyle: 'bold' },
    sub: { fillColor: [248, 250, 252], fontStyle: 'bold' },
    sub2: { fillColor: [252, 252, 254], fontStyle: 'italic' },
    tot: { fillColor: [220, 225, 255], fontStyle: 'bold' }
  };
  const sel = (t, st, span) => ({ content: t, colSpan: span || 1, styles: st });
  const rp = HE.rp;

  // ------------------------------------------------------------
  // REKAP KONTRAK & TAGIHAN (Revisi 1.3) — per nomor kontrak yang muncul di resume periode ini
  // ------------------------------------------------------------
  /**
   * nilai   = Σ nilai efektif baris (sewa mulai→off-hire/selesai + mob + demob)
   * akrual  = Σ biaya terpakai s.d. tgl 25 cut-off (dari data kontrak terkini)
   * tagihan = Σ invoice dengan bulan buku ≤ periode
   * sisa nilai belum ditagih = nilai − tagihan ; akrual belum ditagih = akrual − tagihan
   */
  E.rekap = (res, rows) => {
    const per = res.periode, ce = res.rentang.akhir, t = S.boot.today;
    const nos = [...new Set(rows.map(r => r.nomor_kontrak).filter(Boolean))].sort();
    const out = nos.map(no => {
      const ks = S.boot.kontrak.filter(k => k.nomor_kontrak === no);
      const tg = (S.boot.tagihan || []).filter(x => x.nomor_kontrak === no && String(x.bulan_buku) <= per)
        .sort((a, b) => String(a.periode_tagih_mulai).localeCompare(b.periode_tagih_mulai));
      const r0 = rows.find(r => r.nomor_kontrak === no) || {};
      const nilai = Math.round(ks.reduce((a, k) => a + HE.nilaiBaris(k), 0));
      const akrual = Math.round(ks.reduce((a, k) => a + HE.akrual(k, ce, t), 0));
      const tagihan = tg.reduce((a, x) => a + (+x.nilai_tagihan || 0), 0);
      const mulai = ks.map(k => k.periode_mulai).sort()[0] || '', akhir = ks.map(k => k.tanggal_offhire || k.periode_selesai).sort().pop() || '';
      return {
        nomor_kontrak: no, vendor: (ks[0] || r0).vendor || '', lokasi: [...new Set(ks.map(k => k.lokasi_proyek))].join(', ') || r0.lokasi_proyek || '',
        alat: [...new Set(ks.map(k => k.nama_alat + ' (' + k.kuantiti + ' ' + (k.satuan || 'Unit') + ')'))].join(', ') || r0.nama_alat || '',
        mulai, akhir, nilai, akrual, tagihan, n_invoice: tg.length, invoices: tg,
        sisa_nilai: nilai - tagihan, akrual_belum: akrual - tagihan, pct: nilai ? tagihan / nilai * 100 : 0, ada_master: ks.length > 0
      };
    });
    const tot = out.reduce((a, r) => { ['nilai', 'akrual', 'tagihan', 'sisa_nilai', 'akrual_belum', 'n_invoice'].forEach(k => a[k] += r[k]); return a; },
      { nilai: 0, akrual: 0, tagihan: 0, sisa_nilai: 0, akrual_belum: 0, n_invoice: 0 });
    tot.pct = tot.nilai ? tot.tagihan / tot.nilai * 100 : 0;
    return { rows: out, tot };
  };
  const pctTxt = p => p.toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%';

  // ------------------------------------------------------------
  // RESUME (subtotal per lokasi & per nomor kontrak, total) — PRD 5.7
  // ------------------------------------------------------------
  E.resumeExcel = (res, rows) => tulisXlsx('Resume_Cutoff_' + res.periode, 'Resume Biaya Cut-off ' + HE.per(res.periode, 1) + (res.final ? ' (FINAL)' : ' (BERJALAN, belum final)'), [{
    nama: 'Resume ' + res.periode, rows, kolom: [
      { l: 'Lokasi', k: 'lokasi_proyek' }, { l: 'No. Kontrak', k: 'nomor_kontrak' }, { l: 'ID Sistem', k: 'id_sistem' }, { l: 'Vendor', k: r => r.vendor || '' }, { l: 'Alat', k: 'nama_alat' }, { l: 'Jenis', k: 'jenis_alat' },
      { l: 'Qty', k: 'kuantiti', w: 6 }, { l: 'Satuan', k: r => r.satuan || 'Unit', w: 7 }, { l: 'Harga Satuan', k: r => +r.harga_sewa_bulan || 0, uang: 1 }, { l: 'Per', k: r => r.satuan_durasi === 'Jam' ? 'Jam' : 'Bulan', w: 7 }, { l: 'Hari Realisasi', k: 'hari_realisasi', w: 10 }, { l: 'Biaya Realisasi', k: r => +r.biaya_realisasi, uang: 1 },
      { l: 'Hari Prognosa', k: 'hari_prognosa', w: 10 }, { l: 'Biaya Prognosa', k: r => +r.biaya_prognosa, uang: 1 },
      { l: 'Termasuk Mob/Demob (Real.)', k: r => +r.mobdemob_realisasi || 0, uang: 1 }, { l: 'Termasuk Mob/Demob (Prog.)', k: r => +r.mobdemob_prognosa || 0, uang: 1 },
      { l: 'Jenis Baris', k: 'jenis_baris' }, { l: 'Periode Acuan', k: 'periode_acuan' }
    ]
  }, {
    nama: 'Rekap Kontrak & Tagihan', rows: E.rekap(res, rows).rows, kolom: [
      { l: 'Vendor', k: 'vendor' }, { l: 'No. Kontrak', k: 'nomor_kontrak' }, { l: 'Lokasi', k: 'lokasi' }, { l: 'Alat', k: 'alat', w: 30 },
      { l: 'Mulai', k: 'mulai', w: 11 }, { l: 'Akhir', k: 'akhir', w: 11 }, { l: 'Nilai Kontrak', k: 'nilai', uang: 1 }, { l: 'Akrual s.d. Cut-off', k: 'akrual', uang: 1 },
      { l: 'Jumlah Invoice', k: 'n_invoice', w: 9 }, { l: 'Tagihan', k: 'tagihan', uang: 1 }, { l: '% Tertagih', k: r => Math.round(r.pct * 10) / 10, w: 9 },
      { l: 'Sisa Nilai Belum Ditagih', k: 'sisa_nilai', uang: 1 }, { l: 'Akrual Belum Ditagih', k: 'akrual_belum', uang: 1 }
    ]
  }, {
    nama: 'Daftar Tagihan', rows: E.rekap(res, rows).rows.flatMap(r => r.invoices.map(x => Object.assign({ _vendor: r.vendor }, x))), kolom: [
      { l: 'No. Kontrak', k: 'nomor_kontrak' }, { l: 'Vendor', k: '_vendor' }, { l: 'No. Invoice', k: 'nomor_invoice' }, { l: 'Tagih Mulai', k: 'periode_tagih_mulai', w: 11 },
      { l: 'Tagih Selesai', k: 'periode_tagih_selesai', w: 11 }, { l: 'Bulan Buku', k: 'bulan_buku', w: 10 }, { l: 'Kategori', k: 'kategori' }, { l: 'Nilai', k: 'nilai_tagihan', uang: 1 }
    ]
  }]);
  E.resumePdf = (res, rows) => {
    const body = [];
    const sum = a => a.reduce((x, r) => ({ r: x.r + (+r.biaya_realisasi || 0), p: x.p + (+r.biaya_prognosa || 0) }), { r: 0, p: 0 });
    const byL = {};
    rows.forEach(r => { (byL[r.lokasi_proyek] = byL[r.lokasi_proyek] || []).push(r); });
    Object.keys(byL).sort().forEach(l => {
      body.push([sel(l, gaya.grp, 10)]);
      const byK = {};
      byL[l].forEach(r => { (byK[r.nomor_kontrak] = byK[r.nomor_kontrak] || []).push(r); });
      Object.keys(byK).sort().forEach(no => {
        // Revisi 1.2: kolom Vendor setelah ID, Harga Satuan setelah Volume
        byK[no].forEach(r => body.push([r.id_sistem, r.vendor || '-', r.nomor_kontrak, r.nama_alat + (r.jenis_baris === 'Penyesuaian' ? ' (Penyesuaian ' + r.periode_acuan + ')' : ''), r.kuantiti + ' ' + (r.satuan || 'Unit'),
          +r.harga_sewa_bulan ? rp(r.harga_sewa_bulan) + '\n/' + String(r.satuan || 'Unit').toLowerCase() + '/' + HE.perDur(r) : '-', r.hari_realisasi, rp(r.biaya_realisasi) + (+r.mobdemob_realisasi ? '\n(mob/demob ' + rp(r.mobdemob_realisasi) + ')' : ''), r.hari_prognosa, rp(r.biaya_prognosa) + (+r.mobdemob_prognosa ? '\n(mob/demob ' + rp(r.mobdemob_prognosa) + ')' : '')]));
        if (byK[no].length > 1) { const s = sum(byK[no]); body.push([sel('Subtotal kontrak ' + no, gaya.sub2, 7), sel(rp(s.r), gaya.sub2), sel('', gaya.sub2), sel(rp(s.p), gaya.sub2)]); }
      });
      const s = sum(byL[l]);
      body.push([sel('Subtotal ' + l, gaya.sub, 7), sel(rp(s.r), gaya.sub), sel('', gaya.sub), sel(rp(s.p), gaya.sub)]);
    });
    const t = sum(rows);
    body.push([sel('TOTAL KESELURUHAN', gaya.tot, 7), sel(rp(t.r), gaya.tot), sel('', gaya.tot), sel(rp(t.p), gaya.tot)]);
    // Bagian 2 & 3 (Revisi 1.3): rekap kontrak & tagihan, daftar tagihan
    const rk = E.rekap(res, rows), bln = HE.per(res.periode, 1);
    const body2 = rk.rows.map(r => [r.vendor || '-', r.nomor_kontrak + '\n' + r.lokasi, r.alat + '\n' + HE.tgl(r.mulai) + ' - ' + HE.tgl(r.akhir),
      r.ada_master ? rp(r.nilai) : '-', rp(r.akrual), rp(r.tagihan) + '\n(' + r.n_invoice + ' invoice)', pctTxt(r.pct), rp(r.sisa_nilai), rp(r.akrual_belum)]);
    body2.push([sel('TOTAL', gaya.tot, 3), sel(rp(rk.tot.nilai), gaya.tot), sel(rp(rk.tot.akrual), gaya.tot), sel(rp(rk.tot.tagihan) + '\n(' + rk.tot.n_invoice + ' invoice)', gaya.tot),
      sel(pctTxt(rk.tot.pct), gaya.tot), sel(rp(rk.tot.sisa_nilai), gaya.tot), sel(rp(rk.tot.akrual_belum), gaya.tot)]);
    const body3 = [];
    rk.rows.forEach(r => {
      body3.push([sel(r.nomor_kontrak + ' - ' + (r.vendor || ''), gaya.grp, 6)]);
      if (!r.invoices.length) body3.push([sel('Belum ada tagihan tercatat s.d. ' + bln, gaya.sub2, 6)]);
      r.invoices.forEach(x => body3.push([x.nomor_invoice, HE.tgl(x.periode_tagih_mulai) + ' - ' + HE.tgl(x.periode_tagih_selesai), HE.per(x.bulan_buku), x.kategori, x.catatan || '', rp(x.nilai_tagihan)]));
      if (r.invoices.length) body3.push([sel('Subtotal ' + r.nomor_kontrak, gaya.sub, 5), sel(rp(r.tagihan), gaya.sub)]);
    });
    body3.push([sel('TOTAL TAGIHAN', gaya.tot, 5), sel(rp(rk.tot.tagihan), gaya.tot)]);
    return tulisPdfMulti('Resume_Cutoff_' + res.periode, 'Resume Biaya Sewa Alat Berat — Cut-off ' + HE.per(res.periode, 1) + (res.final ? '  [FINAL · terkunci]' : '  [BERJALAN · belum final]'),
      'Realisasi ' + HE.tgl(res.rentang.mulai) + ' – ' + HE.tgl(res.rentang.akhir) + ' · Prognosa ' + HE.tgl(res.rentang.prognosa_mulai) + ' – ' + HE.tgl(res.rentang.prognosa_akhir) + (res.final ? ' · Snapshot ' + res.waktu_snapshot : ''),
      [
        { judul: '1. Resume Biaya Cut-off', head: ['ID', 'Vendor', 'No. Kontrak', 'Alat', 'Volume', 'Harga Satuan', 'Hari Real.', 'Biaya Realisasi', 'Hari Prog.', 'Biaya Prognosa'], body, kolUang: [4, 5, 6, 7, 8, 9] },
        { judul: '2. Rekap Kontrak, Tagihan & Sisa Belum Ditagih', sub: 'Tagihan = invoice dengan bulan buku s.d. ' + bln + '. Akrual = biaya terpakai s.d. ' + HE.tgl(res.rentang.akhir) + ' (dari data kontrak terkini). Akrual belum ditagih = dasar jurnal akrual.',
          head: ['Vendor', 'No. Kontrak / Lokasi', 'Alat / Periode', 'Nilai Kontrak', 'Akrual s.d. Cut-off', 'Tagihan', '% Tertagih', 'Sisa Nilai Belum Ditagih', 'Akrual Belum Ditagih'], body: body2, kolUang: [3, 4, 5, 6, 7, 8] },
        { judul: '3. Daftar Tagihan per Kontrak', sub: 'Invoice vendor yang dibukukan s.d. ' + bln + ' (aturan bulan buku: akhir periode tagih <= tgl 25 = bulan berjalan, > tgl 25 = bulan berikutnya).',
          head: ['No. Invoice', 'Periode Tagih', 'Bulan Buku', 'Kategori', 'Catatan', 'Nilai'], body: body3, kolUang: [5] }
      ]);
  };

  // ------------------------------------------------------------
  // KONTRAK
  // ------------------------------------------------------------
  E.kontrakExcel = rows => tulisXlsx('Daftar_Kontrak_' + S.boot.today, 'Daftar Kontrak Sewa per ' + HE.tgl(S.boot.today), [{
    nama: 'Kontrak', rows, kolom: [
      { l: 'ID Sistem', k: 'id_sistem' }, { l: 'ID Induk', k: 'id_induk' }, { l: 'No. Kontrak', k: 'nomor_kontrak' }, { l: 'Tgl Kontrak', k: 'tanggal_kontrak', w: 11 }, { l: 'Adendum', k: 'nomor_adendum' }, { l: 'Tgl Adendum', k: 'tanggal_adendum', w: 11 }, { l: 'Vendor', k: 'vendor' },
      { l: 'Nama Alat', k: 'nama_alat' }, { l: 'Jenis', k: 'jenis_alat' }, { l: 'Lokasi', k: 'lokasi_proyek' }, { l: 'Qty', k: 'kuantiti', w: 6 }, { l: 'Satuan', k: r => r.satuan || 'Unit', w: 7 },
      { l: 'Mulai', k: 'periode_mulai', w: 11 }, { l: 'Selesai', k: 'periode_selesai', w: 11 }, { l: 'Off-hire', k: 'tanggal_offhire', w: 11 }, { l: 'Jangka (hari)', k: 'jangka_waktu', w: 9 },
      { l: 'Harga/Satuan', k: 'harga_sewa_bulan', uang: 1 }, { l: 'Durasi Sewa', k: r => +r.durasi_sewa || '', w: 9 }, { l: 'Satuan Durasi', k: r => r.satuan_durasi || 'Bulan', w: 10 }, { l: 'Mobilisasi', k: r => r.biaya_mobilisasi || 0, uang: 1 }, { l: 'Demobilisasi', k: r => r.biaya_demobilisasi || 0, uang: 1 }, { l: 'Basis', k: 'basis_prorata' }, { l: 'Status EWS', k: 'status_ews' }, { l: 'Sisa Hari', k: 'sisa_hari', w: 8 }
    ]
  }]);
  E.kontrakPdf = rows => {
    const body = [];
    const byL = {};
    rows.forEach(r => { (byL[r.lokasi_proyek] = byL[r.lokasi_proyek] || []).push(r); });
    Object.keys(byL).sort().forEach(l => {
      body.push([sel(l + ' (' + byL[l].length + ' baris, ' + byL[l].filter(k => (k.satuan || 'Unit') === 'Unit').reduce((a, k) => a + k.kuantiti, 0) + ' unit alat)', gaya.grp, 8)]);
      byL[l].forEach(k => body.push([k.id_sistem, k.nomor_kontrak + '\n' + k.vendor, k.nama_alat, k.kuantiti + ' ' + (k.satuan || 'Unit'), HE.tgl(k.periode_mulai) + ' – ' + HE.tgl(k.periode_selesai), rp(k.harga_sewa_bulan) + '/' + HE.perDur(k) + (HE.jam(k) ? '\n' + HE.durTeks(k) : ''), HE.jam(k) ? 'Per jam' : k.basis_prorata, k.status_ews + (k.sisa_hari >= 0 && k.sisa_hari <= 5 ? ' H-' + k.sisa_hari : '')]));
    });
    return tulisPdf('Daftar_Kontrak_' + S.boot.today, 'Daftar Kontrak Sewa Alat Berat', 'Per ' + HE.tgl(S.boot.today) + ' · ' + rows.length + ' baris sesuai filter',
      ['ID', 'Kontrak / Vendor', 'Alat', 'Qty', 'Periode', 'Tarif/Satuan/Durasi', 'Basis', 'Status EWS'], body, [3, 5]);
  };

  // ------------------------------------------------------------
  // TAGIHAN VENDOR
  // ------------------------------------------------------------
  E.tagihanExcel = (rows, kum) => tulisXlsx('Tagihan_Vendor_' + S.boot.today, 'Tagihan Vendor (Output 1)', [{
    nama: 'Tagihan', rows, kolom: [
      { l: 'ID', k: 'id_tagihan' }, { l: 'No. Invoice', k: 'nomor_invoice' }, { l: 'Vendor', k: 'vendor' }, { l: 'No. Kontrak', k: 'nomor_kontrak' }, { l: 'Lokasi', k: 'lokasi_proyek' },
      { l: 'Tagih Mulai', k: 'periode_tagih_mulai', w: 11 }, { l: 'Tagih Selesai', k: 'periode_tagih_selesai', w: 11 }, { l: 'Bulan Buku', k: 'bulan_buku', w: 10 }, { l: 'Kategori', k: 'kategori' }, { l: 'Nilai', k: 'nilai_tagihan', uang: 1 }
    ]
  }, {
    nama: 'Kontrol Kumulatif', rows: kum || [], kolom: [
      { l: 'No. Kontrak', k: 'nomor_kontrak' }, { l: 'Vendor', k: 'vendor' }, { l: 'Lokasi', k: 'lokasi' }, { l: 'Akrual s.d. hari ini', k: 'akrual', uang: 1 }, { l: 'Total Tagihan', k: 'tagihan', uang: 1 },
      { l: 'Selisih Kumulatif', k: 'selisih', uang: 1 }, { l: 'Tanda', k: r => r.periksa ? 'Periksa' : 'Wajar' }
    ]
  }]);
  E.tagihanPdf = rows => {
    const body = [];
    const byB = {};
    rows.forEach(r => { (byB[r.bulan_buku] = byB[r.bulan_buku] || []).push(r); });
    let tot = 0;
    Object.keys(byB).sort().forEach(b => {
      body.push([sel('Bulan buku ' + HE.per(b, 1), gaya.grp, 7)]);
      let s = 0;
      byB[b].forEach(t => { s += t.nilai_tagihan; body.push([t.nomor_invoice, t.vendor, t.nomor_kontrak, t.lokasi_proyek || '-', HE.tgl(t.periode_tagih_mulai) + ' – ' + HE.tgl(t.periode_tagih_selesai), t.kategori, rp(t.nilai_tagihan)]); });
      tot += s;
      body.push([sel('Subtotal ' + HE.per(b, 1), gaya.sub, 6), sel(rp(s), gaya.sub)]);
    });
    body.push([sel('TOTAL', gaya.tot, 6), sel(rp(tot), gaya.tot)]);
    return tulisPdf('Tagihan_Vendor_' + S.boot.today, 'Tagihan Vendor (Output 1)', 'Dibukukan per akhir periode tagih (≤ 25 bulan berjalan; > 25 bulan berikutnya). Tidak dijumlahkan dengan Resume akrual.',
      ['No. Invoice', 'Vendor', 'No. Kontrak', 'Lokasi', 'Periode Tagih', 'Kategori', 'Nilai'], body, [6]);
  };
})();
