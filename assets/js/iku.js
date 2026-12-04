/* =========================================================================
   CAPAIAN IKU 5 — Persentase luaran hasil kerja sama dan hilirisasi
   Rumus (Panduan IKU 2026, Kepmen Diktisaintek No. 358/M/KEP/2025):
     IKU 5 = Jumlah luaran hasil kerja sama PT dan startup/industri/lembaga
             ÷ Total kerja sama perguruan tinggi × 100%
   Luaran dihitung per JUDUL/KARYA, bukan per dosen.
   ========================================================================= */
(function () {
  "use strict";
  let A, H, CFG, ROWS = [], SRC = "snapshot", inited = false;
  const TW_END = y => ({ TW1: Date.UTC(y, 2, 31), TW2: Date.UTC(y, 5, 30), TW3: Date.UTC(y, 8, 30), TW4: Date.UTC(y, 11, 31) });
  const TW_LBL = { TW1: "TW 1 (Jan–Mar)", TW2: "TW 2 (Apr–Jun)", TW3: "TW 3 (Jul–Sep)", TW4: "TW 4 (Okt–Des)" };

  // Kelompok luaran sesuai rincian lembar FAKULTAS (Perjanjian Kinerja)
  const GROUPS = [
    ["Publikasi ilmiah kolaborasi (jurnal, buku akademik, chapter)", /karya tulis|jurnal|artikel|buku akademik|chapter/i],
    ["Karya rujukan (handbook, guideline, manual, textbook, monograf)", /handbook|guideline|manual|textbook|monograf|ensiklopedia|kamus|rujukan/i],
    ["Studi kasus kolaborasi", /studi kasus|case study/i],
    ["Produk hasil kolaborasi (fisik, digital, algoritme, prototipe)", /produk|prototipe|algoritm|digital/i],
    ["Invensi / pengembangan invensi bersama mitra", /invensi|paten/i],
    ["Karya seni hasil kolaborasi", /seni|visual|audio|pertunjukan/i]
  ];
  const groupOf = k => (GROUPS.find(g => g[1].test(k || "")) || ["Lainnya"])[0];
  const ST_CLS = { "Valid": "Aktif", "Menunggu Verifikasi": "Proses", "Diperbaiki": "Segera", "Perlu Perbaikan": "Expired", "Ditolak": "Belum" };
  const stPill = s => `<span class="pill st-${ST_CLS[s] || "Belum"}">${H.esc(s || "Menunggu Verifikasi")}</span>`;
  const pct = (a, b) => b ? (a / b * 100) : 0;
  const f2 = n => n.toLocaleString("id-ID", { maximumFractionDigits: 2 });

  function parseTgl(s) {
    if (!s) return null;
    const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return window.KS.parseDate(String(s).trim(), "2026");
  }
  function twOf(d) {
    if (!d) return null;
    const q = Math.floor(d.getUTCMonth() / 3) + 1;
    return "TW" + q;
  }
  const normTitle = r => (r.judul || r.linkLuaran || r.id || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 80);
  const driveId = u => ((u || "").match(/\/d\/([\w-]{20,})/) || [])[1];

  /* ----- Pencocokan mitra dari link IA/PKS ke database kerjasama ----- */
  let linkIndex = null;
  function mitraFromLink(u) {
    const id = driveId(u); if (!id) return null;
    if (!linkIndex) {
      linkIndex = new Map();
      // satu dokumen (mis. MoU batch) bisa dipakai banyak mitra → hanya dipakai bila menunjuk tepat satu mitra
      A.DB.records.forEach(r => ["linkMouL", "linkPksL", "linkIaL"].forEach(f => r[f].urls.forEach(x => { const d = driveId(x); if (d) { if (!linkIndex.has(d)) linkIndex.set(d, new Set()); linkIndex.get(d).add(r.key); } })));
    }
    const ks = linkIndex.get(id);
    return ks && ks.size === 1 ? A.DB.byKey.get([...ks][0]) : null;
  }

  function prep(rows) {
    const Y = CFG.IKU5.TAHUN;
    return rows.map(r => {
      const x = Object.assign({}, r);
      x.dTgl = parseTgl(x.tanggal);
      x.tw = x.tw || twOf(x.dTgl);
      x.ta = +x.ta || (x.dTgl ? x.dTgl.getUTCFullYear() : Y);
      x.grup = groupOf(x.kategori + " " + (x.kelompok || ""));
      x.status = x.status || "Menunggu Verifikasi";
      const p = mitraFromLink(x.linkIa);
      x.partner = p;
      x.mitraNama = x.mitra || (p ? p.nama : "");
      x.calon = /calon/i.test(x.statusMitra || "");
      x.flags = [];
      if (!x.judul) x.flags.push("Judul belum diisi (hanya tautan)");
      if (!x.mitraNama) x.flags.push("Nama mitra belum diisi");
      if (x.calon) x.flags.push("Calon mitra — kerja sama resmi belum ada (ditindaklanjuti Tim Kerjasama)");
      else if (!x.linkIa) x.flags.push("Link IA/PKS belum ada");
      if (/31 April|30 Februari|31 Juni|31 September|31 November/i.test(x.tanggal || "")) x.flags.push("Tanggal tidak valid: " + x.tanggal);
      return x;
    });
  }

  async function load() {
    ROWS = window.IKU5_SNAPSHOT || []; SRC = "snapshot";
    if (CFG.APPS_SCRIPT_URL) {
      try {
        const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 9000);
        const r = await fetch(CFG.APPS_SCRIPT_URL + "?action=iku5", { signal: ctrl.signal });
        clearTimeout(t);
        const j = await r.json();
        if (j.ok && Array.isArray(j.rows)) { ROWS = j.rows; SRC = "live"; }
      } catch (e) { console.warn("IKU5 live gagal, memakai snapshot", e); }
    }
    ROWS = prep(ROWS);
  }

  /* ----- Perhitungan ----- */
  function activeDocsAt(t) {          // estimasi "Total kerja sama" dari database: dokumen kerjasama aktif pada akhir TW
    const set = new Set();
    A.DB.records.forEach(r => { if (r.dAkhir && r.dAkhir >= t && (!r.dAwal || r.dAwal <= t)) set.add((r.noPks || r.noIa || r.noMou || "") + "|" + r.key); });
    return set.size;
  }
  function calc() {
    const Y = CFG.IKU5.TAHUN, ends = TW_END(Y), now = Date.now();
    // Luaran dengan calon mitra baru dihitung bila sudah diverifikasi Valid oleh tim
    const yr = ROWS.filter(r => r.ta === Y && r.status !== "Ditolak" && (!r.calon || r.status === "Valid"));
    return ["TW1", "TW2", "TW3", "TW4"].map(tw => {
      const end = ends[tw];
      const upto = yr.filter(r => r.dTgl && +r.dTgl <= end);
      const uniq = new Map(); upto.forEach(r => { const k = normTitle(r); if (!uniq.has(k) || r.status === "Valid") uniq.set(k, r); });
      const all = [...uniq.values()];
      const valid = all.filter(r => r.status === "Valid");
      const resmi = CFG.IKU5.RESMI[tw];
      const est = activeDocsAt(new Date(Math.min(end, now)));
      const denom = resmi && resmi.kerjasama ? resmi.kerjasama : est;
      return {
        tw, end, started: end - 92 * 864e5 < now, resmi, est, denom,
        nAll: all.length, nValid: valid.length,
        capAll: pct(all.length, denom), capValid: pct(valid.length, denom),
        capResmi: resmi ? pct(resmi.luaran, resmi.kerjasama) : null,
        perGrup: GROUPS.map(g => [g[0], all.filter(r => r.grup === g[0]).length])
      };
    });
  }

  /* ----- Render halaman ----- */
  function render() {
    const T = calc();
    const cur = [...T].reverse().find(t => t.resmi) || T.find(t => t.started) || T[0];
    const sys = [...T].reverse().find(t => t.started) || T[0];
    const target = CFG.IKU5.TARGET;
    const capNow = cur.capResmi != null ? cur.capResmi : sys.capAll;
    const ok = capNow >= target;
    H.$("#ikuSrc").innerHTML = SRC === "live" ? `<span class="sync-dot live"></span>Data luaran tersinkron dari Google Sheet IKU 5 (formulir dosen)` : `<span class="sync-dot"></span>Data luaran dari file laporan TW 3 (sheet 5.0) — pasang Apps Script agar formulir dosen tersinkron otomatis`;

    H.$("#ikuKpis").innerHTML = [
      [`${f2(capNow)}%`, `Capaian IKU 5 — ${cur.tw}`, `Target PK ${target}% · ${ok ? "✅ tercapai (" + f2(capNow / target * 100) + "% dari target)" : "⚠️ belum tercapai"}`, ok ? "" : "danger"],
      [cur.resmi ? cur.resmi.luaran : sys.nAll, "Luaran hasil kerja sama", `kumulatif s.d. ${cur.tw} (judul/karya)`, ""],
      [cur.denom, `Total kerja sama (penyebut ${cur.tw})`, `dokumen aktif di database saat ini: ${sys.est}`, "blue"],
      [cur.nValid, `Luaran terverifikasi valid s.d. ${cur.tw}`, `${cur.nAll - cur.nValid} perlu perbaikan / menunggu verifikasi`, "warn"],
      [`${f2(cur.capValid)}%`, `Capaian hanya luaran valid (${cur.tw})`, `${cur.nValid} ÷ ${cur.denom} × 100%`, ""]
    ].map(k => `<div class="kpi ${k[3]}"><div class="v num">${k[0]}</div><div class="l">${k[1]}</div><div class="s">${k[2]}</div></div>`).join("");

    // grafik capaian per TW
    const mx = Math.max(target * 1.3, ...T.map(t => Math.max(t.capResmi || 0, t.capAll)));
    H.$("#ikuChart").innerHTML = `<div class="vbars iku-vbars" style="position:relative">
        <div class="target-line" style="bottom:${(target / mx * 100).toFixed(1)}%"><span>Target ${target}%</span></div>
        ${T.map(t => { const v = t.capResmi != null ? t.capResmi : (t.started ? t.capAll : 0);
          return `<div class="vbar" title="${t.tw}: ${f2(v)}%"><span class="num">${t.started || t.resmi ? f2(v) + "%" : "—"}</span><div class="col" style="height:${(v / mx * 100).toFixed(1)}%;${t.capResmi == null ? "background:var(--gold-500)" : ""}"></div></div>`; }).join("")}
      </div><div class="vlabels">${T.map(t => `<span>${t.tw}${!t.resmi && t.started && t.end > Date.now() ? " (berjalan)" : ""}</span>`).join("")}</div>
      <div class="legend"><span><i style="background:var(--green-700)"></i>Capaian resmi laporan TW</span><span><i style="background:var(--gold-500)"></i>Perhitungan sistem (belum ada laporan resmi)</span><span><i style="background:var(--red-600)"></i>Target PK</span></div>`;

    H.$("#ikuTable tbody").innerHTML = T.map(t => `<tr style="cursor:default">
        <td><b>${TW_LBL[t.tw]}</b>${!t.resmi && t.started && t.end > Date.now() ? `<div class="loc">sedang berjalan</div>` : ""}</td>
        <td class="num">${t.resmi ? t.resmi.luaran : "—"}</td><td class="num">${t.resmi ? t.resmi.kerjasama : "—"}</td>
        <td class="num"><b>${t.capResmi != null ? f2(t.capResmi) + "%" : "—"}</b></td>
        <td class="num">${t.started ? t.nAll : "—"}</td><td class="num">${t.started ? t.nValid : "—"}</td>
        <td class="num">${t.started ? t.est : "—"}</td>
        <td class="num">${t.started ? f2(t.capAll) + "%" : "—"}</td>
        <td class="num">${t.resmi && t.resmi.dana ? H.rpShort(t.resmi.dana) : "—"}</td></tr>`).join("");

    // rincian kelompok luaran
    H.$("#ikuGrup tbody").innerHTML = GROUPS.map((g, i) => `<tr style="cursor:default"><td>${g[0]}</td>${T.map(t => `<td class="num">${t.started ? t.perGrup[i][1] || "–" : "—"}</td>`).join("")}</tr>`).join("") +
      `<tr style="cursor:default;background:var(--green-50)"><td><b>Total luaran (judul unik)</b></td>${T.map(t => `<td class="num"><b>${t.started ? t.nAll : "—"}</b></td>`).join("")}</tr>`;

    const yr = ROWS.filter(r => r.ta === CFG.IKU5.TAHUN);
    H.bars(H.$("#ikuProdi"), H.count(yr, r => r.prodi || "—"));
    H.bars(H.$("#ikuDosen"), H.count(yr, r => r.dosen).slice(0, 10));
    H.$$("#ikuDosen .bar-row").forEach(r => r.style.gridTemplateColumns = "minmax(150px,260px) 1fr 40px");
    H.bars(H.$("#ikuMitra"), H.count(yr.filter(r => r.mitraNama), r => r.mitraNama).slice(0, 8));
    H.$$("#ikuMitra .bar-row").forEach(r => r.style.gridTemplateColumns = "minmax(150px,260px) 1fr 40px");

    // kontribusi ke IKU lain
    const DB = A.DB;
    const magang = DB.records.filter(r => /PKL|MAGANG|MBKM|PRAKTEK KERJA|PRAKTIK KERJA|PERTUKARAN/i.test(r.kegiatan || "") && r.sheet === String(CFG.IKU5.TAHUN)).length;
    const cash = DB.records.reduce((a, r) => a + (r.cash || 0), 0);
    const aktif = DB.partners.filter(p => ["Aktif", "Segera Berakhir"].includes(p.status)).length;
    H.$("#ikuLain").innerHTML = `
      <div class="fu Aktif" style="border-left-color:var(--green-700)"><h4>IKU 3 — Mahasiswa berkegiatan di luar prodi</h4><div class="big"><b style="color:var(--green-800)">${magang}</b> kegiatan PKL/magang/MBKM/pertukaran bersama mitra tercatat di tab ${CFG.IKU5.TAHUN}.</div><div class="meta">Magang & pertukaran mahasiswa yang berbasis perjanjian kerja sama dapat diakui untuk IKU 3.</div></div>
      <div class="fu Aktif" style="border-left-color:var(--blue-600)"><h4>IKU 7 — Keterlibatan dalam SDGs (SDG 17 Kemitraan)</h4><div class="big"><b style="color:var(--blue-600)">${aktif}</b> mitra dengan kerja sama aktif.</div><div class="meta">Kerja sama & kemitraan dengan pemerintah, industri, lembaga internasional, dan komunitas termasuk kriteria SDG 17.</div></div>
      <div class="fu Aktif" style="border-left-color:var(--gold-500)"><h4>IKU 9 — Pendapatan non-UKT</h4><div class="big"><b style="color:#6e5420">${cash ? H.rp(cash) : "Belum ada data"}</b> funding cash dari Implementation Arrangement.</div><div class="meta">Pendapatan dari kerja sama & layanan termasuk pendapatan non-UKT. Isi kolom FUNDING CASH di spreadsheet kerjasama.</div></div>`;

    // calon mitra dari laporan luaran
    const cm = new Map();
    ROWS.filter(r => r.calon && r.mitraNama).forEach(r => { const k = r.mitraNama.trim().toLowerCase(); if (!cm.has(k)) cm.set(k, { nama: r.mitraNama.trim(), rows: [] }); cm.get(k).rows.push(r); });
    const box = H.$("#ikuCalonWrap");
    if (box) {
      box.hidden = !cm.size;
      H.$("#ikuCalonList").innerHTML = [...cm.values()].map(c => `<div class="fu Segera"><div style="display:flex;justify-content:space-between;gap:8px"><h4>${H.esc(c.nama)}</h4><span class="tag calon">Calon mitra</span></div>
        <div class="big">${c.rows.length} luaran kolaborasi dilaporkan</div>
        <div class="meta">Dosen: ${H.esc([...new Set(c.rows.map(r => r.dosen))].join(", "))}</div>
        <div class="meta">${c.rows.map(r => "• " + H.esc((r.judul || r.kategori || "").slice(0, 90))).join("<br>")}</div></div>`).join("");
    }
    renderList();
  }

  const LF = { q: "", tw: "", prodi: "", status: "", grup: "" };
  function filteredRows() {
    const q = LF.q.toLowerCase();
    return ROWS.filter(r => (!LF.tw || r.tw === LF.tw) && (!LF.prodi || r.prodi === LF.prodi) && (!LF.status || r.status === LF.status) && (!LF.grup || r.grup === LF.grup) &&
      (!q || [r.judul, r.dosen, r.mitraNama, r.kategori].join(" ").toLowerCase().includes(q)))
      .sort((a, b) => (b.dTgl || 0) - (a.dTgl || 0));
  }
  function renderList() {
    const L = filteredRows();
    H.$("#ikuList tbody").innerHTML = L.map((r, i) => `<tr style="cursor:default">
      <td class="num">${i + 1}</td>
      <td><div class="name">${r.judul ? H.esc(r.judul) : `<i style="color:var(--gray-500)">(judul belum diisi)</i>`}</div>
        <div class="loc">${H.esc(r.kategori)} · ${H.esc(r.grup)}</div>
        ${r.flags.length ? `<div class="loc" style="color:var(--amber-600)">⚠ ${r.flags.map(H.esc).join(" · ")}</div>` : ""}</td>
      <td>${H.esc(r.dosen)}<div class="loc">${H.esc(r.prodi || "")}</div></td>
      <td style="white-space:nowrap">${H.esc(r.tanggal || "")}<div class="loc">${r.tw || ""}</div></td>
      <td>${r.partner ? `<a href="#detail/${r.partner.key}">${H.esc(r.mitraNama)}</a>` : H.esc(r.mitraNama || "—")}${r.calon ? `<div><span class="tag calon">Calon mitra</span></div>` : ""}</td>
      <td><div class="doc-icons">${r.linkLuaran ? `<a href="${H.esc(r.linkLuaran)}" target="_blank" rel="noopener">Luaran</a>` : `<span>Luaran</span>`}${r.linkIa ? `<a href="${H.esc(r.linkIa)}" target="_blank" rel="noopener">IA/PKS</a>` : `<span>IA/PKS</span>`}${r.linkBukti ? `<a href="${H.esc(r.linkBukti)}" target="_blank" rel="noopener">Bukti</a>` : ""}</div></td>
      <td>${stPill(r.status)}${r.catatan ? `<div class="loc">${H.esc(r.catatan)}</div>` : ""}</td></tr>`).join("") || `<tr><td colspan="7" class="empty">Tidak ada data</td></tr>`;
    H.$("#ikuCount").textContent = `${L.length} luaran ditampilkan`;
  }

  function initUI() {
    const opt = (sel, vals) => { H.$(sel).innerHTML = H.$(sel).options[0].outerHTML + vals.map(v => `<option>${H.esc(v)}</option>`).join(""); };
    opt("#ikuFTw", ["TW1", "TW2", "TW3", "TW4"]);
    opt("#ikuFProdi", [...new Set(ROWS.map(r => r.prodi).filter(Boolean))]);
    opt("#ikuFSt", ["Valid", "Menunggu Verifikasi", "Diperbaiki", "Perlu Perbaikan", "Ditolak"]);
    opt("#ikuFGrup", GROUPS.map(g => g[0]));
    [["#ikuQ", "q"], ["#ikuFTw", "tw"], ["#ikuFProdi", "prodi"], ["#ikuFSt", "status"], ["#ikuFGrup", "grup"]].forEach(([s, k]) => H.$(s).addEventListener("input", e => { LF[k] = e.target.value; renderList(); }));
    H.$("#ikuExport").onclick = () => {
      const rows = [["No", "TA", "TW", "Nama Dosen", "Nama PT", "Nama Prodi", "Tanggal Terbit", "Kategori", "Kelompok Luaran", "Judul", "Link Luaran", "Mitra", "Link IA/PKS", "Link Bukti Pemanfaatan", "Status Verifikasi", "Catatan"]];
      filteredRows().forEach((r, i) => rows.push([i + 1, r.ta, r.tw, r.dosen, r.pt || "Universitas Mataram", r.prodi, r.tanggal, r.kategori, r.grup, r.judul, r.linkLuaran, r.mitraNama, r.linkIa, r.linkBukti || "", r.status, r.catatan || ""]));
      H.csvDownload(`IKU5_Luaran_Kerjasama_FATEPA_${new Date().toISOString().slice(0, 10)}.csv`, rows);
    };
    initForm();
  }

  /* ----- Formulir lapor luaran ----- */
  const KATEGORI = {
    "Karya tulis ilmiah": ["Artikel jurnal ilmiah", "Buku akademik", "Chapter dalam buku akademik", "Handbook / guidelines / manual / textbook", "Monograf / ensiklopedia / kamus", "Studi kasus kolaborasi"],
    "Karya terapan": ["Produk fisik", "Produk digital / algoritme", "Prototipe", "Pengembangan invensi bersama mitra"],
    "Karya seni": ["Karya seni visual / audio", "Karya seni audio-visual", "Pertunjukan (performance)"]
  };
  const KRITERIA = {
    "Luaran kerja sama": ["Mitra terlibat aktif sebagai penulis / kontributor data / penyandang dana", "Terbit di jurnal/penerbit bereputasi (Sinta/Scopus/WoS/ISBN)", "Berfokus pada isu strategis / kebutuhan praktis mitra", "Ada dokumen pendukung: MoU/MoA/IA, surat tugas, atau acknowledgment", "Memperoleh sitasi / penghargaan / menjadi rujukan mitra"],
    "Luaran hilirisasi (pemanfaatan/penerapan oleh mitra)": ["Diterapkan/digunakan dalam kebijakan, program, atau proses bisnis mitra", "Diuji coba atau dikomersialisasikan melalui mitra", "Ada surat penerapan / laporan implementasi / bukti komersialisasi / lisensi", "Ada rencana keberlanjutan (maintenance, lisensi, scaling)", "Meningkatkan kapasitas mitra / nilai tambah ekonomi-sosial"]
  };
  function initForm() {
    const f = H.$("#formIku");
    const kel = f.kelompok, kat = f.kategori, jc = f.jenis_capaian;
    const fillKat = () => { kat.innerHTML = `<option value="">— Pilih —</option>` + (KATEGORI[kel.value] || []).map(k => `<option>${k}</option>`).join(""); };
    kel.addEventListener("input", fillKat); fillKat();
    const fillKrit = () => {
      H.$("#ikuKrit").innerHTML = (KRITERIA[jc.value] || []).map(k => `<label><input type="checkbox" value="${H.esc(k)}"> ${H.esc(k)}</label>`).join("") || `<span class="hint">Pilih jenis capaian terlebih dahulu</span>`;
      const hil = /hilirisasi/i.test(jc.value);
      f.link_bukti.required = hil;
      H.$("#ikuBuktiReq").style.display = hil ? "" : "none";
    };
    jc.addEventListener("input", fillKrit); fillKrit();
    f.ta.value = CFG.IKU5.TAHUN;
    // daftar mitra & isi otomatis link IA/PKS
    H.$("#ikuMitraList").innerHTML = [...A.DB.partners].sort((a, b) => a.nama.localeCompare(b.nama)).map(p => `<option value="${H.esc(p.nama)}">${H.esc(p.status)}</option>`).join("");
    f.mitra.addEventListener("input", () => {
      const p = A.DB.partners.find(x => x.nama.toLowerCase() === f.mitra.value.trim().toLowerCase());
      const box = H.$("#ikuMitraInfo");
      if (!p) { box.classList.remove("show"); return; }
      const ia = H.latestDoc(p, "linkIaL") || H.latestDoc(p, "linkPksL") || H.latestDoc(p, "linkMouL");
      if (ia && !f.link_ia.value) f.link_ia.value = ia;
      box.innerHTML = `<b>${H.esc(p.nama)}</b> ${H.pill(p.status)} · berlaku s.d. <b>${H.fmtD(p.akhirTerbaru)}</b>${ia ? `<br>Link IA/PKS terbaru diisikan otomatis — periksa kembali.` : `<br>Belum ada link dokumen di database.`}
        ${["Expired", "Belum Ada Data"].includes(p.status) ? `<div class="alert warn" style="margin:8px 0 0;padding:8px 10px">Dokumen kerja sama mitra ini tidak aktif. IKU 5 mensyaratkan kerja sama resmi — ajukan perpanjangan melalui menu Ajukan Kolaborasi.</div>` : ""}`;
      box.classList.add("show");
    });
    // cek duplikasi judul
    f.judul.addEventListener("input", () => {
      const k = normTitle({ judul: f.judul.value });
      const d = k.length > 12 ? ROWS.find(r => normTitle(r) === k || (r.judul && normTitle(r).startsWith(k.slice(0, 30)) && k.length > 30)) : null;
      H.$("#ikuDup").innerHTML = d ? `⚠️ Judul serupa sudah dilaporkan oleh <b>${H.esc(d.dosen)}</b> (${H.esc(d.status)}). Luaran dihitung per judul — cukup dilaporkan satu kali; cantumkan nama Anda di "dosen lain terlibat".` : "";
    });
    // mode mitra: terdaftar vs calon mitra
    const setMode = () => {
      const calon = f.querySelector("input[name=status_mitra]:checked").value === "Calon Mitra";
      H.$("#ikuMitraTerdaftar").hidden = calon;
      H.$("#ikuCalon").hidden = !calon;
      f.mitra.required = !calon;
      H.$$("[data-calon-req]", f).forEach(el => el.required = calon);
      if (calon) { f.mitra.value = ""; H.$("#ikuMitraInfo").classList.remove("show"); }
    };
    H.$$("input[name=status_mitra]", f).forEach(r => r.addEventListener("change", setMode));
    setMode();
    f.addEventListener("submit", e => {
      e.preventDefault();
      if (f.querySelector("input[name=status_mitra]:checked").value === "Calon Mitra") f.mitra.value = f.calon_nama.value.trim();
      const tgl = f.tanggal.value ? parseTgl(f.tanggal.value) : null;
      f.tw.value = twOf(tgl) || "";
      A.submitForm(f, "iku5");
    });
    f.addEventListener("reset", () => setTimeout(() => { setMode(); fillKat(); fillKrit(); f.ta.value = CFG.IKU5.TAHUN; H.$("#ikuMitraInfo").classList.remove("show"); }, 0));
  }

  window.IKU = {
    async init() { A = window.App; H = A.h; CFG = A.CFG; await load(); initUI(); render(); inited = true; },
    onShow(v) { if (v === "iku" && inited) render(); },
    async reload() { await load(); render(); },
    addLocal(p) {            // tampilkan langsung kiriman terbaru (status menunggu verifikasi)
      ROWS = ROWS.concat(prep([{ id: p.ticket, ta: +p.ta, tw: p.tw, dosen: p.nama, prodi: p.prodi, tanggal: p.tanggal, kategori: p.kategori, kelompok: p.kelompok, judul: p.judul, linkLuaran: p.link_luaran, mitra: p.mitra, statusMitra: p.status_mitra, linkIa: p.link_ia, linkBukti: p.link_bukti, status: "Menunggu Verifikasi" }]));
      render();
    }
  };
})();
