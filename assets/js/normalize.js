/* =========================================================================
   NORMALISASI DATA — menggabungkan 6 tab spreadsheet menjadi satu basis data
   ========================================================================= */
(function () {
  "use strict";

  /* ---------- 1. Penyeragaman nama mitra (typo / variasi penulisan) ---------- */
  // kunci = pola (regex, dicocokkan ke nama UPPERCASE), nilai = nama baku
  const ALIASES = [
    [/^A[N]?GRO JAMUR LOMBOK/, "Agro Jamur Lombok"],
    [/^BADAN RISET DAN INOVASI DAERAH/, "Badan Riset dan Inovasi Daerah (BRIDA) NTB"],
    [/DESA LANTAN/, "Desa Lantan, Kec. Batukliang Utara"],
    [/KARANG SIDEMEN/, "Desa Karang Sidemen, Kec. Batukliang Utara"],
    [/DESA SANDIK/, "Desa Sandik, Kec. Batu Layar"],
    [/DASAN GERES/, "Desa Dasan Geres, Kec. Gerung"],
    [/DESA PAKUAN/, "Desa Pakuan, Kec. Narmada"],
    [/DESA PEMEPEK/, "Desa Pemepek, Kec. Pringgarata"],
    [/CBSU|CENTRAL BICOL/, "Central Bicol State University of Agriculture (CBSUA), Philippines"],
    [/DAVIS/, "Department of Chemical Engineering, University of California, Davis"],
    [/(PERTANIAN UMMAT|PERTANIAN,? UNIVERSITAS MUHAMMADIYAH MATARAM)/, "Fakultas Pertanian, Universitas Muhammadiyah Mataram"],
    [/PERTANIAN,? UNIVERSITAS SEBELAS MAR[AE]T/, "Fakultas Pertanian, Universitas Sebelas Maret"],
    [/PERTANIAN,? UNIVERSITAS TRUNOJOYO/, "Fakultas Pertanian, Universitas Trunojoyo Madura"],
    [/PERTANIAN,? UNIVERSITAS WARMADEWA/, "Fakultas Pertanian, Universitas Warmadewa"],
    [/PERTANIAN,? (UNTIRTA|UNIVERSITAS SULTAN AGENG)/, "Fakultas Pertanian, Universitas Sultan Ageng Tirtayasa"],
    [/PERTANIAN,? UNIVERSITAS KHAIRUN/, "Fakultas Pertanian, Universitas Khairun"],
    [/SAINS? DAN TEKNOLOGI,? UNIVERSITAS TERBUKA/, "Fakultas Sains dan Teknologi, Universitas Terbuka"],
    [/PEMBANGUNAN NASIONAL.{0,3}VETERAN/, "Fakultas Teknik, UPN \"Veteran\" Jawa Timur"],
    [/(FTIK|TEKNIK DAN ILMU KOMPUTER),? UNIVERSITAS BAKRIE/, "Fakultas Teknik dan Ilmu Komputer, Universitas Bakrie"],
    [/TEKNOLOGI [IU]NDUSTRI PERTANIAN,? UNIVERSITAS PADJA?DJARAN/, "Fakultas Teknologi Industri Pertanian, Universitas Padjadjaran"],
    [/PERTANIAN,? INSTITUT PERTANIAN STIPER/, "Fakultas Teknologi Pertanian, INSTIPER Yogyakarta"],
    [/TEKNOLOGI PERTANIAN,? UNIVERSITAS GA[DJ]+AH MADA/, "Fakultas Teknologi Pertanian, Universitas Gadjah Mada"],
    [/TEKNOLOGI PERTANIAN,? UNIVERSITAS JEMBER/, "Fakultas Teknologi Pertanian, Universitas Jember"],
    [/WIDYA MANDAL/, "Fakultas Teknologi Pertanian, Universitas Katolik Widya Mandala Surabaya"],
    [/TEKNOLOGI PERTANIAN,? \(UTS\)|TEKNOLOGI PERTANIAN,? UNIVERSITAS TEKNOLOGI SUMBAWA/, "Fakultas Teknologi Pertanian, Universitas Teknologi Sumbawa"],
    [/INSTITUT TEKNOLOGI INDONESIA/, "Institut Teknologi Indonesia (ITI)"],
    [/KYUNGPOOK/, "Kyungpook National University, Republic of Korea"],
    [/^M[AO]EJO UNIVERSITY/, "Maejo University, Thailand"],
    [/^PUSLITKOKA/, "Pusat Penelitian Kopi dan Kakao Indonesia (Puslitkoka)"],
    [/^SALAMA NUSAN/, "Salama Nusantara (Industri Obat dan Biofarmaka)"],
    [/YAYASAN RUMAH ENERG/, "Yayasan Rumah Energi"],
    [/HARKAT MAKMUR/, "UD Harkat Makmur"],
    [/KING AREN/, "UMKM King Aren"],
    [/LBS MANDIRI/, "UD LBS Mandiri, Lombok Barat"],
    [/^PT\. AEROFOOD INDONESIA \(GARUDA INDONESIA GROUP\)$/, "PT. Aerofood Indonesia (Garuda Indonesia Group) Lombok"],
    [/^BPOM MATARAM$|BALAI PENGAWAS OBAT DAN MAKANAN DI MATARAM/, "Balai Besar POM di Mataram"],
    [/UNIVERSITI SAIN/, "Universiti Sains Malaysia"],
    [/NATIONAL UNIVERSITY OF SINGAPU/, "National University of Singapore"],
    [/CHIANG MAI UNIVERSITY/, "Chiang Mai University, Thailand"],
    [/UNIVERSITI PUTRA MALAYSIA/, "Universiti Putra Malaysia"],
    [/SHANGRAO/, "Shangrao Normal University, China"],
    [/BALAI PENGKAJ/, "Balai Pengkajian Teknologi Pertanian (BPTP) NTB"],
    [/DINAS PERINDUSTRIAN \.?NTB/, "Dinas Perindustrian Provinsi NTB"],
    [/PERTANIAN INIVERSITAS BRAWIJAYA/, "Fakultas Pertanian, Universitas Brawijaya"],
    [/BALAI BESAR PENERAMPAN/, null] // diproses oleh title case
  ];

  const KEEP_UPPER = ["PT", "PT.", "CV", "CV.", "UD", "UD.", "UKM", "UMKM", "NTB", "BUMN", "BUMDES", "BMKG", "BPOM", "BKKBN", "RRI", "MUI", "LPPOM", "SMKN", "SMA", "MAN", "KLU", "UPN", "UTS", "UGM", "IPB", "ITI", "LPH", "LSSMT", "BRMP", "BRIDA", "BPSKL", "BSPJI", "SPPO", "PPJI", "EPM", "FKBC", "GUNISA", "PG.", "PBI", "P4S", "LPMP", "ACS", "DIY", "XII", "II", "III", "IV", "QS", "SEAMEO", "SEAMEO-BIOTROP", "SEAMEORECFAN", "FTIK", "UNTIRTA", "UMMAT", "(UTS)", "(BSF)", "(EPM)", "(LPMP)", "(SPPO)", "(PPJI)", "(FKBC)", "(GUNISA)", "(RRI)", "(BSPJI)", "(P4S)", "(ITI)", "TBK.,", "PERTETA", "PGRI", "PP", "IPB", "PKL", "MBKM", "MOU", "MOA", "FGD", "TTD", "KKN", "DUDI", "&", "PKS", "IA", "UNRAM", "FATEPA"];
  const LOWER = ["dan", "di", "of", "the", "and", "untuk"];

  function titleCase(s) {
    return s.split(/\s+/).map((w, i) => {
      const up = w.toUpperCase();
      if (KEEP_UPPER.includes(up) || KEEP_UPPER.includes(up.replace(/[,.]$/, ""))) return up;
      if (i > 0 && LOWER.includes(w.toLowerCase())) return w.toLowerCase();
      return w.toLowerCase().replace(/(^|[-("“\/])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase());
    }).join(" ").replace(/\s+,/g, ",").replace(/,(\S)/g, ", $1");
  }

  function canonicalName(raw) {
    const up = raw.toUpperCase().replace(/^(UKM|UMKM|UD|PT|CV)\.(?=\S)/, "$1. ").replace(/(PROV)\.(?=\S)/, "$1. ").replace(/,(?=\S)/g, ", ").replace(/\)(?=\w)/g, ") ").replace(/\s+/g, " ").trim();
    for (const [re, name] of ALIASES) if (name && re.test(up)) return name;
    return titleCase(up);
  }
  const keyOf = (name) => name.toUpperCase().replace(/[^A-Z0-9]/g, "");

  /* ---------- 2. Gazetteer — koordinat perkiraan berdasarkan nama & alamat ---------- */
  // [pola, lat, lng, label lokasi, negara]
  const GAZ = [
    // Internasional (spesifik dulu)
    [/DAVIS/, 38.5382, -121.7617, "Davis, California", "Amerika Serikat"],
    [/COLORADO/, 40.0076, -105.2659, "Colorado", "Amerika Serikat"],
    [/HOOPER/, 38.9072, -77.0369, "Amerika Serikat", "Amerika Serikat"],
    [/KYUNGPOOK|DAEGU/, 35.8903, 128.6122, "Daegu", "Korea Selatan"],
    [/BUSAN/, 35.1796, 129.0756, "Busan", "Korea Selatan"],
    [/SEOUL/, 37.4599, 126.9519, "Seoul", "Korea Selatan"],
    [/CHODANG/, 34.9926, 126.4646, "Muan", "Korea Selatan"],
    [/PUTRA MALAYSIA|SERDANG/, 2.9997, 101.7072, "Serdang, Selangor", "Malaysia"],
    [/SAINS? MALAYSIA|KELANTAN/, 6.1254, 102.2381, "Kelantan", "Malaysia"],
    [/INTI INTERNATIONAL/, 2.8150, 101.7580, "Nilai, Negeri Sembilan", "Malaysia"],
    [/SULTAN IDRIS|UPSI/, 3.6853, 101.5236, "Tanjong Malim, Perak", "Malaysia"],
    [/UTARA MALAYSIA/, 6.4570, 100.5050, "Sintok, Kedah", "Malaysia"],
    [/TEKNOLOGI MARA|UITM/, 3.0698, 101.4996, "Shah Alam", "Malaysia"],
    [/KEBANGSAAN MALAYSIA/, 2.9290, 101.7770, "Bangi", "Malaysia"],
    [/JOHOR/, 1.4927, 103.7414, "Johor", "Malaysia"],
    [/MAEJO|M[AO]EJO/, 18.8964, 99.0129, "Chiang Mai", "Thailand"],
    [/CHIANG MAI/, 18.8040, 98.9520, "Chiang Mai", "Thailand"],
    [/WALAILAK/, 8.6434, 99.8986, "Nakhon Si Thammarat", "Thailand"],
    [/YALA/, 6.5400, 101.2800, "Yala", "Thailand"],
    [/SINGAPU|SINGAPORE|SKILIO/, 1.2966, 103.7764, "Singapura", "Singapura"],
    [/SHANGRAO|SANGRAO/, 28.4550, 117.9430, "Shangrao, Jiangxi", "Tiongkok"],
    [/HEBEI/, 38.0428, 114.5149, "Hebei", "Tiongkok"],
    [/OCEANOGRAPHY/, 24.4798, 118.0894, "Xiamen", "Tiongkok"],
    [/HOPE EDUCATION|RUIPAN/, 30.6570, 104.0660, "Chengdu", "Tiongkok"],
    [/PHILIP|CAMARINES|CAMARINAS|BICOL/, 13.5840, 123.2740, "Pili, Camarines Sur", "Filipina"],
    [/PERTH|MURDOCH|WASTEPLANT/, -32.0670, 115.8350, "Perth", "Australia"],
    [/JAMES COOK/, -19.3290, 146.7590, "Townsville", "Australia"],
    [/ACIAR|RED MEAT|SUN CABLE/, -35.2809, 149.1300, "Canberra", "Australia"],
    [/TIMOR LESTE/, -8.5569, 125.5603, "Dili", "Timor Leste"],
    [/TOHOKU/, 38.2537, 140.8350, "Sendai", "Jepang"],
    [/RYUKYU/, 26.2533, 127.7660, "Okinawa", "Jepang"],
    [/KYOTO/, 35.0262, 135.7808, "Kyoto", "Jepang"],
    [/TAKETA|OITA/, 32.9737, 131.3980, "Taketa, Oita", "Jepang"],
    [/GENETICS/, 35.0896, 138.9500, "Mishima", "Jepang"],
    [/INFECTIOUS/, 35.7010, 139.7190, "Tokyo", "Jepang"],
    [/YAMAMOTO|SAWAYAKA/, 35.6762, 139.6503, "Jepang", "Jepang"],
    [/LEIBNIZ|ZMT/, 53.1090, 8.8490, "Bremen", "Jerman"],
    [/KONSTANZ/, 47.6890, 9.1870, "Konstanz", "Jerman"],
    [/PUM|DIASPORA GLOBAL|NETHERLAND/, 52.0907, 5.1214, "Belanda", "Belanda"],
    [/BIALYSTOK/, 53.1325, 23.1688, "Białystok", "Polandia"],
    [/COLLEGIUM CIVITAS|POLAND/, 52.2297, 21.0122, "Warsawa", "Polandia"],
    [/USKUDAR|TURKEY/, 41.0256, 29.0150, "Istanbul", "Turki"],
    [/MICHELSEN|NORWAY/, 60.3913, 5.3221, "Bergen", "Norwegia"],
    [/SAVANI|GUJARAT/, 21.1702, 72.8311, "Surat, Gujarat", "India"],
    [/PALESTINE/, -6.1950, 106.8310, "Kedubes Palestina, Jakarta", "Palestina"],
    [/ISLAMIC RELIEF CANADA|CANADA/, 43.6532, -79.3832, "Kanada", "Kanada"],
    [/PURAWORKA|CODOS|GLOBAL INITIATIVE|SWITZERLAND/, 46.2044, 6.1432, "Swiss", "Swiss"],
    [/PARIS|PANTHEON/, 48.8462, 2.3448, "Paris", "Prancis"],
    [/GRIDWIZ|RPLAY|ECO PEACE/, 37.5665, 126.9780, "Korea Selatan", "Korea Selatan"],
    [/SINO EDUCATION|DAGANG NET|INSAF/, 3.1390, 101.6869, "Kuala Lumpur", "Malaysia"],
    [/CHIANG MAI RAJABHAT/, 18.8080, 98.9870, "Chiang Mai", "Thailand"],

    // NTB — Lombok & Sumbawa
    [/NYUR LEMBANG|DASAN TERENG/, -8.5930, 116.2250, "Narmada, Lombok Barat", "Indonesia"],
    [/DESA MALAKA|GRIYA TRIGONA|PUTRA UATARA/, -8.4100, 116.0950, "Pemenang, Lombok Utara", "Indonesia"],
    [/KERONGKONG/, -8.5500, 116.6000, "Suralaga, Lombok Timur", "Indonesia"],
    [/RANGGAGATA/, -8.8000, 116.2000, "Praya Barat Daya, Lombok Tengah", "Indonesia"],
    [/PENGSONG/, -8.6370, 116.1150, "Labuapi, Lombok Barat", "Indonesia"],
    [/DODOKAN|REMBIGA|SASAK MAIK|AL-AZHAR$|ISLAM AL-AZHAR|ARISTA/, -8.5650, 116.1000, "Kota Mataram", "Indonesia"],
    [/NANO CENTER/, -6.3480, 106.6650, "Tangerang Selatan", "Indonesia"],
    [/VENA ENERGY|INFRASTRUKTUR TERBARUKAN/, -6.2250, 106.8090, "Jakarta", "Indonesia"],
    [/GILI AIR|WINDMOLEN/, -8.3570, 116.0820, "Gili Air, Lombok Utara", "Indonesia"],
    [/TALIWANG|CORDOVA|SUMBAWA BARAT/, -8.7430, 116.8550, "Taliwang, Sumbawa Barat", "Indonesia"],
    [/TEKNOLOGI SUMBAWA|OLAT MARAS|SUMBAWA/, -8.5080, 117.4350, "Sumbawa Besar", "Indonesia"],
    [/DOMPU|WOJA/, -8.5370, 118.4630, "Dompu", "Indonesia"],
    [/BIMA HUTANA/, -8.4600, 118.7270, "Bima", "Indonesia"],
    [/PRAYA|BATUJAI|BANDARA INT\. LOMBOK|AEROFOOD.*LOMBOK/, -8.7570, 116.2770, "Praya, Lombok Tengah", "Indonesia"],
    [/BATUKLIANG|BATU KLIANG|KARANG SIDEMEN|DESA LANTAN|\bSIDEMEN\b/, -8.5680, 116.3530, "Batukliang Utara, Lombok Tengah", "Indonesia"],
    [/PRINGGARATA|PEMEPEK/, -8.6110, 116.2470, "Pringgarata, Lombok Tengah", "Indonesia"],
    [/REMBITAN/, -8.8320, 116.2900, "Rembitan, Lombok Tengah", "Indonesia"],
    [/LOMBOK TENGAH/, -8.7000, 116.2700, "Lombok Tengah", "Indonesia"],
    [/WANASABA/, -8.5460, 116.5700, "Wanasaba, Lombok Timur", "Indonesia"],
    [/JERUK MANIS|SIKUR/, -8.5050, 116.4850, "Sikur, Lombok Timur", "Indonesia"],
    [/\bSAKRA\b/, -8.6450, 116.5430, "Sakra, Lombok Timur", "Indonesia"],
    [/\bSELONG\b|LOMBOK TIMUR|GUNISA/, -8.6500, 116.5300, "Selong, Lombok Timur", "Indonesia"],
    [/\bBAYAN\b|SENARA/, -8.2700, 116.4200, "Bayan, Lombok Utara", "Indonesia"],
    [/PUSUK|\bKLU\b|LOMBOK UTARA/, -8.3520, 116.1520, "Tanjung, Lombok Utara", "Indonesia"],
    [/NARMADA|PENINJAUAN|PAKUAN|BRMP|INSTRUMEN PERTANIAN|RUMAH ENERG/, -8.5960, 116.2060, "Narmada, Lombok Barat", "Indonesia"],
    [/SANDIK|BATU ?LAYAR/, -8.5320, 116.0700, "Batu Layar, Lombok Barat", "Indonesia"],
    [/GUNUNG ?SARI|KEKERI|GELANGSAR|JAMUR/, -8.5350, 116.1030, "Gunung Sari, Lombok Barat", "Indonesia"],
    [/LINGSAR|LBS/, -8.5600, 116.1600, "Lingsar, Lombok Barat", "Indonesia"],
    [/GERUNG|GERES\b|BERKAH SEJATI/, -8.6750, 116.1220, "Gerung, Lombok Barat", "Indonesia"],
    [/KURIPAN|NUKILA/, -8.6620, 116.1580, "Kuripan, Lombok Barat", "Indonesia"],
    [/LABU ?API|SMKN PP/, -8.6400, 116.1000, "Labuapi, Lombok Barat", "Indonesia"],
    [/KEDIRI|BANYUMULEK|LELEDE|BMKG|BADAN RISET DAN INOVASI|ROTI SUKSES/, -8.6370, 116.1700, "Kediri, Lombok Barat", "Indonesia"],
    [/LOMBOK BARAT/, -8.6200, 116.1300, "Lombok Barat", "Indonesia"],
    [/SWETA|CAKRANEGARA|\bSAYANG/, -8.5900, 116.1450, "Cakranegara, Mataram", "Indonesia"],
    [/AMPENAN|PERTAMINA|\bLANGKO\b|ADI SU[CS]IPTO/, -8.5700, 116.0750, "Ampenan, Mataram", "Indonesia"],
    [/PERTETA|UNRAM|UNIVERSITAS MATARAM/, -8.5875, 116.0960, "Kampus UNRAM, Mataram", "Indonesia"],
    [/MAJAPAHIT|MATARAM|SELAPARANG|SEKARBELA|PAGESANGAN|PEJANGGIK|CATUR WARGA|NTB|NUSA TENGGARA BARAT|LOMBOK/, -8.5833, 116.1167, "Kota Mataram", "Indonesia"],

    // Bali
    [/TABANAN|CAU COKLAT/, -8.4300, 115.1700, "Tabanan, Bali", "Indonesia"],
    [/NEGARA BALI|DESA PENGEMBANGAN|SARANA TANI/, -8.3610, 114.6230, "Jembrana, Bali", "Indonesia"],
    [/MENGWI|\bBADUNG\b/, -8.5530, 115.1700, "Mengwi, Badung", "Indonesia"],
    [/\bTUBAN\b|NGURAH RAI|AEROFOOD.*BALI/, -8.7470, 115.1670, "Tuban, Badung", "Indonesia"],
    [/UDAYANA/, -8.7980, 115.1700, "Jimbaran, Bali", "Indonesia"],
    [/DENPASAR|WARMADEWA|BALI/, -8.6705, 115.2126, "Denpasar", "Indonesia"],

    // Jawa Timur
    [/NEGE?RI YOGYAKARTA/, -7.7690, 110.3880, "Sleman, DIY", "Indonesia"],
    [/MUHADI SETIABUDI/, -6.8720, 109.0430, "Brebes", "Indonesia"],
    [/BATU 65|KOTA BATU|SONGGORITI|PERMATA AGRO|PELATIHAN PETERNAKAN BATU/, -7.8710, 112.5260, "Kota Batu", "Indonesia"],
    [/PASURUAN|INTI LUHUR/, -7.6450, 112.9070, "Pasuruan", "Indonesia"],
    [/SIDOARJO|CANDI BARU|AEROFOOD.*SURABAYA/, -7.4470, 112.7180, "Sidoarjo", "Indonesia"],
    [/JEMBER|PUSLITKOKA|JAYA PARMA/, -8.1724, 113.7000, "Jember", "Indonesia"],
    [/TRUNOJOYO|BANGKALAN/, -7.1280, 112.7230, "Bangkalan, Madura", "Indonesia"],
    [/WIRARAJA/, -7.0100, 113.8600, "Sumenep, Madura", "Indonesia"],
    [/DARUSSALAM GONTOR/, -7.9300, 111.5000, "Ponorogo", "Indonesia"],
    [/BRAWIJAYA|NEGERI MALANG|TRIBHUWANA|INSTITUT PERTANIAN MALANG|KEBUN ?AGUNG|MALANG/, -7.9520, 112.6140, "Malang", "Indonesia"],
    [/SEMEN INDONESIA/, -7.1540, 112.6560, "Gresik", "Indonesia"],
    [/SURABAYA|VETERAN.{0,3}JAWA TIMUR|WIJAYA KUSUMA|RAJAWALI|PERKEBUNAN NUSANTARA|BOGASARI/, -7.2575, 112.7521, "Surabaya", "Indonesia"],

    // Jawa Tengah & DIY
    [/\bPATI\b|DUA KELINCI/, -6.7550, 111.0380, "Pati", "Indonesia"],
    [/BANJAR ?NEGARA|MOCAF/, -7.3960, 109.6960, "Banjarnegara", "Indonesia"],
    [/PURWOKERTO|SOEDIRMAN/, -7.4050, 109.2480, "Purwokerto", "Indonesia"],
    [/SATYA WACANA|SALATIGA/, -7.3200, 110.5030, "Salatiga", "Indonesia"],
    [/BERGAS|PENERAMPAN MODERNISASI PERTANIAN JAWA TENGAH/, -7.1900, 110.4200, "Bergas, Kab. Semarang", "Indonesia"],
    [/SEMARANG|SOEGIJAPRANATA|DIPONEGORO|MUHADI/, -6.9932, 110.4203, "Semarang", "Indonesia"],
    [/SURAKARTA|SEBELAS MARET|SLAMET RIYADI/, -7.5600, 110.8560, "Surakarta", "Indonesia"],
    [/VETERAN BANGUN NUSANTARA/, -7.6830, 110.8400, "Sukoharjo", "Indonesia"],
    [/KULON ?PROGO|SALAMA/, -7.8570, 110.1590, "Wates, Kulon Progo", "Indonesia"],
    [/BANTUL|MADUBARU|KASIHAN/, -7.8250, 110.3290, "Bantul", "Indonesia"],
    [/SLEMAN|NGAGLIK|VINIX|NEGRI YOGYAKARTA|NEGERI YOGYAKARTA/, -7.7400, 110.3800, "Sleman", "Indonesia"],
    [/YOGYAKARTA|GA[DJ]+AH MADA|STIPER|INSTIPER|AHMAD DAHLAN|ALMA ATA|PGRI YOGYAKARTA/, -7.7956, 110.3695, "Yogyakarta", "Indonesia"],

    // Jawa Barat, Banten, Jakarta
    [/CIMAHI|ENERGI TERBARUKAN/, -6.8722, 107.5425, "Cimahi", "Indonesia"],
    [/JATINA[N]?GOR|PADJA?DJARAN/, -6.9260, 107.7720, "Jatinangor, Sumedang", "Indonesia"],
    [/BOGOR|DRAMAGA|BIOTROP|DJUANDA|TEKNOLOGI PERTANIAN INSTITUT TEKNOLOGI PERTANIAN/, -6.5590, 106.7260, "Bogor", "Indonesia"],
    [/TANG+ERANG|SERPONG|PAMULANG|UNIVERSITAS TERBUKA|RIEZKA/, -6.3480, 106.7500, "Tangerang Selatan", "Indonesia"],
    [/SULTAN AGENG|UNTIRTA|\bSERANG\b/, -6.1200, 106.1500, "Serang, Banten", "Indonesia"],
    [/MATHLA/, -6.3300, 106.0500, "Pandeglang, Banten", "Indonesia"],
    [/BAKRIE|AL-AZHAR INDONESIA|SAHID|NAHDLATUL ULAMA|AL-KAMAL|JAKARTA|PASAR MINGGU|SPPO|SEAMEO|FANRES|BUNDA CUT|PERDANA VOKASI|PPJI/, -6.2088, 106.8456, "Jakarta", "Indonesia"],

    // Sumatera, Kalimantan, Sulawesi, Maluku, Papua
    [/SYIAH KUALA/, 5.5690, 95.3690, "Banda Aceh", "Indonesia"],
    [/SUMATERA UTARA/, 3.5620, 98.6560, "Medan", "Indonesia"],
    [/\bRIAU\b/, 0.4790, 101.3770, "Pekanbaru", "Indonesia"],
    [/ANDALAS|\bPADANG\b/, -0.9140, 100.4580, "Padang", "Indonesia"],
    [/JAMBI/, -1.6100, 103.5200, "Jambi", "Indonesia"],
    [/BENGKULU/, -3.7590, 102.2720, "Bengkulu", "Indonesia"],
    [/SRIWIJAYA/, -3.2190, 104.6480, "Indralaya, Ogan Ilir", "Indonesia"],
    [/PALEMBANG/, -2.9761, 104.7754, "Palembang", "Indonesia"],
    [/SUMATERA L|LAMPUNG/, -5.3650, 105.2430, "Bandar Lampung", "Indonesia"],
    [/LAMBUNG MANGKURAT|BANJARBARU|BSPJI/, -3.4420, 114.8370, "Banjarbaru", "Indonesia"],
    [/MULAWARMAN/, -0.4670, 117.1570, "Samarinda", "Indonesia"],
    [/HASANUDDIN/, -5.1330, 119.4880, "Makassar", "Indonesia"],
    [/SAM RATULANGI/, 1.4580, 124.8240, "Manado", "Indonesia"],
    [/KHAIRUN|TERNATE/, 0.7800, 127.3820, "Ternate", "Indonesia"],
    [/PAPUA/, -0.8370, 134.0730, "Manokwari", "Indonesia"],
    [/ITB|BANDUNG/, -6.9175, 107.6191, "Bandung", "Indonesia"],
    [/INDONESIA/, -6.2088, 106.8456, "Jakarta", "Indonesia"]
  ];

  function locate(text) {
    const up = (text || "").toUpperCase();
    for (const g of GAZ) if (g[0].test(up)) return { lat: g[1], lng: g[2], place: g[3], country: g[4] };
    return null;
  }

  /* ---------- 3. Parsing tanggal ---------- */
  const BULAN = { januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12 };
  function parseDate(s, sheet) {
    if (!s) return null;
    s = s.trim();
    let m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
    if (m && BULAN[m[2].toLowerCase()]) return mk(+m[3], BULAN[m[2].toLowerCase()], +m[1]);
    m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (!m) return null;
    const a = +m[1], b = +m[2], y = +m[3];
    const padded = m[1].length === 2 && m[2].length === 2;
    let mdy;
    if (a > 12) mdy = false;
    else if (b > 12) mdy = true;
    else if (sheet === "2020-2022" || sheet === "2023") mdy = true;
    else mdy = !padded;           // tab 2024–2026: dd/mm/yyyy bila ditulis 2 digit
    return mdy ? mk(y, a, b) : mk(y, b, a);
  }
  function mk(y, mo, d) { const dt = new Date(Date.UTC(y, mo - 1, d)); return isNaN(dt) ? null : dt; }

  /* ---------- 3b. Nilai rupiah: "Rp 15.000.000", "15,000,000.00", "1,5 juta", "15000000" ---------- */
  function parseMoney(s) {
    if (!s) return 0;
    let t = String(s).toUpperCase().replace(/\s+/g, "");
    let mult = 1;
    if (/MILIAR|M$/.test(t) && /\d/.test(t) && /MILIAR/.test(t)) mult = 1e9;
    else if (/JUTA|JT/.test(t)) mult = 1e6;
    else if (/RIBU|RB/.test(t)) mult = 1e3;
    const m = t.match(/\d[\d.,]*/);
    if (!m) return 0;
    let n = m[0];
    if (mult > 1) return Math.round(parseFloat(n.replace(/\./g, "").replace(",", ".")) * mult) || 0;
    n = n.replace(/[.,]\d{1,2}$/, "");          // buang desimal
    return parseInt(n.replace(/[.,]/g, ""), 10) || 0;
  }

  /* ---------- 4. Link bukti ---------- */
  function links(s) {
    if (!s) return { urls: [], note: "" };
    const urls = (s.match(/https?:\/\/[^\s,;|]+/g) || []).map(u => u.replace(/[).]+$/, ""));
    const note = s.replace(/https?:\/\/[^\s,;|]+/g, "").replace(/\s+/g, " ").trim();
    return { urls, note };
  }

  /* ---------- 5. Header → field ---------- */
  const H = {
    "NO": "_", "NO.": "_", "NAMA MITRA": "mitra", "MITRA KERJASAMA": "mitra", "JENIS MITRA": "jenis",
    "KESEDIAN KERJASAMA": "kesediaan", "KESEDIAAN KERJA SAMA": "kesediaan", "PRODI": "prodi",
    "TANGGAL KEGIATAN": "tglKegiatan", "PERIODE KERJASAMA TANGGAL AWAL": "awal", "PERIODE KERJA SAMA TANGGAL AWAL": "awal",
    "TANGGAL AKHIR": "akhir", "STATUS": "statusSheet", "KATEGORI WILAYAH": "wilayah", "WILAYAH": "wilayah",
    "ALAMAT": "alamat", "KRITERIA MITRA": "kriteria", "BOBOT MITRA": "bobot", "BENTUK KEGIATAN": "kegiatan",
    "KEGIATAN": "kegiatan", "PELAKSANA": "pelaksana", "DOSEN PEMBIMBING": "dosen", "SUPERVISOR": "supervisor",
    "SEMESTER": "semester", "KATEGORI KEGIATAN": "kategori", "LAPORAN": "laporan", "LAPORAN KEGIATAN": "laporan",
    "LINK PUBLIKASI": "publikasi"
  };

  function headerKeys(h) {
    let seenLink = false;
    return h.map(x => {
      x = (x || "").trim().replace(/\s+/g, " ");
      if (/^NOMOR (SURAT|DOKUMEN) MOU$/.test(x)) return "noMou";
      if (x === "LINK GOOGLE DRIVE MOU") { seenLink = true; return "linkMou"; }
      if (x === "MOA/PKS") return seenLink ? "linkPks" : "noPks";
      if (x === "IA") return seenLink ? "linkIa" : "noIa";
      // Kolom pendanaan Implementation Arrangement (IA)
      if (/(URAIAN|KETERANGAN|BENTUK).*IN.?KIND/.test(x)) return "fundInKindDesc";
      if (/IN.?KIND|NATURA/.test(x)) return "fundInKind";
      if (/CASH|TUNAI/.test(x)) return "fundCash";
      if (/BUKTI.*(PENDANAAN|KEUANGAN|FUNDING|DANA)|LAPORAN KEUANGAN/.test(x)) return "fundBukti";
      return H[x] || null;
    });
  }

  const clean = v => { v = (v || "").trim(); return (v === "-" || v === "#VALUE!") ? "" : v; };

  /* ---------- 6. Bangun basis data ---------- */
  function build(raw, opts) {
    const today = opts.today || new Date();
    const warnMs = (opts.warningDays || 180) * 864e5;
    const records = [];
    const quality = [];

    for (const [sheet, rows] of Object.entries(raw)) {
      if (sheet === "Internasional" || !rows || !rows.length) continue;
      const keys = headerKeys(rows[0]);
      rows.slice(1).forEach((r, idx) => {
        const filled = r.filter(c => clean(c)).length;
        const rec = { sheet, row: idx + 2 };
        keys.forEach((k, i) => { if (k && k !== "_") rec[k] = clean(r[i]); });
        if (!rec.mitra || filled < 4) return;           // baris judul/sub-judul
        rec.mitraRaw = rec.mitra;
        rec.mitra = canonicalName(rec.mitra);
        rec.key = keyOf(rec.mitra);
        rec.dAwal = parseDate(rec.awal, sheet);
        rec.dAkhir = parseDate(rec.akhir, sheet);
        ["linkMou", "linkPks", "linkIa", "laporan", "publikasi"].forEach(k => rec[k + "L"] = links(rec[k]));
        rec.status = recordStatus(rec, today, warnMs);
        rec.fundBuktiL = links(rec.fundBukti);
        rec.cash = parseMoney(rec.fundCash);
        rec.inKind = parseMoney(rec.fundInKind);
        rec.hasFund = rec.cash > 0 || rec.inKind > 0 || !!rec.fundInKindDesc || rec.fundBuktiL.urls.length > 0;
        // kualitas data
        const issues = [];
        if (!rec.dAkhir) issues.push("Tanggal akhir kosong/tidak terbaca");
        if (rec.dAwal && rec.dAkhir && rec.dAkhir <= rec.dAwal) issues.push("Tanggal akhir ≤ tanggal awal");
        if (!rec.linkMouL.urls.length && !rec.linkPksL.urls.length && !rec.linkIaL.urls.length) issues.push("Belum ada link dokumen");
        const self = /TEKNOLOGI PANGAN DAN AGROINDUSTRI.*UNIVERSITAS MATARAM/.test(rec.mitraRaw.toUpperCase());
        if (self) issues.push("Nama mitra tertulis FATEPA UNRAM sendiri (tidak dimasukkan ke daftar mitra)");
        if (issues.length) quality.push({ rec, issues });
        if (self) return;
        records.push(rec);
      });
    }

    // Kelompokkan per mitra
    const map = new Map();
    for (const rec of records) {
      if (!map.has(rec.key)) map.set(rec.key, { key: rec.key, nama: rec.mitra, records: [] });
      map.get(rec.key).records.push(rec);
    }
    const partners = [...map.values()].map(p => finalizePartner(p, today, warnMs));

    // MoU Internasional tingkat Universitas
    const intl = [];
    const irows = raw["Internasional"] || [];
    irows.slice(1).forEach(r => {
      const nama = clean(r[2]); if (!nama) return;
      const it = { no: clean(r[1]), nama: nama.replace(/[“”"]/g, ""), bidang: clean(r[3]), negara: clean(r[4]), tahun: clean(r[5]), ket: clean(r[6]) };
      const yrs = (it.tahun.match(/\d{4}/g) || []).map(Number);
      it.akhirTahun = yrs.length > 1 ? yrs[yrs.length - 1] : null;
      const nowY = today.getUTCFullYear();
      it.status = /terminated/i.test(it.tahun) ? "Aktif" : !it.akhirTahun ? "Belum Ada Data" : it.akhirTahun < nowY ? "Expired" : it.akhirTahun === nowY ? "Segera Berakhir" : "Aktif";
      it.loc = locate(it.nama + " " + it.negara) || locate(it.negara);
      intl.push(it);
    });

    return { records, partners, intl, quality, today };
  }

  function recordStatus(rec, today, warnMs) {
    const st = (rec.statusSheet || "").toUpperCase();
    if (rec.dAkhir) {
      if (rec.dAkhir < today) return /PROSES|PERPANJANG/.test(st) ? "Proses Perpanjangan" : "Expired";
      if (rec.dAkhir - today <= warnMs) return "Segera Berakhir";
      return "Aktif";
    }
    if (/PERPANJANG/.test(st)) return "Proses Perpanjangan";
    if (/PROSES/.test(st)) return "Dalam Proses";
    if (/AKTIF/.test(st)) return "Aktif";
    if (/EXPIRED/.test(st)) return "Expired";
    return "Belum Ada Data";
  }

  const STATUS_RANK = { "Aktif": 5, "Segera Berakhir": 4, "Proses Perpanjangan": 3, "Dalam Proses": 2, "Expired": 1, "Belum Ada Data": 0 };

  function mostCommon(arr) {
    const c = {}; arr.filter(Boolean).forEach(x => c[x] = (c[x] || 0) + 1);
    return Object.entries(c).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }

  function finalizePartner(p, today, warnMs) {
    const rs = p.records;
    rs.sort((a, b) => (b.dAkhir || 0) - (a.dAkhir || 0));
    const jn = mostCommon(rs.map(r => r.jenis))[0];
    p.jenis = jn ? titleCase(jn.toUpperCase()).replace(/\/(\w)/g, (m, c) => "/" + c.toUpperCase()) : "Lainnya";
    p.alamat = mostCommon(rs.map(r => r.alamat))[0] || "";
    p.prodi = [...new Set(rs.flatMap(r => (r.prodi || "").toUpperCase().split(/[\/&,]/).map(x => x.trim()).filter(x => /^(ITP|TEP)$/.test(x))))];
    p.kriteria = mostCommon(rs.map(r => r.kriteria))[0] || "";
    p.loc = locate(p.nama + " " + p.alamat) || locate(rs.map(r => r.alamat).join(" "));
    if (!p.loc) { // lokasi tidak diketahui → titik perkiraan
      const wl = (rs.map(r => r.wilayah).find(Boolean) || "").toUpperCase();
      p.loc = wl === "NASIONAL" ? { lat: -6.2088, lng: 106.8456, place: "Indonesia (lokasi perkiraan)", country: "Indonesia", approx: true }
        : { lat: -8.5833, lng: 116.1167, place: "NTB (lokasi perkiraan)", country: "Indonesia", approx: true };
    }
    const w = mostCommon(rs.map(r => (r.wilayah || "").toUpperCase()))[0];
    p.wilayah = (w && p.loc.approx) ? w.charAt(0) + w.slice(1).toLowerCase()
      : p.loc ? (p.loc.country !== "Indonesia" ? "Internasional" : /Lombok|Mataram|Sumbawa|Dompu|Bima|Taliwang|Gili|NTB/.test(p.loc.place) ? "Lokal" : "Nasional") : "Belum Ada Data";
    if (p.loc && p.loc.country !== "Indonesia") p.wilayah = "Internasional";
    p.akhirTerbaru = rs.map(r => r.dAkhir).filter(Boolean).sort((a, b) => b - a)[0] || null;
    p.awalPertama = rs.map(r => r.dAwal).filter(Boolean).sort((a, b) => a - b)[0] || null;
    // status mitra = status terbaik dari seluruh dokumen
    p.status = rs.map(r => r.status).sort((a, b) => STATUS_RANK[b] - STATUS_RANK[a])[0];
    p.kegiatan = [...new Set(rs.map(r => r.kegiatan).filter(Boolean))];
    p.cash = rs.reduce((a, r) => a + (r.cash || 0), 0);
    p.inKind = rs.reduce((a, r) => a + (r.inKind || 0), 0);
    p.hasFund = rs.some(r => r.hasFund);
    p.nDok = rs.filter(r => r.linkMouL.urls.length || r.linkPksL.urls.length || r.linkIaL.urls.length).length;
    p.tahun = [...new Set(rs.map(r => r.sheet))].sort();
    p.hariLewat = (p.status === "Expired" || p.status === "Proses Perpanjangan") && p.akhirTerbaru ? Math.floor((today - p.akhirTerbaru) / 864e5) : null;
    p.hariSisa = p.status === "Segera Berakhir" && p.akhirTerbaru ? Math.ceil((p.akhirTerbaru - today) / 864e5) : null;
    // prioritas tindak lanjut
    if (p.status === "Expired") {
      const recent = p.hariLewat !== null && p.hariLewat <= 365;
      p.prioritas = (rs.length >= 3 || recent) ? "Tinggi" : rs.length >= 2 || (p.hariLewat !== null && p.hariLewat <= 730) ? "Sedang" : "Rendah";
    }
    return p;
  }

  /* ---------- 7. Parser CSV (untuk sinkron live) ---------- */
  function parseCSV(t) {
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; }
      else if (c !== "\r") f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.map(r => {
      r = r.map(x => x.trim().replace(/\s+/g, " "));
      while (r.length && r[r.length - 1] === "") r.pop();
      return r;
    }).filter(r => r.some(Boolean));
  }

  window.KS = { titleCase, parseMoney, build, parseCSV, parseDate, locate, canonicalName, STATUS_RANK };
})();
