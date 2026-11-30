# Panduan Website Database Kerjasama FATEPA UNRAM

## Isi folder

| File / folder | Fungsi |
|---|---|
| `index.html` | Halaman utama website (buka dengan browser untuk mencoba) |
| `assets/js/config.js` | **Satu-satunya file yang perlu diubah**: email tim, URL Apps Script, ID Google Sheet |
| `assets/js/data-snapshot.js` | Cadangan data (snapshot 30 Nov 2026) bila Google Sheet tidak bisa diakses |
| `assets/js/normalize.js` | Penyeragaman nama mitra, pembacaan tanggal, koordinat peta |
| `assets/js/app.js` | Logika tampilan (peta, tabel, tindak lanjut, formulir) |
| `apps-script/Code.gs` | Backend formulir (Google Apps Script) |

## 1. Data selalu terbarui otomatis

Website membaca langsung Google Sheet **KERJA SAMA UNTUK SHARE.xlsx** setiap kali dibuka.
Cukup perbarui spreadsheet, website ikut berubah. Syarat:

- Akses berbagi file tetap **"Siapa saja yang memiliki link → Pengakses"**.
- Jangan mengubah nama/urutan kolom judul, dan jangan menghapus tab (gid tab tercatat di `config.js`).
- Tanggal ditulis konsisten, sebaiknya format **dd/mm/yyyy** (mis. `20/01/2026`) atau `20 Januari 2026`.

Status dihitung otomatis dari kolom **TANGGAL AKHIR** terhadap tanggal hari ini:
Aktif · Segera Berakhir (≤ 180 hari) · Expired · Proses Perpanjangan (expired + kolom status berisi "proses/perpanjang") · Dalam Proses · Belum Ada Data.

Mitra baru yang alamatnya tidak dikenali tetap tampil di peta pada titik "perkiraan".
Untuk menambah lokasi, tambahkan baris di daftar `GAZ` pada `normalize.js`.

## 1b. Kolom pendanaan IA (Funding cash & in kind)

Tambahkan kolom berikut di **setiap tab tahun** (2020-2022 s.d. 2026), sebaiknya tepat setelah kolom link **IA**.
Website mengenali kolom dari judulnya, jadi posisi kolom bebas.

| Judul kolom (baris judul) | Isi | Contoh |
|---|---|---|
| `FUNDING CASH (Rp)` | Dana tunai dari pelaksanaan IA | `Rp 25.000.000` / `25000000` / `25 juta` |
| `FUNDING IN KIND (Rp)` | Nilai kontribusi non-tunai (dirupiahkan) | `Rp 10.000.000` |
| `URAIAN IN KIND` *(opsional)* | Bentuk kontribusi non-tunai | `Akomodasi, akses laboratorium, bahan baku` |
| `BUKTI PENDANAAN (LAPORAN KEUANGAN)` | Link Google Drive laporan keuangan | `https://drive.google.com/...` |

**Cara mengisi (per baris kegiatan/IA):**
1. Buka spreadsheet di Google Drive → klik dua kali judul kolom yang kosong setelah kolom link IA, ketik judul persis seperti tabel di atas (cukup sekali per tab).
2. Pada baris kegiatan yang memiliki IA, isi nilai **cash** (dana tunai yang benar-benar diterima/dibelanjakan dari kerja sama) dan nilai **in kind** (kontribusi mitra yang dirupiahkan: fasilitas, bahan, akomodasi, honor narasumber, dll.).
3. Unggah laporan keuangan (PDF: rekap penggunaan dana + kuitansi/bukti transfer/BAST barang) ke folder Google Drive per mitra → **Bagikan → Siapa saja yang memiliki link → Pengakses** → salin link → tempel di kolom bukti.
4. Kosongkan sel bila tidak ada dana; jangan menulis "-" pada kolom angka.
5. Simpan — website membaca perubahan saat halaman dibuka ulang.

Hasilnya muncul otomatis: panel **Pendanaan Implementation Arrangement (IA)** di rincian tiap kegiatan,
kolom **Pendanaan IA** + filter di Database Mitra, ringkasan cash vs in kind di Beranda, dan kolom di unduhan CSV.

## 2. Memasang Apps Script (agar formulir mengirim email)

Tanpa langkah ini, formulir tetap berfungsi dengan membuka aplikasi email pemohon (mode mailto).

1. Login dengan akun Google tim (disarankan akun **collaboration.ftp@unram.ac.id**).
2. Buat Google Sheet baru, mis. **"Arsip Permohonan Kerjasama FATEPA"**.
3. Menu **Extensions → Apps Script**. Hapus isi `Code.gs`, tempel isi file `apps-script/Code.gs`, simpan.
4. Pilih fungsi `testKirim` → **Run** → izinkan akses (Gmail & Sheets). Cek email tim masuk & tab "Usulan Mitra Baru" terbentuk.
5. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Salin **Web app URL** (berakhiran `/exec`), tempel ke `APPS_SCRIPT_URL` di `assets/js/config.js`.
7. Kolom `STATUS TINDAK LANJUT`, `PIC TIM`, `CATATAN TIM` di sheet arsip dipakai tim untuk memantau proses.

Batas kirim email Apps Script: ±100 email/hari (akun biasa) atau ±1.500/hari (Google Workspace) — lebih dari cukup.

## 2b. Basis data & formulir IKU 5

Menu **Capaian IKU** menghitung IKU 5 = luaran hasil kerja sama ÷ total kerja sama × 100% (Panduan IKU 2026, Kepmen 358/M/KEP/2025).

- **Angka resmi** tiap triwulan diisi di `config.js` → `IKU5.RESMI` (TW1–TW3 sudah diisi dari laporan TW 3; isi TW4 saat laporan keluar). Target PK di `IKU5.TARGET`.
- **Perhitungan sistem**: luaran dari formulir dosen (per judul unik, dikelompokkan per TW dari tanggal terbit) ÷ penyebut resmi, atau estimasi jumlah dokumen kerja sama aktif dari database bila angka resmi belum ada.
- **Formulir dosen** (menu Capaian IKU → Laporkan luaran) menyimpan data ke tab **IKU5** di spreadsheet Apps Script. Kolom A–K sama dengan sheet 5.0 laporan triwulan, sehingga bisa disalin langsung.
- **Pasang sekali**: setelah menempel `Code.gs`, jalankan fungsi **`setupIKU5`** → tab IKU5 terbentuk dan terisi 16 luaran TW1–TW3 dari sheet 5.0. Lalu **Deploy → Manage deployments → Edit → New version** agar website bisa membaca data IKU5.
- **Verifikasi**: Tim mengubah kolom **Status Verifikasi** (Menunggu Verifikasi / Valid / Diperbaiki / Perlu Perbaikan / Ditolak) dan **Catatan Verifikator**. Website langsung mengikuti.
- Email, WhatsApp, dan NIDN dosen **tidak** dikirim ke website (hanya tersimpan di spreadsheet tim yang tidak dibagikan publik).

## 3. Publikasi website

### GitHub Pages (akun: collaborationftp)
1. GitHub → tombol **+** → **New repository** → nama `kerjasama-fatepa` → **Public** → **Create repository**.
2. Di halaman repo kosong klik **uploading an existing file**. Seret **isi** folder Website (index.html, PANDUAN.md, folder `assets`, folder `apps-script`) — bukan folder Website-nya. Klik **Commit changes**.
3. **Settings → Pages** → Source: **Deploy from a branch** → Branch: **main** / **(root)** → **Save**.
4. Tunggu 1–3 menit (tab **Actions** hijau). Alamat: `https://collaborationftp.github.io/kerjasama-fatepa/`
5. Memperbarui file: buka file di GitHub → ikon pensil (edit) atau **Add file → Upload files** (menimpa file lama) → Commit.
6. Domain resmi (opsional): Settings → Pages → Custom domain `kerjasama.fatepa.unram.ac.id`; minta PUSTIK membuat DNS **CNAME** ke `collaborationftp.github.io`; centang **Enforce HTTPS**.

Pilihan lain (urut rekomendasi):

1. **Server/subdomain UNRAM** — minta PUSTIK membuat mis. `kerjasama.fatepa.unram.ac.id`, unggah seluruh isi folder.
2. **GitHub Pages / Netlify / Cloudflare Pages** (gratis) — unggah folder, dapat HTTPS otomatis.
3. **Uji lokal** — klik dua kali `index.html` (butuh internet untuk peta & sinkron data).

Website statis (tanpa database server), jadi hosting apa pun bisa dipakai.
