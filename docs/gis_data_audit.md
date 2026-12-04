# Laporan Audit Data GIS dan Repository

**Proyek:** JAKSI (Jakarta Siaga), Sistem Pemilahan Sampah Berbasis YOLO11s dan GIS Jakarta Barat
**Fase:** 1 dari PRD (Audit dan Persiapan Data)
**Tanggal audit:** 15 November 2026
**Status:** Selesai, menunggu persetujuan sebelum Fase 2 (Database)

---

## 1. Ringkasan Eksekutif

Prototipe UI statis (HTML + CSS + JS murni) awal proyek diarsipkan di `docs/archive/prototype-static/`. Seluruh data yang ditampilkan prototipe berasal dari `docs/archive/prototype-static/assets/js/data.js` yang berisi data fiktif (mock). Aplikasi aktif sekarang berada di `frontend/` dan memakai REST API backend. Model `best.pt` sudah tersedia dan berisi 15 kelas sesuai PRD.

Audit empat dataset di `data-gis/` ditemukan kondisi berikut:

| Dataset | Jumlah fitur/baris | CRS aktual | CRS terdeklarasi | Status utama |
|---|---|---|---|---|
| Fasilitas Pengolahan.gpkg | 526 | EPSG:4326 (derajat) | EPSG:32748 | TIDAK KONSISTEN, 116 geometri kosong |
| Batas Adm Jakbar.gpkg | 56 | EPSG:32748 (meter) | EPSG:32748 | Baik, lengkap 56 kelurahan |
| jaringan jalan jakbar.gpkg | 40.611 | EPSG:32748 (meter) | EPSG:32748 | Baik, tetapi 133 kolom (sekitar 100 kolom tidak berguna) |
| Detail_Harga_Material_Final.csv | 2.183 | tidak relevan | tidak relevan | Kolom satuan kosong di seluruh baris |

Temuan paling kritis:

1. **CRS fasilitas tidak konsisten.** Blob geometri menyimpan koordinat derajat WGS84 (EPSG:4326) tetapi header GP blob dan `gpkg_geometry_columns` menyatakan `srs_id = 32748`. Jika diimpor tanpa koreksi, seluruh perhitungan jarak PostGIS akan salah total.
2. **116 dari 526 fasilitas tidak memiliki koordinat sama sekali** (geometri POINT kosong berisi NaN, atribut `lat` dan `lng` NULL).
3. **Kolom `satuan` pada CSV kosong di seluruh 2.183 baris.** Harga tidak dapat diklaim per kg tanpa verifikasi.
4. **50 pasang (fasilitas, material) duplikat dengan harga berbeda** pada baris yang ber-ID, dari URL sumber yang sama dan tanggal scraping yang sama.
5. **376 dari 410 fasilitas berkoordinat berada di dalam batas Jakarta Barat, 34 di luar**, termasuk outlier ekstrem (lat -6,91; lng 106,41).

Meski demikian, data dasarnya sehat untuk diimpor: ID fasilitas unik tanpa duplikasi, relasi CSV ke fasilitas 96 ID semuanya cocok dengan GPKG, batas administrasi lengkap dan valid, jaringan jalan bersih secara topologi dasar, dan status harga pada GPKG konsisten dengan isi CSV (tidak ada inkonsistensi).

---

## 2. Struktur Repository Aktual

```text
pilahin-jakarta/
├── docs/archive/prototype-static/
│   ├── admin.html              (20 KB)  halaman administrator (prototipe)
│   ├── deteksi.html            (15 KB)  halaman deteksi (prototipe)
│   ├── estimasi.html           (12 KB)  halaman estimasi ekonomi (prototipe)
│   ├── index.html              (12 KB)  dashboard (prototipe)
│   ├── pemilahan.html          (7 KB)   rekomendasi pemilahan (prototipe)
│   ├── peta.html               (15 KB)  peta fasilitas (prototipe)
│   ├── rekomendasi.html        (10 KB)  rekomendasi fasilitas (prototipe)
│   └── assets/
│       ├── css/style.css       (25 KB)  design system lengkap
│       └── js/
│           ├── data.js         (15 KB)  DATA MOCK (fasilitas, harga, deteksi fiktif)
│           ├── ui.js           (8 KB)   shell UI: sidebar, topbar, dropdown, logo SVG
│           └── maps.js         (3 KB)   helper Leaflet: marker, popup, haversine
├── best.pt                     (19 MB)  checkpoint YOLO, 15 kelas terverifikasi
├── data-gis/                   4 dataset (diaudit, tidak diubah)
├── PRD-PILAH SAMPAH.md         acuan produk
└── AGENTS.md                   aturan pengembangan
```

Catatan penting:

1. Pada saat audit awal, repository belum berupa git repository dan belum memiliki `package.json`, `node_modules`, `requirements.txt`, atau folder `frontend/`, `backend/`, `ai-service/`.
2. Pada saat audit awal, belum ada dokumentasi instalasi, `.env.example`, migrasi, atau test.
3. `docs/archive/prototype-static/assets/js/data.js` berisi 12 fasilitas fiktif, harga referensi fiktif untuk 9 material, hasil deteksi fiktif, dan `USER_LOCATION` hardcoded. Data ini HANYA untuk prototipe UI dan tidak boleh dianggap data nyata. Contoh: "Bank Sampah Induk Cengkareng" dengan koordinat -6,1496/106,7320 tidak ada dalam dataset KLHK.
4. `docs/archive/prototype-static/deteksi.html` dan `docs/archive/prototype-static/index.html` menampilkan teks "YOLOv8" dan "YOLOv8s v1.4.0" sedangkan PRD dan `best.pt` adalah model YOLO11s. Ini inkonsistensi UI yang perlu dikoreksi saat implementasi.

## 3. Teknologi dan Arsitektur Saat Audit Awal

| Komponen | Teknologi yang sudah dipakai prototipe | Status terhadap PRD |
|---|---|---|
| UI shell | HTML5 + vanilla JS (template literal), CSS custom, font DM Sans + JetBrains Mono | Sesuai gaya, belum Vue |
| Peta | Leaflet 1.9.4 via CDN (unpkg), tile OpenStreetMap | Sesuai PRD |
| Ikon | Inline SVG stroke (tanpa emoji) | Baik, dipertahankan |
| Data | `docs/archive/prototype-static/assets/js/data.js` global konstanta mock | Harus diganti API |
| Backend | Tidak ada | Belum dimulai |
| AI Service | Tidak ada; `best.pt` ada di root | Belum dimulai |
| Database | Tidak ada | Belum dimulai |

Pola UI prototipe yang sudah mapan dan layak dipertahankan sebagai referensi desain (lihat `docs/archive/prototype-static/assets/js/ui.js` dan `docs/archive/prototype-static/assets/css/style.css`):

- Layout aplikasi: sidebar gelap terang (nav bergrup: Utama, Fasilitas & Peta, Sistem), topbar dengan breadcrumb, pencarian, dan dropdown pengguna.
- Komponen: `card` dengan `card-head`/`card-body`, `stat-card`, `badge` dengan varian (`eco`, `warning`, `muted`, `pop-badge`), `progress` bar, `table.data`, `btn` (`primary`, `secondary`, `ghost`, `btn-sm`), `filter-chip`, `map-frame`, `bbox` overlay, `foot-note`.
- Marker peta: `divIcon` lingkaran berlabel U/I/T per jenis fasilitas (BSU/BSI/TPS3R) dengan warna berbeda, plus marker pengguna.
- Semua halaman dirender via `renderShell(activeKey, breadcrumb, content)`.

## 4. Dependency dan Konfigurasi

| Aspek | Kondisi |
|---|---|
| Runtime | Node.js belum dikonfigurasi; Python 3.12.10 tersedia di mesin (tanpa paket GDAL/Fiona/geopandas) |
| Frontend CDN | Leaflet 1.9.4 (CSS+JS), Google Fonts |
| Backend | Belum ada; PRD menetapkan Node.js + PostgreSQL/PostGIS |
| AI | `best.pt` di root repo (19.190.483 byte), checkpoint Ultralytics |
| Environment | Belum ada `.env` atau `.env.example`; tidak ada secret di kode (baik) |
| VCS | Bukan git repo, riwayat tidak ada |

Verifikasi model: nama 15 kelas PRD ditemukan utuh di dalam `best/data.pkl` pada arsip `best.pt`: `cardboard_box`, `e_waste_hazard`, `glass_container`, `hdpe_rigid`, `ldpe_containers`, `metal_scrap`, `organic_animal`, `organic_food`, `paper_contaminated`, `paper_high_grade`, `pet_bottle`, `pp_rigid`, `ps_eps`, `pvc_material`, `sanitary_residual`.

## 5. Inventaris Dataset Aktual vs PRD

| PRD (nama) | File aktual | Catatan |
|---|---|---|
| fasilitas_pengolahan.gpkg | `Fasilitas Pengolahan.gpkg` | Ada spasi di nama file |
| jaringan_jalan_jakbar.gpkg | `jaringan jalan jakbar.gpkg` | Ada spasi, lowercase |
| batas_adm_jakbar.gpkg | `Batas Adm Jakbar.gpkg` | Ada spasi, Title Case |
| detail_harga_material.csv | `Detail_Harga_Material_Final.csv` | Ada akhiran "Final" |

Perbedaan nama harus didokumentasikan sebagai mapping di skrip impor; nama file asli tidak diubah.

## 6. Audit Detail per Dataset

Semua pemeriksaan dilakukan read-only (SQLite `mode=ro`) dengan parser GP/WKB mandiri, tanpa mengubah file. Konversi UTM 48S ke WGS84 memakai inversi meridian arc dengan iterasi Newton, divalidasi round-trip terhadap data aktual (deviasi 0,00 m).

### 6.1 Fasilitas Pengolahan.gpkg

**Layer:** `Fasilitas Pengolahan` (features), 526 baris, geometri POINT, `srs_id` terdeklarasi 32748, `last_change` 2026-11-15T01:52:17Z.

**Skema dan kelengkapan kolom** (null = NULL atau string kosong):

| Kolom | Tipe | NULL | Keterangan |
|---|---|---|---|
| fid | INTEGER | 0 | Primary key, unik |
| geom | POINT blob | 0 (116 EMPTY) | Lihat temuan CRS |
| id_fasilitas_klhk | TEXT | 0 | Format `KLHK_JB_001` s.d. `KLHK_JB_526`, unik tanpa duplikat |
| tahun | MEDIUMINT | 0 | Semua 2025 |
| periode | MEDIUMINT | 0 | Semua 2 |
| nama_propinsi | TEXT | 0 | Semua "DKI Jakarta" |
| nama_dati2 | TEXT | 0 | Semua "Kota Adm. Jakarta Barat" |
| nama | TEXT | 0 | Nama asli KLHK, tanpa duplikat |
| jenis | TEXT | 0 | "BSU" 466, "TPS 3R / UPS" 59, "BSI" 1 |
| wilayah | TEXT | 1 | Semua "Ibukota kabupaten/Kota" |
| status | TEXT | 0 | Semua "A" (aktif) |
| kelola | TEXT | 0 | Masyarakat 514, Pemda 6, LSM 6 |
| sampah_diterima_tahun | REAL | 4 | Tons/tahun, rentang tidak bermasalah |
| jml_kelola_tahun | REAL | 0 | 0 hingga 110.389,4 (satuan ton, tidak terdokumentasi di data) |
| bb_pt_tahun | REAL | 0 | Bagi pilah |
| bb_kompos_tahun | REAL | 0 | Kompos |
| bb_du_tahun | REAL | 0 | Daur ulang |
| bb_up_tahun | REAL | 0 | Upaya pemanfaatan |
| bb_se_tahun | REAL | 466 | Hanya 60 terisi |
| alamat | TEXT | 0 | Terisi penuh |
| kelurahan | TEXT | 262 | 61 nilai unik |
| kecamatan | TEXT | 262 | Lihat normalisasi di bawah |
| lat | REAL | 116 | Rentang -6,91 s.d. -6,08 |
| lng | REAL | 116 | Rentang 106,42 s.d. 106,90 |
| jenis_klhk_std | TEXT | 0 | "BSU" 466, "TPS3R" 59, "BSI" 1 |
| status_data_harga | TEXT | 0 | "Belum tersedia" 430, "Tersedia (Harga Langsung)" 96 |

**Temuan CRS (KRITIS).** Untuk seluruh 410 geometri non-kosong, koordinat WKB identik persis dengan atribut `lat`/`lng` dalam derajat (410/410 exact match). Artinya blob menyimpan derajat EPSG:4326 tetapi header menyatakan `srs_id` 32748. Sisa 116 baris adalah POINT kosong (NaN). Strategi impor: deklarasikan geometri sumber sebagai 4326 saat ekstraksi koordinat, lalu bangun geometri 32748 di PostGIS dengan ST_SetSRID + ST_Transform. Import tidak boleh memercayai label srs_id sumber.

**Temuan koordinat:**

- 116 fasilitas tanpa koordinat (geometri kosong dan lat/lng NULL). Sesuai PRD bagian 17: tetap disimpan dan ditandai koordinat tidak tersedia, dikeluarkan dari rekomendasi berbasis jarak.
- Point-in-polygon terhadap 56 poligon kelurahan: 376 di dalam, 34 di luar batas Jakarta Barat. Contoh outlier: `Bank Sampah Kabela Rw 04` (fid 299) di lat -6,9107; klaster "Tanah Sereal" (fid 124-138) di sekitar 106,4830 (arah Tangerang); `Bank Sampah Tunas mekar` (fid 75) di lat -6,8648. Daftar lengkap 34 fasilitas tersimpan di lampiran proses audit.
- 10 klaster koordinat duplikat identik mencakup 34 fasilitas (misal 10 bank sampah pada satu titik -6,183021/106,807501; 7 fasilitas Tanah Sereal pada satu titik). Indikasi geocoding massal ke titik yang sama, koordinat ini belum terverifikasi per fasilitas.

**Normalisasi teks kecamatan** (nilai campuran): `Tambora` 88, `Palmerah` 28, `Cengkareng` 31, `GROGOL PETAMBURAN ` 8 (spasi ekor), `Kembangan` 24, `Kalideres` 16, `Tamansari` 7, `Taman Sari` 7, `Tamansari ` 15 (spasi ekor), `CENGKARENG` 4 (huruf kapital). Perlu standardisasi saat impor; nama asli dipertahankan di kolom sumber terpisah jika perlu.

**Inkonsistensi wilayah administratif:** 52 fasilitas memiliki atribut kecamatan yang berbeda dari kecamatan poligon batas pada koordinatnya; 62 berbeda kelurahan. Contoh: fid 9 "Pool Gerobak Keagungan" atribut `Tamansari` tetapi koordinat jatuh di `Tambora`. Ini tidak boleh dikoreksi diam-diam; simpan atribut sumber, tambah kolom hasil join spasial terpisah, tandai untuk verifikasi.

### 6.2 Batas Adm Jakbar.gpkg

**Layer:** `Batas Adm Jakbar` (features), 56 baris, MULTIPOLYGON, `srs_id` 32748, koordinat meter UTM 48S valid. `last_change` 2026-11-15T01:53:08Z. Identifier layer: `https://gis-dpmptsp.jakarta.go.id/arcgis/rest/services/Hosted/Batas_Administrasi_Kelurahan_DKI_Jakarta/FeatureServer/85`.

| Kolom | Tipe | NULL | Keterangan |
|---|---|---|---|
| fid | INTEGER | 0 | Rentang 59 s.d. 262 (tidak berurutan, tidak masalah) |
| geom | MULTIPOLYGON blob | 0 | 39.380 titik total (200-1481 per kelurahan), tidak ada geometri kosong |
| wadmkd | TEXT | 0 | Nama kelurahan, 56 unik tanpa duplikat |
| wadmkc | TEXT | 0 | Nama kecamatan |
| wadmkk | TEXT | 0 | Semua "JAKARTA BARAT" |
| kdepum | TEXT | 0 | Kode kelurahan, tanpa duplikat |
| kdcpum | TEXT | 0 | Kode kecamatan |
| kdpkab | TEXT | 0 | Semua "3173" |
| luaswh | REAL | 0 | 28,87 s.d. 761,2 (hektare) |
| srs_id | TEXT | 0 | Semua "32748" |
| shape__are, shape__len, SHAPE__Area, SHAPE__Length | REAL | 0 | Duplikasi metrik dari portal sumber |

Distribusi kelurahan per kecamatan: GROGOL PETAMBURAN 7, CENGKARENG 6, TAMBORA 11, KEBON JERUK 7, TAMAN SARI 8, PALMERAH 6, KEMBANGAN 6, KALI DERES 5. Total 56, sesuai jumlah kelurahan resmi Jakarta Barat. Dataset ini **sehat** dan menjadi acuan validasi spasial fasilitas.

### 6.3 jaringan jalan jakbar.gpkg

**Layer:** `jaringan jalan jakbar` (features), 40.611 baris, LINESTRING, `srs_id` 32748 konsisten di seluruh blob, semua geometri valid dengan minimal 2 titik, tidak ada geometri kosong. `last_change` 2026-11-14T14:50:04Z.

BBox aktual (UTM 48S meter): x 686.453,81 s.d. 708.946,69; y 9.310.239,67 s.d. 9.326.209,99. Sedikit lebih luas dari bbox batas administrasi (overshoot wajar karena buffer ekspor OSM).

**Kolom:** 133 kolom. Sekitar 100 kolom OSM eksotik nyaris kosong penuh (40.610-40.611 dari 40.611 baris bernilai NULL, artinya hanya 1 baris terisi). Kolom bermakna:

| Kolom | Terisi | Keterangan |
|---|---|---|
| fid | 40.611 | PK |
| full_id | 40.611 | Format `w<nomor>`, unik |
| osm_id | 40.611 | Unik tanpa duplikat |
| osm_type | 40.611 | "way" |
| highway | 40.611 | Lihat distribusi |
| name | 17.328 (42,7%) | Nama jalan |
| oneway | 23.568 | "no" 17.495, "yes" 6.073, NULL 17.043 (41,9%) |
| lanes | 21.608 | |
| surface | 23.652 | |
| width | 20.160 | |
| maxspeed | 496 | |
| access | 11.234 | |
| bridge, tunnel, layer, service, footway | bervariasi | |

Distribusi `highway`: residential 14.993, living_street 11.975, service 8.351, tertiary 1.110, footway 909, primary 635, secondary 549, motorway_link 257, steps 251, trunk 231, path 225, motorway 218, unclassified 193, busway 174, primary_link 136, secondary_link 103, trunk_link 81, pedestrian 74, construction 55, tertiary_link 39, track 31, proposed 14, cycleway 7.

Catatan untuk Fase 2: tabel `road_network` (PRD 7.8) hanya perlu subset kolom; filter tipe jalan untuk rute (buang `steps`, `path`, `footway` dari jaringan kendaraan); topologi pgRouting adalah pekerjaan terpisah di fase lanjut. Peringatan PRD tetap berlaku: jangan sebut jarak garis lurus sebagai jarak perjalanan.

### 6.4 Detail_Harga_Material_Final.csv

**2.183 baris**, 11 kolom, tanpa BOM masalah (encoding utf-8-sig aman).

| Kolom | Terisi | Keterangan |
|---|---|---|
| id_fasilitas_klhk | 1.391 | 96 ID unik; 792 baris (36,3%) KOSONG |
| nama_fasilitas | 2.183 | Konsisten per ID, 0 duplikat nama per ID |
| jenis_fasilitas | 2.183 | BSU 2.096, BSI 87; TIDAK ADA TPS3R |
| kecamatan | 2.183 | 8 nilai huruf kapital, lengkap 8 kecamatan |
| kelurahan | 2.183 | Terisi penuh |
| material_website | 2.183 | 76 nama material mentah |
| harga_nominal | 2.183 | Semua numerik valid; min 1, median 2.000, maks 174.000; tanpa nol/negatif/kosong |
| satuan | 0 | KOSONG di seluruh baris |
| url_sumber | 2.183 | Semua host `banksampah.jakarta.go.id` |
| tanggal_scraping | 2.183 | Semua `2026-11-12 10:30:19` |
| sumber_harga | 2.183 | "Harga langsung fasilitas" 1.391; "Belum terhubung ke KLHK (Data Scraping Mentah)" 792 |

Korelasi penting: baris dengan `sumber_harga` = "Belum terhubung ke KLHK" persis 792 = baris tanpa `id_fasilitas_klhk`. Artinya label sumber dan keberadaan ID konsisten 100 persen.

**Duplikasi harga (TINGGI):** 50 pasangan (id_fasilitas, material) duplikat pada baris ber-ID, dan seluruh 50 berkonflik harga, contoh: KLHK_JB_469 "Botol Bersih" 4.000 vs 2.500; KLHK_JB_274 "Ember Hitam" 1.100 vs 11.000; KLHK_JB_124 "Kardus" 2.050 vs 1.950. Seluruhnya dari URL sama dan tanggal scraping sama. Ditambah 25 pasangan duplikat pada baris tanpa ID (dicocokkan per nama fasilitas). Kebijakan penanganan perlu keputusan (lihat bagian 9).

**Material mentah** (76 nilai, 15 terbanyak): Kardus 146, "Gabruk (Emberan,Kaleng,Gelas,Botol,dll)" 111, "Botol Bersih" 96, "Tutup Botol" 89, "Galon Le Mineral" 88, Buku 84, "Gelas A" 84, Duplek 77, "Kertas HVS/Putihan" 73, Kaleng 59, Besi 54, Naso 54, "Ember Warna" 53, "Botol Beling" 52, "Plastik Bodong A" 51. Nama seperti `kabin`, `Naso`, `Bodong`, `Asoy`, `Impact`, `Inject`, dan varian `Gelas A/B` tidak dapat dipetakan ke 15 kelas YOLO tanpa tabel mapping dan sebagian perlu verifikasi manual.

**Harga mencurigakan (Sedang):** harga serendah 1-100 rupiah pada material bernilai (Kardus 2, "Gabruk" 1, "Botol Bersih" 1 dan 4, "Gelas A" 5, "Botol Beling" 100). Kemungkinan salah ketik atau harga per satuan item, bukan per kg. Karena `satuan` kosong, klaim "per kg" tidak bisa dibuat. Harga tertinggi masuk akal (Tembaga 174.000, Kuningan 118.000, Minyak Jelantah 88.000).

**Cakupan:** 96 fasilitas berharga (95 BSU + 1 BSI) dari 526 fasilitas. GPKG `status_data_harga` konsisten 100 persen dengan isi CSV (96 "Tersedia (Harga Langsung)", 430 "Belum tersedia", 0 inkonsisten).

## 7. Relasi Fasilitas dengan Detail Harga

| Pemeriksaan | Hasil |
|---|---|
| ID CSV tidak ada di GPKG | 0 (semua 96 cocok) |
| ID GPKG tanpa harga | 430 |
| Jenis fasilitas CSV vs GPKG untuk 96 ID | 0 ketidakcocokan |
| Nama fasilitas CSV vs GPKG untuk 96 ID | 91 berbeda gaya penulisan (CSV memakai nama tampilan website, GPKG nama resmi KLHK; contoh "BSI Satu Hati" vs "Bank Sampah Induk Satu Hati"). Keduanya harus disimpan: nama resmi sebagai utama, nama sumber sebagai atribut pembanding |
| Kecamatan CSV ("KALI DERES") vs GPKG ("Kalideres") | Hanya beda kapitalisasi, normalisasi saat impor |
| Fasilitas berharga tanpa koordinat | 22 dari 96 (menampilkan harga OK, menolak rekomendasi jarak) |
| Fasilitas berharga tanpa kelurahan/kecamatan | 49 dari 96 |

## 8. Rekap Temuan Kualitas Data

| No | Temuan | Dampak | Severitas |
|---|---|---|---|
| 1 | CRS fasilitas: derajat disimpan dengan label 32748 | Perhitungan jarak salah total jika diimpor mentah | Kritis |
| 2 | 116/526 fasilitas tanpa koordinat | Tidak bisa ditampilkan di peta, dikeluarkan dari rekomendasi jarak | Kritis |
| 3 | satuan CSV kosong 100 persen | Estimasi nilai ekonomi tidak bisa mengklaim per kg; PRD melarang mencampur satuan | Kritis |
| 4 | 50 duplikat (fasilitas, material) harga berkonflik | Ambiguitas harga langsung fasilitas | Tinggi |
| 5 | 792 baris harga tanpa ID fasilitas (data mentah) | Tidak boleh jadi harga langsung fasilitas KLHK; simpan sebagai referensi umum | Tinggi |
| 6 | 34 fasilitas berkoordinat di luar batas JakBar | Marker di luar cakupan, perlu penanda | Tinggi |
| 7 | 34 fasilitas dalam 10 klaster koordinat identik | Presisi lokasi rendah, belum terverifikasi | Sedang |
| 8 | 52 kecamatan dan 62 kelurahan atribut beda dengan hasil join spasial | Info wilayah tidak konsisten | Sedang |
| 9 | 262 fasilitas tanpa kelurahan/kecamatan | Filter wilayah tidak lengkap | Sedang |
| 10 | Harga 1-100 rupiah pada material bernilai | Kemungkinan salah ketik atau bukan per kg | Sedang |
| 11 | 76 nama material mentah tidak terpetakan ke 15 kelas | Rekomendasi material perlu mapping + verifikasi | Sedang |
| 12 | TPS3R tidak punya harga di CSV (59 fasilitas) | Estimasi ekonomi organik/residu tetap "belum tersedia" | Rendah (wajar) |
| 13 | jalan: 133 kolom, sekitar 100 kolom hampir kosong | Perlu subset kolom saat impor | Rendah |
| 14 | bb_se_tahun NULL 466/526, sampah_diterima NULL 4 | Statistik kinerja tidak lengkap | Rendah |
| 15 | data.js mock dan teks "YOLOv8" di HTML | Bukan dataset, tapi risiko terbawa ke produksi | Sedang (UI) |

Yang TIDAK bermasalah: ID fasilitas unik; batas administrasi lengkap dan valid; jalan topologi dasar valid (semua >= 2 titik, osm_id unik); harga numerik tanpa nilai kosong/nol/negatif; relasi CSV-GPKG konsisten; tanggal scraping seragam dan tercatat.

## 9. Keputusan yang Diperlukan Sebelum Fase 2

1. **Koreksi CRS fasilitas:** ekstraksi koordinat derajat dari blob, deklarasi 4326 saat impor, transformasi ke 32748 di PostGIS. Dokumentasi mapping ditulis di skrip migrasi. (Rekomendasi: ya, wajib)
2. **Fasilitas tanpa koordinat (116):** disimpan dengan `geom NULL`, kolom `has_coordinates`/status, dikeluarkan dari rekomendasi jarak, tetap tampil di daftar. (PRD 17 mendukung)
3. **Fasilitas di luar batas (34):** disimpan dengan flag `coordinate_verification = "outside_boundary"`; tidak dihilangkan (PRD melarang menghapus data mentah).
4. **Duplikat harga berkonflik (50):** semua baris diimpor ke tabel harga mentah dengan status `unverified_conflict`; hanya admin yang boleh menetapkan harga aktif. Frontend tidak menampilkan harga yang konflik sebagai harga pasti.
5. **satuan kosong:** kolom unit diisi NULL dengan `verification_status = "unverified"`; UI menampilkan "satuan belum terverifikasi", bukan mengasumsikan per kg.
6. **Baris tanpa ID (792):** disimpan di tabel harga referensi umum (`facility_id NULL`, `source_type = "regional_reference_raw"`), dibedakan dari harga langsung fasilitas (PRD 7.5).
7. **Mapping material:** tabel `material_mapping` diisi bertahap; mulai dari mapping jelas (Kardus ke cardboard_box, "Kertas HVS/Putihan" ke paper_high_grade, dst) dengan `mapping_status` verified/conditional/unmapped. Pengisiannya butuh persetujuan manual per kelompok.
8. **Kolom wilayah fasilitas:** atribut sumber dipertahankan; hasil join spasial ke batas disimpan di kolom terpisah (`computed_district`, `computed_subdistrict`) sebagai data turunan terdokumentasi.

## 10. Rancangan Arsitektur Implementasi

Struktur mengikuti PRD bagian 12, menyesuaikan kondisi repository (prototipe HTML yang kini diarsipkan di `docs/archive/prototype-static/` sebagai sumber desain UI, bukan sebagai aplikasi akhir). Rujukan dokumentasi: Vue 3 dengan Vite dan `<script setup>` (create-vue scaffolding), Express dengan error middleware arity-4 dan handler 404 terakhir, Ultralytics YOLO yang dimuat sekali lalu `model.predict(source, conf=...)` dengan ekstraksi `boxes.xyxy/conf/cls/names`.

```text
pilahin-jakarta/
├── frontend/                    Vue 3 + Vite (npm create vue@latest, router)
│   └── src/
│       ├── assets/              port dari docs/archive/prototype-static/assets/css/style.css (design system prototipe)
│       ├── components/
│       │   ├── common/          Badge, StatCard, DataTable, EmptyState, LoadingSpinner
│       │   ├── detection/       UploadPanel, BBoxOverlay, DetectionResultTable
│       │   ├── facilities/      FacilityListCard, FacilityPopup, FilterChips
│       │   ├── gis/             MapView (Leaflet), UserMarker, RouteLine
│       │   └── estimation/      WeightInputRow, EstimateSummary, PriceSourceInfo
│       ├── pages/               Dashboard, Deteksi, Pemilahan, Estimasi, Peta, Rekomendasi, Admin
│       ├── layouts/             AppShell (sidebar + topbar, port dari ui.js)
│       ├── composables/         useGeolocation, useDetection, useEstimation
│       ├── services/            api.js (fetch wrapper), detectionApi, facilityApi, priceApi
│       ├── stores/              detection store (pinia bila perlu state lintas halaman)
│       ├── router/              lazy load per halaman
│       └── types/               kontrak respons API (JSDoc atau TS)
├── backend/                     Express
│   └── src/
│       ├── config/              env, db pool (pg)
│       ├── routes/              detections, wasteClasses, estimations, facilities, gis, recommendations, admin
│       ├── controllers/         thin, hanya req/res
│       ├── services/            business logic: estimasi V = W x P, rekomendasi, filter material
│       ├── repositories/        SQL parameterized (pg), query spasial PostGIS
│       ├── validators/          express-validator
│       ├── middlewares/         error handler arity-4, auth admin, rate limit, upload guard
│       ├── utils/               formatting, geo helpers
│       └── database/
│           ├── migrations/      SQL versioned (node-pg-migrate atau runner SQL sederhana)
│           └── seeds/           skrip impor read-only dari data-gis/
├── ai-service/                  Python (FastAPI) sesuai struktur PRD 12.5
│   └── app/
│       ├── api/                 router /detect
│       ├── core/                config (YOLO_WEIGHTS, CONF_THRESHOLD, MAX_FILE_SIZE)
│       ├── models/              wrapper inferensi (load sekali saat startup)
│       ├── schemas/             pydantic response
│       └── main.py
├── docs/                        audit ini, dokumentasi API, env vars
├── data-gis/                    dataset asli (tidak diubah, dibaca seeds)
└── best.pt                      dipindahkan ke ai-service/weights/ saat Fase 4 (salin, jangan pindah asal)
```

Keputusan arsitektur utama:

1. **Frontend mempertahankan desain prototipe.** CSS `style.css`, komposisi shell `ui.js`, ikon SVG inline, dan pola marker/popup `maps.js` diporting ke komponen Vue. Tidak mendesain ulang dari nol.
2. **Leaflet tetap 1.9.4** (sudah dipakai prototipe; PRD menetapkan Leaflet). Tile OSM dengan attribution yang sudah ada.
3. **Express** untuk backend (PRD menetapkan Node.js). Error handling terpusat arity-4 + JSON 404 handler, sesuai pola resmi Express.
4. **AI service Python** memuat `best.pt` sekali saat startup (`YOLO(weights_path)`), endpoint inferensi menerima multipart, memvalidasi tipe/ukuran file, memanggil `model.predict(source=img, conf=threshold, save=False)`, mengembalikan JSON `{detections: [{class_code, name, confidence, bbox:[x1,y1,x2,y2]}], annotated_image}`.
5. **PostgreSQL + PostGIS** dengan SRID penyimpanan 32748 untuk perhitungan, pertukaran GeoJSON 4326 ke frontend (PRD CRS). Indeks GiST pada `facilities.geom`, `administrative_boundaries.geom`, `road_network.geom`.
6. **Harga dan material tidak di-stitch sebagai string gabungan** (PRD 7.10): CSV diimpor baris-per-baris ke `facility_material_prices`.
7. **Road network** hanya subset kolom yang terverifikasi dari audit; routing (OSRM/pgRouting) adalah fase lanjutan opsional, sementara rekomendasi memakai ST_DWithin/ST_Distance dengan label "jarak garis lurus" yang jujur, konsisten dengan catatan `rekomendasi.html`.

## 11. Tahapan Implementasi Realistis

Setiap tahap punya output yang dapat diuji. Estimasi durasi relatif, bukan tanggal tetap.

| Tahap | Isi | Output teruji |
|---|---|---|
| 0. Persetujuan | Keputusan bagian 9 disetujui pengguna | Daftar keputusan bertanda tangan/disetujui di chat |
| 1. Audit | Selesai (dokumen ini) | Laporan audit |
| 2. Database | Setup PostgreSQL+PostGIS; migration schema 8 tabel inti (facilities, waste_classes, material_mapping, facility_materials, facility_material_prices, detection_reports, detection_items, administrative_boundaries, road_network); seed import 4 dataset dengan koreksi CRS dan normalisasi; indeks GiST; verifikasi jumlah baris dan bbox PostGIS vs laporan ini | Query smoke test: jumlah fasilitas 526, jalan 40.611, batas 56, harga 2.183, jarak ST_DBetween sampel wajar |
| 3. Backend inti | Config, pool, error middleware, validator; modul facilities + gis (boundaries GeoJSON) + waste-classes (seed 15 kelas dari PRD) | Endpoint teruji dengan curl/tests |
| 4. Backend harga & rekomendasi | Modul prices, estimations (V = W x P dengan penanganan satuan/harga kosong), recommendations (filter material + ST_DWithin/ST_Distance + sorting) | Skenario PRD 14.3 dan 14.4 dasar |
| 5. AI service | FastAPI + ultralytics, load sekali, validasi upload, response schema, handle model tidak ada | Inferensi sampel dengan best.pt, respons JSON valid |
| 6. Frontend | Scaffolding Vue; port design system; 7 halaman mengikuti referensi HTML; integrasi API; state loading/empty/error di setiap halaman; peta Leaflet dengan GeoJSON dari backend | Build produksi sukses; alur manual deteksi sampai rekomendasi |
| 7. Admin & auth | Autentikasi admin (hash password), CRUD fasilitas/material/harga, alur verifikasi, proteksi endpoint | Skenario FR-15 s.d. FR-18 |
| 8. Testing & evaluasi | Pengujian model (precision/recall/mAP), pengujian API, pengujian GIS, pengujian estimasi; dokumentasi | Laporan pengujian |

Prioritas urutan disesuaikan PRD 16. Fase routing (OSRM/pgRouting) diletakkan sebagai peningkatan setelah rekomendasi berbasis jarak geometris berjalan benar, dengan label yang tidak menyesatkan.

## 12. Metode Audit (Lampiran)

- GeoPackage dibaca read-only via SQLite URI `mode=ro`; tidak ada penulisan ke file sumber.
- Header GP blob diparse manual (magic `GP`, flags, srs_id, envelope, flag empty geometry 0x10) dan WKB diparse manual (tipe, ring, koordinat) tanpa library GDAL karena tidak tersedia di mesin.
- Konversi UTM 48S ke WGS84: inversi meridian arc iterasi Newton pada ellipsoid WGS84, divalidasi round-trip forward/inverse terhadap fasilitas aktual dengan deviasi 0,00 m.
- Uji titik-dalam-poligon ray casting terhadap 56 poligon kelurahan (39.380 titik), dengan uji kontrol centroid poligon.
- CSV dibaca utf-8-sig; statistik agregat dihitung penuh (bukan sampling).
- `best.pt` diperiksa dengan pemindaian byte pada arsip pickle (tanpa eksekusi kode pickle).
- Semua angka pada laporan ini berasal dari eksekusi aktual, bukan estimasi.
