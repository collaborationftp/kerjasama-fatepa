/**
 * BACKEND FORMULIR — Website Database Kerjasama FATEPA UNRAM
 * ------------------------------------------------------------
 * Fungsi:
 *  1. Menerima kiriman formulir "Usulan Mitra Baru" & "Permohonan Kolaborasi"
 *  2. Menyimpan ke Google Sheet (tab terpisah per jenis formulir)
 *  3. Mengirim email notifikasi ke Tim Kerjasama
 *  4. Mengirim email konfirmasi ke pemohon
 *
 * Cara pasang: lihat PANDUAN.md (bagian "Memasang Apps Script").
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

function doGet() {
  return json_({ ok: true, service: "Formulir Kerjasama FATEPA UNRAM" });
}

function saveRow_(type, d) {
  const ss = SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_NAMES[type]);
  const cols = COLS[type].concat(["status_tindak_lanjut", "pic_tim", "catatan_tim"]);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAMES[type]);
    sh.appendRow(cols.map(c => LABELS[c] || c.replace(/_/g, " ").toUpperCase()));
    sh.getRange(1, 1, 1, cols.length).setFontWeight("bold").setBackground("#0f5132").setFontColor("#ffffff");
    sh.setFrozenRows(1);
  }
  const row = COLS[type].map(c => c === "submittedAt" ? new Date(d[c] || Date.now()) : (d[c] || ""));
  row.push("Baru", "", "");
  sh.appendRow(row);
}

function table_(type, d) {
  return '<table style="border-collapse:collapse;font:14px Arial,sans-serif;width:100%">' +
    COLS[type].filter(c => d[c]).map(c =>
      `<tr><td style="padding:6px 10px;border:1px solid #e4eae7;background:#f2f8f5;width:190px;color:#3d4a44"><b>${LABELS[c] || c}</b></td>` +
      `<td style="padding:6px 10px;border:1px solid #e4eae7">${esc_(d[c]).replace(/\n/g, "<br>")}</td></tr>`).join("") + "</table>";
}

function notifyTeam_(type, d) {
  const title = type === "usulan" ? "Usulan Inisiasi Kerjasama Baru" : "Permohonan Kolaborasi dengan Mitra";
  const warn = d.mitra_status && /Expired|Proses|Belum/.test(d.mitra_status)
    ? `<p style="background:#fff3dc;padding:10px;border-radius:8px">⚠️ Status mitra di database: <b>${esc_(d.mitra_status)}</b> (berlaku s.d. ${esc_(d.mitra_berlaku || "-")}). Perlu proses perpanjangan.</p>` : "";
  const html = `<div style="font-family:Arial,sans-serif;max-width:720px">
    <div style="background:#0f5132;color:#fff;padding:16px 20px;border-radius:10px 10px 0 0">
      <div style="color:#f7c948;font-size:12px;letter-spacing:1px">WEBSITE DATABASE KERJASAMA FATEPA</div>
      <div style="font-size:18px;font-weight:bold">${title}</div>
      <div>No. tiket: <b>${esc_(d.ticket)}</b></div></div>
    <div style="padding:16px 20px;border:1px solid #e4eae7;border-top:0;border-radius:0 0 10px 10px">${warn}${table_(type, d)}
    <p style="color:#6b7872;font-size:12px">Balas email ini untuk langsung menghubungi pemohon. Data juga tersimpan di tab “${SHEET_NAMES[type]}”.</p></div></div>`;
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
