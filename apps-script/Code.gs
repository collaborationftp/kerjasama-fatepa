/**
 * BACKEND FORMULIR — Website Database Kerjasama FATEPA UNRAM
 * ------------------------------------------------------------
 * Fungsi:
 *  1. Menerima kiriman formulir "Usulan Mitra Baru" & "Permohonan Kolaborasi"
 *  2. Menyimpan ke Google Sheet (tab terpisah per jenis formulir)
 *  3. Mengirim email notifikasi ke Tim Kerjasama
 *  4. Mengirim email konfirmasi ke pemohon
 *
 *  5. Basis data IKU 5: menerima laporan luaran dari dosen (tab "IKU5") dan
 *     menyajikannya ke website (doGet ?action=iku5) TANPA email/WA/NIDN.
 *
 * Cara pasang: lihat PANDUAN.md (bagian "Memasang Apps Script").
 * Setelah menempel kode: jalankan setupIKU5() sekali untuk membuat tab IKU5 + data awal TW1–TW3.
 */

const TEAM_EMAIL = "collaboration.ftp@unram.ac.id";
const SENDER_NAME = "Tim Kerjasama FATEPA UNRAM";
// Kosongkan untuk memakai spreadsheet tempat script ini dibuat (Extensions > Apps Script)
const SPREADSHEET_ID = "";

const LABELS = {
  ticket: "No. Tiket", submittedAt: "Waktu Kirim", nama: "Nama Pemohon", nip: "NIP/NIDN/NIM", status_pemohon: "Status Pemohon",
  prodi: "Program Studi", jabatan: "Jabatan", email: "Email", wa: "WhatsApp",
  mitra: "Mitra", mitra_status: "Status Mitra di Database", mitra_berlaku: "Berlaku s.d.",
  jenis_mitra: "Jenis Mitra", negara: "Negara", alamat: "Alamat", website: "Website Mitra",
  cp_nama: "Narahubung Mitra", cp_email: "Email Narahubung", cp_telp: "Telp Narahubung", komunikasi: "Komunikasi Awal",
  ruang_lingkup: "Ruang Lingkup", dokumen: "Dokumen Diusulkan", target: "Target Waktu",
  jenis_program: "Jenis Program", dharma: "Kategori Tri Dharma", judul: "Judul Program",
  deskripsi: "Deskripsi", mulai: "Rencana Mulai", selesai: "Rencana Selesai", n_dosen: "Jumlah Dosen", n_mhs: "Jumlah Mahasiswa",
  dana: "Pendanaan", est_cash: "Estimasi Funding Cash (Rp)", est_inkind: "Estimasi Funding In Kind", tim: "Anggota Tim", dukungan: "Dukungan Dibutuhkan", lampiran: "Lampiran"
};
const COLS = {
  usulan: ["ticket", "submittedAt", "nama", "nip", "prodi", "jabatan", "email", "wa", "mitra", "jenis_mitra", "negara", "alamat", "website",
    "cp_nama", "cp_email", "cp_telp", "komunikasi", "ruang_lingkup", "dokumen", "target", "deskripsi", "lampiran"],
  kolaborasi: ["ticket", "submittedAt", "nama", "nip", "status_pemohon", "prodi", "email", "wa", "mitra", "mitra_status", "mitra_berlaku",
    "jenis_program", "dharma", "judul", "deskripsi", "mulai", "selesai", "n_dosen", "n_mhs", "dana", "est_cash", "est_inkind", "tim", "dukungan", "lampiran"]
};
const SHEET_NAMES = { usulan: "Usulan Mitra Baru", kolaborasi: "Permohonan Kolaborasi" };

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(20000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.type === "iku5") return handleIku5_(d);
    const type = d.type === "kolaborasi" ? "kolaborasi" : "usulan";
    if (!d.nama || !d.email || !d.mitra) throw new Error("Data wajib tidak lengkap");
    saveRow_(type, d);
    notifyTeam_(type, d);
    confirmApplicant_(type, d);
    return json_({ ok: true, ticket: d.ticket });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  if (e && e.parameter && e.parameter.action === "iku5") return json_({ ok: true, rows: ikuPublicRows_() });
  return json_({ ok: true, service: "Formulir Kerjasama FATEPA UNRAM" });
}

/* =================== IKU 5 =================== */
const IKU_SHEET = "IKU5";
// Urutan kolom tab IKU5 (kolom A–K sama dengan sheet 5.0 laporan triwulan)
const IKU_COLS = [
  ["id", "ID"], ["ta", "TA"], ["nidn", "NIDN"], ["dosen", "Nama Dosen"], ["pt", "Nama PT"], ["prodi", "Nama Prodi"],
  ["tanggal", "Tanggal Terbit"], ["kategori", "Kategori"], ["judul", "Judul"], ["linkLuaran", "Link Luaran"], ["linkIa", "Link IA/PKS"],
  ["tw", "TW"], ["jenisCapaian", "Jenis Capaian"], ["kelompok", "Kelompok Luaran"], ["indeksasi", "Indeksasi"], ["mitra", "Mitra"],
  ["peranMitra", "Peran Mitra"], ["linkBukti", "Link Bukti Pemanfaatan"], ["kriteria", "Kriteria Dipenuhi"], ["dosenLain", "Dosen Lain Terlibat"],
  ["keterangan", "Keterangan"], ["status", "Status Verifikasi"], ["catatan", "Catatan Verifikator"], ["waktuInput", "Waktu Input"],
  ["email", "Email (privat)"], ["wa", "WhatsApp (privat)"]
];
const IKU_PRIVATE = ["nidn", "email", "wa"];   // tidak dikirim ke website

function ikuSheet_() {
  const ss = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(IKU_SHEET);
  if (!sh) {
    sh = ss.insertSheet(IKU_SHEET);
    sh.appendRow(IKU_COLS.map(c => c[1]));
    sh.getRange(1, 1, 1, IKU_COLS.length).setFontWeight("bold").setBackground("#1a3772").setFontColor("#ffffff");
    sh.setFrozenRows(1);
    const st = SpreadsheetApp.newDataValidation().requireValueInList(["Menunggu Verifikasi", "Valid", "Diperbaiki", "Perlu Perbaikan", "Ditolak"], true).build();
    sh.getRange(2, IKU_COLS.findIndex(c => c[0] === "status") + 1, 2000, 1).setDataValidation(st);
  }
  return sh;
}

function handleIku5_(d) {
  if (!d.nama || !d.judul || !d.link_ia) throw new Error("Data IKU 5 tidak lengkap");
  const sh = ikuSheet_();
  const rec = {
    id: d.ticket, ta: d.ta, nidn: "'" + (d.nip || ""), dosen: d.nama, pt: "Universitas Mataram", prodi: d.prodi,
    tanggal: "'" + (d.tanggal || ""), kategori: d.kategori, judul: d.judul, linkLuaran: d.link_luaran, linkIa: d.link_ia, tw: d.tw,
    jenisCapaian: d.jenis_capaian, kelompok: d.kelompok, indeksasi: d.indeksasi, mitra: d.mitra, peranMitra: d.peran_mitra,
    linkBukti: d.link_bukti, kriteria: d.kriteria, dosenLain: d.dosen_lain, keterangan: d.keterangan,
    status: "Menunggu Verifikasi", catatan: "", waktuInput: new Date(), email: d.email, wa: d.wa
  };
  sh.appendRow(IKU_COLS.map(c => rec[c[0]] == null ? "" : rec[c[0]]));
  const html = `<div style="font-family:Arial,sans-serif;max-width:720px"><div style="background:#1a3772;color:#fff;padding:14px 18px;border-radius:10px 10px 0 0">
    <div style="color:#d3b574;font-size:12px">LAPORAN LUARAN IKU 5</div><b>${esc_(d.judul)}</b><div>No. tiket ${esc_(d.ticket)}</div></div>
    <div style="padding:14px 18px;border:1px solid #e3e8ef">${kv_(rec, ["dosen", "prodi", "tanggal", "tw", "jenisCapaian", "kelompok", "kategori", "indeksasi", "mitra", "peranMitra", "linkLuaran", "linkIa", "linkBukti", "kriteria", "dosenLain", "keterangan"])}
    <p style="font-size:12px;color:#6b7385">Verifikasi: ubah kolom "Status Verifikasi" pada tab IKU5 (Valid / Perlu Perbaikan / Ditolak).</p></div></div>`;
  MailApp.sendEmail({ to: TEAM_EMAIL, replyTo: d.email, name: SENDER_NAME, subject: `[${d.ticket}] Luaran IKU 5 baru — ${d.nama}`, htmlBody: html });
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || ""))
    MailApp.sendEmail({ to: d.email, replyTo: TEAM_EMAIL, name: SENDER_NAME, subject: `[${d.ticket}] Laporan luaran IKU 5 diterima`,
      htmlBody: `<p>Yth. ${esc_(d.nama)},</p><p>Laporan luaran IKU 5 Anda telah tercatat dengan status <b>Menunggu Verifikasi</b>.</p>${kv_(rec, ["judul", "tanggal", "tw", "kategori", "mitra", "linkLuaran", "linkIa"])}<p>Terima kasih,<br>Tim Kerjasama FATEPA UNRAM</p>` });
  return json_({ ok: true, ticket: d.ticket });
}

function kv_(o, keys) {
  const lbl = Object.fromEntries(IKU_COLS);
  return '<table style="border-collapse:collapse;font:13px Arial">' + keys.filter(k => o[k]).map(k =>
    `<tr><td style="padding:5px 8px;border:1px solid #e3e8ef;background:#f1f5fb"><b>${lbl[k] || k}</b></td><td style="padding:5px 8px;border:1px solid #e3e8ef">${esc_(o[k])}</td></tr>`).join("") + "</table>";
}

function ikuPublicRows_() {
  const sh = ikuSheet_();
  const v = sh.getDataRange().getDisplayValues();
  const head = v.shift();
  const idx = Object.fromEntries(IKU_COLS.map(c => [c[0], head.indexOf(c[1])]));
  return v.filter(r => r.some(String)).map(r => {
    const o = {};
    IKU_COLS.forEach(([k]) => { if (!IKU_PRIVATE.includes(k) && idx[k] > -1) o[k] = r[idx[k]]; });
    return o;
  });
}

/** Jalankan SEKALI: membuat tab IKU5 dan mengisi data awal dari laporan TW 1–3 (sheet 5.0). */
function setupIKU5() {
  const sh = ikuSheet_();
  if (sh.getLastRow() > 1) { Logger.log("Tab IKU5 sudah berisi data — seed dilewati."); return; }
  const seed = SEED_IKU5;
  seed.forEach(d => {
    const rec = Object.assign({ tw: "", jenisCapaian: "Luaran kerja sama", kelompok: "", waktuInput: new Date() }, d, { nidn: "'" + d.nidn });
    sh.appendRow(IKU_COLS.map(c => rec[c[0]] == null ? "" : rec[c[0]]));
  });
  Logger.log(seed.length + " baris data awal ditambahkan.");
}

const SEED_IKU5 = [{"id": "XLS-001", "ta": 2026, "nidn": "7247770671130363", "dosen": "Reza Kusuma Nurrohman, S.TP., M.Sc., Ph.D.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "15 Januari 2026", "kategori": "Karya tulis ilmiah", "judul": "Historical Reconstruction and Future Projections of Reference Evapotranspiration Using the SPHIRE-ETo Model in a Semi-Arid Tropical Island: West Nusa Tenggara, Indonesia", "linkLuaran": "https://drive.google.com/file/d/1_ytAZylHe2M5aTAbbnX-MeSW3Pc6khhP/view", "mitra": "Universitas Jenderal Soedirman", "linkIa": "https://drive.google.com/file/d/11CRj0BpyNzLK3DMm4SdZzZeFC79AoSKk/view", "status": "Valid", "catatan": ""}, {"id": "XLS-002", "ta": 2026, "nidn": "7247770671130363", "dosen": "Reza Kusuma Nurrohman, S.TP., M.Sc., Ph.D.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "10 Maret 2026", "kategori": "Studi kasus kolaborasi", "judul": "", "linkLuaran": "https://drive.google.com/file/d/1vQHWZ9ns3tPMQfuZBUhCvMG_i4F0IzyW/view", "mitra": "", "linkIa": "https://drive.google.com/file/d/11CRj0BpyNzLK3DMm4SdZzZeFC79AoSKk/view", "status": "Diperbaiki", "catatan": "Bukti dalam bentuk proposal kolaborasi penelitian internasional · sudah diganti"}, {"id": "XLS-003", "ta": 2026, "nidn": "7247770671130363", "dosen": "Reza Kusuma Nurrohman, S.TP., M.Sc., Ph.D.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "23 Maret 2026", "kategori": "Handbook", "judul": "", "linkLuaran": "https://drive.google.com/file/d/1KwehiFmv3JIeUyfbgvIyH4G1RHwy3AL-/view", "mitra": "", "linkIa": "https://drive.google.com/file/d/1W_Cs7eZF9-wIdU8rKn_WVVjLSUxlclMD/view", "status": "Diperbaiki", "catatan": "tidak ada bukti · sudah diganti"}, {"id": "XLS-004", "ta": 2026, "nidn": "6944765666137062", "dosen": "Yuhendra AP, S.Si. M. Agri.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "31 Maret 2026", "kategori": "Karya tulis ilmiah", "judul": "Food Technology–Driven Utilization of Seaweed Waste as a Source of HealthPromoting Bioactive Compounds", "linkLuaran": "https://jppipa.unram.ac.id/index.php/jpmpi/article/view/14787/9632", "mitra": "", "linkIa": "https://drive.google.com/file/d/1EsyVA5lB6oqoj7TRLsJkjY5No2dwWV0T/view", "status": "Valid", "catatan": ""}, {"id": "XLS-005", "ta": 2026, "nidn": "6944765666137062", "dosen": "Yuhendra AP, S.Si. M. Agri.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "18 Maret 2026", "kategori": "Karya tulis ilmiah", "judul": "Enhancing Cocoa Bean Quality through Optimized Roasting Techniques for Sustainable Local Chocolate Production", "linkLuaran": "https://jppipa.unram.ac.id/index.php/jpmpi/article/view/14777", "mitra": "", "linkIa": "https://drive.google.com/file/d/1waaHACSYf_Nf2P2xg8_qpS1kpSgPJxAn/view", "status": "Valid", "catatan": ""}, {"id": "XLS-006", "ta": 2026, "nidn": "6944765666137062", "dosen": "Yuhendra AP, S.Si. M. Agri.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "30 Maret 2026", "kategori": "Monograf", "judul": "", "linkLuaran": "https://drive.google.com/file/d/1IPm2Sx3w-MRun8d-WMbOCDGOi5WduCCb/view", "mitra": "", "linkIa": "", "status": "Diperbaiki", "catatan": "tidak ada bukti · sudah ada bukti"}, {"id": "XLS-007", "ta": 2026, "nidn": "6944765666137062", "dosen": "Yuhendra AP, S.Si. M. Agri.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "11 Maret 2026", "kategori": "Buku Akademik", "judul": "", "linkLuaran": "https://drive.google.com/file/d/1ED7u9SNrxTA-HxdxSmr_fQo-f-sSOGDX/view", "mitra": "", "linkIa": "", "status": "Diperbaiki", "catatan": "tidak ada bukti · sudah ada bukti"}, {"id": "XLS-008", "ta": 2026, "nidn": "0003129402", "dosen": "Mi'raj Fuadi, S.T.P., M.Sc.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "1 Februari 2026", "kategori": "Karya tulis ilmiah", "judul": "Real-time object detection to classify export quality of mangosteen using variants of you only look once version 8", "linkLuaran": "https://ijai.iaescore.com/index.php/IJAI/article/view/27710/14921", "mitra": "", "linkIa": "https://drive.google.com/file/d/1N9-7pXoqFhIHmIHXdpv65QA2bOME9L_j/view", "status": "Valid", "catatan": ""}, {"id": "XLS-009", "ta": 2026, "nidn": "0003129402", "dosen": "Mi'raj Fuadi, S.T.P., M.Sc.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "18 Maret 2026", "kategori": "Karya tulis ilmiah", "judul": "Strategi Pemasaran Produk KUPS Melalui Pemasaran Digital: Penyusunan Profil Google Bisnis Serta Pemanfaatan Canva dan CapCut untuk UMKM NTB", "linkLuaran": "https://jppipa.unram.ac.id/index.php/jpmpi/article/view/14784", "mitra": "", "linkIa": "https://drive.google.com/file/d/1V79Ex0xeRDhc_VMXPwjF2MF3Tlj6cj8F/view", "status": "Valid", "catatan": ""}, {"id": "XLS-010", "ta": 2026, "nidn": "0022068504", "dosen": "Dr. Rucitra Widyasari, S.TP.,M.Si", "pt": "Universitas Mataram", "prodi": "Ilmu dan Teknologi Pangan", "tanggal": "20 Mei 2026", "kategori": "Karya tulis ilmiah", "judul": "Coffee Processing Technology: From Waste to Value", "linkLuaran": "https://drive.google.com/file/d/1GygufeRjDYUQm0oVyHi8tj6bm5YlB67h/view", "mitra": "", "linkIa": "https://drive.google.com/file/d/1EsyVA5lB6oqoj7TRLsJkjY5No2dwWV0T/view", "status": "Valid", "catatan": ""}, {"id": "XLS-011", "ta": 2026, "nidn": "6944765666137062", "dosen": "Yuhendra AP, S.Si. M. Agri.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "31 April 2026", "kategori": "Karya tulis ilmiah", "judul": "Improving Chocolate Quality and Safety Through Food Technology-Based Cocoa Processing Innovation", "linkLuaran": "https://drive.google.com/file/d/14DFym8JOkb2_grkvGbqvTkh2vHzTUeAN/view", "mitra": "", "linkIa": "https://drive.google.com/file/d/1EsyVA5lB6oqoj7TRLsJkjY5No2dwWV0T/view", "status": "Valid", "catatan": ""}, {"id": "XLS-012", "ta": 2026, "nidn": "6944765666137062", "dosen": "Yuhendra AP, S.Si. M. Agri.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "31 April 2026", "kategori": "Karya tulis ilmiah", "judul": "Sustainable Engineering-Based Management and Valorization of Seaweed Waste for High-Value Biomass Utilization", "linkLuaran": "https://unram.sgp1.digitaloceanspaces.com/simlitabmas/kinerja/pengabdian/jurnal/570cdcb4-6304-4164-aea3-aa9803794396-14929%2BYuhendra%2B500%2B508.pdf", "mitra": "", "linkIa": "https://drive.google.com/file/d/1EsyVA5lB6oqoj7TRLsJkjY5No2dwWV0T/view", "status": "Valid", "catatan": ""}, {"id": "XLS-013", "ta": 2026, "nidn": "7247770671130363", "dosen": "Reza Kusuma Nurrohman, S.TP., M.Sc., Ph.D.", "pt": "Universitas Mataram", "prodi": "Teknik Pertanian", "tanggal": "19 Juni 2026", "kategori": "Studi kasus kolaborasi", "judul": "", "linkLuaran": "https://drive.google.com/file/d/1r7MrqogXh9Z79MphQDUXICrZCKjF2S7P/view", "mitra": "Hokkaido University and Université Paris Saclay", "linkIa": "https://drive.google.com/file/d/1gCWI1jmHpmnLmL_ovM2SAnxVEfpEJ0zN/view", "status": "Diperbaiki", "catatan": "baru berupa proposal penelitian (belum ada pengesahan ketua LPPM) · sudah di ganti"}, {"id": "XLS-014", "ta": 2026, "nidn": "0807018302", "dosen": "Dr. Yeni Sulastri, S.TP.,M.Si", "pt": "Universitas Mataram", "prodi": "Ilmu dan Teknologi Pangan", "tanggal": "19 Juni 2026", "kategori": "Studi kasus kolaborasi", "judul": "Rekayasa Pemurnian Glukomanan Porang untuk Pengembangan Karbohidrat Fungsional Pendukung Ketahanan Pangan", "linkLuaran": "https://drive.google.com/file/d/1hFSa4zozP9e0lxF9ou-t9mZ4MDKqf-EB/view", "mitra": "", "linkIa": "", "status": "Perlu Perbaikan", "catatan": "baru berupa proposal penelitian (tidak ada lembar pengesahan)"}, {"id": "XLS-015", "ta": 2026, "nidn": "13036805", "dosen": "Dr. Ir. H. Satrijo Saloko, M.P.", "pt": "Universitas Mataram", "prodi": "Ilmu dan Teknologi Pangan", "tanggal": "1 Juli 2026", "kategori": "Karya tulis ilmiah", "judul": "Physicochemical characteristics, antioxidant properties, and sugarcomposition of honeys from selected southeast asian regions in relationto international honey quality standards", "linkLuaran": "https://www.tandfonline.com/doi/epdf/10.1080/26895293.2026.2699510?needAccess=true", "mitra": "", "linkIa": "https://drive.google.com/file/d/1N2u7SY9fAuEMBMFQX6XhJr0mjFTWgH7a/view", "status": "Valid", "catatan": ""}, {"id": "XLS-016", "ta": 2026, "nidn": "13036805", "dosen": "Dr. Ir. H. Satrijo Saloko, M.P.", "pt": "Universitas Mataram", "prodi": "Ilmu dan Teknologi Pangan", "tanggal": "16 Juli 2026", "kategori": "Karya tulis ilmiah", "judul": "Optimizing cold plasma treatment to preserve the quality and oxidation performance of Osphronemus goramy fillets during refrigerated storage", "linkLuaran": "", "mitra": "", "linkIa": "", "status": "Valid", "catatan": ""}];

function saveRow_(type, d) {
  const ss = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAMES[type]);
  const cols = COLS[type].concat(["status_tindak_lanjut", "pic_tim", "catatan_tim"]);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAMES[type]);
    sh.appendRow(cols.map(c => LABELS[c] || c.replace(/_/g, " ").toUpperCase()));
    sh.getRange(1, 1, 1, cols.length).setFontWeight("bold").setBackground("#1a3772").setFontColor("#ffffff");
    sh.setFrozenRows(1);
  }
  const row = COLS[type].map(c => c === "submittedAt" ? new Date(d[c] || Date.now()) : (d[c] || ""));
  row.push("Baru", "", "");
  sh.appendRow(row);
}

function table_(type, d) {
  return '<table style="border-collapse:collapse;font:14px Arial,sans-serif;width:100%">' +
    COLS[type].filter(c => d[c]).map(c =>
      `<tr><td style="padding:6px 10px;border:1px solid #e3e8ef;background:#f1f5fb;width:190px;color:#3d4657"><b>${LABELS[c] || c}</b></td>` +
      `<td style="padding:6px 10px;border:1px solid #e3e8ef">${esc_(d[c]).replace(/\n/g, "<br>")}</td></tr>`).join("") + "</table>";
}

function notifyTeam_(type, d) {
  const title = type === "usulan" ? "Usulan Inisiasi Kerjasama Baru" : "Permohonan Kolaborasi dengan Mitra";
  const warn = d.mitra_status && /Expired|Proses|Belum/.test(d.mitra_status)
    ? `<p style="background:#fff3dc;padding:10px;border-radius:8px">⚠️ Status mitra di database: <b>${esc_(d.mitra_status)}</b> (berlaku s.d. ${esc_(d.mitra_berlaku || "-")}). Perlu proses perpanjangan.</p>` : "";
  const html = `<div style="font-family:Arial,sans-serif;max-width:720px">
    <div style="background:#1a3772;color:#fff;padding:16px 20px;border-radius:10px 10px 0 0">
      <div style="color:#d3b574;font-size:12px;letter-spacing:1px">WEBSITE DATABASE KERJASAMA FATEPA</div>
      <div style="font-size:18px;font-weight:bold">${title}</div>
      <div>No. tiket: <b>${esc_(d.ticket)}</b></div></div>
    <div style="padding:16px 20px;border:1px solid #e3e8ef;border-top:0;border-radius:0 0 10px 10px">${warn}${table_(type, d)}
    <p style="color:#6b7385;font-size:12px">Balas email ini untuk langsung menghubungi pemohon. Data juga tersimpan di tab “${SHEET_NAMES[type]}”.</p></div></div>`;
  MailApp.sendEmail({
    to: TEAM_EMAIL, replyTo: d.email, name: SENDER_NAME,
    subject: `[${d.ticket}] ${title}: ${d.mitra} — ${d.nama}`, htmlBody: html
  });
}

function confirmApplicant_(type, d) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || "")) return;
  const title = type === "usulan" ? "usulan inisiasi kerjasama" : "permohonan kolaborasi";
  const html = `<div style="font-family:Arial,sans-serif;max-width:640px">
    <p>Yth. ${esc_(d.nama)},</p>
    <p>Terima kasih. ${title.charAt(0).toUpperCase() + title.slice(1)} Anda dengan mitra <b>${esc_(d.mitra)}</b> telah kami terima dengan nomor tiket <b>${esc_(d.ticket)}</b>.</p>
    <p>Tim Kerjasama FATEPA akan memverifikasi dan menghubungi Anda dalam ± 3 hari kerja. Ringkasan isian Anda:</p>
    ${table_(type, d)}
    <p>Hormat kami,<br><b>Tim Kerjasama</b><br>Fakultas Teknologi Pangan dan Agroindustri<br>Universitas Mataram<br>${TEAM_EMAIL}</p></div>`;
  MailApp.sendEmail({ to: d.email, replyTo: TEAM_EMAIL, name: SENDER_NAME, subject: `[${d.ticket}] Konfirmasi ${title} — FATEPA UNRAM`, htmlBody: html });
}

function esc_(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Jalankan sekali dari editor untuk menguji & memberi izin akses email/sheet. */
function testKirim() {
  doPost({ postData: { contents: JSON.stringify({
    type: "usulan", ticket: "USL-TEST-0001", submittedAt: new Date().toISOString(),
    nama: "Uji Coba", nip: "-", prodi: "S1 Ilmu dan Teknologi Pangan (ITP)", email: TEAM_EMAIL, wa: "-",
    mitra: "Institusi Contoh", jenis_mitra: "Lembaga Riset", negara: "Indonesia", ruang_lingkup: "Penelitian bersama", deskripsi: "Uji coba sistem."
  }) } });
}
