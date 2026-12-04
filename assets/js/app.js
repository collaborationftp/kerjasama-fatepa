/* =========================================================================
   APLIKASI — Database Kerjasama FATEPA UNRAM
   ========================================================================= */
(function () {
  "use strict";
  const CFG = window.APP_CONFIG;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const fmtD = d => d ? `${d.getUTCDate()} ${BLN[d.getUTCMonth()]} ${d.getUTCFullYear()}` : "—";
  const STATUSES = ["Aktif", "Segera Berakhir", "Proses Perpanjangan", "Dalam Proses", "Expired", "Belum Ada Data"];
  const ST_COLOR = { "Aktif": "#1e7d4f", "Segera Berakhir": "#e0a100", "Proses Perpanjangan": "#008fa3", "Dalam Proses": "#5fb9c6", "Expired": "#c62828", "Belum Ada Data": "#8a948f" };
  const stCls = s => ({ "Aktif": "Aktif", "Segera Berakhir": "Segera", "Expired": "Expired", "Proses Perpanjangan": "Proses", "Dalam Proses": "Proses" }[s] || "Belum");
  const pill = s => `<span class="pill st-${stCls(s)}">${esc(s)}</span>`;
  const plural = (n, w) => `${n} ${w}`;
  const rp = n => "Rp " + Math.round(n || 0).toLocaleString("id-ID");
  const rpShort = n => n >= 1e9 ? "Rp " + (n / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + " M" : n >= 1e6 ? "Rp " + (n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt" : rp(n);
  // Samarkan NIM mahasiswa (mis. J1B02310011 → J1B023•••••) bila diaktifkan di config
  const maskNim = t => CFG.MASK_NIM === false || !t ? t : String(t).replace(/\b([A-Z]\d[A-Z]\d{3})\d{3,}\b/g, "$1•••••");

  let DB = null;
  let source = "snapshot";
  let syncedAt = null;

  /* ---------------- Data loading ---------------- */
  async function fetchLive() {
    const out = {};
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    try {
      await Promise.all(Object.entries(CFG.SHEET_GIDS).map(async ([name, gid]) => {
        const url = `https://docs.google.com/spreadsheets/d/${CFG.SHEET_ID}/gviz/tq?tqx=out:csv&gid=${gid}`;
        const r = await fetch(url, { signal: ctrl.signal, credentials: "omit" });
        if (!r.ok) throw new Error("HTTP " + r.status);
        const t = await r.text();
        if (t.trim().startsWith("<")) throw new Error("Bukan CSV (akses ditutup?)");
        out[name] = window.KS.parseCSV(t);
      }));
      return out;
    } finally { clearTimeout(timer); }
  }

  async function load() {
    let raw = window.RAW_SNAPSHOT;
    if (CFG.LIVE_SYNC) {
      try {
        const live = await fetchLive();
        if (Object.keys(live).length >= 5) { raw = live; source = "live"; syncedAt = new Date(); }
      } catch (e) { console.warn("Sinkron live gagal, memakai snapshot:", e); }
    }
    const now = new Date();
    DB = window.KS.build(raw, { today: new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())), warningDays: CFG.WARNING_DAYS });
    DB.byKey = new Map(DB.partners.map(p => [p.key, p]));
  }

  /* ---------------- Utilities ---------------- */
  function count(arr, fn) {
    const c = new Map();
    arr.forEach(x => { const ks = [].concat(fn(x)); ks.forEach(k => { if (k) c.set(k, (c.get(k) || 0) + 1); }); });
    return [...c.entries()].sort((a, b) => b[1] - a[1]);
  }
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("show"), 3200); }
  function bars(el, items, onClick) {
    const max = Math.max(1, ...items.map(i => i[1]));
    el.innerHTML = items.map(([l, v], i) => `<div class="bar-row" data-i="${i}" title="${esc(l)}: ${v}">
      <span class="bar-label">${esc(l)}</span><span class="bar-track"><span class="bar-fill" style="width:${(v / max * 100).toFixed(1)}%;display:block"></span></span><span class="bar-val">${v}</span></div>`).join("") || `<div class="empty">Tidak ada data</div>`;
    if (onClick) $$(".bar-row", el).forEach(r => r.onclick = () => onClick(items[+r.dataset.i][0]));
  }
  function csvDownload(name, rows) {
    const csv = rows.map(r => r.map(c => `"${String(c == null ? "" : c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function docLinks(rec) {
    return [
      ["MoU", rec.noMou, rec.linkMouL],
      ["MoA / PKS", rec.noPks, rec.linkPksL],
      ["IA", rec.noIa, rec.linkIaL],
      ["Laporan", "", rec.laporanL],
      ["Publikasi", "", rec.publikasiL]
    ];
  }
  function latestDoc(p, field) { for (const r of p.records) if (r[field] && r[field].urls.length) return r[field].urls[0]; return null; }

  /* ---------------- Header / meta ---------------- */
  function renderMeta() {
    const dot = $("#syncDot"), txt = $("#syncText");
    if (source === "live") { dot.classList.add("live"); txt.textContent = `Data tersinkron langsung dari Google Sheet · ${syncedAt.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}`; }
    else txt.textContent = `Menampilkan snapshot data per ${fmtD(new Date(window.SNAPSHOT_DATE))}`;
    $("#footSync").textContent = txt.textContent;
    $("#topMail").textContent = CFG.TEAM_EMAIL; $("#topMail").href = "mailto:" + CFG.TEAM_EMAIL;
    $("#footMail").textContent = CFG.CONTACT.email; $("#footMail").href = "mailto:" + CFG.CONTACT.email;
    $("#footAddr").textContent = CFG.CONTACT.address;
    $("#footWeb").href = CFG.CONTACT.web;
    $("#yr").textContent = new Date().getFullYear();
    $$(".team-email").forEach(e => e.textContent = CFG.TEAM_EMAIL);
  }

  /* ---------------- Beranda ---------------- */
  function renderHome() {
    const P = DB.partners;
    const by = s => P.filter(p => s.includes(p.status)).length;
    const negara = new Set([...P.map(p => p.loc && p.loc.country), ...DB.intl.map(i => i.loc && i.loc.country)].filter(Boolean));
    const fu = followUps();
    const kpis = [
      ["Total Mitra FATEPA", P.length, `${DB.records.length} kegiatan/dokumen tercatat`, "", () => go("mitra")],
      ["Kerjasama Aktif", by(["Aktif"]), "masih berlaku", "", () => go("mitra", { status: "Aktif" })],
      ["Segera Berakhir", by(["Segera Berakhir"]), `≤ ${CFG.WARNING_DAYS} hari lagi`, "warn", () => go("tindak-lanjut", { tab: "segera" })],
      ["Perlu Tindak Lanjut", fu.expired.length + fu.proses.length, "expired / proses perpanjangan", "danger", () => go("tindak-lanjut", { tab: "expired" })],
      ["Negara Mitra", negara.size, `termasuk ${DB.intl.length} MoU Internasional UNRAM`, "blue", () => go("mou-unram")]
    ];
    $("#kpis").innerHTML = kpis.map((k, i) => `<div class="kpi ${k[3]}" data-i="${i}" tabindex="0"><div class="v num">${k[1]}</div><div class="l">${k[0]}</div><div class="s">${k[2]}</div></div>`).join("");
    $$("#kpis .kpi").forEach(el => el.onclick = kpis[+el.dataset.i][4]);

    // status stack
    const sc = STATUSES.map(s => [s, P.filter(p => p.status === s).length]).filter(x => x[1]);
    $("#statusStack").innerHTML = `<div class="stack">${sc.map(([s, n]) => `<div title="${s}: ${n} mitra" style="flex:${n};background:${ST_COLOR[s]}"></div>`).join("")}</div>
      <div class="legend">${sc.map(([s, n]) => `<span><i style="background:${ST_COLOR[s]}"></i>${s} <b>${n}</b></span>`).join("")}</div>`;

    bars($("#chartWilayah"), count(P, p => p.wilayah), w => go("mitra", { wilayah: w }));
    bars($("#chartJenis"), count(P, p => p.jenis), j => go("mitra", { jenis: j }));
    bars($("#chartProdi"), count(P, p => p.prodi), pr => go("mitra", { prodi: pr }));
    $("#chartProdi").insertAdjacentHTML("beforeend", `<div class="sub" style="margin:4px 0 0">${P.filter(p => !p.prodi.length).length} mitra belum tercatat prodinya</div>`);
    bars($("#chartNegara"), count(P.filter(p => p.loc), p => p.loc.country).slice(0, 8));
    const keg = count(DB.records, r => r.kegiatan ? r.kegiatan.toUpperCase().replace(/\s+/g, " ").trim() : null).slice(0, 10)
      .map(([k, v]) => [window.KS.titleCase(k), v]);
    bars($("#chartKegiatan"), keg, k => go("mitra", { q: k }));
    $("#chartKegiatan").querySelectorAll(".bar-row").forEach(r => r.style.gridTemplateColumns = "minmax(160px,340px) 1fr 40px");

    // pendanaan IA
    const RS = DB.records, fr = RS.filter(r => r.hasFund);
    const tc = RS.reduce((a, r) => a + r.cash, 0), ti = RS.reduce((a, r) => a + r.inKind, 0);
    const top = [...P].filter(p => p.cash + p.inKind > 0).sort((a, b) => (b.cash + b.inKind) - (a.cash + a.inKind)).slice(0, 6);
    $("#fundCard").innerHTML = `<div class="info-grid" style="margin-bottom:12px">
        <div><small>Funding cash</small><b>${rpShort(tc)}</b></div><div><small>Funding in kind</small><b>${rpShort(ti)}</b></div>
        <div><small>Total pendanaan</small><b>${rpShort(tc + ti)}</b></div><div><small>IA berdata dana</small><b>${fr.length} / ${RS.filter(r => r.noIa || r.linkIaL.urls.length).length}</b></div></div>
      ${tc + ti ? `<div class="stack"><div title="Cash ${rp(tc)}" style="flex:${tc};background:#2357a6"></div><div title="In kind ${rp(ti)}" style="flex:${ti};background:#d3b574"></div></div>
        <div class="legend"><span><i style="background:#2357a6"></i>Cash ${Math.round(tc / (tc + ti) * 100)}%</span><span><i style="background:#d3b574"></i>In kind ${Math.round(ti / (tc + ti) * 100)}%</span></div>
        <h3 style="margin-top:16px">Mitra dengan pendanaan terbesar</h3><div class="bars" id="chartDana"></div>`
      : `<div class="alert info" style="margin:0">Belum ada data pendanaan. Isi kolom <b>FUNDING CASH</b>, <b>FUNDING IN KIND</b>, dan <b>BUKTI PENDANAAN (LAPORAN KEUANGAN)</b> pada spreadsheet untuk setiap IA — ringkasan akan muncul otomatis di sini.</div>`}`;
    if (top.length) {
      bars($("#chartDana"), top.map(p => [p.nama, p.cash + p.inKind]), n => { const p = top.find(x => x.nama === n); p && openPartner(p.key); });
      $$("#chartDana .bar-val").forEach((el, i) => { el.textContent = rpShort(top[i].cash + top[i].inKind); });
      $$("#chartDana .bar-row").forEach(r => r.style.gridTemplateColumns = "minmax(140px,260px) 1fr 90px");
    }

    $("#fundLink").onclick = e => { e.preventDefault(); go("mitra", { dana: "ada" }); };

    // per tahun (tab)
    const yrs = count(DB.records, r => r.sheet).sort((a, b) => a[0].localeCompare(b[0]));
    const mx = Math.max(...yrs.map(y => y[1]));
    $("#chartTahun").innerHTML = `<div class="vbars">${yrs.map(([y, n]) => `<div class="vbar" title="Tab ${y}: ${n} kegiatan"><span class="num">${n}</span><div class="col" style="height:${(n / mx * 100).toFixed(0)}%"></div></div>`).join("")}</div>
      <div class="vlabels">${yrs.map(([y]) => `<span>${y}</span>`).join("")}</div>`;

    // urgent
    const urg = [...fu.segera.slice(0, 4), ...fu.expired.filter(p => p.prioritas === "Tinggi").slice(0, 6)];
    $("#homeUrgent").innerHTML = urg.map(p => `<div class="side-item" data-k="${p.key}"><b>${esc(p.nama)}</b><small>${pill(p.status)} ${p.status === "Segera Berakhir" ? `berakhir ${fmtD(p.akhirTerbaru)}` : `berakhir ${fmtD(p.akhirTerbaru)}`}</small></div>`).join("") || `<div class="empty">Tidak ada</div>`;
    $$("#homeUrgent .side-item").forEach(el => el.onclick = () => openPartner(el.dataset.k));
  }

  /* ---------------- Maps ---------------- */
  const maps = {};
  const mapState = { status: new Set(STATUSES), intl: true, q: "" };

  function pinIcon(color, diamond) {
    return L.divIcon({ className: "", html: `<div class="marker-pin${diamond ? " sq" : ""}" style="background:${color}"></div>`, iconSize: [18, 18], iconAnchor: [9, 9], popupAnchor: [0, -8] });
  }
  function partnerPopup(p) {
    const r0 = p.records[0];
    return `<div class="pop"><h4>${esc(p.nama)}</h4>
      <div class="meta">📍 ${esc(p.loc.place)}${p.loc.approx ? " (perkiraan)" : ""} · ${esc(p.jenis)}</div>
      ${pill(p.status)}
      <div class="row" style="margin-top:8px"><span>Jumlah kegiatan</span><b>${p.records.length}</b></div>
      <div class="row"><span>Berlaku s.d.</span><b>${fmtD(p.akhirTerbaru)}</b></div>
      <div class="row"><span>Prodi</span><b>${p.prodi.join(", ") || "—"}</b></div>
      <div class="row"><span>Kegiatan</span><span style="text-align:right">${esc((p.kegiatan[0] || "—").slice(0, 60))}</span></div>
      <a class="btn btn-primary btn-sm" href="#detail/${p.key}">Lihat rincian & bukti →</a></div>`;
  }
  function intlPopup(i) {
    return `<div class="pop"><h4>${esc(i.nama)}</h4><div class="meta">🌐 MoU tingkat Universitas Mataram · ${esc(i.negara)}</div>${pill(i.status)}
      <div class="row" style="margin-top:8px"><span>Periode</span><b>${esc(i.tahun || "—")}</b></div>
      <div class="row"><span>Bidang</span><span style="text-align:right">${esc(i.bidang.slice(0, 110))}</span></div>
      ${i.ket ? `<div class="row"><span>Keterangan</span><span>${esc(i.ket)}</span></div>` : ""}
      <a class="btn btn-gold btn-sm" style="color:var(--green-900)" href="#kolaborasi">Ajukan kolaborasi →</a></div>`;
  }

  function makeMap(id, opts = {}) {
    const m = L.map(id, { scrollWheelZoom: !!opts.scroll, worldCopyJump: true, minZoom: 2 });
    // Peta dasar tanpa API key: Esri World Street Map (default), citra satelit Esri, dan OpenStreetMap
    const base = {
      "Peta jalan": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
        attribution: "Tiles &copy; Esri — Esri, HERE, Garmin, USGS, NGA, EPA, USDA, NPS", maxZoom: 19 }),
      "Satelit": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        attribution: "Tiles &copy; Esri — Maxar, Earthstar Geographics", maxZoom: 19 }),
      "OpenStreetMap": L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19 })
    };
    base["Peta jalan"].addTo(m);
    // bila layanan Esri gagal dimuat, otomatis pindah ke OpenStreetMap
    let errs = 0;
    base["Peta jalan"].on("tileerror", () => { if (++errs === 6 && m.hasLayer(base["Peta jalan"])) { m.removeLayer(base["Peta jalan"]); base.OpenStreetMap.addTo(m); } });
    L.control.layers(base, null, { position: "topright", collapsed: true }).addTo(m);
    const legend = L.control({ position: "bottomleft" });
    legend.onAdd = () => {
      const d = L.DomUtil.create("div", "map-legend");
      d.innerHTML = ["Aktif", "Segera Berakhir", "Proses Perpanjangan", "Expired", "Belum Ada Data"].map(s => `<div><i style="background:${ST_COLOR[s]}"></i>${s}</div>`).join("") +
        `<div><i style="background:#d3b574;border-radius:2px;transform:rotate(45deg)"></i>MoU Internasional UNRAM</div>`;
      return d;
    };
    legend.addTo(m);
    const views = L.control({ position: "topright" });
    views.onAdd = () => {
      const d = L.DomUtil.create("div", "leaflet-bar");
      d.style.background = "#fff";
      d.innerHTML = [["Lombok", [-8.6, 116.25], 9], ["Indonesia", [-2.5, 117], 5], ["Dunia", [15, 100], 2]]
        .map(([l, c, z]) => `<a href="#" style="width:auto;padding:0 8px;font:600 12px var(--font)" data-c="${c}" data-z="${z}">${l}</a>`).join("");
      L.DomEvent.disableClickPropagation(d);
      d.querySelectorAll("a").forEach(a => a.onclick = e => { e.preventDefault(); m.setView(a.dataset.c.split(",").map(Number), +a.dataset.z); });
      return d;
    };
    views.addTo(m);
    const cluster = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 42, spiderfyOnMaxZoom: true });
    m.addLayer(cluster);
    maps[id] = { m, cluster };
    return maps[id];
  }

  function visiblePartners() {
    const q = mapState.q.toLowerCase();
    return DB.partners.filter(p => p.loc && mapState.status.has(p.status) && (!q || (p.nama + " " + p.loc.place + " " + p.alamat).toLowerCase().includes(q)));
  }
  function visibleIntl() {
    const q = mapState.q.toLowerCase();
    return mapState.intl ? DB.intl.filter(i => i.loc && (!q || (i.nama + " " + i.negara).toLowerCase().includes(q))) : [];
  }

  function fillMap(id) {
    const { cluster } = maps[id];
    cluster.clearLayers();
    const markers = [];
    const P = id === "homeMap" ? DB.partners.filter(p => p.loc) : visiblePartners();
    P.forEach(p => {
      const mk = L.marker([p.loc.lat, p.loc.lng], { icon: pinIcon(ST_COLOR[p.status]), title: p.nama });
      mk.bindPopup(() => partnerPopup(p), { maxWidth: 320 });
      mk._key = p.key; markers.push(mk);
    });
    const I = id === "homeMap" ? DB.intl.filter(i => i.loc) : visibleIntl();
    I.forEach(i => {
      const mk = L.marker([i.loc.lat, i.loc.lng], { icon: pinIcon("#d3b574", true), title: i.nama });
      mk.bindPopup(() => intlPopup(i), { maxWidth: 320 });
      markers.push(mk);
    });
    cluster.addLayers(markers);
    maps[id].markers = markers;
  }

  function renderMapPage() {
    const f = $("#mapFilters");
    const counts = s => DB.partners.filter(p => p.status === s).length;
    f.innerHTML = `<b style="font-size:13px;margin-right:4px">Tampilkan:</b>` + STATUSES.filter(counts).map(s =>
      `<button class="chip ${mapState.status.has(s) ? "on" : ""}" data-s="${s}"><span class="dot" style="background:${ST_COLOR[s]}"></span>${s} (${counts(s)})</button>`).join("") +
      `<button class="chip ${mapState.intl ? "on" : ""}" data-intl="1"><span class="dot" style="background:#d3b574;border-radius:2px"></span>MoU Internasional UNRAM (${DB.intl.length})</button>`;
    $$(".chip", f).forEach(c => c.onclick = () => {
      if (c.dataset.intl) mapState.intl = !mapState.intl;
      else mapState.status.has(c.dataset.s) ? mapState.status.delete(c.dataset.s) : mapState.status.add(c.dataset.s);
      renderMapPage();
    });
    fillMap("fullMap");
    const P = visiblePartners(), I = visibleIntl();
    $("#mapCount").textContent = `${P.length} mitra FATEPA${mapState.intl ? ` + ${I.length} MoU UNRAM` : ""} ditampilkan`;
    $("#mapList").innerHTML = P.sort((a, b) => a.nama.localeCompare(b.nama)).map(p =>
      `<div class="side-item" data-k="${p.key}"><b>${esc(p.nama)}</b><small>${pill(p.status)} 📍 ${esc(p.loc.place)}</small></div>`).join("") +
      I.map((i, n) => `<div class="side-item" data-i="${DB.intl.indexOf(i)}"><b>${esc(i.nama)}</b><small><span class="tag gold">MoU UNRAM</span> 🌐 ${esc(i.negara)} · ${esc(i.tahun)}</small></div>`).join("");
    $$("#mapList .side-item").forEach(el => el.onclick = () => {
      const { m, cluster, markers } = maps.fullMap;
      let mk;
      if (el.dataset.k) mk = markers.find(x => x._key === el.dataset.k);
      else { const it = DB.intl[+el.dataset.i]; mk = markers.find(x => x.options.title === it.nama); }
      if (mk) cluster.zoomToShowLayer(mk, () => mk.openPopup());
    });
  }

  /* ---------------- Database mitra (table) ---------------- */
  const T = { dana: "", q: "", status: "", jenis: "", wilayah: "", prodi: "", tahun: "", sort: "status", dir: -1, page: 1, per: 25 };
  function filtered() {
    const q = T.q.toLowerCase();
    return DB.partners.filter(p => {
      if (T.status && p.status !== T.status) return false;
      if (T.jenis && p.jenis !== T.jenis) return false;
      if (T.wilayah && p.wilayah !== T.wilayah) return false;
      if (T.prodi && !p.prodi.includes(T.prodi)) return false;
      if (T.tahun && !p.tahun.includes(T.tahun)) return false;
      if (T.dana === "ada" && !p.hasFund) return false;
      if (T.dana === "belum" && p.hasFund) return false;
      if (q) {
        if (!p._s) p._s = [p.nama, p.alamat, p.jenis, p.loc && p.loc.place, ...p.records.flatMap(r => [r.mitraRaw, r.noMou, r.noPks, r.noIa, r.kegiatan, r.pelaksana, r.dosen, r.supervisor, r.tglKegiatan])].join(" ").toLowerCase();
        if (!p._s.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const k = T.sort, d = T.dir;
      const v = p => k === "dana" ? p.cash + p.inKind : k === "n" ? p.records.length : k === "akhir" ? (p.akhirTerbaru ? +p.akhirTerbaru : 0) : k === "status" ? window.KS.STATUS_RANK[p.status] * 1e13 + (p.akhirTerbaru ? +p.akhirTerbaru / 1e3 : 0) : k === "prodi" ? p.prodi.join() : (p[k] || "");
      const A = v(a), B = v(b);
      return (A > B ? 1 : A < B ? -1 : a.nama.localeCompare(b.nama)) * d;
    });
  }
  function renderTable() {
    const rows = filtered();
    const pages = Math.max(1, Math.ceil(rows.length / T.per));
    T.page = Math.min(T.page, pages);
    const slice = rows.slice((T.page - 1) * T.per, T.page * T.per);
    $("#tbl tbody").innerHTML = slice.map(p => {
      const dl = [["MoU", "linkMouL"], ["PKS", "linkPksL"], ["IA", "linkIaL"], ["Lap", "laporanL"]].map(([l, f]) => {
        const u = latestDoc(p, f); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="Buka ${l} (dokumen terbaru)">${l}</a>` : `<span title="${l} belum tersedia">${l}</span>`;
      }).join("");
      return `<tr data-k="${p.key}">
        <td><div class="name">${esc(p.nama)}</div><div class="loc">📍 ${esc(p.loc ? p.loc.place : "—")}${p.loc && p.loc.approx ? " (perkiraan)" : ""}</div></td>
        <td>${esc(p.jenis)}</td><td>${esc(p.wilayah)}</td><td>${p.prodi.map(x => `<span class="tag">${x}</span>`).join("") || "—"}</td>
        <td class="num">${p.records.length}</td><td class="num" style="white-space:nowrap">${fmtD(p.akhirTerbaru)}</td>
        <td>${pill(p.status)}</td>
        <td class="num" style="white-space:nowrap">${p.cash + p.inKind ? `<b>${rpShort(p.cash + p.inKind)}</b><div class="loc">Cash ${rpShort(p.cash)} · In kind ${rpShort(p.inKind)}</div>` : p.hasFund ? `<span class="loc">Ada bukti</span>` : `<span class="loc">—</span>`}</td>
        <td><div class="doc-icons">${dl}${(() => { const u = latestDoc(p, "fundBuktiL"); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="Laporan keuangan IA">Keu</a>` : ""; })()}</div></td></tr>`;
    }).join("") || `<tr><td colspan="9" class="empty">Tidak ada mitra yang cocok dengan filter.</td></tr>`;
    $$("#tbl tbody tr[data-k]").forEach(tr => tr.onclick = () => openPartner(tr.dataset.k));
    $("#pgInfo").textContent = `${rows.length} mitra · halaman ${T.page} dari ${pages}`;
    $("#pgBtns").innerHTML = `<button class="btn btn-outline btn-sm" ${T.page <= 1 ? "disabled" : ""} data-p="-1">← Sebelumnya</button><button class="btn btn-outline btn-sm" ${T.page >= pages ? "disabled" : ""} data-p="1">Berikutnya →</button>`;
    $$("#pgBtns button").forEach(b => b.onclick = () => { T.page += +b.dataset.p; renderTable(); window.scrollTo({ top: $("#view-mitra").offsetTop, behavior: "smooth" }); });
    $$("#tbl th[data-sort]").forEach(th => th.querySelector(".arr").textContent = th.dataset.sort === T.sort ? (T.dir > 0 ? "▲" : "▼") : "");
  }
  function initTable() {
    const opt = (sel, vals) => { $(sel).innerHTML = $(sel).options[0].outerHTML + vals.map(v => `<option>${esc(v)}</option>`).join(""); };
    opt("#fStatus", STATUSES.filter(s => DB.partners.some(p => p.status === s)));
    opt("#fJenis", count(DB.partners, p => p.jenis).map(x => x[0]));
    opt("#fWilayah", count(DB.partners, p => p.wilayah).map(x => x[0]));
    opt("#fTahun", [...new Set(DB.records.map(r => r.sheet))].sort());
    const bind = (sel, key) => $(sel).addEventListener("input", e => { T[key] = e.target.value; T.page = 1; renderTable(); });
    bind("#q", "q"); bind("#fStatus", "status"); bind("#fJenis", "jenis"); bind("#fWilayah", "wilayah"); bind("#fProdi", "prodi"); bind("#fTahun", "tahun"); bind("#fDana", "dana");
    $$("#tbl th[data-sort]").forEach(th => th.onclick = () => { if (T.sort === th.dataset.sort) T.dir *= -1; else { T.sort = th.dataset.sort; T.dir = th.dataset.sort === "nama" ? 1 : -1; } renderTable(); });
    $("#btnReset").onclick = () => setTableFilters({});
    $("#btnExport").onclick = () => {
      const rows = [["Nama Mitra", "Jenis", "Wilayah", "Lokasi", "Alamat", "Prodi", "Jumlah Kegiatan", "Berlaku Sejak", "Berlaku s.d.", "Status", "Nomor MoU", "Nomor PKS", "Nomor IA", "Link MoU", "Link PKS", "Link IA", "Link Laporan", "Bentuk Kegiatan", "Tab Rekap", "Funding Cash IA (Rp)", "Funding In Kind IA (Rp)", "Total Pendanaan IA (Rp)", "Link Bukti Pendanaan"]];
      filtered().forEach(p => {
        const r = p.records[0];
        rows.push([p.nama, p.jenis, p.wilayah, p.loc && p.loc.place, p.alamat, p.prodi.join("/"), p.records.length, fmtD(p.awalPertama), fmtD(p.akhirTerbaru), p.status,
          r.noMou, r.noPks, r.noIa, latestDoc(p, "linkMouL"), latestDoc(p, "linkPksL"), latestDoc(p, "linkIaL"), latestDoc(p, "laporanL"), p.kegiatan.join("; "), p.tahun.join(", "), p.cash, p.inKind, p.cash + p.inKind, latestDoc(p, "fundBuktiL")]);
      });
      csvDownload(`Database_Mitra_FATEPA_${new Date().toISOString().slice(0, 10)}.csv`, rows);
    };
  }
  function setTableFilters(f) {
    Object.assign(T, { dana: "", q: "", status: "", jenis: "", wilayah: "", prodi: "", tahun: "", page: 1 }, f);
    $("#q").value = T.q; $("#fStatus").value = T.status; $("#fJenis").value = T.jenis; $("#fWilayah").value = T.wilayah; $("#fProdi").value = T.prodi; $("#fTahun").value = T.tahun; $("#fDana").value = T.dana;
    renderTable();
  }

  /* ---------------- Detail mitra (modal) ---------------- */
  function openPartner(key) {
    const p = DB.byKey.get(key);
    if (!p) return;
    const docHtml = rec => `<div class="docs">${docLinks(rec).map(([t, no, L]) => `<div class="doc"><span class="t">${t}</span>${no ? `<span class="n">${esc(no)}</span>` : ""}
      ${L.urls.length ? L.urls.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">📄 Buka bukti${L.urls.length > 1 ? " " + (i + 1) : ""} ↗</a>`).join("") : `<span class="none">${esc(L.note && L.note !== no ? L.note : "Belum ada tautan")}</span>`}</div>`).join("")}</div>`;
    const fundHtml = r => (!r.noIa && !r.linkIaL.urls.length && !r.hasFund) ? "" : `<div class="fund ${r.hasFund ? "" : "empty-fund"}">
        <div class="fund-h">💰 Pendanaan Implementation Arrangement (IA)${r.noIa ? ` · <span class="n">${esc(r.noIa)}</span>` : ""}</div>
        <div class="fund-grid">
          <div><small>Funding cash</small><b>${r.cash ? rp(r.cash) : `<i>${esc(r.fundCash || "Belum diisi")}</i>`}</b></div>
          <div><small>Funding in kind</small><b>${r.inKind ? rp(r.inKind) : `<i>${esc(r.fundInKind && !r.inKind ? r.fundInKind : "Belum diisi")}</i>`}</b>${r.fundInKindDesc ? `<span class="d">${esc(r.fundInKindDesc)}</span>` : ""}</div>
          <div><small>Total</small><b>${r.cash + r.inKind ? rp(r.cash + r.inKind) : "—"}</b></div>
          <div><small>Bukti pendukung (laporan keuangan)</small>${r.fundBuktiL.urls.length ? r.fundBuktiL.urls.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">📄 Buka laporan keuangan${r.fundBuktiL.urls.length > 1 ? " " + (i + 1) : ""} ↗</a>`).join("<br>") : `<i>${esc(r.fundBuktiL.note || "Belum ada tautan")}</i>`}</div>
        </div></div>`;
    const recHtml = r => {
      const kv = [["Bentuk kegiatan", r.kegiatan], ["Kategori", r.kategori], ["Tanggal kegiatan", r.tglKegiatan], ["Semester", r.semester],
        ["Periode kerjasama", (r.dAwal || r.dAkhir) ? `${fmtD(r.dAwal)} – ${fmtD(r.dAkhir)}` : (r.awal || r.akhir ? `${r.awal || "?"} – ${r.akhir || "?"}` : "")],
        ["Program studi", r.prodi], ["Pelaksana", r.pelaksana], ["Dosen pembimbing", r.dosen], ["Supervisor mitra", r.supervisor],
        ["Kesediaan kerjasama", r.kesediaan], ["Status di spreadsheet", r.statusSheet], ["Alamat", r.alamat]].filter(x => x[1]);
      return `<div class="tl-item ${stCls(r.status)}"><div class="tl-top"><b>${esc(r.kegiatan || "Kegiatan kerjasama")}</b><span>${pill(r.status)} <span class="tag">Tab ${esc(r.sheet)} · baris ${r.row}</span></span></div>
        <dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${esc(maskNim(v))}</dd>`).join("")}</dl>${docHtml(r)}${fundHtml(r)}</div>`;
    };
    const expired = ["Expired", "Proses Perpanjangan"].includes(p.status);
    $("#modalBox").innerHTML = `<div class="modal-head"><button class="modal-close" aria-label="Tutup">×</button>
      <h2>${esc(p.nama)}</h2><div class="meta">${pill(p.status)}<span>📍 ${esc(p.loc ? p.loc.place + (p.loc.country !== "Indonesia" ? ", " + p.loc.country : "") : "—")}</span><span>🏷 ${esc(p.jenis)}</span>${p.kriteria ? `<span>⭐ ${esc(p.kriteria)}</span>` : ""}</div></div>
      <div class="modal-body">
        ${expired ? `<div class="alert warn">⚠️ Dokumen kerjasama terakhir berakhir <b>${fmtD(p.akhirTerbaru)}</b>${p.hariLewat != null ? ` (${p.hariLewat} hari lalu)` : ""}. Mitra ini perlu ditindaklanjuti untuk perpanjangan.</div>` : ""}
        ${p.status === "Segera Berakhir" ? `<div class="alert warn">⏳ Kerjasama akan berakhir <b>${fmtD(p.akhirTerbaru)}</b> (${p.hariSisa} hari lagi). Siapkan perpanjangan.</div>` : ""}
        <div class="info-grid">
          <div><small>Jumlah kegiatan</small><b>${p.records.length}</b></div>
          <div><small>Kerjasama sejak</small><b>${fmtD(p.awalPertama)}</b></div>
          <div><small>Berlaku s.d.</small><b>${fmtD(p.akhirTerbaru)}</b></div>
          <div><small>Prodi</small><b>${p.prodi.join(", ") || "—"}</b></div>
        </div>
        ${p.hasFund ? `<div class="info-grid fund-sum"><div><small>Total funding cash</small><b>${rp(p.cash)}</b></div><div><small>Total funding in kind</small><b>${rp(p.inKind)}</b></div><div><small>Total pendanaan</small><b>${rp(p.cash + p.inKind)}</b></div><div><small>IA dengan data dana</small><b>${p.records.filter(r => r.hasFund).length} dari ${p.records.length}</b></div></div>` : ""}
        <h3 style="font-size:15px;color:var(--green-900)">Riwayat kegiatan & dokumen bukti</h3>
        <div class="timeline">${p.records.map(recHtml).join("")}</div>
        <div class="modal-actions">
          <a class="btn btn-primary" href="#kolaborasi" data-kolab="${p.key}">🤝 Ajukan kolaborasi dengan mitra ini</a>
          ${expired || p.status === "Segera Berakhir" ? `<a class="btn btn-gold" href="#kolaborasi" data-perp="${p.key}">🔁 Ajukan perpanjangan</a>` : ""}
          <button class="btn btn-outline" data-copy>🔗 Salin tautan mitra</button>
          <button class="btn btn-outline" onclick="window.print()">🖨 Cetak</button>
        </div>
      </div>`;
    $("#modal").classList.add("open");
    document.body.style.overflow = "hidden";
    $(".modal-close", $("#modalBox")).onclick = closeModal;
    const k = $("[data-kolab]", $("#modalBox")); if (k) k.onclick = () => { closeModal(); prefillKolab(p, false); };
    const pr = $("[data-perp]", $("#modalBox")); if (pr) pr.onclick = () => { closeModal(); prefillKolab(p, true); };
    $("[data-copy]", $("#modalBox")).onclick = () => {
      const url = location.href.split("#")[0] + "#detail/" + p.key;
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast("Tautan disalin")).catch(() => prompt("Salin tautan:", url));
    };
  }
  function closeModal() {
    $("#modal").classList.remove("open"); document.body.style.overflow = "";
    if (location.hash.startsWith("#detail/")) history.replaceState(null, "", "#" + (lastView || "beranda"));
  }

  /* ---------------- Tindak lanjut ---------------- */
  const PRIO = { Tinggi: 3, Sedang: 2, Rendah: 1 };
  function followUps() {
    const P = DB.partners;
    return {
      expired: P.filter(p => p.status === "Expired"),
      segera: P.filter(p => p.status === "Segera Berakhir").sort((a, b) => a.akhirTerbaru - b.akhirTerbaru),
      proses: P.filter(p => p.status === "Proses Perpanjangan" || p.status === "Dalam Proses"),
      cek: P.filter(p => p.status === "Belum Ada Data")
    };
  }
  const FU = { tab: "expired", q: "", sort: "prio" };
  function renderFollowUp() {
    const fu = followUps();
    $("#navFuCount").textContent = fu.expired.length + fu.segera.length;
    const tabs = [["expired", "Sudah Expired", fu.expired.length], ["segera", "Segera Berakhir", fu.segera.length], ["proses", "Dalam Proses / Perpanjangan", fu.proses.length], ["cek", "Data Perlu Dicek", fu.cek.length + DB.quality.length]];
    $("#fuTabs").innerHTML = tabs.map(([k, l, n]) => `<button class="${FU.tab === k ? "on" : ""}" data-t="${k}">${l}<span class="c">${n}</span></button>`).join("");
    $$("#fuTabs button").forEach(b => b.onclick = () => { FU.tab = b.dataset.t; renderFollowUp(); });
    const hi = fu.expired.filter(p => p.prioritas === "Tinggi").length;
    $("#fuAlert").innerHTML = `⚠️ <div><b>${fu.expired.length} mitra</b> sudah tidak memiliki dokumen kerjasama aktif (${hi} prioritas tinggi) dan <b>${fu.segera.length} mitra</b> akan berakhir dalam ${CFG.WARNING_DAYS} hari. Prioritas <b>Tinggi</b> = berakhir ≤ 1 tahun terakhir atau memiliki ≥ 3 kegiatan; <b>Sedang</b> = 2 kegiatan atau berakhir ≤ 2 tahun.</div>`;

    let list = fu[FU.tab];
    const q = FU.q.toLowerCase();
    if (q) list = list.filter(p => (p.nama + " " + p.jenis + " " + (p.loc && p.loc.place)).toLowerCase().includes(q));
    const s = FU.sort;
    list = [...list].sort((a, b) =>
      s === "recent" ? (b.akhirTerbaru || 0) - (a.akhirTerbaru || 0) :
      s === "old" ? (a.akhirTerbaru || 0) - (b.akhirTerbaru || 0) :
      s === "n" ? b.records.length - a.records.length :
      ((PRIO[b.prioritas] || 0) - (PRIO[a.prioritas] || 0)) || ((b.akhirTerbaru || 0) - (a.akhirTerbaru || 0)));

    let html = list.map(p => {
      const r = p.records[0];
      const info = p.status === "Segera Berakhir" ? `Berakhir <b>${fmtD(p.akhirTerbaru)}</b> — ${p.hariSisa} hari lagi`
        : p.akhirTerbaru ? `Berakhir <b>${fmtD(p.akhirTerbaru)}</b>${p.hariLewat != null ? ` — ${p.hariLewat} hari lalu` : ""}` : `Tanggal akhir belum tercatat`;
      return `<div class="fu ${stCls(p.status)}"><div style="display:flex;justify-content:space-between;gap:8px;align-items:start"><h4>${esc(p.nama)}</h4>${p.prioritas ? `<span class="prio prio-${p.prioritas}">${p.prioritas}</span>` : pill(p.status)}</div>
        <div class="meta">${esc(p.jenis)} · 📍 ${esc(p.loc ? p.loc.place : "—")} · ${plural(p.records.length, "kegiatan")}</div>
        <div class="big">${info}</div>
        <div class="meta">Dokumen terakhir: ${esc(r.noPks || r.noMou || r.noIa || "—")}${p.kegiatan[0] ? " · " + esc(p.kegiatan[0].slice(0, 50)) : ""}</div>
        <div class="acts"><button class="btn btn-outline btn-sm" data-k="${p.key}">Rincian</button>
        <button class="btn btn-gold btn-sm" data-perp="${p.key}">🔁 Proses perpanjangan</button>
        <a class="btn btn-outline btn-sm" href="mailto:${CFG.TEAM_EMAIL}?subject=${encodeURIComponent("Tindak lanjut kerjasama: " + p.nama)}&body=${encodeURIComponent(`Mitra: ${p.nama}\nStatus: ${p.status}\nBerakhir: ${fmtD(p.akhirTerbaru)}\nDokumen terakhir: ${r.noPks || r.noMou || "-"}\n\nCatatan tindak lanjut:\n`)}">✉ Email</a></div></div>`;
    }).join("");
    if (FU.tab === "cek") {
      html += DB.quality.filter(x => !q || x.rec.mitra.toLowerCase().includes(q)).map(({ rec, issues }) => `<div class="fu Belum"><h4>${esc(rec.mitra)}</h4>
        <div class="meta">Tab <b>${esc(rec.sheet)}</b> · baris ${rec.row} · ${esc(rec.kegiatan || "")}</div>
        <div class="big">${issues.map(i => "• " + esc(i)).join("<br>")}</div>
        <div class="acts">${DB.byKey.has(rec.key) ? `<button class="btn btn-outline btn-sm" data-k="${rec.key}">Rincian</button>` : ""}</div></div>`).join("");
    }
    $("#fuList").innerHTML = html || `<div class="empty card">Tidak ada data pada kategori ini 🎉</div>`;
    $$("#fuList [data-k]").forEach(b => b.onclick = () => openPartner(b.dataset.k));
    $$("#fuList [data-perp]").forEach(b => b.onclick = () => prefillKolab(DB.byKey.get(b.dataset.perp), true));
  }
  function initFollowUp() {
    $("#fuQ").addEventListener("input", e => { FU.q = e.target.value; renderFollowUp(); });
    $("#fuSort").addEventListener("input", e => { FU.sort = e.target.value; renderFollowUp(); });
    $("#fuExport").onclick = () => {
      const fu = followUps();
      const rows = [["Kategori", "Prioritas", "Nama Mitra", "Jenis", "Lokasi", "Jumlah Kegiatan", "Berakhir", "Hari Sejak Berakhir", "Nomor Dokumen Terakhir", "Link PKS Terakhir", "Bentuk Kegiatan"]];
      [["Expired", fu.expired], ["Segera Berakhir", fu.segera], ["Proses", fu.proses], ["Belum Ada Data", fu.cek]].forEach(([k, l]) => l.forEach(p => {
        const r = p.records[0];
        rows.push([k, p.prioritas || "", p.nama, p.jenis, p.loc && p.loc.place, p.records.length, fmtD(p.akhirTerbaru), p.hariLewat ?? "", r.noPks || r.noMou || "", latestDoc(p, "linkPksL") || "", p.kegiatan.join("; ")]);
      }));
      csvDownload(`Tindak_Lanjut_Kerjasama_FATEPA_${new Date().toISOString().slice(0, 10)}.csv`, rows);
    };
  }

  /* ---------------- MoU UNRAM ---------------- */
  function renderIntl() {
    const q = $("#iq").value.toLowerCase(), ng = $("#iNeg").value, st = $("#iSt").value;
    const L = DB.intl.filter(i => (!ng || i.negara === ng) && (!st || i.status === st) && (!q || (i.nama + i.negara + i.bidang).toLowerCase().includes(q)));
    $("#itbl tbody").innerHTML = L.map(i => `<tr style="cursor:default"><td class="num">${esc(i.no)}</td><td><div class="name">${esc(i.nama)}</div>${i.ket ? `<div class="loc">📝 ${esc(i.ket)}</div>` : ""}</td>
      <td style="max-width:380px">${esc(i.bidang)}</td><td>${esc(i.negara)}</td><td style="white-space:nowrap">${esc(i.tahun || "—")}</td><td>${pill(i.status)}</td>
      <td><a class="btn btn-outline btn-sm" href="#kolaborasi" data-im="${esc(i.nama)}">Ajukan</a></td></tr>`).join("") || `<tr><td colspan="7" class="empty">Tidak ada data</td></tr>`;
    $$("#itbl [data-im]").forEach(a => a.onclick = () => setTimeout(() => { $("#kolabMitra").value = a.dataset.im + " (MoU UNRAM)"; showPick(); }, 50));
  }
  function initIntl() {
    $("#iNeg").innerHTML += count(DB.intl, i => i.negara).map(x => `<option>${esc(x[0])}</option>`).join("");
    $("#iSt").innerHTML += [...new Set(DB.intl.map(i => i.status))].map(x => `<option>${x}</option>`).join("");
    ["#iq", "#iNeg", "#iSt"].forEach(s => $(s).addEventListener("input", renderIntl));
    renderIntl();
  }

  /* ---------------- Forms ---------------- */
  function prefillKolab(p, perpanjangan) {
    location.hash = "#kolaborasi";
    setTimeout(() => {
      $("#kolabMitra").value = p.nama; showPick();
      if (perpanjangan) {
        $("#formKolab [name=jenis_program]").value = "Perpanjangan / pembaruan dokumen kerjasama";
        $("#formKolab [name=judul]").value = "Perpanjangan kerjasama dengan " + p.nama;
        $$('#formKolab [data-group=dukungan] input').forEach(c => c.checked = c.value === "Perpanjangan MoU / PKS");
      }
      $("#formKolab [name=nama]").focus();
    }, 80);
  }
  function showPick() {
    const v = $("#kolabMitra").value.trim().toLowerCase();
    const p = DB.partners.find(x => x.nama.toLowerCase() === v);
    const box = $("#kolabPick");
    if (!p) { box.classList.remove("show"); return; }
    const exp = ["Expired", "Proses Perpanjangan", "Belum Ada Data"].includes(p.status);
    box.innerHTML = `<b>${esc(p.nama)}</b> ${pill(p.status)}<br>📍 ${esc(p.loc ? p.loc.place : "—")} · ${esc(p.jenis)} · berlaku s.d. <b>${fmtD(p.akhirTerbaru)}</b> · ${p.records.length} kegiatan
      ${exp ? `<div class="alert warn" style="margin:8px 0 0;padding:8px 10px">Dokumen kerjasama mitra ini tidak aktif / belum lengkap. Tim Kerjasama akan memproses perpanjangan sebelum program berjalan.</div>` : ""}
      <div style="margin-top:6px"><a href="#detail/${p.key}">Lihat rincian mitra →</a></div>`;
    box.classList.add("show");
  }
  function collect(form) {
    const fd = new FormData(form); const o = {};
    for (const [k, v] of fd.entries()) if (k !== "website_hp" && k !== "setuju") o[k] = v;
    $$("[data-group]", form).forEach(g => o[g.dataset.group] = $$("input:checked", g).map(c => c.value).join("; "));
    return o;
  }
  function validate(form) {
    let ok = true;
    $$(".field", form).forEach(f => f.classList.remove("invalid"));
    $$("[required]", form).forEach(inp => {
      const f = inp.closest(".field");
      let bad = inp.type === "checkbox" ? !inp.checked : !inp.value.trim();
      if (!bad && inp.type === "email") bad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inp.value);
      if (bad) { ok = false; if (f) f.classList.add("invalid"); else if (inp.type === "checkbox") $("[data-agree]", form).classList.add("invalid"); }
    });
    $$("[data-group][data-req]", form).forEach(g => { if (!$$("input:checked", g).length) { ok = false; g.closest(".field").classList.add("invalid"); } });
    if (form.id === "formUsulan") {
      const g = $('[data-group="ruang_lingkup"]', form);
      if (!$$("input:checked", g).length) { ok = false; g.closest(".field").classList.add("invalid"); }
    }
    if (form.id === "formKolab") {
      const v = $("#kolabMitra").value.trim().toLowerCase();
      const known = DB.partners.some(p => p.nama.toLowerCase() === v) || /\(mou unram\)$/.test(v);
      if (!known) { ok = false; $("#kolabMitra").closest(".field").classList.add("invalid"); }
    }
    if (!ok) { const first = $(".field.invalid", form); first && first.scrollIntoView({ behavior: "smooth", block: "center" }); toast("Mohon lengkapi isian yang ditandai"); }
    return ok;
  }
  const LABELS = {
    nama: "Nama pemohon", nip: "NIP/NIDN", prodi: "Program studi", jabatan: "Jabatan", email: "Email", wa: "WhatsApp", status_pemohon: "Status pemohon",
    mitra: "Mitra", jenis_mitra: "Jenis mitra", negara: "Negara", alamat: "Alamat", website: "Website", cp_nama: "Narahubung", cp_email: "Email narahubung", cp_telp: "Telp narahubung",
    komunikasi: "Komunikasi awal", ruang_lingkup: "Ruang lingkup", dokumen: "Dokumen diusulkan", target: "Target waktu", deskripsi: "Deskripsi", lampiran: "Lampiran",
    jenis_program: "Jenis program", dharma: "Kategori Tri Dharma", judul: "Judul program", mulai: "Rencana mulai", selesai: "Rencana selesai", n_dosen: "Jumlah dosen",
    ta: "Tahun anggaran", tw: "Triwulan", tanggal: "Tanggal terbit", jenis_capaian: "Jenis capaian", kelompok: "Kelompok luaran", kategori: "Kategori", indeksasi: "Indeksasi",
    link_luaran: "Link luaran", link_ia: "Link IA/PKS", link_bukti: "Link bukti pemanfaatan", peran_mitra: "Peran mitra", kriteria: "Kriteria dipenuhi", dosen_lain: "Dosen lain terlibat", keterangan: "Keterangan", status_mitra: "Status mitra",
    calon_nama: "Calon mitra", calon_jenis: "Jenis calon mitra", calon_negara: "Negara calon mitra", calon_alamat: "Alamat calon mitra", calon_website: "Website calon mitra",
    calon_cp: "Narahubung calon mitra", calon_email: "Email narahubung", calon_telp: "Telp narahubung", calon_dokumen: "Rencana dokumen", calon_keterangan: "Riwayat & rencana kolaborasi",
    n_mhs: "Jumlah mahasiswa", dana: "Pendanaan", est_cash: "Estimasi funding cash (Rp)", est_inkind: "Estimasi funding in kind", tim: "Anggota tim", dukungan: "Dukungan dibutuhkan"
  };
  async function submitForm(form, type) {
    if (form.website_hp.value) return; // bot
    if (!validate(form)) return;
    const data = collect(form);
    const prefix = { usulan: "USL", kolaborasi: "KLB", iku5: "IKU" }[type];
    const d = new Date();
    const ticket = `${prefix}-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const payload = { type, ticket, submittedAt: d.toISOString(), page: location.href, ...data };
    const title = { usulan: "Usulan Inisiasi Kerjasama Baru", kolaborasi: "Permohonan Kolaborasi dengan Mitra", iku5: "Laporan Luaran IKU 5" }[type];
    if (type === "kolaborasi") { const p = DB.partners.find(x => x.nama.toLowerCase() === (data.mitra || "").toLowerCase()); if (p) { payload.mitra_status = p.status; payload.mitra_berlaku = fmtD(p.akhirTerbaru); } }
    const btn = $("button[type=submit]", form); btn.dataset.label = btn.dataset.label || btn.textContent; btn.disabled = true; btn.textContent = "Mengirim…";
    let mode = "script";
    try {
      if (CFG.APPS_SCRIPT_URL) {
        await fetch(CFG.APPS_SCRIPT_URL, { method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
      } else {
        mode = "mailto";
        const body = `${title}\nNo. tiket: ${ticket}\n\n` + Object.entries(data).filter(([, v]) => v).map(([k, v]) => `${LABELS[k] || k}: ${v}`).join("\n") +
          (payload.mitra_status ? `\nStatus mitra di database: ${payload.mitra_status} (berlaku s.d. ${payload.mitra_berlaku})` : "");
        location.href = `mailto:${CFG.TEAM_EMAIL}?cc=${encodeURIComponent(data.email || "")}&subject=${encodeURIComponent(`[${ticket}] ${title}: ${data.mitra || data.judul || ""}`)}&body=${encodeURIComponent(body.slice(0, 1800))}`;
      }
      form.style.display = "none";
      const ok = document.createElement("div");
      ok.className = "card success";
      ok.innerHTML = `<div class="ic">✓</div><h2 style="color:var(--green-900)">${mode === "script" ? (type === "iku5" ? "Terima kasih, luaran IKU 5 tercatat!" : "Terima kasih, permohonan terkirim!") : "Email permohonan telah disiapkan"}</h2>
        <p>Nomor tiket Anda: <span class="ticket">${ticket}</span></p>
        <p style="color:var(--gray-700);max-width:560px;margin:10px auto">${mode === "script"
          ? (type === "iku5" ? `Data masuk ke basis data IKU 5 dengan status <b>Menunggu Verifikasi</b>. Setelah diverifikasi Tim Kerjasama, luaran dihitung otomatis pada capaian IKU 5. Salinan konfirmasi dikirim ke <b>${esc(data.email)}</b>.` : `Tim Kerjasama FATEPA (${esc(CFG.TEAM_EMAIL)}) telah menerima permohonan Anda dan akan menindaklanjuti. Salinan konfirmasi dikirim ke <b>${esc(data.email)}</b>.`)
          : `Aplikasi email Anda terbuka dengan isi permohonan. <b>Tekan “Kirim”</b> di aplikasi email untuk meneruskan ke ${esc(CFG.TEAM_EMAIL)}. Jika aplikasi email tidak terbuka, kirim manual ke alamat tersebut dengan menyebutkan nomor tiket.`}</p>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px"><a class="btn btn-primary" href="${type === "iku5" ? "#iku" : "#beranda"}">${type === "iku5" ? "Lihat capaian IKU" : "Kembali ke beranda"}</a><button class="btn btn-outline" data-again>Isi formulir lain</button></div>`;
      form.after(ok);
      $("[data-again]", ok).onclick = () => { ok.remove(); form.reset(); form.style.display = ""; $("#kolabPick").classList.remove("show"); if (type === "iku5" && window.IKU) window.IKU.reload(); };
      if (type === "iku5" && mode === "script" && window.IKU) window.IKU.addLocal(payload);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toast("Gagal mengirim. Periksa koneksi atau hubungi " + CFG.TEAM_EMAIL);
    } finally { btn.disabled = false; btn.textContent = btn.dataset.label || btn.textContent; }
  }
  function initForms() {
    $("#mitraList").innerHTML = [...DB.partners].sort((a, b) => a.nama.localeCompare(b.nama)).map(p => `<option value="${esc(p.nama)}">${esc(p.status)} · ${esc(p.loc ? p.loc.place : "")}</option>`).join("") +
      DB.intl.filter(i => i.status !== "Expired").map(i => `<option value="${esc(i.nama)} (MoU UNRAM)">MoU UNRAM · ${esc(i.negara)}</option>`).join("");
    $("#kolabMitra").addEventListener("input", showPick);
    $("#formUsulan").addEventListener("submit", e => { e.preventDefault(); submitForm(e.target, "usulan"); });
    $("#formKolab").addEventListener("submit", e => { e.preventDefault(); submitForm(e.target, "kolaborasi"); });
    $$("form").forEach(f => f.addEventListener("input", e => { const fl = e.target.closest(".field"); fl && fl.classList.remove("invalid"); }));
    // cek duplikasi usulan
    $("#usulMitra").addEventListener("input", e => {
      const v = e.target.value.trim().toLowerCase();
      const words = v.split(/\s+/).filter(w => w.length > 3 && !["universitas", "fakultas", "university", "dinas", "balai"].includes(w));
      const hits = v.length < 4 ? [] : DB.partners.filter(p => { const n = p.nama.toLowerCase(); return n.includes(v) || (words.length && words.every(w => n.includes(w))); }).slice(0, 4);
      const ih = v.length < 4 ? [] : DB.intl.filter(i => i.nama.toLowerCase().includes(v)).slice(0, 2);
      $("#usulDup").innerHTML = (hits.length || ih.length) ? `⚠️ Mitra serupa sudah ada: ` + hits.map(p => `<a href="#detail/${p.key}">${esc(p.nama)}</a> (${p.status})`).join(", ") + (ih.length ? (hits.length ? ", " : "") + ih.map(i => `${esc(i.nama)} (MoU UNRAM ${esc(i.tahun)})`).join(", ") : "") : "";
    });
  }

  /* ---------------- Router ---------------- */
  let lastView = "beranda";
  const VIEWS = ["beranda", "peta", "mitra", "tindak-lanjut", "iku", "lapor-iku", "mou-unram", "usulan", "kolaborasi"];
  function go(view, params) {
    if (view === "mitra" && params) setTableFilters(params);
    if (view === "tindak-lanjut" && params && params.tab) { FU.tab = params.tab; renderFollowUp(); }
    location.hash = "#" + view;
  }
  function route() {
    const h = decodeURIComponent(location.hash.slice(1)) || "beranda";
    if (h.startsWith("detail/")) {
      if (!$(".view.active")) show("mitra");
      openPartner(h.slice(7));
      return;
    }
    closeModalSilently();
    show(VIEWS.includes(h) ? h : "beranda");
  }
  function closeModalSilently() { $("#modal").classList.remove("open"); document.body.style.overflow = ""; }
  function show(v) {
    lastView = v;
    $$(".view").forEach(s => s.classList.toggle("active", s.id === "view-" + v));
    $$("nav.main a").forEach(a => a.classList.toggle("active", a.dataset.view === v));
    $("#mainNav").classList.remove("open");
    window.scrollTo(0, 0);
    if (v === "beranda") { if (!maps.homeMap) { makeMap("homeMap"); fillMap("homeMap"); maps.homeMap.m.setView([-4, 116], 4); } setTimeout(() => maps.homeMap.m.invalidateSize(), 50); }
    if (v === "peta") {
      if (!maps.fullMap) { makeMap("fullMap", { scroll: true }); renderMapPage(); maps.fullMap.m.setView([-4, 116], 4); }
      setTimeout(() => maps.fullMap.m.invalidateSize(), 50);
    }
    if (window.IKU) window.IKU.onShow(v);
    document.title = ({ iku: "Capaian IKU 5", "lapor-iku": "Lapor Luaran IKU 5", beranda: "Beranda", peta: "Peta Sebaran", mitra: "Database Mitra", "tindak-lanjut": "Tindak Lanjut", "mou-unram": "MoU UNRAM", usulan: "Usulan Mitra Baru", kolaborasi: "Ajukan Kolaborasi" }[v]) + " · Database Kerjasama FATEPA UNRAM";
  }

  /* ---------------- Init ---------------- */
  async function init() {
    await load();
    window.App = { DB, openPartner, CFG, go, submitForm, h: { $, $$, esc, fmtD, bars, csvDownload, toast, rp, rpShort, pill, count, latestDoc } };
    $("#ikuTargetTxt") && ($("#ikuTargetTxt").textContent = CFG.IKU5.TARGET + "%");
    if (window.IKU) await window.IKU.init();
    renderMeta();
    initTable(); renderTable();
    initFollowUp(); renderFollowUp();
    initIntl();
    initForms();
    renderHome();
    $("#menuToggle").onclick = () => $("#mainNav").classList.toggle("open");
    $("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#modal").classList.contains("open")) closeModal(); });
    window.addEventListener("hashchange", route);
    route();
    $("#loading").classList.add("hide");
  }
  init().catch(e => { console.error(e); $("#loading .inner div").textContent = "Gagal memuat data: " + e.message; });
})();
