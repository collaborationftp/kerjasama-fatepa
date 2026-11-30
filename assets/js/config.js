/* =========================================================================
   KONFIGURASI WEBSITE DATABASE KERJASAMA FATEPA UNRAM
   Ubah nilai di file ini saja — tidak perlu menyentuh kode lain.
   ========================================================================= */
window.APP_CONFIG = {
  // Email Tim Kerjasama yang menerima usulan & permohonan
  TEAM_EMAIL: "collaboration.ftp@unram.ac.id",

  // URL Web App Google Apps Script (lihat folder apps-script/ dan PANDUAN.md).
  // Kosongkan ("") bila belum dipasang → form akan otomatis memakai mode email (mailto).
  APPS_SCRIPT_URL: "",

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

  // Kontak yang ditampilkan di footer
  CONTACT: {
    unit: "Tim Kerjasama Fakultas Teknologi Pangan dan Agroindustri",
    address: "Jl. Majapahit No. 62, Mataram, Nusa Tenggara Barat 83125",
    email: "collaboration.ftp@unram.ac.id",
    web: "https://fatepa.unram.ac.id"
  }
};
