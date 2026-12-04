# Dokumentasi REST API

Dokumentasi ini menjelaskan REST API JAKSI (Jakarta Siaga) yang berjalan di atas database PostgreSQL/PostGIS hasil tahap 2. API hanya menyajikan data yang benar-benar tersedia pada dataset sumber. Nilai yang belum tersedia dikembalikan sebagai `null`, bukan angka nol.

Modul kebakaran memakai database terpisah `pilahin_kebakaran`, bukan `pilahin_jakarta`. Detail arsitektur dan kualitas datanya ada di `docs/kebakaran.md`.

## Menjalankan

```powershell
cd backend
npm install
npm start
```

Base URL default: `http://localhost:3000/api/v1`. Port diatur melalui `PORT` pada `backend/.env`. Backend juga memerlukan `JWT_SECRET` pada `backend/.env` untuk autentikasi administrator.

## Format Respons

Respons sukses:

```json
{
  "data": {},
  "meta": {}
}
```

`meta` hanya muncul pada endpoint yang membutuhkan informasi tambahan (pagination, jumlah, radius).

Respons gagal:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Input tidak valid.",
    "details": [{ "field": "limit", "message": "limit harus antara 1 dan 200" }]
  }
}
```

Kode error yang digunakan:

| Kode | HTTP | Arti |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | Input tidak valid |
| `NOT_FOUND` | 404 | Sumber daya tidak ditemukan |
| `RATE_LIMITED` | 429 | Melebihi batas permintaan |
| `DATABASE_UNAVAILABLE` | 503 | Database tidak dapat diakses |
| `INTERNAL_ERROR` | 500 | Kesalahan tak terduga |
| `UNSUPPORTED_IMAGE_TYPE` | 415 | Berkas bukan JPG/JPEG/PNG yang valid |
| `UNSUPPORTED_FILE_TYPE` | 415 | Berkas impor bukan CSV teks |
| `PAYLOAD_TOO_LARGE` | 413 | Berkas melebihi batas ukuran |
| `AI_SERVICE_UNAVAILABLE` | 503 | Layanan AI tidak dapat dihubungi |
| `AI_SERVICE_ERROR` | 502 | Layanan AI mengembalikan kesalahan |
| `AUTH_REQUIRED` | 401 | Sesi pengguna tidak valid atau berakhir |
| `AUTH_INVALID` | 401 | Identitas (email/nomor HP) atau password salah |
| `FORBIDDEN` | 403 | Peran atau unit tidak berwenang atas sumber daya |
| `PASSWORD_CHANGE_REQUIRED` | 403 | Password sementara belum diganti |
| `NASABAH_NOT_ACTIVE` | 403 | Akun nasabah belum diverifikasi atau disuspend |
| `UNIT_UNASSIGNED` | 403 | Akun pengelola belum terhubung ke unit RT/RW |
| `CONFLICT` | 409 | Email, nomor HP, NIK, atau kode sudah terdaftar |
| `INVALID_STATE` | 409 | Perubahan status tidak valid untuk kondisi saat ini |

Batas permintaan global: 300 permintaan per menit per alamat IP. Endpoint estimasi dan estimasi deteksi memiliki batas tambahan 30 permintaan per menit.

## Endpoint

### GET /health

Alias readiness. Memeriksa koneksi database.

```json
{
  "data": {
    "status": "ok",
    "database": "ok",
    "database_latency_ms": 3,
    "uptime_seconds": 120,
    "email_configured": false
  }
}
```

Mengembalikan 503 `DATABASE_UNAVAILABLE` bila database tidak dapat dihubungi.

### GET /health/live

Liveness untuk process manager/container. Tidak menyentuh database dan selalu `200` selama proses hidup.

```json
{ "data": { "status": "ok", "uptime_seconds": 120 } }
```

### GET /health/ready

Readiness untuk load balancer. Sama seperti `/health`: `200` bila database utama dapat di-query, `503` bila tidak.

Panduan deployment, rate limit, dan backup/restore tersedia di `docs/deployment.md`.

### GET /stats/overview

Ringkasan agregat yang dipakai dashboard dan halaman administrator.

```json
{
  "data": {
    "facilities": {
      "total": 526,
      "by_type": { "BSU": 466, "BSI": 1, "TPS3R": 59 },
      "with_coordinates": 410,
      "with_prices": 96
    },
    "waste_classes": { "total": 15 },
    "prices": { "total": 2183, "verified": 0, "unverified": 2183 },
    "detections": { "total": 0 },
    "boundaries": { "total": 56 },
    "roads": { "total": 40611 }
  }
}
```

Nilai dihitung langsung dari database sehingga mengikuti isi data saat permintaan dilakukan.

### GET /stats/dashboard

Agregat tambahan untuk diagram dashboard. Endpoint ini aditif dan tidak mengubah bentuk `/stats/overview`.

```json
{
  "data": {
    "facilities": {
      "total": 526,
      "with_coordinates": 410,
      "without_coordinates": 116,
      "with_prices": 96,
      "by_type": { "BSU": 466, "BSI": 1, "TPS3R": 59 },
      "by_type_with_coordinates": { "BSU": 362, "BSI": 1, "TPS3R": 47 },
      "by_district": [
        { "name": "Belum terisi", "total": 262, "with_coordinates": 148 },
        { "name": "Tambora", "total": 88, "with_coordinates": 88 }
      ]
    },
    "prices": { "total": 2183, "verified": 17, "unverified": 2166 },
    "materials": { "total": 1341, "accepted": 17, "unknown": 1324 },
    "waste_classes": { "total": 15 }
  }
}
```

`by_district` memakai nilai `district` dan menambahkan kategori `Belum terisi` untuk fasilitas tanpa kecamatan. Jangan mengganti kategori tersebut dengan nol.

### POST /detections

Mengirim gambar untuk dideteksi oleh layanan AI YOLO11s. Body multipart dengan field `image`. Format yang diterima JPG, JPEG, dan PNG. Ukuran maksimum mengikuti `DETECTION_MAX_UPLOAD_MB` (default 10 MB).

Backend memvalidasi tipe MIME dan isi file melalui magic bytes sebelum meneruskan gambar ke `AI_SERVICE_URL`. Hasil deteksi disimpan ke `detection_reports` dan `detection_items`, sedangkan berkas gambar disimpan pada `DETECTION_STORAGE_DIR`.

Contoh struktur respons 201 (nilai hanya ilustrasi):

```json
{
  "data": {
    "id": "00000000-0000-4000-8000-000000000000",
    "detection_status": "completed",
    "detected_at": "2026-11-15T04:00:00.000Z",
    "latitude": null,
    "longitude": null,
    "detected_count": 1,
    "image_url": "/api/v1/detections/00000000-0000-4000-8000-000000000000/image",
    "annotated_image_url": "/api/v1/detections/00000000-0000-4000-8000-000000000000/annotated-image",
    "notes": [],
    "items": [
      {
        "id": 1,
        "waste_class_id": 11,
        "class_code": "pet_bottle",
        "display_name": "Botol PET",
        "category": "Daur ulang",
        "confidence": 0.87,
        "needs_review": false,
        "bbox": { "x_min": 12.5, "y_min": 20.1, "x_max": 110.4, "y_max": 180.9 },
        "actual_weight_kg": null,
        "sorting_instruction": "...",
        "handling_instruction": "..."
      }
    ]
  }
}
```

`needs_review` bernilai `true` bila confidence di bawah `DETECTION_REVIEW_CONFIDENCE_THRESHOLD` (default 0.5). Bila tidak ada objek terdeteksi, `items` kosong dan `notes` memuat keterangan.

Kemungkinan error: 400 `VALIDATION_ERROR`, 413 `PAYLOAD_TOO_LARGE`, 415 `UNSUPPORTED_IMAGE_TYPE`, 429 `RATE_LIMITED`, 502 `AI_SERVICE_ERROR`, 503 `AI_SERVICE_UNAVAILABLE`.

### GET /detections/:id

Detail hasil deteksi beserta rekomendasi pemilahan dan penanganan dari tabel kelas sampah. `:id` harus UUID.

### GET /detections/:id/image

Mengembalikan berkas gambar asli. Respons bertipe `image/jpeg` atau `image/png`.

### GET /detections/:id/annotated-image

Mengembalikan gambar hasil anotasi bounding box dari layanan AI.

### POST /detections/:id/estimations

Menyimpan berat aktual per objek deteksi lalu menghitung estimasi nilai ekonomi untuk setiap objek. Berat disimpan pada `detection_items.actual_weight_kg`. Estimasi memakai aturan yang sama dengan `POST /estimations`: nilai hanya dihitung bila harga sudah terverifikasi dan satuan berat tersedia.

Body:

```json
{
  "items": [
    { "item_id": 1, "actual_weight_kg": 2.5, "facility_id": 10, "material_name": "Kardus" }
  ]
}
```

`item_id` wajib milik laporan deteksi tersebut. `facility_id` dan `material_name` opsional dan boleh `null`; bila `facility_id` kosong, harga dari beberapa fasilitas mengembalikan status `price_selection_required`. `material_name` memilih material tertentu pada fasilitas yang memiliki beberapa material dalam kelas sampah yang sama. Minimal satu item dan maksimal 200 item per permintaan.

Respons:

```json
{
  "data": {
    "detection_id": "00000000-0000-4000-8000-000000000000",
    "items": [
      {
        "item_id": 1,
        "waste_class_id": 11,
        "class_code": "pet_bottle",
        "display_name": "Botol PET",
        "actual_weight_kg": 2.5,
        "estimation": {
          "estimation_status": "unit_unverified",
          "estimated_value": null,
          "price_reference": 1000,
          "unit": null,
          "price_range": { "min": 1000, "max": 1000, "unit": null },
          "price_options": [
            {
              "id": 1,
              "facility_id": 10,
              "facility_name": "Bank Sampah Contoh",
              "material_name": "PET",
              "price": 1000,
              "unit": null,
              "source_type": "admin_verified",
              "source_url": null,
              "scraped_at": null,
              "verification_status": "verified"
            }
          ],
          "notes": ["Satuan harga belum tersedia pada data sumber sehingga estimasi nilai tidak dihitung."]
        }
      }
    ],
    "total_estimated_value": null,
    "computed_count": 0,
    "pending_count": 1,
    "is_partial": false
  }
}
```

`total_estimated_value` bernilai `null` bila tidak ada objek yang berhasil dihitung. Bila hanya sebagian objek yang dapat dihitung, total hanya menjumlahkan objek berstatus `computed` dan `is_partial` bernilai `true`. Objek yang tidak dikirim pada body tidak diubah beratnya.

Kemungkinan error: 400 `VALIDATION_ERROR`, 404 `NOT_FOUND`, 429 `RATE_LIMITED`.

### GET /waste-classes

Mengembalikan 15 kelas sampah beserta pemetaan nama material sumber.

Field: `id`, `class_code`, `class_name`, `display_name`, `category`, `sorting_instruction`, `handling_instruction`, `materials` (array `{ material_name, mapping_status }`).

### GET /waste-classes/:id

Detail satu kelas sampah. Mengembalikan 404 bila tidak ditemukan.

### GET /facilities

Daftar fasilitas dengan pagination dan filter.

| Parameter | Tipe | Default | Keterangan |
| --- | --- | --- | --- |
| `district` | string | - | Filter kecamatan persis |
| `subdistrict` | string | - | Filter kelurahan persis |
| `facility_type` | `BSU` \| `BSI` \| `TPS3R` | - | Filter jenis fasilitas |
| `material` | string | - | Nama material sumber persis |
| `waste_class_id` | integer | - | Kelas sampah yang diterima |
| `search` | string | - | Pencarian pada nama dan alamat |
| `limit` | integer 1-200 | 50 | Jumlah baris |
| `offset` | integer >= 0 | 0 | Offset pagination |

`meta` berisi `{ total, limit, offset }`. Total keseluruhan data adalah 526 fasilitas.

Field baris: `id`, `facility_code`, `name`, `facility_type`, `address`, `district`, `subdistrict`, `latitude`, `longitude`, `operational_status`, `coordinate_status`, `price_data_status`, `computed_district`, `computed_subdistrict`, `duplicate_coordinate_group`.

`computed_district` dan `computed_subdistrict` adalah hasil spatial join, sedangkan `district` dan `subdistrict` berasal dari data sumber. Perbedaan keduanya menandakan ketidakcocokan atribut sumber dengan batas administrasi.

### GET /facilities/:id

Detail fasilitas, termasuk `source_district` dan `source_subdistrict`. Mengembalikan 404 bila tidak ditemukan.

### GET /facilities/:id/materials

Daftar material yang tercatat untuk fasilitas.

Field: `material_name`, `acceptance_status`, `verification_status`, `source`, `waste_class_id`, `class_code`, `waste_class_name`, `category`.

`acceptance_status` dan `verification_status` masih `unknown` karena dataset sumber tidak menyatakan status penerimaan secara eksplisit.

### GET /facilities/:id/prices

Daftar harga yang tercatat untuk fasilitas. `unit` bernilai `null` bila satuan belum tersedia atau belum diverifikasi; harga yang sudah diverifikasi administrator dapat memiliki satuan berat seperti `kg`.

### POST /estimations

Menghitung estimasi nilai sampah berdasarkan kelas dan berat aktual.

Body:

```json
{
  "waste_class_id": 1,
  "actual_weight_kg": 2.5,
  "facility_id": 10,
  "material_name": "Kardus"
}
```

`facility_id` dan `material_name` opsional dan boleh `null`. `material_name` mempersempit kandidat harga ke material tertentu ketika satu kelas sampah memiliki beberapa material pada fasilitas yang sama, misalnya `Kardus` dan `Duplek`. Saat pengguna memilih salah satu baris `price_options`, kirim `material_name` dari baris tersebut bersama `facility_id` agar harga tidak dianggap konflik.

Respons:

```json
{
  "data": {
    "waste_class": { "id": 7, "class_code": "organic_animal", "display_name": "Organik Hewani", "category": "Organik" },
    "material": "Organik Hewani",
    "actual_weight_kg": 2.5,
    "facility": null,
    "price_reference": null,
    "unit": null,
    "source_type": null,
    "source_url": null,
    "price_range": null,
    "price_options": [],
    "estimated_value": null,
    "estimation_status": "price_unavailable",
    "notes": ["Harga untuk kelas sampah ini belum tersedia pada data sumber."]
  }
}
```

Status estimasi:

| Status | Arti |
| --- | --- |
| `price_unavailable` | Tidak ada harga untuk kelas tersebut |
| `price_selection_required` | Harga tersedia dari beberapa fasilitas, pengguna harus memilih |
| `price_conflict` | Fasilitas dan kelas yang sama memiliki lebih dari satu harga berbeda atau beberapa material tanpa `material_name` |
| `price_unverified` | Harga belum diverifikasi administrator sehingga nilai tidak dihitung |
| `unit_unverified` | Satuan harga belum tersedia sehingga nilai tidak dihitung |
| `unit_mismatch` | Satuan harga bukan satuan berat sehingga nilai tidak dihitung |
| `computed` | Nilai dihitung dari berat aktual dikali harga per satuan berat |

`estimated_value` hanya terisi ketika status `computed`. Harga wajib berstatus `verified`; bila belum terverifikasi, API mengembalikan `price_unverified` dan tidak menghitung nilai. Nilai juga tidak dihitung bila satuan harga belum tersedia atau bukan satuan berat.

`price_options` maksimum 20 baris dan diurutkan dengan harga terverifikasi lebih dahulu, lalu harga yang terhubung ke fasilitas, kemudian harga terendah. Dengan urutan ini harga yang sudah diverifikasi administrator tetap muncul meskipun bukan harga termurah.

`price_range` diisi `{ min, max, unit }` hanya bila semua kandidat harga memiliki satuan yang sama.

### GET /recommendations/facilities

Merekomendasikan fasilitas terdekat yang menerima material tertentu.

| Parameter | Tipe | Default | Keterangan |
| --- | --- | --- | --- |
| `latitude` | float -90..90 | wajib | Titik pengguna |
| `longitude` | float -180..180 | wajib | Titik pengguna |
| `waste_class_id` | integer | - | Filter kelas sampah |
| `material` | string | - | Filter nama material |
| `radius` | float 1-50000 | 3000 | Radius pencarian dalam meter |
| `verified_only` | boolean `true`/`false` | `false` | `true` hanya menampilkan material `accepted` dan `verified` |
| `sort_by` | `distance` \| `name` | `distance` | Urutan hasil |
| `limit` | integer 1-100 | 20 | Jumlah hasil |

Minimal salah satu dari `waste_class_id` atau `material` wajib diisi.

`meta` berisi `{ count, radius_m, verified_only, distance_note, verification_note }`. `distance_note` selalu `Jarak berupa garis lurus, bukan jarak tempuh.` karena API tidak memiliki data rute jalan. `verification_note` menjelaskan bahwa status material mengikuti data sumber.

Setiap baris memuat field fasilitas, `distance_m`, `has_verified_material`, `materials`, dan `prices`. Material dengan `acceptance_status = rejected` tidak pernah disertakan. Material `unknown` tetap ditampilkan secara default beserta statusnya. Hasil diurutkan dengan fasilitas yang memiliki material terverifikasi lebih dahulu, lalu berdasarkan jarak atau nama. Pengurutan berdasarkan harga tidak disediakan karena satuan harga belum terverifikasi. Fasilitas dengan `operational_status = inactive` tidak disertakan pada rekomendasi.

### GET /gis/boundaries

GeoJSON FeatureCollection berisi 56 kelurahan. Geometri dikeluarkan dalam EPSG:4326.

| Parameter | Tipe | Default | Keterangan |
| --- | --- | --- | --- |
| `simplify` | float 0-100 | 0 | Toleransi penyederhanaan dalam meter |

Properti: `name`, `district`, `level`, `area_hectare`.

### GET /gis/facilities

GeoJSON FeatureCollection berisi fasilitas yang memiliki koordinat (410 dari 526). Geometri titik dalam EPSG:4326.

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `facility_type` | `BSU` \| `BSI` \| `TPS3R` | Filter jenis |
| `district` | string | Filter kecamatan |

Properti: `id`, `facility_code`, `name`, `facility_type`, `district`, `subdistrict`, `operational_status`, `price_data_status`, `coordinate_status`, `materials`, `material_count`, `verified_material_count`, `price_count`, `verified_price_count`. `materials` berisi daftar nama material yang tercatat untuk fasilitas dan dipakai frontend untuk filter material. Empat field hitungan dipakai frontend untuk menurunkan status verifikasi data: belum ada data, belum terverifikasi, terverifikasi sebagian, atau terverifikasi.

### GET /gis/roads

GeoJSON jaringan jalan dalam bounding box. Bounding box wajib diisi agar browser tidak memuat seluruh 40.611 segmen jalan.

| Parameter | Tipe | Default | Keterangan |
| --- | --- | --- | --- |
| `min_lng` | float | wajib | Batas barat |
| `min_lat` | float | wajib | Batas selatan |
| `max_lng` | float | wajib | Batas timur, harus lebih besar dari `min_lng` |
| `max_lat` | float | wajib | Batas utara, harus lebih besar dari `min_lat` |
| `limit` | integer 1-2000 | 500 | Jumlah segmen maksimum |
| `simplify` | float 0-100 | 0 | Toleransi penyederhanaan dalam meter |

Geometri dikeluarkan dalam EPSG:4326. Properti: `osm_id`, `road_name`, `highway_type`, `one_way`.

### GET /kebakaran/ringkasan-eksekutif

Ringkasan modul kebakaran dari database `pilahin_kebakaran`: metadata evaluasi, distribusi kategori risiko, agregat hotspot, pos, hidran, cakupan radius, dan ringkasan per kecamatan.

```json
{
  "data": {
    "ringkasan": {
      "total_kelurahan": 56,
      "distribusi_kategori": { "Tinggi": 20, "Sedang": 12, "Rendah": 24 },
      "total_hotspot": 225,
      "hotspot_klaster": 130,
      "hotspot_noise": 95,
      "jumlah_klaster": 4,
      "total_pos_pemadam": 21,
      "pos_koordinat_perkiraan": 21,
      "pos_tanpa_koordinat": 0,
      "total_hidran_unit": 91,
      "total_hidran_presisi": 141,
      "hidran_presisi_aktif": 87,
      "hidran_presisi_rusak": 1,
      "hidran_presisi_perlu_verifikasi": 53,
      "total_usulan_hidran_baru": 20,
      "total_blind_spot_200m": 200,
      "persen_blind_spot_200m": 88.89,
      "median_jarak_hidran_m": 741.8,
      "proyeksi_persen_tercakup_setelah_usulan": 29.78
    },
    "kecamatan": []
  }
}
```

Nilai aktual dihitung dari database. `statistik_kejadian`, `evaluasi_random_forest`, `infrastruktur_mitigasi`, dan `cakupan_radius_hidran` berasal dari `tb_kebakaran_metadata`.

### GET /kebakaran/risiko-kelurahan

Daftar 56 kelurahan, diurutkan dari probabilitas risiko tinggi terbesar.

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `kecamatan` | string | Filter kecamatan, tidak peka huruf besar/kecil |
| `kategori` | `Tinggi` \| `Sedang` \| `Rendah` | Filter kategori kerawanan |

Field baris: `id_risiko`, `kota_kabupaten`, `kecamatan`, `kelurahan`, `latitude`, `longitude`, `periode_data`, `probabilitas_risiko_tinggi`, `skor_risiko_komposit`, `kategori_kerawanan`, `kelas_empiris_aktual`, `frekuensi_kebakaran_2025_2026`, `kasus_korsleting_listrik`, `jumlah_hidran_2024`, `jumlah_hidran_presisi_terpetakan`, `titik_api_di_luar_radius_200m`, `rata_jarak_hidran_m`, `usulan_hidran_baru`, `rekomendasi_pencegahan`, `status_validasi`, `batasan_operasional`. `meta` berisi `{ total, filter_kecamatan }`.

### GET /kebakaran/hotspot-stdbscan

Titik hotspot hasil ST-DBSCAN. `cluster_id = -1` menandai noise.

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `kecamatan` | string | Filter kecamatan |
| `kelurahan` | string | Filter kelurahan |
| `cluster_id` | integer | Filter klaster tertentu, termasuk `-1` untuk noise |
| `hanya_klaster_aktif` | boolean | `true` menyembunyikan noise |
| `hanya_blind_spot` | boolean | `true` hanya menampilkan jarak hidran >200 m atau tanpa hidran |

Field baris: `id_kejadian`, `periode_data`, `bulan`, `kecamatan`, `kelurahan`, `alamat`, `penyebab_bencana`, `cluster_id`, `status_klaster`, `jarak_hidran_terdekat_m`, `id_hidran_terdekat`, `status_jangkauan_hidran`, `latitude`, `longitude`. `meta` berisi `{ total, jumlah_klaster, jumlah_titik_klaster, jumlah_noise }`; `jumlah_klaster` menghitung klaster unik, bukan jumlah titik.

### GET /kebakaran/pos-pemadam

Daftar 21 pos pemadam aktif. Seluruh koordinat berasal dari centroid kelurahan ditambah offset dan berstatus `approx_centroid`.

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `kecamatan` | string | Filter kecamatan |

Field baris: `id_pos`, `kode_pos_damkar`, `wilayah`, `nama_sektor`, `kecamatan`, `kelurahan`, `nama_bangunan`, `peruntukan`, `status_jaga`, `alamat_lengkap`, `latitude`, `longitude`, `koordinat_status`.

### GET /kebakaran/hidran

Rekap hidran 2024 per kelurahan.

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `kecamatan` | string | Filter kecamatan |

Field baris: `id_hidran`, `periode_data`, `wilayah`, `kecamatan`, `kelurahan`, `jumlah_unit`.

### GET /kebakaran/hidran-presisi

Daftar 141 titik hidran presisi.

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `kecamatan` | string | Filter kecamatan |
| `kondisi` | `Aktif` \| `Rusak` \| `Perlu Verifikasi` | Filter kondisi |
| `kategori_akses` | `Umum` \| `Kompleks/Privat` \| `Perlu Cek` | Filter akses |
| `search` | string | Cari ID, nama lokasi, alamat, atau kelurahan |
| `format_geojson` | boolean | `true` mengembalikan FeatureCollection di `data` |

Field baris: `id_hidran`, `kecamatan`, `kelurahan`, `nama_lokasi`, `alamat`, `tipe_hidran`, `kategori_akses`, `latitude`, `longitude`, `kondisi`, `sumber_data`, `tanggal_verifikasi`, `created_at`, `updated_at`. `meta` berisi `{ total, standar_radius_meter, ringkasan_kondisi, ringkasan_akses }`.

### POST /kebakaran/hidran-presisi

Endpoint admin. Body wajib: `kecamatan`, `kelurahan`, `nama_lokasi`, `latitude`, `longitude`. Body opsional: `alamat`, `tipe_hidran`, `kategori_akses`, `kondisi`, `sumber_data`.

- `latitude`: -6.26 sampai -6.07
- `longitude`: 106.68 sampai 106.84
- `tipe_hidran`: `pillar`, `underground`, `wall`
- `kategori_akses`: `Umum`, `Kompleks/Privat`
- `kondisi`: `Aktif`, `Rusak`, `Perlu Verifikasi`

Respons `201` berisi data hidran baru. Titik dalam radius 15 m dari hidran lain menghasilkan `409` dengan kode `HYDRANT_DUPLICATE`.

### PATCH /kebakaran/hidran-presisi/:id_hidran

Endpoint admin. Minimal satu field: `kondisi`, `kategori_akses`, `nama_lokasi`, `alamat`. `kategori_akses` juga menerima `Perlu Cek`. ID tidak ditemukan menghasilkan `404`.

### GET /kebakaran/rekomendasi-hidran-baru

Daftar usulan hidran baru hasil Greedy MCLP.

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `kecamatan` | string | Filter kecamatan |
| `top_n` | integer | 1-50, default 20 |
| `format_geojson` | boolean | `true` mengembalikan FeatureCollection di `data` |

Field baris: `id_rekomendasi`, `peringkat_prioritas`, `kecamatan`, `kelurahan`, `alamat_referensi`, `latitude`, `longitude`, `titik_api_tercakup_200m`, `titik_api_tercakup_100m`, `jarak_hidran_eksisting_m`, `klaster_st_dbscan`, `kelas_risiko_kelurahan`, `jumlah_hidran_rekap_2024`, `skor_urgensi_mentah`, `skor_urgensi_100`, `alasan_rekomendasi`. `meta` berisi `{ total, top_n, metode }`.

### GET /kebakaran/statistik-grafik

Data grafik dan analisis kebijakan. Menggabungkan metrik ST-DBSCAN, Random Forest 3 kelas dan biner, feature importance, perbandingan kecamatan, proporsi penyebab, cakupan hidran live, distribusi hidran, dan top 10 kelurahan blind spot.

### GET /kebakaran/analisis-jarak-mitigasi

Jarak garis lurus dari centroid kelurahan ke pos pemadam perkiraan terdekat, diambil dari `vw_analisis_jarak_mitigasi_jakbar`.

| Parameter | Tipe | Keterangan |
| --- | --- | --- |
| `kecamatan` | string | Filter kecamatan |

Field baris: `id_risiko`, `kecamatan`, `kelurahan`, `kategori_kerawanan`, `probabilitas_risiko_tinggi`, `skor_risiko_komposit`, `jumlah_hidran_2024`, `jumlah_hidran_presisi_terpetakan`, `titik_api_di_luar_radius_200m`, `rata_jarak_hidran_m`, `usulan_hidran_baru`, `pos_damkar_terdekat`, `pos_koordinat_status`, `jarak_ke_pos_meter`. Jarak bukan jarak tempuh.

## Identitas, Unit, dan Nasabah

Sistem memakai tiga tingkat akun pada tabel `admin_users`:

| Peran | Cakupan akses |
| --- | --- |
| `super_admin` | Seluruh modul, pengguna, unit RT/RW, audit log, dan verifikasi data |
| `module_admin` | Verifikasi data dan pengelolaan pengguna/unit tanpa audit log super admin |
| `unit_manager` | Nasabah dan statistik pada unit RT/RW yang terhubung saja |
| `nasabah` | Profil, rekening bank, dan tabungan milik sendiri |

Login memakai email **atau** nomor HP melalui field `identifier`. Sesi disimpan pada cookie httpOnly yang sama dengan autentikasi administrator (`pilahin_admin`). Cookie dibuat sebagai cookie sesi (tanpa `Max-Age`/`Expires`), sehingga menutup browser mengakhiri sesi. Sesi juga ditolak bila tidak dipakai melebihi `SESSION_IDLE_MINUTES` (default 30 menit); batas absolut tetap `JWT_EXPIRES_HOURS` (default 8 jam). Akun dengan `must_change_password = true` hanya dapat mengakses `GET/PATCH /auth/me`, `POST /auth/logout`, dan `POST /auth/change-password` sampai password sementara diganti. NIK disimpan sebagai HMAC-SHA256 (`nik_hash`) dan ciphertext AES-256-GCM; API hanya mengembalikan empat digit terakhir (`nik_last4`).

### POST /auth/login

Body `{ "identifier": "email@contoh.test", "password": "..." }`. Field `email` masih diterima untuk kompatibilitas. Dibatasi `LOGIN_RATE_LIMIT_MAX` permintaan per `RATE_LIMIT_WINDOW_MS` per alamat IP (default 10 per menit). Registrasi memakai `REGISTER_RATE_LIMIT_MAX` (default 5).

```json
{
  "data": {
    "user": {
      "id": 12,
      "email": null,
      "phone": "081234567890",
      "display_name": "Warga Contoh",
      "role": "nasabah",
      "must_change_password": false,
      "nik_last4": "1234",
      "unit_id": 3,
      "unit_name": "Unit RW 05",
      "nasabah": { "status": "active", "balance": 25000, "unit_id": 3, "unit_name": "Unit RW 05" }
    },
    "admin": { "...": "alias user untuk kompatibilitas" },
    "expires_at": "2026-11-25T12:00:00.000Z"
  }
}
```

`POST /admin/auth/login` adalah alias yang mengembalikan bentuk respons sama.

### POST /auth/register

Registrasi mandiri warga. Body wajib: `display_name`, `nik` (16 digit), `phone`, `password` (minimal 8 karakter). Opsional: `email`, `address`, `district`, `subdistrict`, `rw`, `rt`, `unit_id`. Akun dibuat dengan peran `nasabah` dan status `pending`; pengelola unit harus memverifikasi sebelum rekening dan tabungan dapat dipakai. Dibatasi 5 permintaan per menit per alamat IP.

### GET /auth/me

Mengembalikan `user`, alias `admin`, dan `expires_at`. Memerlukan sesi aktif.

### POST /auth/logout

Mencabut sesi dan menghapus cookie. Aman dipanggil tanpa sesi; mengembalikan 204.

### POST /auth/change-password

Body `{ "current_password": "...", "new_password": "..." }`. Password baru minimal 8 karakter dan berbeda dari password saat ini. Setelah berhasil, `must_change_password` menjadi `false`.

### PATCH /auth/me

Memperbarui `display_name`, `email`, `phone`, `email_notifications_enabled`, dan alamat/wilayah milik sendiri. Nasabah juga dapat memperbarui `address`, `district`, `subdistrict`, `rw`, dan `rt` pada profilnya. `email_notifications_enabled = false` menghentikan antrean email baru tanpa mematikan notifikasi in-app.

### GET /units

Daftar unit RT/RW aktif untuk formulir registrasi. Tidak memerlukan autentikasi.

### Endpoint Pengguna (super admin dan module admin)

| Metode | Path | Keterangan |
| --- | --- | --- |
| `GET` | `/admin/users` | Daftar pengguna; filter `role`, `status`, `unit_id`, `is_active`, `search`, pagination |
| `GET` | `/admin/users/stats` | Jumlah per peran, status nasabah, dan unit aktif |
| `POST` | `/admin/users/managers` | Buat `unit_manager`; `unit_id` wajib, password sementara opsional |
| `POST` | `/admin/users/nasabah` | Buat nasabah langsung; `unit_id` wajib |
| `GET` | `/admin/users/:id` | Detail pengguna dan profil nasabah |
| `PATCH` | `/admin/users/:id` | Ubah nama, email, telepon, peran, status aktif, atau unit |
| `POST` | `/admin/users/:id/reset-password` | Reset password sementara dan set `must_change_password` |
| `POST` | `/admin/users/:id/verify` | Verifikasi nasabah `pending` menjadi `active` |
| `PATCH` | `/admin/users/:id/status` | Ubah status nasabah menjadi `active` atau `suspended` |

Pembuatan pengelola/nasabah mengembalikan `temporary_password` bila password tidak dikirim. Peran nasabah tidak dapat diubah menjadi peran lain, dan pengelola hanya dapat ditugaskan ke satu unit.

### Endpoint Unit RT/RW (super admin dan module admin)

| Metode | Path | Keterangan |
| --- | --- | --- |
| `GET` | `/admin/units` | Daftar unit; filter `search`, `district`, `subdistrict`, `is_active` |
| `GET` | `/admin/units/options` | Opsi ringkas untuk dropdown |
| `POST` | `/admin/units` | Buat unit; `code` unik, `name`, `district`, `subdistrict` wajib |
| `GET` | `/admin/units/:id` | Detail unit beserta statistik nasabah |
| `PATCH` | `/admin/units/:id` | Ubah data unit, pengelola, fasilitas, jadwal, atau status aktif |
| `POST` | `/admin/units/:id/deactivate` | Nonaktifkan unit |

### GET /admin/audit

Hanya `super_admin`. Menampilkan audit log dengan pagination dan filter `action`, `entity_type`, `date_from`, dan `date_to` (YYYY-MM-DD). `date_from` yang lebih akhir dari `date_to` menghasilkan 400 `VALIDATION_ERROR`.

### GET /admin/audit/export

Hanya `super_admin`. Mengunduh seluruh audit log yang cocok dengan filter yang sama (`action`, `entity_type`, `date_from`, `date_to`) tanpa pagination. Respons `text/csv; charset=utf-8` dengan BOM UTF-8 dan nama berkas `audit-log-<periode>.csv`. Kolom: `Waktu`, `Pelaku`, `Aksi`, `Tipe Entitas`, `ID Entitas`, `Detail`, `IP`, dan `User Agent`; `Detail` berisi JSON. Baris diurutkan kronologis. `date_from` yang lebih akhir dari `date_to` menghasilkan 400 `VALIDATION_ERROR`.

### Endpoint Pengelola Unit

Memerlukan peran `unit_manager` dan unit yang terhubung.

| Metode | Path | Keterangan |
| --- | --- | --- |
| `GET` | `/unit/me` | Unit dan statistik pengelola |
| `GET` | `/unit/stats` | Statistik nasabah unit |
| `GET` | `/unit/waste-prices` | Harga acuan read-only pada tanggal tertentu |
| `GET` | `/unit/waste-price-margins` | Dasbor margin harga beli vs jual dan margin terealisasi unit |
| `GET` | `/unit/nasabah` | Daftar nasabah unit; filter `status`, `search`, pagination |
| `POST` | `/unit/nasabah` | Tambah nasabah pada unit sendiri |
| `GET` | `/unit/nasabah/:id` | Detail nasabah yang berada di unit sendiri |
| `POST` | `/unit/nasabah/:id/verify` | Verifikasi nasabah unit |
| `PATCH` | `/unit/nasabah/:id/status` | Aktifkan atau suspend nasabah unit |

Nasabah di luar unit menghasilkan 404 `NOT_FOUND`; percobaan menulis ke unit lain menghasilkan 403 `FORBIDDEN`.

### Endpoint Nasabah

Memerlukan peran `nasabah`. Endpoint rekening bank memerlukan status `active`.

| Metode | Path | Keterangan |
| --- | --- | --- |
| `GET` | `/nasabah/me` | Profil, saldo rupiah, unit, rekening bank, level, dan poin margin |
| `GET` | `/nasabah/growth` | Grafik pertumbuhan setoran bulanan (`months` 1-24) |
| `GET` | `/nasabah/bank-accounts` | Daftar rekening |
| `POST` | `/nasabah/bank-accounts` | Tambah rekening; `is_primary` default `true` |
| `DELETE` | `/nasabah/bank-accounts/:id` | Hapus rekening milik sendiri |
| `PATCH` | `/nasabah/bank-accounts/:id/primary` | Jadikan rekening utama |

Saldo `balance` dinyatakan dalam rupiah dan dijaga sebagai bilangan bulat non-negatif. Endpoint setoran, ledger, dan pencairan dijelaskan pada bagian berikutnya.

`GET /nasabah/me` juga mengembalikan objek `level` yang dihitung dari total nilai setoran berstatus `posted`, bukan saldo. Level yang tersedia: `bronze` (< Rp1.000.000), `silver` (Rp1.000.000-< Rp10.000.000), `gold` (Rp10.000.000-< Rp25.000.000), `platinum` (Rp25.000.000-< Rp50.000.000), dan `diamond` (= Rp50.000.000). Objek memuat level saat ini, level berikutnya, total nilai setoran, jumlah setoran valid, progres, dan sisa nilai menuju level berikutnya.

`GET /nasabah/growth?months=12` mengembalikan deret bulanan `{ month, total_amount, total_weight_kg, deposit_count }` untuk 1-24 bulan terakhir. Hanya setoran `posted` yang dihitung; bulan tanpa setoran tetap dikembalikan dengan nilai nol.

`GET /nasabah/me` juga mengembalikan objek `points` berisi `total` (poin dari setoran `posted`), `margin_total` (jumlah margin setoran yang memiliki harga jual; `null` bila tidak ada), `margin_deposit_count`, dan `rule`. Poin dihitung otomatis sebesar `floor(total_margin / 1000)` per setoran; margin negatif atau tidak tersedia menghasilkan 0 poin.

## Harga Beli Bank Sampah

Harga beli bank sampah (harga acuan ke nasabah) bersifat global untuk seluruh unit, ditentukan per `waste_class_id` dan `condition` (`clean`, `mixed`, `contaminated`), dengan satuan tetap `kg`. Harga tidak diambil dari `facility_material_prices`.

Versi harga bersifat append-only. Setiap baris memiliki `effective_from`; versi yang berlaku pada suatu tanggal adalah baris terbaru dengan `effective_from <= tanggal`. Tanggal akhir versi dihitung dari versi berikutnya. Kombinasi `(waste_class_id, condition, effective_from)` unik, dan duplikat menghasilkan `409 CONFLICT`. Tidak ada endpoint ubah/hapus; koreksi dilakukan dengan membuat versi baru.

Setoran memakai harga pada tanggal bisnis `deposited_at` di zona `Asia/Jakarta`, bukan harga saat permintaan dibuat. Harga yang belum diatur membuat setoran ditolak `409 PRICE_UNAVAILABLE`; sistem tidak memakai `unit_price` dari klien dan tidak menganggap harga kosong sebagai nol.

### GET /admin/waste-prices

Hanya `super_admin` dan `module_admin`. Mengembalikan matriks 15 material � 3 kondisi pada tanggal `date` (YYYY-MM-DD, default hari ini Jakarta).

```json
{
  "data": {
    "date": "2026-12-02",
    "prices": [
      {
        "price_reference_id": 12,
        "waste_class_id": 1,
        "class_code": "plastic",
        "class_name": "Plastik",
        "display_name": "Plastik",
        "category": "Anorganik",
        "condition": "clean",
        "unit": "kg",
        "price": 2000,
        "effective_from": "2026-11-25",
        "created_by_name": "Administrator"
      },
      {
        "price_reference_id": null,
        "waste_class_id": 1,
        "condition": "contaminated",
        "unit": "kg",
        "price": null,
        "effective_from": null
      }
    ]
  }
}
```

Baris tanpa harga tetap dikembalikan dengan `price` dan `price_reference_id` bernilai `null`.

### POST /admin/waste-prices

Body:

```json
{
  "waste_class_id": 1,
  "condition": "clean",
  "price": 2000,
  "effective_from": "2026-11-25",
  "notes": "Kesepakatan harga bank sampah"
}
```

`price` bilangan bulat 1 sampai 1.000.000.000; `notes` opsional maksimal 500 karakter. Respons `201` memuat `{ price }` berisi data versi yang dibuat. Tanggal yang sudah memiliki versi menghasilkan `409 CONFLICT`. Pembuatan dicatat pada audit log dengan aksi `waste_price_created`.

### GET /admin/waste-prices/history

Query wajib `waste_class_id` dan `condition`. Mengembalikan seluruh versi harga untuk kombinasi tersebut, termasuk `effective_to` (null untuk versi aktif), `created_by_name`, dan `created_at`.

## Harga Jual dan Margin

Harga jual adalah harga bank sampah ke offtaker, terpisah dari harga beli ke nasabah. Harga jual bersifat global, per `waste_class_id` dan `condition`, serta append-only seperti harga beli. Harga jual tidak wajib diisi: setoran tetap dapat dicatat, tetapi item tanpa harga jual memiliki `sell_price`, `sell_amount`, dan `margin_amount` bernilai `null`, `total_margin` setoran bernilai `null`, dan poin 0. Nilai kosong tidak dianggap nol.

Margin item = `sell_amount - amount`. Margin setoran = `total_sell_amount - total_amount`. Poin otomatis = `floor(total_margin / 1000)` bila margin positif, selain itu 0.

### GET /admin/waste-sell-prices

Hanya `super_admin` dan `module_admin`. Bentuk respons sama dengan `GET /admin/waste-prices`, memakai tanggal `date` (default hari ini Jakarta). Baris tanpa harga jual memiliki `price` dan `price_reference_id` bernilai `null`.

### POST /admin/waste-sell-prices

Body sama dengan `POST /admin/waste-prices` (`waste_class_id`, `condition`, `price`, `effective_from`, `notes`). Respons `201` memuat `{ price }`. Tanggal duplikat menghasilkan `409 CONFLICT`. Pembuatan dicatat sebagai `waste_sell_price_created`.

### GET /admin/waste-sell-prices/history

Query wajib `waste_class_id` dan `condition`. Mengembalikan seluruh versi harga jual untuk kombinasi tersebut, termasuk `effective_to`, `created_by_name`, dan `created_at`.

### GET /admin/waste-price-margins

Hanya `super_admin` dan `module_admin`. Query opsional `date` (harga aktif yang dibandingkan, default hari ini Jakarta), `date_from`, dan `date_to` (periode margin terealisasi; default seluruh waktu). `date_from` yang lebih akhir dari `date_to` menghasilkan 400 `VALIDATION_ERROR`.

Respons memuat `summary` dan `margins`. `summary` berisi `combination_count`, `buy_price_count`, `sell_price_count`, `both_price_count`, `missing_buy_count`, `missing_sell_count`, `average_margin_per_kg`, serta `realized` (`deposit_count`, `deposit_with_margin_count`, `deposit_without_margin_count`, `buy_amount`, `sell_amount`, `margin_amount`, `points`). Setiap baris `margins` memuat harga beli/jual aktif, `margin_per_kg`, `margin_percentage`, dan `realized` per material×kondisi. Margin terealisasi hanya memakai setoran `posted` dan snapshot harga saat setoran.

### GET /unit/waste-price-margins

Hanya `unit_manager`. Bentuk respons sama dengan `GET /admin/waste-price-margins`, tetapi `realized` dibatasi pada unit pengelola dan `unit_id` diisi.

### GET /unit/waste-prices

Hanya `unit_manager`. Mengembalikan harga yang berlaku pada tanggal `date` untuk kebutuhan formulir setoran. Bentuk respons sama dengan endpoint admin, tetapi hanya baris yang memiliki harga.

### GET /waste-prices/news

Publik. Mengembalikan versi harga terbaru lintas material dan kondisi untuk halaman Info Harga. Query `limit` opsional `1..50` (default `20`). Setiap baris memuat `price_reference_id`, `waste_class_id`, `class_code`, `display_name`, `category`, `condition`, `unit`, `price`, `effective_from`, `notes`, `created_at`, `created_by_name`, `previous_price`, `previous_effective_from`, `change_amount`, dan `change_percentage`. `previous_price` bernilai `null` untuk versi pertama.

## Setoran, Saldo, dan Pencairan

Saldo nasabah dinyatakan dalam rupiah dan dicatat pada ledger `balance_entries`. Setoran menambah saldo, pengajuan pencairan menahan saldo (debit), dan penolakan/pembatalan mengembalikan saldo (kredit). `nasabah_profiles.balance` diperbarui dalam transaksi database yang sama dengan ledger.

Aturan utama:
- Setoran hanya dapat dicatat pengelola untuk nasabah `active` pada unitnya sendiri.
- Harga beli per kg diambil dari harga acuan global pada tanggal `deposited_at` dan disimpan sebagai snapshot pada item setoran (`unit_price`, `price_reference_id`, `price_effective_from`).
- Harga jual per kg pada tanggal yang sama, bila tersedia, disimpan sebagai snapshot (`sell_price`, `sell_price_reference_id`, `sell_price_effective_from`, `sell_amount`, `margin_amount`).
- Klien tidak mengirim `unit_price`; nilai item dihitung `round(berat_kg � harga_acuan)` dan total setoran adalah jumlah nilai item.
- Bila harga beli untuk kombinasi material dan kondisi belum tersedia pada tanggal tersebut, setoran ditolak `409 PRICE_UNAVAILABLE` dengan `details` berisi kombinasi yang belum diatur. Harga jual yang belum tersedia tidak menolak setoran.
- Setoran menyimpan `total_sell_amount`, `total_margin`, dan `points_earned`. Poin diberikan otomatis ke nasabah sebesar `floor(total_margin / 1000)` bila margin positif.
- Nasabah hanya boleh memiliki satu pengajuan pencairan `pending` pada satu waktu.
- Pencairan memerlukan rekening bank milik nasabah; data rekening disalin ke pencairan sebagai snapshot.
- Status pencairan: `pending`, `paid`, `rejected`, `cancelled`, atau `reversed`.
- `paid` wajib disertai bukti transfer berupa JPG/JPEG/PNG maksimal 5 MB.
- Pencairan `paid` yang transfernya gagal atau dibatalkan bank dapat dikoreksi pengelola menjadi `reversed`; saldo nasabah dikembalikan melalui entri `withdrawal_reversal`.

### POST /unit/deposits

Body:

```json
{
  "nasabah_user_id": 12,
  "deposited_at": "2026-11-25T09:00:00.000Z",
  "note": "Setoran mingguan",
  "items": [
    { "waste_class_id": 1, "condition": "clean", "weight_kg": 2.5 },
    { "waste_class_id": 2, "condition": "mixed", "weight_kg": 1 }
  ]
}
```

`condition` bernilai `clean`, `mixed`, atau `contaminated`. Maksimal 50 item per setoran. `unit_price` tidak diterima; backend mengambil harga beli dan harga jual yang berlaku pada tanggal `deposited_at` dan menyimpannya sebagai snapshot. Respons `201` memuat `deposit` beserta `items`, `total_weight_kg`, `total_amount`, `total_sell_amount`, `total_margin`, `points_earned`, dan saldo terbaru tidak dikembalikan langsung (gunakan `GET /nasabah/me`). `total_sell_amount` dan `total_margin` bernilai `null` bila ada item tanpa harga jual.

### POST /unit/deposits/import/preview

Membaca dan memvalidasi berkas CSV yang sama dengan `POST /unit/deposits/import` tanpa menulis data. Respons `200` memuat `valid`, `errors`, `summary`, dan `deposits` yang dapat disimpan. Baris/kelompok yang tidak valid tidak dimasukkan ke `deposits`; pengelola harus memperbaiki berkas dan melakukan pratinjau ulang sebelum menyimpan.

```json
{
  "data": {
    "valid": true,
    "errors": [],
    "summary": {
      "deposit_count": 1,
      "item_count": 2,
      "total_weight_kg": 3.5,
      "total_amount": 6000,
      "nasabah_count": 1
    },
    "deposits": [
      {
        "row_number": 2,
        "nasabah_user_id": 12,
        "nasabah_name": "Warga Contoh",
        "nasabah_phone": "081234567890",
        "deposited_at": "2026-11-20T00:00:00.000Z",
        "note": "Setoran mingguan",
        "item_count": 2,
        "total_weight_kg": 3.5,
        "total_amount": 6000,
        "items": [
          {
            "row_number": 2,
            "material": "plastic",
            "waste_class_id": 1,
            "waste_class_code": "plastic",
            "waste_class_name": "Plastik",
            "condition": "clean",
            "weight_kg": 2.5,
            "unit_price": 2000,
            "amount": 5000
          },
          {
            "row_number": 3,
            "material": "paper",
            "waste_class_id": 2,
            "waste_class_code": "paper",
            "waste_class_name": "Kertas",
            "condition": "mixed",
            "weight_kg": 1,
            "unit_price": 1000,
            "amount": 1000
          }
        ]
      }
    ]
  }
}
```

Kesalahan tingkat berkas (kosong, header tidak lengkap, melebihi batas) tetap menghasilkan `400 VALIDATION_ERROR`; berkas biner ditolak `415 UNSUPPORTED_FILE_TYPE`. Kesalahan per baris dikembalikan di `errors` dengan `field` berisi nomor baris.

### POST /unit/deposits/import

Impor setoran massal dari berkas CSV (`multipart/form-data`, field `file`, maksimal 1 MB dan 500 baris data). Seluruh baris divalidasi lebih dulu dan disimpan dalam satu transaksi database: bila ada satu baris tidak valid, tidak ada setoran yang dibuat.

Header CSV (urutan bebas):

```csv
telepon,tanggal,material,kondisi,berat_kg,catatan
081234567890,2026-11-20,plastic,bersih,2.5,Setoran mingguan
081234567890,2026-11-20,paper,campur,1,Setoran mingguan
```

- Kolom wajib: `telepon`, `material`, dan `berat_kg`.
- `telepon` harus milik nasabah `active` pada unit pengelola.
- `material` dapat berupa `class_code` atau `display_name` pada `waste_classes`.
- `tanggal` opsional (YYYY-MM-DD atau ISO 8601, default hari ini Jakarta).
- `kondisi` opsional: `bersih`, `campur`, atau `kotor` (default `bersih`).
- `harga_per_kg` opsional. Bila diisi, nilainya harus sama dengan harga acuan yang berlaku pada tanggal baris; perbedaan menghasilkan error per baris. Harga master tetap menjadi sumber nilai yang disimpan.
- Baris dengan `telepon`, `tanggal`, dan `catatan` yang sama digabung menjadi satu setoran multi-item.
- Kombinasi material/kondisi tanpa harga acuan pada tanggal tersebut menghasilkan error per baris dan seluruh impor ditolak.

Respons `201`:

```json
{
  "data": {
    "imported_deposits": 1,
    "imported_items": 2,
    "total_weight_kg": 3.5,
    "total_amount": 6000,
    "deposits": []
  }
}
```

Berkas biner ditolak `415 UNSUPPORTED_FILE_TYPE`; baris tidak valid menghasilkan `400 VALIDATION_ERROR` dengan `details` berisi nomor baris.

### GET /unit/deposits

Daftar setoran unit. Filter: `nasabah_id`, `date_from`, `date_to` (YYYY-MM-DD), `page`, `limit`.

### GET /unit/deposits/:id

Detail setoran beserta item. Setoran unit lain menghasilkan 404.

### POST /unit/deposits/:id/void

Body `{ "reason": "..." }` (3–500 karakter). Membatalkan setoran `posted` dan mengembalikan nilai setoran ke saldo nasabah melalui entri ledger `deposit_reversal`. Setoran yang sudah dibatalkan menghasilkan 409 `INVALID_STATE`. Pembatalan ditolak bila saldo nasabah tidak mencukupi untuk menutup nilai setoran, sehingga saldo tidak pernah negatif. Setoran unit lain menghasilkan 404.

```json
{
  "data": {
    "deposit": {
      "id": 21,
      "status": "voided",
      "void_reason": "Salah input berat",
      "voided_at": "2026-11-25T10:00:00.000Z",
      "voided_by_name": "Pengelola A"
    }
  }
}
```

### GET /unit/withdrawals

Daftar pengajuan pencairan unit. Filter: `status`, `nasabah_id`, `page`, `limit`. Item `pending` diurutkan lebih dahulu.

### GET /unit/withdrawals/:id

Detail pencairan unit. Respons memuat `proof_available` tetapi tidak memuat path file server.

### POST /unit/withdrawals/:id/pay

Multipart form dengan field `proof`. Mengubah status menjadi `paid`, menyimpan path bukti, dan mencatat `processed_by`/`processed_at`. Pencairan yang sudah diproses menghasilkan 409 `INVALID_STATE`.

### POST /unit/withdrawals/:id/reject

Body `{ "reason": "..." }` (3–500 karakter). Status menjadi `rejected` dan saldo nasabah dikembalikan melalui entri ledger `withdrawal_refund`.

### POST /unit/withdrawals/:id/reverse

Mengoreksi pencairan yang sudah `paid`, misalnya karena transfer gagal atau dibatalkan bank. Body `{ "reason": "..." }` (3–500 karakter). Status menjadi `reversed`; `reversal_reason`, `reversed_at`, dan `reversed_by` dicatat, bukti transfer tetap tersimpan, dan saldo nasabah dikembalikan melalui entri ledger `withdrawal_reversal`. Hanya pencairan `paid` yang dapat dikoreksi; status lain atau koreksi ulang menghasilkan 409 `INVALID_STATE`. Pencairan unit lain menghasilkan 404 `NOT_FOUND`.

### GET /unit/withdrawals/:id/proof

Mengirim file bukti transfer. Hanya pengelola unit pemilik pencairan atau nasabah pemilik pengajuan yang dapat mengakses.

### GET /unit/transactions/summary

Ringkasan unit: jumlah setoran, nilai setoran, berat setoran, jumlah pencairan pending, nilai pending, dan total pencairan yang sudah dibayar.

### GET /unit/reports/summary

Rekap laporan unit. Filter opsional `date_from` dan `date_to` (YYYY-MM-DD); setoran difilter berdasarkan `deposited_at`, pencairan berdasarkan `requested_at`. Respons memuat:

- `summary`: jumlah/nilai/berat setoran berlaku, jumlah/nilai setoran dibatalkan, jumlah/nilai pencairan dibayar, pencairan pending, pencairan ditolak/dibatalkan/dikoreksi, jumlah nasabah, dan total saldo warga saat ini. Pencairan `reversed` tidak dihitung sebagai `paid`.
- `nasabah`: rekap per nasabah berisi saldo, jumlah/nilai setoran, setoran dibatalkan, pencairan dibayar, dan pencairan pending.

`date_to` yang lebih awal dari `date_from` menghasilkan 400 `VALIDATION_ERROR`.

### GET /unit/reports/export

Mengunduh CSV laporan unit. Query wajib `type` bernilai `deposits`, `withdrawals`, atau `nasabah`; filter `date_from` dan `date_to` opsional. Respons `text/csv; charset=utf-8` dengan nama berkas sesuai jenis laporan dan periode. CSV memakai BOM UTF-8 agar kompatibel dengan Excel.

### GET /nasabah/deposits

Riwayat setoran milik nasabah. Filter `date_from`, `date_to`, `page`, `limit`.

### GET /nasabah/deposits/:id

Detail setoran milik nasabah.

### GET /nasabah/ledger

Ledger saldo milik nasabah. Filter `entry_type` (`deposit`, `deposit_reversal`, `withdrawal`, `withdrawal_refund`, `withdrawal_reversal`), `page`, `limit`. Setiap baris memuat `amount` bertanda dan `balance_after`.

### POST /nasabah/withdrawals

Body `{ "amount": 2000, "bank_account_id": 3, "note": "..." }`. `bank_account_id` opsional; bila kosong dipakai rekening utama. Jumlah harus bilangan bulat rupiah, tidak melebihi saldo, dan tidak ada pengajuan pending lain. Saldo langsung ditahan saat pengajuan dibuat.

### GET /nasabah/withdrawals

Riwayat pencairan milik nasabah. Filter `status`, `page`, `limit`.

### GET /nasabah/withdrawals/:id

Detail pencairan milik nasabah.

### GET /nasabah/withdrawals/:id/proof

Bukti transfer untuk pencairan milik nasabah.

### POST /nasabah/withdrawals/:id/cancel

Membatalkan pengajuan `pending` dan mengembalikan saldo. Pencairan yang sudah diproses menghasilkan 409 `INVALID_STATE`.

## Reward dan Penukaran Poin

Reward adalah katalog global yang ditukar dengan poin margin nasabah. Poin bukan saldo rupiah; konversi ke saldo tersedia melalui alur terpisah dengan approval admin. Poin tersedia dihitung dari `sum(points_earned)` setoran `posted` dikurangi `sum(points_spent)` penukaran `pending` dan `fulfilled`; penukaran `rejected` tidak mengurangi poin.

Endpoint nasabah memerlukan sesi `nasabah` aktif dan password sudah diganti. Endpoint admin memerlukan `super_admin` atau `module_admin`.

### GET /nasabah/rewards

Katalog reward aktif beserta poin tersedia. Setiap reward memuat `id`, `name`, `description`, `points_cost`, `stock` (`null` berarti tidak terbatas), `is_active`, `in_stock`, dan `can_redeem`. Reward nonaktif tidak dikembalikan.

Respons:

```json
{
  "success": true,
  "data": {
    "points": { "earned": 150, "spent": 20, "available": 130 },
    "rewards": [
      {
        "id": 1,
        "name": "Tas Belanja",
        "description": "Tas kain daur ulang",
        "points_cost": 50,
        "stock": 10,
        "is_active": true,
        "in_stock": true,
        "can_redeem": true
      }
    ]
  }
}
```

### GET /nasabah/rewards/redemptions

Riwayat penukaran milik nasabah. Filter `page` (default 1) dan `limit` (default 20, maksimum 100). Setiap baris memuat snapshot `reward_name`, `points_spent`, `status`, `note`, `admin_note`, `requested_at`, `processed_at`, serta nama unit dan pemroses bila tersedia. `meta` memuat `page`, `limit`, dan `total`.

### POST /nasabah/rewards/:id/redeem

Body `{ "note": "..." }`; `note` opsional maksimal 500 karakter. Stok dipotong saat pengajuan dan poin langsung mengurangi poin tersedia. Respons `201` memuat `redemption` dan saldo poin terbaru `{ earned, spent, available }`.

Kesalahan:

- `404 NOT_FOUND` bila reward tidak ada.
- `409 REWARD_INACTIVE` bila reward nonaktif.
- `409 OUT_OF_STOCK` bila stok habis.
- `409 INSUFFICIENT_POINTS` dengan `details { available, required }` bila poin kurang.
- `403 NASABAH_NOT_ACTIVE` bila nasabah belum aktif.

### GET /admin/rewards

Katalog seluruh reward (aktif dan nonaktif) beserta ringkasan `{ total, active, inactive, out_of_stock, redemptions: { total, pending, fulfilled, rejected } }`.

### POST /admin/rewards

Body `{ "name": "...", "description": "...", "points_cost": 50, "stock": 10, "is_active": true }`. `name` wajib 2–120 karakter; `description` opsional maksimal 2.000 karakter; `points_cost` bilangan bulat 1–1.000.000.000; `stock` opsional bilangan bulat 0–1.000.000.000, `null` berarti tidak terbatas; `is_active` default `true`. Respons `201` memuat `{ reward }`. Nama duplikat (case-insensitive) menghasilkan `409 CONFLICT`.

### PATCH /admin/rewards/:id

Body parsial dari field yang sama. Minimal satu field harus dikirim. Respons `{ reward }`; id tidak dikenal `404 NOT_FOUND`, nama duplikat `409 CONFLICT`.

### GET /admin/rewards/redemptions

Antrean penukaran lintas unit. Filter `status` (`pending`, `fulfilled`, `rejected`), `search` (nama reward, nama/HP nasabah, atau catatan), `page`, dan `limit`. `meta` memuat `page`, `limit`, `total`, dan `summary` jumlah per status.

### PATCH /admin/rewards/redemptions/:id

Body `{ "status": "fulfilled" | "rejected", "admin_note": "..." }`. Hanya penukaran `pending` yang dapat diproses. `rejected` mengembalikan stok; `fulfilled` tidak. Keduanya tidak mengubah saldo rupiah. Respons `{ redemption }`; status selain pending menghasilkan `409 INVALID_STATE`, id tidak dikenal `404 NOT_FOUND`.

## Konversi Poin ke Saldo

Konversi poin ke saldo adalah jalur terpisah dari penukaran reward, tetapi memakai saldo poin yang sama. Poin pada konversi `pending` dan `fulfilled` mengurangi poin tersedia. Fitur default nonaktif sampai administrator mengisi rate.

### GET /nasabah/points

Ringkasan poin nasabah beserta pengaturan konversi publik. Respons memuat `points` (`earned`, `spent`, `available`, `reward_spent`, `conversion_spent`) dan `conversion` (`enabled`, `rupiah_per_point`, `min_points`, `max_points_per_request`).

### GET /nasabah/points/conversions

Riwayat konversi milik nasabah. Filter `page` dan `limit`. Setiap baris memuat `points_spent`, `rupiah_per_point`, `cash_amount`, `status`, `note`, `admin_note`, `requested_at`, `processed_at`, unit, dan pemroses. `meta` memuat `page`, `limit`, dan `total`.

### POST /nasabah/points/conversions

Body `{ "points": 10, "note": "..." }`. Poin harus bilangan bulat sesuai minimum/maksimum pengaturan. Poin langsung ditahan saat pengajuan; saldo belum berubah. Respons `201` memuat `conversion` dan ringkasan `points` terbaru.

Kesalahan:

- `409 CONVERSION_DISABLED` bila fitur belum aktif atau rate belum diisi.
- `409 INSUFFICIENT_POINTS` dengan `details { available, required }`.
- `400 VALIDATION_ERROR` bila di luar minimum/maksimum.
- `403 NASABAH_NOT_ACTIVE` bila nasabah belum aktif.

### GET /admin/points/conversion-settings

Pengaturan konversi: `is_enabled`, `rupiah_per_point`, `min_points`, `max_points_per_request`, dan jejak pembaruan.

### PATCH /admin/points/conversion-settings

Body parsial `{ "is_enabled": true, "rupiah_per_point": 50, "min_points": 5, "max_points_per_request": 100 }`. Rate wajib ada sebelum diaktifkan; maksimum harus >= minimum. Perubahan dicatat di audit log. Pengajuan lama tetap memakai snapshot rate saat dibuat.

### GET /admin/points/conversions

Antrean konversi lintas unit. Filter `status` (`pending`, `fulfilled`, `rejected`), `search` (nama/HP nasabah atau catatan), `page`, `limit`. `meta.summary` memuat jumlah per status dan total rupiah `fulfilled_cash_amount`.

### PATCH /admin/points/conversions/:id

Body `{ "status": "fulfilled" | "rejected", "admin_note": "..." }`. Hanya status `pending` yang dapat diproses. `fulfilled` menambah saldo nasabah melalui `balance_entries` `point_conversion`; `rejected` mengembalikan poin tanpa mengubah saldo. Respons `{ conversion }`; pemrosesan ulang menghasilkan `409 INVALID_STATE`.

## Pengawasan Super Admin

Seluruh endpoint di bawah hanya dapat diakses `super_admin`.

### GET /admin/transactions/summary

Rekap transaksi lintas unit. Filter `unit_id`, `date_from`, dan `date_to` opsional. Respons memuat `summary` agregat dan `units` berisi rekap per unit: jumlah nasabah, setoran, setoran dibatalkan, pencairan dibayar/pending, dan saldo.

### GET /admin/transactions/export

Mengunduh CSV pengawasan lintas unit. Query wajib `type` bernilai `deposits`, `withdrawals`, atau `summary`. Filter opsional `unit_id`, `date_from`, dan `date_to` (YYYY-MM-DD). Respons `text/csv; charset=utf-8` dengan BOM UTF-8 dan nama berkas `pengawasan-<jenis>-<unit|semua>-<periode>.csv`. Baris setoran dan pencairan memuat nama serta kode unit; rekap unit memuat agregat per unit. `date_to` yang lebih awal dari `date_from` menghasilkan 400 `VALIDATION_ERROR`.

### GET /admin/transactions/deposits

Daftar setoran lintas unit. Filter `unit_id`, `nasabah_id`, `date_from`, `date_to`, `page`, `limit`. Setiap baris memuat nama unit dan nasabah.

### GET /admin/transactions/deposits/:id

Detail setoran beserta item, termasuk unit dan status void.

### GET /admin/transactions/withdrawals

Daftar pencairan lintas unit. Filter `unit_id`, `nasabah_id`, `status`, `date_from`, `date_to`, `page`, `limit`.

### GET /admin/transactions/withdrawals/:id

Detail pencairan beserta snapshot rekening dan `proof_available`.

### GET /admin/transactions/withdrawals/:id/proof

Bukti transfer pencairan. Hanya super admin.

Audit log lintas modul tersedia pada `GET /admin/audit` dengan filter `action`, `entity_type`, `date_from`, dan `date_to`. Ekspor CSV tersedia pada `GET /admin/audit/export` dengan filter yang sama.

## Notifikasi In-App

Notifikasi dibuat otomatis untuk aktivitas transaksi, perubahan harga acuan, penukaran reward, dan konversi poin, dan hanya dapat dibaca pemiliknya. Notifikasi tidak menggantikan audit log. Salinan email dikirim bila SMTP dikonfigurasi dan akun penerima memiliki email.

| Peristiwa | Penerima |
| --- | --- |
| Setoran dicatat | Nasabah |
| Setoran dibatalkan | Nasabah |
| Pengajuan pencairan dibuat | Pengelola unit |
| Pencairan dibayar | Nasabah |
| Pencairan ditolak | Nasabah |
| Pencairan dibatalkan nasabah | Pengelola unit |
| Versi harga acuan menggantikan versi sebelumnya | Pengelola unit aktif dan nasabah aktif |
| Penukaran reward diajukan | Nasabah |
| Penukaran reward disetujui | Nasabah |
| Penukaran reward ditolak | Nasabah |
| Konversi poin diajukan | Nasabah |
| Konversi poin disetujui | Nasabah |
| Konversi poin ditolak | Nasabah |

### GET /notifications

Daftar notifikasi milik pengguna yang sedang masuk. Filter `page`, `limit`, dan `unread_only=true|false`. `meta` memuat `total` dan `unread`. Setiap baris memuat `type`, `title`, `body`, `reference_type`, `reference_id`, `read_at`, dan `created_at`, serta `email_status` (`pending`, `sending`, `sent`, `failed`) dan `email_sent_at` bila notifikasi memiliki antrean email.

### PATCH /notifications/:id/read

Menandai satu notifikasi sebagai dibaca. Notifikasi milik pengguna lain menghasilkan 404 `NOT_FOUND`. Notifikasi yang sudah dibaca tetap mengembalikan data tanpa mengubah `read_at`.

### POST /notifications/read-all

Menandai seluruh notifikasi pengguna sebagai dibaca dan mengembalikan `{ updated, unread: 0 }`.

### Notifikasi Email

Email bersifat opsional dan tidak mengubah kontrak API notifikasi. Saat `SMTP_HOST` dan `SMTP_FROM` diisi, setiap notifikasi in-app untuk pengguna yang memiliki email dimasukkan ke antrean `notification_email_outbox` dalam transaksi yang sama, lalu dikirim asinkron oleh dispatcher sehingga kegagalan SMTP tidak membatalkan transaksi keuangan.

- Dispatcher berjalan otomatis di proses backend setiap `EMAIL_DISPATCH_INTERVAL_SECONDS` (default 60 detik) dan juga tersedia sebagai perintah `npm run db:send-emails`.
- Percobaan ulang maksimum `EMAIL_MAX_ATTEMPTS` (default 3) dengan jeda `EMAIL_RETRY_DELAY_SECONDS` (default 300 detik).
- Tautan pada email memakai `APP_PUBLIC_URL` (default `http://localhost:5173`).
- Tanpa konfigurasi SMTP, notifikasi in-app tetap berjalan dan tidak ada baris antrean email baru.
- Notifikasi perubahan harga acuan untuk nasabah hanya dibuat in-app dan tidak dimasukkan ke antrean email.
- Notifikasi penukaran reward dan konversi poin hanya dibuat in-app dan tidak dimasukkan ke antrean email.
- WhatsApp tidak digunakan karena biaya per pesan template dan beban verifikasi/operasional.

Status pengiriman juga dapat dipantau oleh `super_admin`:

| Metode | Path | Keterangan |
| --- | --- | --- |
| `GET` | `/admin/emails/summary` | Jumlah antrean per status dan `email_configured`; filter `search`, `date_from`, `date_to` |
| `GET` | `/admin/emails` | Daftar antrean email; filter `status`, `search`, `date_from`, `date_to`, `page`, `limit` |
| `POST` | `/admin/emails/:id/resend` | Menjadwalkan ulang email berstatus `failed`; status menjadi `pending`, `attempts` direset, dan dicatat di audit log |

`status` bernilai `pending`, `sending`, `sent`, atau `failed`. `search` mencocokkan email penerima atau nama pengguna. Setiap baris memuat penerima, subjek, status, jumlah percobaan, waktu terkirim, dan `last_error`. `date_from` yang lebih akhir dari `date_to` menghasilkan 400 `VALIDATION_ERROR`. Kirim ulang hanya berlaku untuk status `failed`; status lain menghasilkan 409 `INVALID_STATE`, dan id tidak dikenal menghasilkan 404 `NOT_FOUND`.

## Autentikasi Administrator

Akun administrator dibuat melalui seeder dan tidak tersedia secara default:

```powershell
cd backend
$env:ADMIN_EMAIL="admin@contoh.go.id"
$env:ADMIN_PASSWORD="password-kuat-minimal-12-karakter"
$env:ADMIN_NAME="Administrator"
npm run db:seed-admin
```

`ADMIN_PASSWORD` minimal 12 karakter. Seeder menyimpan hash bcrypt dan tidak menimpa akun dengan email yang sudah ada.

### POST /admin/auth/login

Body `{ "identifier": "...", "password": "..." }` (field `email` tetap didukung). Login dibatasi 10 permintaan per menit per alamat IP. Bila berhasil, API mengirim cookie `pilahin_admin` dengan atribut `HttpOnly`, `SameSite=Lax`, `Path=/`, dan `Secure` ketika `NODE_ENV=production`.

```json
{
  "data": {
    "admin": { "id": 1, "email": "admin@contoh.go.id", "display_name": "Administrator", "role": "super_admin", "must_change_password": false },
    "expires_at": "2026-11-15T12:00:00.000Z"
  }
}
```

Token JWT ditandatangani dengan algoritme HS256, membawa `sub`, `jti`, dan `role`. Sesi dicatat pada tabel `admin_sessions` sehingga logout dapat mencabut token sebelum masa berlakunya habis. Masa berlaku diatur `JWT_EXPIRES_HOURS` (default 8 jam). `admin_sessions.last_seen_at` diperbarui saat sesi dipakai; sesi yang tidak aktif lebih lama dari `SESSION_IDLE_MINUTES` (default 30 menit) ditolak dengan 401 `AUTH_REQUIRED`.

Password salah atau akun tidak aktif mengembalikan 401 `AUTH_INVALID` dengan pesan umum. Akun dengan `must_change_password = true` ditolak oleh endpoint selain ganti password dengan 403 `PASSWORD_CHANGE_REQUIRED`.

### GET /admin/auth/me

Memerlukan cookie sesi. Mengembalikan admin yang sedang masuk beserta `expires_at`. Tanpa sesi valid mengembalikan 401 `AUTH_REQUIRED`.

### POST /admin/auth/logout

Mencabut sesi bila token valid, menghapus cookie, dan mengembalikan 204. Aman dipanggil tanpa sesi.

## Verifikasi Administrator

Seluruh endpoint di bawah memerlukan cookie sesi administrator aktif. Perubahan langsung ditulis ke database. `verified_at` pada material diisi ketika status verifikasi menjadi `verified`.

### POST /admin/facilities

Membuat fasilitas baru. `facility_code` dan `name` wajib diisi; `facility_type` wajib `BSU`, `BSI`, atau `TPS3R`. Field opsional: `address`, `district`, `subdistrict`, `latitude`, `longitude`, `operational_status` (default `active`), dan `price_data_status` (default `unavailable`).

`latitude` dan `longitude` harus diisi bersama. Bila keduanya kosong, `coordinate_status` bernilai `missing` dan fasilitas tidak tampil di peta maupun rekomendasi. Kode fasilitas duplikat mengembalikan 409 `CONFLICT`. Respons 201 berisi data fasilitas yang dibuat.

### GET /admin/facilities/:id

Detail fasilitas untuk administrator, termasuk status, koordinat, dan metadata wilayah.

### PATCH /admin/facilities/:id

Body dapat memuat `name`, `facility_type`, `address`, `district`, `subdistrict`, `latitude`, `longitude`, `operational_status`, dan `price_data_status`. Minimal satu field wajib diisi.

Mengirim `latitude`/`longitude` secara berpasangan memperbarui geometri dan `coordinate_status` menjadi `inside_boundary`. Mengirim keduanya sebagai `null` menghapus geometri dan menetapkan `coordinate_status` menjadi `missing`. Mengirim hanya salah satunya ditolak 400. `facility_code` tidak dapat diubah.

Fasilitas nonaktif tetap tampil pada daftar dan peta, tetapi tidak disertakan pada rekomendasi fasilitas.

### POST /admin/facilities/:id/deactivate

Menonaktifkan fasilitas (`operational_status = inactive`) tanpa menghapus data terkait. Penghapusan permanen tidak disediakan; gunakan nonaktifkan agar material dan harga historis tetap utuh.

### PATCH /admin/facilities/:id/materials/:materialId

Body dapat memuat `acceptance_status` (`accepted`, `rejected`, `unknown`) dan `verification_status` (`verified`, `unverified`). Minimal satu field wajib diisi.

Material hanya dapat diverifikasi setelah status penerimaan menjadi `accepted` atau `rejected`. Verifikasi dengan `acceptance_status = unknown` ditolak 400.

### PATCH /admin/prices/:id

Body dapat memuat `unit` (1 sampai 32 karakter) dan `verification_status` (`verified`, `unverified_unit`, `unverified_conflict`). Minimal satu field wajib diisi.

## Pemetaan Material dan Rekomendasi

Seluruh endpoint di bawah memerlukan cookie sesi administrator aktif.

### GET /admin/material-mappings

Mengembalikan seluruh pemetaan material sumber beserta kelas sampahnya. Field: `id`, `material_name`, `waste_class_id`, `mapping_status`, `verification_notes`, `updated_at`, `class_code`, `waste_class_name`.

### PATCH /admin/material-mappings/:id

Body dapat memuat `waste_class_id` (integer atau `null`), `mapping_status` (`verified`, `conditional`, `unmapped`), dan `verification_notes` (maksimal 2000 karakter, `null` untuk menghapus). Minimal satu field wajib diisi.

Aturan:

- Status selain `unmapped` wajib memiliki `waste_class_id` yang valid.
- Mengirim `mapping_status: "unmapped"` otomatis mengosongkan `waste_class_id`.
- Perubahan `waste_class_id` disinkronkan ke seluruh baris `facility_materials` dan `facility_material_prices` dengan `material_name` yang sama dalam satu transaksi.

### PATCH /admin/waste-classes/:id

Body dapat memuat `sorting_instruction` dan `handling_instruction` (masing-masing maksimal 4000 karakter). Minimal satu field wajib diisi. Kirim `null` atau string kosong untuk menghapus instruksi. Perubahan langsung terlihat pada halaman pemilahan dan hasil deteksi.

Harga hanya dapat diverifikasi setelah satuan tersedia. Bila satuan diubah pada harga berstatus `verified` tanpa menyertakan status verifikasi baru, status otomatis turun menjadi `unverified_unit`.

Contoh respons:

```json
{
  "data": {
    "id": 120,
    "facility_id": 45,
    "material_name": "Botol PET",
    "waste_class_id": 11,
    "price": 1000,
    "unit": "kg",
    "source_type": "direct_facility",
    "source_url": "...",
    "verification_status": "verified"
  }
}
```

ID yang tidak ditemukan mengembalikan 404 `NOT_FOUND`.

## Batasan Data

- Seluruh satuan harga `null` sehingga estimasi nilai tidak dihitung dan pengurutan rekomendasi berdasarkan harga tidak tersedia.
- 116 fasilitas tidak memiliki koordinat dan tidak muncul pada endpoint GIS maupun rekomendasi.
- 34 fasilitas berada di luar batas administrasi Jakarta Barat dan tetap disajikan dengan status koordinatnya.
- `acceptance_status` material sebagian besar masih `unknown` pada data impor dan dapat diperbarui oleh administrator.
- Jarak rekomendasi adalah jarak garis lurus pada proyeksi UTM 48S, bukan jarak tempuh.
- Endpoint deteksi membutuhkan layanan AI yang berjalan. Bila layanan tidak tersedia, API mengembalikan 503 `AI_SERVICE_UNAVAILABLE`.
- Gambar deteksi disimpan pada `DETECTION_STORAGE_DIR` dan belum ada kebijakan penghapusan otomatis.
- Endpoint deteksi belum memiliki autentikasi sehingga bergantung pada rate limit 10 permintaan per menit per IP.
- Autentikasi administrator memakai cookie `SameSite=Lax` dan belum memiliki token CSRF eksplisit. Perlindungan bergantung pada pembatasan origin, tipe konten JSON, dan SameSite.
- Perubahan identitas, unit, verifikasi nasabah, dan reset password dicatat pada `audit_logs`. Perubahan fasilitas/material/harga belum mencatat pelaku pada tabel domain; waktu verifikasi material tersimpan pada `facility_materials.verified_at`.
- `NIK_ENCRYPTION_KEY` sebaiknya diisi minimal 32 karakter. Bila kosong, kunci diturunkan dari `JWT_SECRET`; mengganti `JWT_SECRET` akan membuat NIK lama tidak dapat didekripsi.
- Setoran dan pencairan sudah tersedia, tetapi pencairan tetap diproses manual di luar sistem; tidak ada payment gateway atau transfer otomatis.
- Bukti transfer disimpan pada `WITHDRAWAL_STORAGE_DIR` dan belum ada kebijakan penghapusan otomatis.
- Setoran tidak diedit atau dihapus; koreksi dilakukan melalui pembatalan (void) dengan entri ledger deposit_reversal. Pembatalan ditolak bila saldo nasabah tidak mencukupi atau poin setoran sudah terpakai oleh penukaran reward/konversi saldo (`409 POINTS_IN_USE`).
- Pencairan yang sudah `paid` tidak kembali menjadi `pending`; koreksi membuat status `reversed` dan entri ledger `withdrawal_reversal`. Koreksi hanya tepat bila transfer benar-benar gagal atau dibatalkan bank.
- Konsistensi saldo dijaga trigger database pada `balance_entries` dan `nasabah_profiles`; pemeriksaan manual memakai `npm run db:reconcile-balances` (`--fix` untuk menyelaraskan drift yang dapat diperbaiki).
- Sesi administrator yang kedaluwarsa belum dibersihkan secara berkala dari `admin_sessions`.
- Email notifikasi hanya terkirim bila akun memiliki email dan SMTP dikonfigurasi; tidak ada laporan status pengiriman ke pengguna selain kolom `status`/`last_error` pada antrean.
- Reward mengurangi poin tanpa mengubah saldo rupiah. Konversi poin mengurangi poin dan menambah saldo rupiah hanya setelah disetujui admin. Keduanya memakai saldo poin yang sama.
- Belum ada batas waktu otomatis untuk pengajuan reward/konversi `pending`, batas jumlah `pending` per nasabah, atau alur reversal konversi yang sudah `fulfilled`. Notifikasi pengajuan baru belum di-fan-out ke admin.
- Stok reward `NULL` tidak terbatas. Stok dikembalikan saat reject, tetapi tidak ada reservasi/kedaluwarsa otomatis untuk penukaran `pending`.
- WhatsApp tidak dipakai karena berbayar per pesan template.

## Pengujian

```powershell
cd backend
npm test
```

160 tes lulus (70 grup tes) mencakup health, kelas sampah, fasilitas, filter, pagination, sanitasi query, estimasi, pemblokiran harga belum terverifikasi, prioritas harga terverifikasi, filter material, estimasi per objek deteksi, rekomendasi, status material dan filter `verified_only`, GIS termasuk ringkasan verifikasi data, kebakaran v3 (hidran presisi, rekomendasi, statistik grafik, otorisasi tulis, duplikat 15 m), deteksi (termasuk simulasi layanan AI), validasi, body JSON tidak valid, statistik agregat, autentikasi administrator, CRUD fasilitas administrator, verifikasi material, harga, pemetaan material, instruksi pemilahan, identitas tiga tingkat (registrasi, login nomor HP, password sementara, verifikasi nasabah, isolasi unit, NIK bermasker), setoran sampah, pembatalan setoran, ledger saldo, konsistensi saldo dan rekonsiliasi, pencairan manual dengan bukti transfer, isolasi transaksi antar-unit, pengawasan super admin lintas unit, ekspor CSV pengawasan, ekspor CSV audit, antrean email notifikasi, koreksi pencairan yang sudah dibayar, filter tanggal audit, pengecualian fasilitas nonaktif dari rekomendasi, harga acuan global (matriks, versi, riwayat, audit, notifikasi pengelola dan nasabah, berita harga publik), level nasabah dan grafik pertumbuhan setoran, snapshot harga pada setoran mundur, penolakan setoran tanpa harga, validasi harga CSV, katalog reward, penukaran poin, approval/reject admin, pengembalian stok, void guard poin, notifikasi reward, konversi poin ke saldo (pengaturan, snapshot rate, approval, reject, ledger, void guard), dan 404. Seluruh tes lulus pada 3 Desember 2026.







