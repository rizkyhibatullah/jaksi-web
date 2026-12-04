# Dokumentasi Sistem Informasi Geografis (GIS)

Dokumen ini menjelaskan implementasi GIS pada JAKSI (Jakarta Siaga): sumber data, sistem koordinat, praproses impor, analisis spasial yang benar-benar dipakai, cara perhitungan jarak, indeks spasial, penyajian peta, serta batasannya. Seluruh pernyataan di bawah mengacu pada kode yang ada di repository, bukan rencana.

## 1. Ringkasan

GIS dipakai untuk tiga kebutuhan:

1. **Menampilkan sebaran fasilitas pengolahan sampah** (BSU, BSI, TPS3R) dan batas administrasi 56 kelurahan Jakarta Barat.
2. **Menghubungkan fasilitas dengan wilayah administratif** melalui spatial join titik ke poligon.
3. **Merekomendasikan fasilitas terdekat** yang menerima material tertentu berdasarkan radius dan jarak geometris.

Perhitungan spasial seluruhnya dilakukan di database menggunakan **PostgreSQL + PostGIS**. Frontend hanya menerima GeoJSON dalam EPSG:4326 dan merendernya dengan Leaflet; frontend tidak menghitung jarak.

## 2. Teknologi

| Lapisan | Teknologi | Peran dalam GIS |
| --- | --- | --- |
| Database | PostgreSQL 18 + PostGIS | Penyimpanan geometri, spatial join, radius, jarak, konversi GeoJSON |
| Backend | Node.js + Express, driver `pg` | Menyusun query spasial parameterized dan menyajikan GeoJSON |
| Praproses data | QGIS (sesuai PRD) dan parser GeoPackage mandiri | Menyiapkan dataset sumber; impor aplikasi membaca `.gpkg` tanpa GDAL |
| Frontend | Vue 3 + Leaflet 1.9.4 + tile OpenStreetMap | Render GeoJSON, marker fasilitas, batas, dan marker lokasi pengguna |
| Format pertukaran | GeoJSON (RFC 7946) | Kontrak backend–frontend |

Tidak ada library spasial di frontend maupun di backend JavaScript. Semua operasi geometri dieksekusi oleh PostGIS.

## 3. Sumber Data

Berkas asli berada di `data-gis/` dan **tidak diubah** oleh proses impor.

| Berkas | Layer | Isi | Geometri |
| --- | --- | --- | --- |
| `Batas Adm Jakbar.gpkg` | `Batas Adm Jakbar` | 56 kelurahan Jakarta Barat | MULTIPOLYGON |
| `Fasilitas Pengolahan.gpkg` | `Fasilitas Pengolahan` | 526 fasilitas KLHK | POINT (116 kosong) |
| `jaringan jalan jakbar.gpkg` | `jaringan jalan jakbar` | 40.611 segmen jalan OSM | LINESTRING |
| `Detail_Harga_Material_Final.csv` | - | 2.183 baris harga material | non-spasial |

Temuan kualitas data lengkap ada di `docs/gis_data_audit.md`. Yang paling memengaruhi GIS:

- Blob geometri fasilitas berisi koordinat derajat WGS84, tetapi header GeoPackage menyatakan `srs_id = 32748`.
- 116 dari 526 fasilitas tidak memiliki koordinat (geometri kosong dan `lat`/`lng` NULL).
- 34 fasilitas berkoordinat berada di luar batas Jakarta Barat.
- 34 fasilitas berbagi 10 klaster koordinat identik.

## 4. Sistem Koordinat (CRS)

| Keperluan | SRID | Satuan | Alasan |
| --- | --- | --- | --- |
| Penyimpanan dan perhitungan | EPSG:32748 (WGS 84 / UTM zone 48S) | meter | Perhitungan jarak, radius, dan indeks spasial akurat dalam satuan meter untuk wilayah Jakarta |
| Pertukaran data ke browser | EPSG:4326 (WGS 84) | derajat | Standar GeoJSON dan konsumsi Leaflet |

Aturan konversi:

- **Masuk**: koordinat pengguna dikirim dalam 4326, lalu diubah ke 32748 sebelum perhitungan:
  `ST_Transform(ST_SetSRID(ST_MakePoint(lng, lat), 4326), 32748)`
- **Keluar**: geometri 32748 diubah ke 4326 sebelum diserialisasi:
  `ST_AsGeoJSON(ST_Transform(geom, 4326), 7)`
- **Fasilitas**: titik dibangun dari atribut `lat`/`lng` sumber, bukan dari blob yang label SRID-nya salah:
  `ST_Transform(ST_SetSRID(ST_MakePoint(lng, lat), 4326), 32748)`
- **Batas dan jalan**: WKB sumber yang memang 32748 dimuat dengan `ST_GeomFromWKB(blob, 32748)`.

Kolom geometri diberi tipe tetap `GEOMETRY(Point, 32748)`, `GEOMETRY(MultiPolygon, 32748)`, dan `GEOMETRY(LineString, 32748)` sehingga PostGIS menolak SRID yang salah.

## 5. Model Data Spasial

| Tabel | Kolom geometri | Tipe | SRID | Keterangan |
| --- | --- | --- | --- | --- |
| `facilities` | `geom` | Point | 32748 | NULL untuk 116 fasilitas tanpa koordinat |
| `administrative_boundaries` | `geom` | MultiPolygon | 32748 | 56 kelurahan |
| `road_network` | `geom` | LineString | 32748 | 40.611 segmen, hanya kolom terpilih yang diimpor |

Kolom turunan spasial pada `facilities`:

| Kolom | Arti |
| --- | --- |
| `computed_district` | Kecamatan hasil spatial join ke `administrative_boundaries` |
| `computed_subdistrict` | Kelurahan hasil spatial join |
| `coordinate_status` | `inside_boundary`, `outside_boundary`, atau `missing` |
| `duplicate_coordinate_group` | Nomor kelompok fasilitas dengan koordinat identik hingga 6 desimal |

Atribut sumber (`district`, `subdistrict`, `source_district`, `source_subdistrict`) tetap disimpan terpisah. Perbedaan antara atribut sumber dan hasil join **tidak dikoreksi diam-diam**; keduanya dipertahankan agar dapat diverifikasi.

## 6. Pipeline Impor dan Praproses

Seluruh impor bersifat idempoten: tabel tujuan di-`TRUNCATE` di dalam transaksi, lalu diisi ulang. Jika satu baris gagal divalidasi, transaksi di-rollback.

| Langkah | Skrip | Perlakuan spasial |
| --- | --- | --- |
| Batas administrasi | `import-boundaries.js` | Baca WKB, tolak `srs_id ≠ 32748` dan geometri kosong, simpan dengan SRID 32748 |
| Fasilitas | `import-facilities.js` | Bangun titik dari `lng`/`lat` sebagai 4326 lalu transformasi ke 32748; spatial join; deteksi koordinat duplikat |
| Jalan | `import-roads.js` | Baca WKB, tolak `srs_id ≠ 32748` dan geometri kosong, impor subset kolom |
| Verifikasi | `verify.js` | Cek jumlah, SRID, konsistensi koordinat, extent, dan selisih atribut vs join |

Spatial join wilayah pada impor fasilitas:

```sql
UPDATE facilities f
SET computed_district = b.district,
    computed_subdistrict = b.name,
    coordinate_status = CASE WHEN b.id IS NULL THEN 'outside_boundary' ELSE 'inside_boundary' END
FROM facilities src
LEFT JOIN LATERAL (
  SELECT ab.id, ab.name, ab.district
  FROM administrative_boundaries ab
  WHERE ST_Covers(ab.geom, src.geom)
  ORDER BY ab.id
  LIMIT 1
) b ON true
WHERE f.id = src.id AND src.geom IS NOT NULL;
```

`ST_Covers` dipilih agar titik yang tepat berada di garis batas tetap dianggap berada di dalam wilayah. `LIMIT 1` dengan `ORDER BY ab.id` membuat hasil deterministik bila terjadi tumpang tindih kecil antar poligon.

## 7. Analisis Spasial yang Digunakan

| Fungsi PostGIS | Jenis analisis | Dipakai untuk | Lokasi kode |
| --- | --- | --- | --- |
| `ST_MakePoint`, `ST_SetSRID` | Konstruksi geometri | Membentuk titik pengguna dan fasilitas dari koordinat | `recommendations.repository.js`, `import-facilities.js` |
| `ST_Transform` | Reproyeksi | Konversi 4326 ↔ 32748 | Repository GIS dan rekomendasi |
| `ST_Covers` | Point-in-polygon | Menentukan kecamatan/kelurahan dan status di dalam batas | `import-facilities.js` |
| `ST_DWithin` | Pencarian dalam radius (buffer) | Menyaring fasilitas dalam radius meter dari titik pengguna | `recommendations.repository.js` |
| `ST_Distance` | Jarak planar | Menghitung `distance_m` dan mengurutkan hasil | `recommendations.repository.js` |
| `ST_Intersects` + `ST_MakeEnvelope` | Interseksi bounding box | Mengambil jalan yang beririsan dengan viewport peta | `gis.repository.js` |
| `ST_SimplifyPreserveTopology` | Simplifikasi geometri | Mengurangi detail batas/jalan sesuai parameter `simplify` | `gis.repository.js` |
| `ST_AsGeoJSON` | Serialisasi | Mengubah geometri menjadi GeoJSON | `gis.repository.js` |
| `ST_Extent`, `ST_SRID`, `ST_X`, `ST_Y` | Pemeriksaan kualitas | Audit extent, SRID, dan konsistensi koordinat | `verify.js` |

Analisis yang **tidak** digunakan: buffer polygon permanen, overlay (intersect/union/difference), clustering (DBSCAN/K-Means), kernel density, interpolasi, dan network analysis. Jangan mengklaim fitur tersebut ada.

## 8. Perhitungan Jarak

### 8.1 Metode

Jarak dihitung dengan **`ST_Distance` pada geometri EPSG:32748**, yaitu jarak Euclidean planar dalam satuan **meter** pada proyeksi UTM zona 48S. Karena kedua geometri sudah berada di CRS proyeksi yang sama, hasilnya langsung meter tanpa faktor konversi.

Sistem **tidak** memakai Haversine di jalur produksi. Haversine hanya ada pada prototipe statis lama `docs/archive/prototype-static/assets/js/maps.js` yang tidak dipakai aplikasi Vue.

### 8.2 Query rekomendasi

```sql
WITH origin AS (
  SELECT ST_Transform(ST_SetSRID(ST_MakePoint($1, $2), 4326), 32748) AS geom
)
SELECT
  f.id, f.name, f.facility_type, f.latitude, f.longitude,
  round(ST_Distance(f.geom, o.geom)::numeric, 1)::float8 AS distance_m
FROM facilities f
CROSS JOIN origin o
WHERE f.geom IS NOT NULL
  AND f.operational_status = 'active'
  AND ST_DWithin(f.geom, o.geom, $3)
  AND (...filter material/kelas sampah...)
ORDER BY distance_m ASC, f.name ASC
LIMIT $6;
```

Alur perhitungan:

1. Titik pengguna (4326) diubah ke 32748.
2. `ST_DWithin` menyaring fasilitas dalam radius meter memakai indeks GiST.
3. `ST_Distance` menghitung jarak tiap kandidat, dibulatkan ke 0,1 meter.
4. Hasil diurutkan berdasarkan jarak, lalu nama sebagai tie-breaker.
5. Hanya fasilitas `active` dan memiliki geometri yang disertakan.

Parameter radius dibatasi validator pada 1–50.000 meter dengan default 3.000 meter. Jarak dikembalikan sebagai `distance_m` (float, meter).

### 8.3 Interpretasi dan batasan

- Jarak adalah **jarak garis lurus**, bukan jarak tempuh jalan. Setiap respons rekomendasi menyertakan `meta.distance_note = "Jarak berupa garis lurus, bukan jarak tempuh."` dan frontend menampilkan catatan tersebut.
- Garis putus-putus pada peta adalah visualisasi hubungan titik pengguna ke fasilitas, bukan rute.
- Tidak ada perhitungan rute, waktu tempuh, atau biaya perjalanan. `road_network` saat ini hanya untuk ditampilkan, belum memiliki topologi routing (pgRouting/OSRM).
- UTM 48S valid untuk Jakarta Barat sehingga distorsi planar kecil. Namun jarak tetap tidak memperhitungkan bentuk bumi pada lintasan panjang; untuk skala kota ini dapat diterima dan konsisten dengan PRD.
- Fasilitas tanpa koordinat dan nonaktif tidak pernah masuk perhitungan jarak.

## 9. Indeks Spasial

```sql
CREATE INDEX facilities_geom_gist ON facilities USING GIST (geom);
CREATE INDEX administrative_boundaries_geom_gist ON administrative_boundaries USING GIST (geom);
CREATE INDEX road_network_geom_gist ON road_network USING GIST (geom);
```

Indeks GiST mempercepat `ST_DWithin` dan `ST_Intersects`. Indeks B-tree tambahan dibuat untuk filter non-spasial (`facility_type`, `district`, `subdistrict`, `coordinate_status`, `highway_type`). Karena tabel jalan berisi 40.611 segmen, endpoint `/gis/roads` mewajibkan bounding box dan membatasi jumlah segmen agar browser tidak memuat seluruh dataset.

## 10. Endpoint GIS

| Endpoint | Keluaran | Catatan spasial |
| --- | --- | --- |
| `GET /api/v1/gis/boundaries` | GeoJSON 56 kelurahan | EPSG:4326, `simplify` 0–100 meter |
| `GET /api/v1/gis/facilities` | GeoJSON fasilitas berkoordinat | Hanya `geom IS NOT NULL` (410 dari 526) |
| `GET /api/v1/gis/roads` | GeoJSON jalan dalam bbox | Bbox wajib, `limit` 1–2000, `simplify` opsional |
| `GET /api/v1/recommendations/facilities` | Daftar fasilitas + `distance_m` | `ST_DWithin` + `ST_Distance` |

Detail parameter dan contoh respons ada di `docs/api.md`.

## 11. Penyajian Peta (Frontend)

Komponen `frontend/src/components/map/LeafletMap.vue`:

- Tile OpenStreetMap dengan atribusi.
- Marker fasilitas berupa `divIcon` berlabel B (BSU), S (BSI), T (TPS3R).
- Layer batas kelurahan dari GeoJSON backend, dapat disembunyikan.
- Marker lokasi pengguna yang dapat digeser atau ditentukan dengan klik peta (`pickLocation`), lalu koordinat dikirim ke API.
- Garis putus-putus dari titik pengguna ke fasilitas hasil rekomendasi.
- Pembersihan layer dan `ResizeObserver` saat komponen dilepas.

Frontend tidak melakukan transformasi koordinat atau perhitungan jarak; semua nilai `distance_m` berasal dari backend.

## 12. Verifikasi

```powershell
cd backend
npm run db:verify
```

Pemeriksaan yang relevan dengan GIS:

- Jumlah fasilitas 526, batas 56, jalan 40.611.
- Fasilitas tanpa koordinat 116; di dalam batas 376; di luar batas 34.
- SRID selain 32748 harus 0 pada ketiga tabel geometri.
- Koordinat hasil reproyeksi harus sama dengan atribut `latitude`/`longitude` (toleransi 0,000001 derajat).
- Extent geometri tiap layer ditampilkan untuk perbandingan dengan laporan audit.
- Jumlah fasilitas yang atribut kecamatan/kelurahannya berbeda dari hasil join spasial dilaporkan sebagai informasi (bukan kegagalan).

## 13. Batasan yang Diketahui

1. 116 fasilitas tidak memiliki koordinat sehingga tidak tampil di peta dan tidak dapat direkomendasikan.
2. 34 fasilitas berada di luar batas Jakarta Barat; tetap disimpan dan ditandai `outside_boundary`.
3. Koordinat 34 fasilitas berasal dari 10 klaster titik identik sehingga presisinya belum terverifikasi.
4. 52 fasilitas memiliki atribut kecamatan dan 62 memiliki atribut kelurahan yang berbeda dari hasil join spasial.
5. Jarak bersifat garis lurus; belum ada routing jalan.
6. `road_network` belum memiliki topologi dan belum dipakai untuk analisis jaringan.
7. Tidak ada analisis spasial lanjutan (clustering, density, overlay) dan tidak boleh diklaim tersedia.
8. Simplifikasi geometri memakai toleransi dalam meter karena input 32748; nilai terlalu besar dapat mengubah bentuk batas secara visual.

## 14. Pengembangan Lanjutan yang Masuk Akal

- Membangun topologi jalan (misalnya `pgr_createTopology`) lalu menghitung jarak tempuh dengan pgRouting, atau memakai OSRM, dengan label yang berubah dari "jarak garis lurus" menjadi "jarak tempuh".
- Analisis cakupan layanan fasilitas (buffer polygon per fasilitas atau isochrone) bila dibutuhkan.
- Clustering marker di frontend untuk kepadatan titik, tanpa mengubah data.
- Pembersihan dan verifikasi koordinat duplikat serta fasilitas di luar batas melalui alur admin.

## 15. Referensi Berkas

| Berkas | Isi |
| --- | --- |
| `docs/gis_data_audit.md` | Audit kualitas keempat dataset |
| `docs/database.md` | Skema, impor, dan verifikasi database |
| `docs/api.md` | Kontrak endpoint termasuk GIS dan rekomendasi |
| `backend/src/database/migrations/002_schema.sql` | Definisi tabel dan kolom geometri |
| `backend/src/database/migrations/003_indexes.sql` | Indeks GiST dan B-tree |
| `backend/src/database/import/import-boundaries.js` | Impor batas administrasi |
| `backend/src/database/import/import-facilities.js` | Koreksi CRS, spatial join, deteksi duplikat |
| `backend/src/database/import/import-roads.js` | Impor jaringan jalan |
| `backend/src/repositories/gis.repository.js` | GeoJSON, bbox, simplifikasi |
| `backend/src/repositories/recommendations.repository.js` | `ST_DWithin` dan `ST_Distance` |
| `backend/src/database/verify.js` | Pemeriksaan integritas spasial |
| `frontend/src/components/map/LeafletMap.vue` | Render peta Leaflet |
