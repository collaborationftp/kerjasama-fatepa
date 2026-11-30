/* =========================================================================
   KONFIGURASI WEBSITE DATABASE KERJASAMA FATEPA UNRAM
   Ubah nilai di file ini saja — tidak perlu menyentuh kode lain.
   ========================================================================= */
window.APP_CONFIG = {
  // Email Tim Kerjasama yang menerima usulan & permohonan
  TEAM_EMAIL: "collaboration.ftp@unram.ac.id",

  // URL Web App Google Apps Script (lihat folder apps-script/ dan PANDUAN.md).
  // Kosongkan ("") bila belum dipasang → form akan otomatis memakai mode email (mailto).
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbwiS6-kbCm5O0CcWKUnlvkW0Nqvo27e5MT8HrhFDqTQM2gWcLXbV5v7pUFmVepVpolUPQ/exec",

  // Sinkron langsung dari Google Sheet database (file harus "Siapa saja yang memiliki link dapat melihat").
  // Jika gagal (offline / akses ditutup), website memakai snapshot data di assets/js/data-snapshot.js
  LIVE_SYNC: true,
  SHEET_ID: "141_1rLH7njOPVKjqfk10oddfVKSAJgN_",
  SHEET_GIDS: {
    "Internasional": 969579718,
    "2020-2022": 1315488478,
    "2023": 80965820,
    "2024": 1350744445,
    "2025": 1097861267,
    "2026": 1011038884
  },

  // Samarkan NIM mahasiswa pada tampilan publik (true = disamarkan)
  MASK_NIM: true,

  // Kerjasama yang berakhir dalam N hari ke depan ditandai "Segera Berakhir"
  WARNING_DAYS: 180,

  // ===== IKU 5 — Persentase luaran hasil kerja sama dan hilirisasi (Panduan IKU 2026, Kepmen 358/M/KEP/2025) =====
  IKU5: {
    TAHUN: 2026,
    TARGET: 5,                    // Target PK Fakultas 2026 (%)
    DANA_TARGET: 1231031000,      // Jumlah dana operasional IKU 5 (Rp)
    // Angka resmi laporan triwulan (sheet FAKULTAS & 5.0). Isi TW4 saat laporan keluar.
    RESMI: {
      TW1: { luaran: 9,  kerjasama: 114, dana: 139200000 },
      TW2: { luaran: 14, kerjasama: 117, dana: 51192444 },
      TW3: { luaran: 16, kerjasama: 77,  dana: 101781166 },
      TW4: null
    }
  },

  // Kontak yang ditampilkan di footer
  CONTACT: {
    unit: "Tim Kerjasama Fakultas Teknologi Pangan dan Agroindustri",
    address: "Jl. Majapahit No. 62, Mataram, Nusa Tenggara Barat 83125",
    email: "collaboration.ftp@unram.ac.id",
    web: "https://fatepa.unram.ac.id"
  }
};
