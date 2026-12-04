# Data Modul Pencegahan Kebakaran Jakarta Barat

Folder ini berisi data precomputed dari modul kebakaran anggota kedua. Data diimpor ke database PostgreSQL/PostGIS terpisah `pilahin_kebakaran` oleh `backend/src/database/kebakaran/import.js` dan disajikan oleh API `/api/v1/kebakaran/*`.

Setup database kebakaran dari folder `backend`:

```powershell
npm run db:kebakaran:setup
```

## Berkas

| Berkas | Isi | Jumlah baris |
|---|---|---|
| `skema_risiko_kebakaran_standar_api.json` | Profil risiko dan rekomendasi pencegahan per kelurahan (Random Forest bebas leakage) | 56 kelurahan |
| `hotspot_clusters_jakbar.geojson` | Titik kejadian kebakaran, klaster ST-DBSCAN, dan jarak ke hidran aktif terdekat | 225 titik (130 klaster, 95 noise) |
| `pos_pemadam_aktif_jakbar_21_lokasi.csv` | Inventaris pos pemadam aktif Jakarta Barat | 21 pos |
| `rekap_hidran_jakbar_2024.csv` | Rekap jumlah unit hidran per kelurahan tahun 2024 | 34 baris |
| `titik_hidran_jakbar_presisi.csv` | Titik hidran presisi hasil OSM dan verifikasi Street View | 141 titik |
| `rekomendasi_titik_hidran_baru.csv` | Usulan titik hidran baru hasil Greedy MCLP radius 200 m | 20 titik |
| `ringkasan_evaluasi_dan_grafik.json` | Metrik ST-DBSCAN, Random Forest, cakupan hidran, perbandingan kecamatan, dan feature importance | 1 berkas |
| `batas_administrasi_jakbar.geojson` | Batas luar Kota Administrasi Jakarta Barat | 1 poligon |

## Catatan Kualitas Data

- **Pos pemadam tidak memiliki koordinat pada sumber.** CSV pos hanya memuat kolom alamat, tanpa latitude/longitude. Agar dapat dipetakan, impor menempatkan pos pada centroid kelurahan ditambah offset kecil yang sama dengan logika modul asli. Kolom `koordinat_status` diberi nilai `approx_centroid` dan UI wajib memberi label "perkiraan".
- Bila sebuah pos tidak memiliki pasangan kelurahan pada data risiko, pos tetap diimpor dengan `geom = NULL` dan `koordinat_status = 'missing'`. Tidak ada koordinat yang dikarang.
- Jarak kelurahan ke pos terdekat dihitung dari titik centroid/pos perkiraan, sehingga hanya cocok untuk indikasi awal, bukan jarak tempuh.
- **Hidran presisi:** 141 titik terdiri dari 87 aktif, 53 perlu verifikasi, dan 1 rusak (`HDR-JB-138`). Sebanyak 53 titik masih berasal dari OSM dan belum diverifikasi lapangan.
- **Cakupan radius:** 12 titik kejadian berada dalam radius aman <=100 m, 13 titik pada batas darurat 100-200 m, dan 200 titik di luar 200 m. Perhitungan memakai hidran non-rusak dan jarak garis lurus, bukan jarak tempuh.
- **Rekomendasi hidran baru:** 20 titik hasil Greedy MCLP radius 200 m; 42 titik blind spot diproyeksikan tercakup sehingga cakupan naik dari 11,11% menjadi 29,78%.
- Metrik evaluasi Random Forest dan ST-DBSCAN berasal dari laporan sumber dan disimpan sebagai metadata; nilainya tidak dihitung ulang saat runtime. Evaluasi RF memakai 5-Fold Stratified CV Pipeline tanpa target leakage.
- Perubahan admin pada hidran disimpan di database. Menjalankan ulang `db:kebakaran:import` akan mengembalikan tabel hidran ke snapshot berkas CSV ini.
- Data mentah tidak diubah. Berkas ini adalah salinan dari folder `modul_kebakaran_clean` milik modul kebakaran.

## Sumber

Folder asal: `modul kebakaran program v2/modul_kebakaran_clean` (masing-masing `04_models_and_reports` dan `03_postgis`).
