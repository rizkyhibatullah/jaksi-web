# Deskripsi Modul Kebakaran dan Banjir Berulang

## 1. Ringkasan Proyek

Dokumen ini menjelaskan pekerjaan pada dua modul kebencanaan di aplikasi **JAKSI - Jakarta Siaga**:

1. **Modul Pencegahan Kebakaran**
2. **Modul Banjir Berulang**

Kedua modul melengkapi modul utama pengelolaan sampah. Tujuannya bukan menggantikan sistem resmi kebencanaan, tetapi menyajikan data risiko Jakarta Barat secara terpadu, dapat dibaca publik, dan transparan terhadap sumber serta keterbatasannya.

Prinsip utama kedua modul:

- Tidak mengarang data.
- Tidak menjalankan model AI/ML baru saat permintaan API.
- Selalu menampilkan keterbatasan data.
- Memisahkan data mentah, hasil analisis, dan tampilan.
- Mengutamakan kejelasan interpretasi, bukan sekadar visualisasi.

## 2. Tujuan Modul

### 2.1 Modul Kebakaran

- Menampilkan risiko kebakaran per kelurahan di Jakarta Barat.
- Menampilkan sebaran hotspot kebakaran hasil klasterisasi ST-DBSCAN.
- Menampilkan pos pemadam, rekap hidran, dan 141 titik hidran presisi.
- Menghitung jarak garis lurus dari kelurahan ke pos pemadam terdekat serta cakupan radius hidran 100 m/200 m.
- Menampilkan 20 usulan hidran baru hasil Greedy MCLP.
- Menyediakan rekomendasi pencegahan dari sumber data dan grafik analisis kebijakan.
- Menyediakan halaman admin untuk menambah dan memverifikasi hidran presisi.
- Membantu pengguna memprioritaskan kelurahan yang perlu perhatian.

### 2.2 Modul Banjir

- Menampilkan kelurahan yang berulang kali banjir.
- Menunjukkan pola kekambuhan banjir dalam empat periode data.
- Menampilkan skor kronis, kelas kekambuhan, klaster rawan, dan pola tetangga.
- Menampilkan titik rawan banjir resmi tahun 2024.
- Menjelaskan metode statistik dan keterbatasan data kepada pengguna.

## 3. Posisi dalam Aplikasi

| Bagian | Kebakaran | Banjir |
|---|---|---|
| Route frontend | `/kebakaran` | `/banjir` |
| Menu | Pencegahan Kebakaran | Banjir Berulang |
| Sumber data | API backend + database khusus | Data statis di frontend |
| Database | `pilahin_kebakaran` | Tidak ada tabel khusus |
| Endpoint | `/api/v1/kebakaran/*` | Tidak ada endpoint banjir |
| Sifat data | Precomputed, disajikan API | Precomputed, dibundel sebagai file data |

Perbedaan ini disengaja. Data kebakaran terdiri dari beberapa dataset yang saling berhubungan dan lebih nyaman disimpan di PostgreSQL/PostGIS. Data banjir berupa cuplikan hasil analisis yang sudah final untuk kebutuhan tampilan, sehingga disimpan sebagai data statis agar sederhana dan tidak menambah beban database.

## 4. Modul Pencegahan Kebakaran

### 4.1 Tujuan

Modul ini menjawab pertanyaan:

- Kelurahan mana yang memiliki risiko kebakaran tinggi?
- Di mana titik-titik kebakaran mengelompok?
- Pos pemadam dan hidran tersedia di mana?
- Berapa jarak garis lurus ke pos pemadam terdekat?
- Rekomendasi pencegahan apa yang tercatat untuk suatu kelurahan?

### 4.2 Arsitektur dan Data

Modul kebakaran memakai **database terpisah**:

- Database utama aplikasi sampah: `pilahin_jakarta`
- Database modul kebakaran: `pilahin_kebakaran`

Backend tetap satu proses Express. Koneksi kedua disediakan melalui `backend/src/database/kebakaran/pool.js`.

Alur data:

```text
data-gis/kebakaran/
        |
        v
import.js  ->  pilahin_kebakaran
        |
        v
repository -> service -> controller -> API
        |
        v
KebakaranView.vue -> FireRiskMap.vue
```

Tidak ada inferensi live. Random Forest dan ST-DBSCAN dijalankan di luar jalur permintaan API; API hanya menyajikan hasil yang sudah tersimpan.

### 4.3 Dataset

| Dataset | Jumlah | Keterangan |
|---|---:|---|
| Kelurahan risiko Random Forest | 56 | 20 tinggi, 12 sedang, 24 rendah |
| Titik hotspot ST-DBSCAN | 225 | Titik dengan koordinat valid |
| Titik dalam klaster | 130 | `cluster_id` bukan `-1` |
| Titik noise | 95 | `cluster_id = -1` |
| Klaster hotspot | 4 | Klaster unik |
| Blind spot hidran | 200 | Jarak ke hidran aktif >200 m |
| Rekap hidran 2024 | 34 baris | Total 91 unit |
| Hidran presisi | 141 titik | 87 aktif, 53 perlu verifikasi, 1 rusak |
| Usulan hidran baru | 20 titik | Greedy MCLP radius 200 m |
| Pos pemadam aktif | 21 | Seluruh koordinat berupa perkiraan |

Catatan: laporan sumber menyebut 226 kejadian, sedangkan ST-DBSCAN memakai 225 titik dengan koordinat valid. Angka 226 tetap disimpan sebagai metadata laporan, bukan sebagai jumlah baris hotspot.

### 4.4 Struktur Database Kebakaran

| Tabel / View | Isi |
|---|---|
| `tb_kebakaran_metadata` | Metrik evaluasi, cakupan radius, provenance, dan catatan sumber dalam JSONB |
| `tb_risiko_kelurahan_rf` | 56 kelurahan, probabilitas, skor komposit, blind spot, usulan hidran, geometri titik 4326 |
| `tb_hotspot_stdbscan` | 225 titik hotspot, `cluster_id = -1` untuk noise, jarak dan status jangkauan hidran |
| `tb_rekap_hidran_2024` | Rekap hidran per kelurahan |
| `tb_titik_hidran_presisi` | 141 titik hidran presisi; perubahan admin disimpan di sini |
| `tb_rekomendasi_hidran_baru` | 20 usulan hidran baru hasil MCLP |
| `tb_pos_pemadam_aktif` | 21 pos pemadam dengan koordinat perkiraan |
| `vw_analisis_jarak_mitigasi_jakbar` | Jarak garis lurus tiap kelurahan ke pos terdekat dan atribut blind spot |
| `vw_cakupan_hidran_kejadian_jakbar` | Jarak dan status jangkauan hotspot ke hidran aktif terdekat |

Indeks GiST dipakai pada kolom geometri. Indeks B-tree dipakai untuk filter kategori, kecamatan, kelurahan, `cluster_id`, kondisi hidran, dan status jangkauan.

### 4.5 Endpoint API

Seluruh endpoint berada di bawah `/api/v1/kebakaran`.

| Endpoint | Parameter | Fungsi |
|---|---|---|
| `GET /ringkasan-eksekutif` | - | Metadata, distribusi kategori, agregat hotspot, pos, hidran, cakupan, dan ringkasan kecamatan |
| `GET /risiko-kelurahan` | `kecamatan`, `kategori` | Daftar risiko kelurahan dan atribut v3 |
| `GET /hotspot-stdbscan` | `kecamatan`, `kelurahan`, `cluster_id`, `hanya_klaster_aktif`, `hanya_blind_spot` | Titik hotspot; noise dan blind spot dapat difilter |
| `GET /pos-pemadam` | `kecamatan` | Daftar pos pemadam aktif |
| `GET /hidran` | `kecamatan` | Rekap hidran 2024 |
| `GET /hidran-presisi` | `kecamatan`, `kondisi`, `kategori_akses`, `search`, `format_geojson` | 141 titik hidran presisi |
| `GET /rekomendasi-hidran-baru` | `kecamatan`, `top_n`, `format_geojson` | 20 usulan hidran baru |
| `GET /statistik-grafik` | - | Statistik grafik dan top 10 blind spot |
| `GET /analisis-jarak-mitigasi` | `kecamatan` | Jarak garis lurus ke pos terdekat |
| `POST /hidran-presisi` | Body hidran | Tambah hidran; admin only |
| `PATCH /hidran-presisi/:id_hidran` | `kondisi`, `kategori_akses`, `nama_lokasi`, `alamat` | Perbarui hidran; admin only |

Filter `kecamatan` dan `kelurahan` tidak peka huruf besar/kecil karena dinormalisasi sebelum query.

### 4.6 Fitur Frontend

Halaman `/kebakaran` menampilkan:

- Delapan kartu ringkasan: kelurahan, risiko tinggi, hotspot, pos, hidran 2024, hidran presisi, blind spot, dan usulan hidran.
- Filter kecamatan, kategori risiko, klaster aktif, dan blind spot.
- Kontrol tampilan: hotspot, pos, hidran presisi, usulan hidran, radius 100/200 m, dan batas kelurahan.
- Peta risiko: lingkaran per kategori, hotspot ST-DBSCAN, pos, hidran presisi berwarna sesuai kondisi, usulan hidran, radius layanan, dan popup detail.
- Panel prioritas kelurahan dan tab 20 usulan hidran.
- Panel detail risiko/hidran/usulan, termasuk blind spot, hidran presisi, usulan, jarak pos, dan alasan rekomendasi.
- Tabel analisis jarak mitigasi dengan kolom blind spot dan usulan.
- Lima grafik Chart.js: perbandingan kecamatan, cakupan radius, proporsi penyebab, top 10 blind spot, dan feature importance.
- Catatan bahwa koordinat pos adalah perkiraan, 53 hidran perlu verifikasi, dan jarak bukan jarak tempuh.
- Halaman admin `/admin/kebakaran` untuk tambah/edit hidran dan verifikasi kondisi.

Komponen utama:

- `frontend/src/views/KebakaranView.vue`
- `frontend/src/views/AdminKebakaranView.vue`
- `frontend/src/components/map/FireRiskMap.vue`
- `frontend/src/components/kebakaran/KebakaranCharts.vue`
- `frontend/src/components/kebakaran/KebakaranPriorityPanel.vue`
- `frontend/src/components/kebakaran/KebakaranDetailPanel.vue`
- `frontend/src/components/kebakaran/AdminHydrantTable.vue`
- `frontend/src/components/kebakaran/AdminHydrantForm.vue`

### 4.7 Metode Analisis

- **Random Forest** menghasilkan probabilitas dan kategori risiko per kelurahan. Model tidak dijalankan ulang oleh API.
- **ST-DBSCAN** mengelompokkan titik kebakaran menjadi klaster hotspot dan noise.
- **Jarak mitigasi** memakai `ST_DistanceSphere` dari centroid kelurahan ke pos pemadam perkiraan terdekat.
- **Cakupan hidran** memakai jarak ke hidran aktif terdekat dengan ambang 100 m dan 200 m; hidran rusak dikecualikan.
- **Rekomendasi hidran baru** memakai Greedy Spatial Coverage/MCLP radius 200 m.
- **Rekomendasi pencegahan** berasal dari data sumber dan disimpan sebagai JSONB; frontend tidak mengubah teksnya.

### 4.8 Keterbatasan Modul Kebakaran

1. Koordinat 21 pos pemadam adalah perkiraan dari centroid kelurahan ditambah offset deterministik.
2. Jarak yang ditampilkan adalah jarak garis lurus, bukan jarak tempuh jalan.
3. Noise bukan klaster; `cluster_id = -1` menandai titik yang tidak masuk klaster.
4. Tidak ada inferensi AI/ML live.
5. Rekomendasi pencegahan berasal dari sumber dan tidak diverifikasi ulang oleh aplikasi.
6. Data precomputed tidak menggantikan verifikasi lapangan.
7. Kualitas dan kelengkapan data bergantung pada dataset sumber.
8. 53 dari 141 hidran presisi masih `Perlu Verifikasi`; 1 titik rusak (`HDR-JB-138`).
9. Re-import `db:kebakaran:import` mereset perubahan admin hidran ke snapshot CSV.
10. Status jangkauan pada tabel hotspot adalah snapshot model; statistik cakupan live dihitung dari view.
11. Audit tulis hidran bersifat best-effort karena database kebakaran terpisah dari `audit_logs` utama.

## 5. Modul Banjir Berulang

### 5.1 Tujuan

Modul ini menjawab pertanyaan:

- Kelurahan mana yang kronis, berulang, atau insidental banjir?
- Apakah banjir cenderung mengelompok secara spasial?
- Kelurahan mana yang masuk klaster rawan bersama tetangganya?
- Kelurahan mana yang berbeda dari pola tetangganya?
- Di mana titik rawan banjir resmi 2024?

### 5.2 Arsitektur dan Data

Modul banjir **tidak memakai endpoint backend** dan **tidak memakai tabel database baru**. Data disimpan sebagai file statis:

```text
frontend/src/data/floodData.js
```

Data ini adalah cuplikan hasil analisis dashboard banjir Jakarta Barat. Frontend membaca data tersebut langsung, lalu menghitung ringkasan dan proyeksi peta di sisi klien.

Struktur data:

```js
{
  kel: [ ...56 kelurahan... ],
  pts: [ ...30 titik rawan 2024... ],
  moran: { i: 0.7087 }
}
```

Field utama per kelurahan:

| Field | Arti |
|---|---|
| `n` | Nama kelurahan |
| `kec` | Kecamatan |
| `b` | Empat status banjir per periode (2020, 2023, 2024, 2025) |
| `np` | Jumlah periode dengan catatan banjir |
| `skor` | Skor kronis 0-1 |
| `kelas` | `kronis`, `berulang`, `insidental`, atau `tidak tercatat` |
| `rank` | Peringkat skor kronis |
| `gi` | Hasil Getis-Ord Gi* |
| `giz` | Kekuatan pola klaster |
| `fdr` | Status lolos koreksi FDR |
| `lisa` | Pola tetangga Local Moran |
| `tinggi` | Genangan tertinggi (cm) |
| `jiwa` | Jiwa terdampak |
| `rw` | RW terdampak |
| `bln` | Jumlah bulan banjir |
| `kej` | Jumlah kejadian |
| `trn` | Titik rawan 2024 menurut nama kelurahan |
| `trk` | Titik rawan 2024 menurut koordinat |
| `g` | Geometri poligon kelurahan |

Field titik rawan:

| Field | Arti |
|---|---|
| `ks` | Kelurahan tertulis pada sumber |
| `kk` | Kelurahan menurut koordinat |
| `st` | Status konsistensi koordinat |
| `lat`, `lon` | Koordinat titik |

### 5.3 Cakupan dan Angka Utama

- 56 kelurahan Jakarta Barat.
- 8 kecamatan.
- 4 periode data: 2020, 2023, 2024, 2025.
- 30 titik rawan resmi 2024.
- Moran's I: **0,7087**.
- Pada data saat ini:
  - 14 kelurahan kronis,
  - 16 kelurahan berulang,
  - 12 kelurahan insidental,
  - 14 kelurahan tidak tercatat,
  - 15 kelurahan masuk klaster rawan,
  - 10 dari 30 titik rawan berada di klaster rawan.

Data 2021 dan 2022 tidak tersedia.

### 5.4 Kelas dan Metrik

Kelas kekambuhan:

- **Kronis**: banjir pada 4 periode.
- **Berulang**: banjir pada 2-3 periode.
- **Insidental**: banjir pada 1 periode.
- **Tidak tercatat**: tidak ada catatan banjir.

Skor kronis 0-1 menggabungkan:

- 50% seberapa sering banjir berulang,
- 25% berapa bulan banjir,
- 25% seberapa parah dampaknya.

Bobot ini adalah asumsi peneliti, bukan standar resmi. Peringkat 1 berarti kelurahan paling bermasalah menurut skor tersebut.

### 5.5 Fitur Frontend

Halaman `/banjir` menampilkan:

- Empat kartu ringkasan:
  - Moran's I,
  - jumlah kelurahan kronis,
  - jumlah klaster rawan,
  - jumlah titik rawan di klaster rawan.
- Peta SVG interaktif tanpa Leaflet.
- Pilihan lapisan peta:
  - **Kelas kekambuhan**,
  - **Skor kronis**,
  - **Klaster rawan** (Getis-Ord Gi*),
  - **Pola tetangga** (LISA).
- Filter kecamatan.
- Pencarian kelurahan pada tabel peringkat.
- Opsi menampilkan titik rawan resmi 2024.
- Panel rincian kelurahan:
  - status banjir per periode,
  - jumlah periode banjir,
  - skor kronis,
  - bulan dan kejadian banjir,
  - genangan tertinggi,
  - jiwa dan RW terdampak,
  - klaster banjir dan kekuatan pola,
  - pola tetangga,
  - jumlah titik rawan menurut nama dan koordinat.
- Tabel peringkat kelurahan yang dapat diklik.
- Catatan keterbatasan data.
- Glosarium istilah statistik.

Komponen utama:

- `frontend/src/views/FloodView.vue`
- `frontend/src/components/flood/FloodMap.vue`
- `frontend/src/components/flood/FloodDetail.vue`
- `frontend/src/components/flood/FloodTable.vue`
- `frontend/src/utils/flood.js`

### 5.6 Metode Analisis

- **Moran's I** mengukur tingkat pengelompokan spasial banjir.
- **Getis-Ord Gi*** mengidentifikasi klaster rawan (hotspot) dan klaster jarang banjir (coldspot).
- **Local Moran (LISA)** membandingkan setiap kelurahan dengan tetangganya dan menandai outlier.
- **Ketetanggaan Queen** dipakai untuk menentukan tetangga.
- **9.999 permutasi** dipakai untuk menguji signifikansi.
- **Koreksi FDR** dipakai karena banyak kelurahan diuji sekaligus.

Warna peta mempertahankan makna sumber:

- merah tua: kronis,
- oranye: berulang,
- kuning: insidental,
- abu-abu: tidak tercatat,
- biru: coldspot atau jarang banjir.

### 5.7 Keterbatasan Modul Banjir

1. Hanya tersedia 4 periode; data 2021 dan 2022 tidak ada.
2. Kelurahan "tidak tercatat" bisa berarti jarang banjir atau pelaporan kurang lengkap.
3. Klaster rawan menandai kawasan, bukan kelurahan tunggal.
4. Hanya tetangga di dalam Jakarta Barat yang dihitung.
5. Peta tidak memuat jalan atau sungai; batas kelurahan disederhanakan.
6. Sebagian koordinat titik rawan 2024 bergeser ke kelurahan sebelah.
7. Data statis adalah cuplikan sumber, bukan pengganti analisis banjir terbaru.
8. Skor kronis memakai bobot asumsi peneliti, bukan bobot resmi.

## 6. Perbandingan Modul

| Aspek | Kebakaran | Banjir |
|---|---|---|
| Sumber data | Beberapa dataset + database khusus | Satu file data statis |
| Backend | Endpoint dan repository khusus | Tidak ada endpoint |
| Database | `pilahin_kebakaran` | Tidak ada |
| Analisis | Random Forest, ST-DBSCAN, jarak spasial | Moran's I, Getis-Ord Gi*, LISA, skor kronis |
| Visualisasi peta | Leaflet | SVG |
| Filter | Kecamatan, kategori, layer hotspot/pos/batas | Kecamatan, lapisan peta, titik rawan |
| Detail | Panel kelurahan + rekomendasi + pos terdekat | Panel kelurahan + metrik statistik |
| Keterbatasan utama | Koordinat pos perkiraan, jarak garis lurus | Periode data tidak lengkap, data statis |

## 7. Struktur File Terkait

### Kebakaran

```text
backend/src/database/kebakaran/
  pool.js
  migrate.js
  import.js
  verify.js
  migrations/001_schema.sql
  migrations/002_kebakaran_hidran_v3.sql
backend/src/repositories/kebakaran.repository.js
backend/src/services/kebakaran.service.js
backend/src/controllers/kebakaran.controller.js
backend/src/routes/kebakaran.routes.js
backend/src/validators/kebakaran.validator.js
backend/tests/kebakaran.test.js
backend/tests/kebakaran-hidran.test.js
frontend/src/api/kebakaran.js
frontend/src/views/KebakaranView.vue
frontend/src/views/AdminKebakaranView.vue
frontend/src/components/map/FireRiskMap.vue
frontend/src/components/kebakaran/KebakaranCharts.vue
frontend/src/components/kebakaran/KebakaranPriorityPanel.vue
frontend/src/components/kebakaran/KebakaranDetailPanel.vue
frontend/src/components/kebakaran/AdminHydrantTable.vue
frontend/src/components/kebakaran/AdminHydrantForm.vue
frontend/tests/e2e/kebakaran.spec.js
frontend/tests/e2e/kebakaran-admin.spec.js
docs/kebakaran.md
```

### Banjir

```text
frontend/src/data/floodData.js
frontend/src/utils/flood.js
frontend/src/views/FloodView.vue
frontend/src/components/flood/FloodMap.vue
frontend/src/components/flood/FloodDetail.vue
frontend/src/components/flood/FloodTable.vue
frontend/tests/e2e/flood.spec.js
```

## 8. Verifikasi dan Pengujian

### Kebakaran

```powershell
cd backend
npm run db:kebakaran:verify
node --test tests/kebakaran.test.js tests/kebakaran-hidran.test.js
npm test
```

Pemeriksaan database mencakup jumlah baris, distribusi risiko, blind spot, cakupan radius, hidran presisi, rekomendasi, duplikat, geometri kosong, dan view.

### Banjir

```powershell
cd frontend
npm run build
npx playwright test tests/e2e/flood.spec.js
```

### Status Proyek

Pada 2 Desember 2026:

- Backend: **129 tes lulus (66 grup tes)**, termasuk 7 tes kebakaran v3.
- Database kebakaran: verifikasi lulus untuk 141 hidran presisi, 20 rekomendasi, 200 blind spot, dan 0 geometri kosong.
- Frontend build: **167 modul**.
- E2E: **51 tes lulus**, termasuk tes kebakaran v3, admin hidran, alur reward, dan konversi poin.

## 9. Batasan Lintas Modul

- Kedua modul adalah alat bantu komunikasi risiko, bukan sistem peringatan dini real-time.
- Tidak ada data sensor live.
- Tidak ada inferensi model saat runtime.
- Data tidak menggantikan verifikasi lapangan atau keputusan instansi resmi.
- Semua visualisasi harus dibaca bersama catatan keterbatasan masing-masing halaman.

## 10. Pengembangan Berikutnya

Kandidat pengembangan yang masuk akal:

1. **Routing jarak tempuh** untuk menggantikan jarak garis lurus ke pos pemadam.
2. **Pembaruan data banjir** untuk periode 2021 dan 2022 bila tersedia.
3. **Validasi koordinat pos pemadam** dengan data resmi.
4. **Endpoint banjir** bila data ingin dikelola dinamis seperti kebakaran.
5. **Ekspor laporan** ringkasan kebakaran dan banjir per kecamatan.
6. **Perbandingan antarperiode** untuk melihat perubahan pola banjir.
7. **Penandaan tingkat keyakinan** yang lebih eksplisit pada setiap metrik.

Pengembangan harus tetap mematuhi prinsip: jangan mengarang data, jangan menyembunyikan keterbatasan, dan jangan menampilkan inferensi baru tanpa sumber yang jelas.
