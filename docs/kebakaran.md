# Modul Pencegahan Kebakaran Jakarta Barat

## 1. Ringkasan

Modul kebakaran diintegrasikan ke backend Express dan frontend Vue yang sudah ada, tetapi memakai **database PostgreSQL/PostGIS terpisah**:

- Database modul sampah: `pilahin_jakarta`
- Database modul kebakaran: `pilahin_kebakaran`

Pemisahan ini menjaga database `pilahin_jakarta` tetap bersih dan hanya berisi tabel modul sampah. Backend tetap satu proses; modul kebakaran memakai pool koneksi kedua melalui `backend/src/database/kebakaran/pool.js`.

Tidak ada inferensi AI/ML saat runtime. API hanya menyajikan hasil pemodelan yang sudah dihitung sebelumnya.

Versi integrasi ini memakai keluaran modul v3.0.0: Random Forest bebas target leakage, 141 titik hidran presisi, 20 usulan hidran baru MCLP, dan analisis radius SNI 100 m/200 m.

## 2. Sumber Data dan Cakupan

Data sumber berada di `data-gis/kebakaran/`. Provenance dan catatan kualitas data dijelaskan di `data-gis/kebakaran/README.md`.

| Dataset | Jumlah | Keterangan |
|---|---:|---|
| Kelurahan risiko Random Forest | 56 | 8 kecamatan Jakarta Barat; 20 tinggi, 12 sedang, 24 rendah |
| Titik hotspot ST-DBSCAN | 225 | Titik dengan koordinat valid |
| Klaster hotspot | 4 | 130 titik masuk klaster |
| Titik noise | 95 | `cluster_id = -1` |
| Blind spot hidran | 200 | Jarak ke hidran aktif >200 m |
| Titik dalam radius aman | 12 | Jarak ke hidran aktif <=100 m |
| Titik batas darurat | 13 | Jarak ke hidran aktif 100-200 m |
| Rekap hidran 2024 | 34 baris | Total 91 unit |
| Hidran presisi | 141 titik | 87 aktif, 53 perlu verifikasi, 1 rusak |
| Usulan hidran baru | 20 titik | Greedy MCLP radius 200 m |
| Pos pemadam aktif | 21 | Semua memakai koordinat perkiraan |

Laporan sumber menyebut 226 kejadian untuk periode 2025-2026, sedangkan ST-DBSCAN memakai 225 titik dengan koordinat valid. Angka 226 disimpan sebagai metadata laporan, bukan sebagai jumlah baris hotspot.

## 3. Arsitektur

```text
backend/src/database/kebakaran/
  pool.js                       pool PostgreSQL khusus pilahin_kebakaran
  migrate.js                    runner migrasi khusus kebakaran
  import.js                     impor dataset v3 ke database kebakaran
  verify.js                     pemeriksaan jumlah dan kualitas data
  migrations/001_schema.sql     skema awal
  migrations/002_kebakaran_hidran_v3.sql
                                kolom baru, tabel hidran/rekomendasi, view cakupan
backend/src/repositories/kebakaran.repository.js
backend/src/services/kebakaran.service.js
backend/src/controllers/kebakaran.controller.js
backend/src/routes/kebakaran.routes.js
backend/src/validators/kebakaran.validator.js
frontend/src/components/kebakaran/
frontend/src/components/map/FireRiskMap.vue
frontend/src/views/KebakaranView.vue
frontend/src/views/AdminKebakaranView.vue
```

Konfigurasi environment baru:

```dotenv
KEBAKARAN_DB_HOST=localhost
KEBAKARAN_DB_PORT=5432
KEBAKARAN_DB_NAME=pilahin_kebakaran
KEBAKARAN_DB_USER=postgres
KEBAKARAN_DB_PASSWORD=ubah_password_ini
```

Bila variabel `KEBAKARAN_DB_*` tidak diisi, nilainya mengikuti `DB_HOST`, `DB_PORT`, `DB_USER`, dan `DB_PASSWORD`; nama database tetap default `pilahin_kebakaran`.

## 4. Setup Database

Dari folder `backend`:

```powershell
npm run db:kebakaran:setup
```

Perintah tersebut menjalankan:

1. `npm run db:kebakaran:create` - membuat database `pilahin_kebakaran` bila belum ada.
2. `npm run db:kebakaran:migrate` - menjalankan migrasi di `backend/src/database/kebakaran/migrations/`.
3. `npm run db:kebakaran:import` - mengosongkan lalu mengisi ulang tabel kebakaran dalam transaksi.
4. `npm run db:kebakaran:verify` - memeriksa jumlah baris, duplikat, geometri, dan view.

Perintah `npm run db:migrate` dan `npm run db:import` milik modul sampah tidak diubah dan tidak menyentuh database kebakaran.

## 5. Skema Database Kebakaran

| Tabel / View | Isi |
|---|---|
| `tb_kebakaran_metadata` | Metrik evaluasi, cakupan, dan provenance dalam JSONB |
| `tb_risiko_kelurahan_rf` | 56 kelurahan, probabilitas, skor komposit, kelas empiris, blind spot, usulan hidran |
| `tb_hotspot_stdbscan` | 225 titik hotspot, klaster, jarak hidran, status jangkauan |
| `tb_rekap_hidran_2024` | 34 baris rekap hidran per kelurahan |
| `tb_titik_hidran_presisi` | 141 titik hidran presisi; perubahan admin disimpan di sini |
| `tb_rekomendasi_hidran_baru` | 20 usulan hidran baru hasil MCLP |
| `tb_pos_pemadam_aktif` | 21 pos pemadam, koordinat perkiraan, status koordinat |
| `vw_analisis_jarak_mitigasi_jakbar` | Jarak garis lurus kelurahan ke pos terdekat dan atribut blind spot |
| `vw_cakupan_hidran_kejadian_jakbar` | Jarak dan status jangkauan setiap hotspot ke hidran aktif terdekat |

Indeks GiST dibuat untuk kolom `geom` pada tabel risiko, hotspot, pos, hidran presisi, dan rekomendasi. Indeks B-tree dibuat untuk filter kategori, kecamatan, kelurahan, `cluster_id`, kondisi hidran, dan status jangkauan.

## 6. Endpoint

Seluruh endpoint berada di bawah `/api/v1/kebakaran`.

| Endpoint | Parameter | Akses | Keterangan |
|---|---|---|---|
| `GET /ringkasan-eksekutif` | - | Publik | Metadata, distribusi risiko, hotspot, pos, hidran, cakupan, dan ringkasan kecamatan |
| `GET /risiko-kelurahan` | `kecamatan`, `kategori` | Publik | Daftar risiko kelurahan dan atribut v3 |
| `GET /hotspot-stdbscan` | `kecamatan`, `kelurahan`, `cluster_id`, `hanya_klaster_aktif`, `hanya_blind_spot` | Publik | Titik hotspot dan filter blind spot |
| `GET /pos-pemadam` | `kecamatan` | Publik | Daftar pos pemadam aktif |
| `GET /hidran` | `kecamatan` | Publik | Rekap hidran 2024 per kelurahan |
| `GET /hidran-presisi` | `kecamatan`, `kondisi`, `kategori_akses`, `search`, `format_geojson` | Publik | 141 titik hidran presisi |
| `GET /rekomendasi-hidran-baru` | `kecamatan`, `top_n`, `format_geojson` | Publik | Usulan hidran baru, maksimal 50 |
| `GET /statistik-grafik` | - | Publik | Statistik grafik, distribusi hidran, top 10 blind spot |
| `GET /analisis-jarak-mitigasi` | `kecamatan` | Publik | Jarak garis lurus ke pos terdekat |
| `POST /hidran-presisi` | Body hidran | Admin | Tambah hidran; duplikat radius 15 m ditolak |
| `PATCH /hidran-presisi/:id_hidran` | `kondisi`, `kategori_akses`, `nama_lokasi`, `alamat` | Admin | Perbarui hidran |

Endpoint tulis memakai `requireAuth`, `requirePasswordChanged`, dan `requireRole(...ADMIN_ROLES)`.

Daftar endpoint mengembalikan `{ data, meta }` dengan `meta.total`. Respons ringkasan eksekutif mengembalikan satu objek `data`.

Filter `kecamatan` dan `kelurahan` tidak peka huruf besar/kecil karena dinormalisasi ke huruf kapital sebelum query.

## 7. Frontend

Halaman publik `/kebakaran` menampilkan:

- kartu ringkasan kelurahan, risiko tinggi, hotspot, pos, hidran 2024, hidran presisi, blind spot, dan usulan hidran;
- peta risiko, hotspot, pos, hidran presisi, usulan hidran, dan radius 100 m/200 m;
- filter kecamatan, kategori, klaster aktif, blind spot, serta toggle layer;
- panel prioritas kelurahan dan 20 usulan hidran;
- detail risiko, hidran, atau usulan hidran;
- tabel analisis jarak mitigasi dengan kolom blind spot dan usulan;
- lima grafik analitik memakai `chart.js`.

Halaman admin `/admin/kebakaran` tersedia untuk `super_admin` dan `module_admin`:

- ringkasan total, aktif, perlu verifikasi, dan rusak;
- filter kondisi, akses, dan pencarian;
- tabel hidran dengan quick action Aktif/Rusak;
- form tambah/edit hidran, termasuk pemilih koordinat dari peta memakai `LeafletMap.vue`.

## 8. Kualitas Data dan Batasan

1. **Koordinat pos adalah perkiraan.** Sumber tidak menyediakan lintang/bujur asli untuk 21 pos. Impor memakai centroid kelurahan ditambah offset deterministik yang sama dengan logika sumber, lalu menandai `koordinat_status = 'approx_centroid'`.
2. **Jarak bukan jarak tempuh.** `vw_analisis_jarak_mitigasi_jakbar` dan `vw_cakupan_hidran_kejadian_jakbar` memakai `ST_DistanceSphere`, bukan rute jalan.
3. **Hidran presisi belum seluruhnya diverifikasi.** 53 dari 141 titik masih berstatus `Perlu Verifikasi`; 1 titik rusak (`HDR-JB-138`).
4. **Cakupan radius adalah snapshot model.** Status jangkauan pada tabel hotspot berasal dari pemodelan sumber. Statistik cakupan live dihitung dari view dan dapat berubah setelah admin memperbarui kondisi hidran.
5. **Noise bukan klaster.** `cluster_id = -1` menandai 95 titik yang tidak masuk klaster ST-DBSCAN.
6. **Tidak ada inferensi live.** Model Random Forest dan hasil ST-DBSCAN tidak dijalankan ulang oleh API.
7. **Rekomendasi berasal dari sumber.** Teks rekomendasi pencegahan dan usulan MCLP disimpan sebagai data precomputed.
8. **Re-import mereset perubahan admin hidran.** `db:kebakaran:import` mengembalikan tabel hidran ke snapshot CSV.
9. **Audit tulis bersifat best-effort.** Perubahan hidran dicatat ke `audit_logs` utama setelah transaksi database kebakaran berhasil; kegagalan audit dicatat ke log server tanpa membatalkan perubahan.

## 9. Artefak AI/ML

Artefak pendukung diarsipkan di `ai-service/fire/`:

- `model_rf_pencegahan_jakbar.pkl`
- `dataset_rf_jakbar_56_kelurahan_zscore_hasil.csv`
- `grafik_evaluasi_random_forest_jakbar.png`
- `st_dbscan_results.csv`
- `jalankan_pemodelan.py`
- `requirements.txt`

Artefak tersebut tidak dimuat oleh `ai-service` utama dan tidak dipakai pada jalur permintaan API.

## 10. Verifikasi

```powershell
cd backend
npm run db:kebakaran:verify
node --test tests/kebakaran.test.js
node --test tests/kebakaran-hidran.test.js
npm test
```

Hasil verifikasi database yang diharapkan: 56 kelurahan (20 tinggi, 12 sedang, 24 rendah), 225 hotspot, 4 klaster, 200 blind spot, 141 hidran presisi (87 aktif, 53 perlu verifikasi, 1 rusak), 20 rekomendasi, 21 pos, 0 duplikat, dan 0 geometri kosong.

Build dan tes frontend:

```powershell
cd frontend
npm run build
npx playwright test tests/e2e/kebakaran.spec.js tests/e2e/kebakaran-admin.spec.js
```
