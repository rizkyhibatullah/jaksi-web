# PRODUCT REQUIREMENTS DOCUMENT (PRD)

# SISTEM PEMILAHAN SAMPAH BERBASIS YOLO11s DAN GIS JAKARTA BARAT

**Versi:** 1.0  
**Status:** Draft Pengembangan  
**Wilayah Implementasi:** Jakarta Barat, DKI Jakarta  
**Jenis Aplikasi:** Web Application  
**Model Computer Vision:** YOLO11s  
**Frontend:** Vue 3  
**Backend:** Node.js  
**AI Service:** Python  
**Database:** PostgreSQL + PostGIS  
**Peta:** Leaflet  
**GIS Preprocessing:** QGIS  

---

# 1. RINGKASAN PROYEK

## 1.1 Deskripsi Produk

Sistem Pemilahan Sampah Berbasis YOLO11s dan GIS Jakarta Barat merupakan aplikasi web yang dirancang untuk membantu pengguna mengidentifikasi jenis sampah, memperoleh rekomendasi pemilahan dan penanganan, mengetahui estimasi nilai ekonomi sampah, serta menemukan fasilitas pengolahan sampah yang relevan berdasarkan jenis material dan lokasi geografis.

Sistem mengintegrasikan teknologi Computer Vision menggunakan YOLO11s untuk mendeteksi dan mengklasifikasikan sampah berdasarkan gambar yang diunggah pengguna. Hasil deteksi kemudian diproses untuk memberikan rekomendasi pemilahan berdasarkan karakteristik material.

Sistem juga menyediakan fitur estimasi nilai ekonomi berdasarkan berat aktual yang dimasukkan pengguna dan harga referensi material apabila tersedia.

Pada sisi geografis, sistem memanfaatkan GIS dan PostgreSQL/PostGIS untuk mengelola data fasilitas pengolahan sampah di wilayah Jakarta Barat. Fasilitas yang dapat ditampilkan mencakup Bank Sampah Unit (BSU), Bank Sampah Induk (BSI), dan TPS3R.

Pengguna dapat mencari fasilitas yang menerima material tertentu berdasarkan lokasi pengguna. Rekomendasi fasilitas mempertimbangkan kesesuaian material yang diterima serta jarak atau rute perjalanan.

## 1.2 Permasalahan

Permasalahan yang ingin diselesaikan:

1. Pengguna kesulitan mengidentifikasi jenis dan kategori sampah berdasarkan karakteristik visual.
2. Pengguna belum selalu mengetahui cara pemilahan dan penanganan sampah yang sesuai.
3. Informasi nilai ekonomi material sampah tidak selalu tersedia secara terpusat.
4. Informasi lokasi fasilitas pengolahan sampah tersebar di berbagai sumber.
5. Pengguna kesulitan menemukan fasilitas yang menerima material tertentu berdasarkan lokasi geografis.
6. Informasi harga dan penerimaan material pada fasilitas tidak selalu lengkap atau terverifikasi.

## 1.3 Tujuan Produk

1. Mengembangkan sistem deteksi dan klasifikasi sampah berbasis YOLO11s.
2. Memberikan rekomendasi pemilahan dan penanganan berdasarkan hasil klasifikasi.
3. Menghitung estimasi nilai ekonomi berdasarkan berat aktual dan harga referensi material.
4. Menyediakan peta fasilitas pengolahan sampah di Jakarta Barat.
5. Memberikan rekomendasi fasilitas berdasarkan kesesuaian material dan lokasi pengguna.
6. Menyediakan pengelolaan data fasilitas, material, dan harga yang terstruktur.

---

# 2. TARGET PENGGUNA

## 2.1 Pengguna Umum

Pengguna yang ingin:
- Mengidentifikasi sampah melalui foto.
- Mengetahui kategori sampah.
- Mengetahui cara pemilahan dan penanganan.
- Menghitung estimasi nilai ekonomi.
- Menemukan fasilitas pengolahan sampah.

## 2.2 Administrator

Administrator bertugas:
- Mengelola data fasilitas.
- Mengelola informasi material yang diterima fasilitas.
- Mengelola harga referensi material.
- Memverifikasi informasi fasilitas.
- Memperbarui status operasional fasilitas.
- Mengelola informasi dan pemetaan kelas sampah.

## 2.3 Batasan Pengguna

Sistem tidak ditujukan sebagai:
- Platform transaksi jual beli sampah.
- Sistem pembayaran.
- Sistem pemesanan atau penjemputan sampah.
- Sistem pengukuran berat sampah menggunakan kamera.
- Sistem pemantauan video secara real-time.

## 2.4 Addendum Bimbingan: Bank Sampah Digital Berbasis Unit RT/RW

Berdasarkan masukan bimbingan, ruang lingkup diperluas menjadi **Bank Sampah Digital Berbasis Unit RT/RW** tanpa mengubah batasan pada bagian 2.3. Perluasan ini menambahkan:

- **Tiga tingkat akun**: `super_admin` (lintas modul), `unit_manager` (pengelola unit RT/RW), dan `nasabah` (warga).
- **Isolasi data per unit RT/RW**: pengelola hanya dapat mengakses nasabah dan statistik unitnya sendiri.
- **Verifikasi nasabah**: warga mendaftar mandiri dengan status `pending`, lalu pengelola unit memverifikasi menjadi `active`.
- **Perlindungan NIK**: NIK wajib untuk identitas nasabah, disimpan sebagai hash HMAC-SHA256 dan ciphertext AES-256-GCM, serta hanya ditampilkan dalam bentuk empat digit terakhir.
- **Tabungan sampah dalam rupiah**: saldo nasabah dinyatakan dalam rupiah, bukan poin. Harga transaksi wajib diisi pengelola sebagai snapshot per setoran.
- **Pencairan manual**: nasabah mengajukan pencairan saldo ke rekening bank; pengelola memproses transfer dan mengunggah bukti. Sistem tidak memproses pembayaran otomatis.

Batasan 2.3 tetap berlaku: sistem **bukan payment gateway** dan tidak memproses uang secara otomatis. Pencatatan setoran, koreksi melalui pembatalan (void) dengan ledger pembalik, ledger saldo rupiah, pencairan manual dengan bukti transfer, serta notifikasi in-app sudah termasuk dalam fase transaksi. Fitur poin/gamifikasi, QR, notifikasi WhatsApp/email, dan pelaporan warga lintas modul ditunda.

---

# 3. RUANG LINGKUP SISTEM

## 3.1 Wilayah Penelitian

Cakupan geografis sistem dibatasi pada wilayah administrasi Jakarta Barat, DKI Jakarta.

Sistem tidak mencakup seluruh wilayah Jabodetabek atau DKI Jakarta secara keseluruhan.

## 3.2 Kelas Deteksi Sampah

Model menggunakan YOLO11s dengan 15 kelas.

| No. | Kelas | Kategori Penanganan |
|---|---|---|
| 1 | cardboard_box | Daur ulang |
| 2 | e_waste_hazard | Limbah elektronik/B3 khusus |
| 3 | glass_container | Daur ulang |
| 4 | hdpe_rigid | Daur ulang |
| 5 | ldpe_containers | Daur ulang |
| 6 | metal_scrap | Daur ulang |
| 7 | organic_animal | Organik |
| 8 | organic_food | Organik |
| 9 | paper_contaminated | Residu/penanganan khusus |
| 10 | paper_high_grade | Daur ulang |
| 11 | pet_bottle | Daur ulang |
| 12 | pp_rigid | Daur ulang |
| 13 | ps_eps | Daur ulang bersyarat |
| 14 | pvc_material | Daur ulang bersyarat |
| 15 | sanitary_residual | Residu |

Nama kelas pada model harus dipertahankan sebagai identitas teknis. Nama tampilan dalam aplikasi boleh menggunakan bahasa Indonesia.

### Ketentuan klasifikasi

- Sistem menggunakan gambar sebagai input.
- Model menghasilkan bounding box, kelas, dan confidence score.
- Sistem dapat mendeteksi lebih dari satu objek dalam satu gambar.
- Setiap hasil deteksi ditampilkan secara individual.
- Sistem menggunakan threshold confidence yang dapat dikonfigurasi.
- Deteksi dengan confidence rendah harus diberi penanda bahwa hasilnya perlu diperiksa.
- Sistem tidak boleh mengklaim dapat mengidentifikasi komposisi kimia atau jenis polimer secara pasti hanya berdasarkan tampilan visual.

---

# 4. FITUR UTAMA PRODUK

# 4.1 Modul Deteksi dan Klasifikasi Sampah

### Deskripsi

Pengguna dapat mengunggah foto sampah untuk dianalisis oleh model YOLO11s.

### Alur penggunaan

1. Pengguna membuka halaman deteksi.
2. Pengguna memilih atau mengunggah gambar.
3. Frontend memvalidasi format dan ukuran file.
4. Gambar dikirim ke backend.
5. Backend meneruskan gambar ke AI Service Python.
6. YOLO11s melakukan inferensi.
7. AI Service mengembalikan hasil deteksi.
8. Backend memproses dan mengirimkan hasil ke frontend.
9. Frontend menampilkan gambar beserta bounding box dan hasil klasifikasi.

### Informasi hasil deteksi

- Gambar asli.
- Gambar hasil anotasi.
- Nama kelas sampah.
- Nama kategori.
- Confidence score.
- Jumlah objek yang terdeteksi.
- Rekomendasi pemilahan.

### Ketentuan teknis

- Format gambar minimal mendukung JPG, JPEG, dan PNG.
- Batas ukuran file harus dapat dikonfigurasi.
- Validasi file dilakukan di frontend dan backend.
- Model YOLO11s dijalankan melalui Python Service.
- Model tidak boleh dijalankan langsung di browser.
- Hasil deteksi harus dapat menangani lebih dari satu bounding box.
- Sistem menyediakan kondisi ketika tidak ada objek terdeteksi.

# 4.2 Modul Rekomendasi Pemilahan

### Deskripsi

Setelah deteksi selesai, sistem memberikan rekomendasi pemilahan dan penanganan berdasarkan kelas sampah.

### Contoh rekomendasi

| Kelas | Rekomendasi |
|---|---|
| cardboard_box | Pisahkan dari sampah basah, lipat, dan simpan dalam kondisi kering. |
| pet_bottle | Kosongkan isi, bilas jika diperlukan, dan pisahkan dari tutup atau label sesuai ketentuan penerima. |
| glass_container | Pisahkan dari material lain dan simpan dalam wadah aman agar tidak melukai petugas. |
| metal_scrap | Pisahkan berdasarkan jenis logam apabila memungkinkan. |
| organic_food | Pisahkan dari material anorganik dan arahkan ke pengolahan organik yang sesuai. |
| organic_animal | Tangani secara higienis dan pisahkan dari material daur ulang. |
| e_waste_hazard | Jangan campurkan dengan sampah rumah tangga biasa. Arahkan ke fasilitas yang sesuai. |
| sanitary_residual | Bungkus dengan aman dan pisahkan dari sampah daur ulang. |

### Ketentuan

- Rekomendasi berasal dari tabel referensi kelas sampah.
- Rekomendasi tidak boleh dibuat secara acak oleh model.
- Administrator dapat memperbarui informasi rekomendasi.
- Jika kelas tidak memiliki aturan penanganan, sistem menampilkan informasi bahwa rekomendasi belum tersedia.
- Rekomendasi harus mempertimbangkan keamanan penanganan.

# 4.3 Modul Estimasi Nilai Ekonomi

### Deskripsi

Sistem menghitung estimasi nilai ekonomi berdasarkan berat aktual yang dimasukkan pengguna dan harga referensi material.

### Rumus

Estimasi nilai ekonomi:

Nilai = Berat aktual (kg) × Harga referensi (Rp/kg)

### Contoh

Material: Botol PET  
Berat aktual: 5 kg  
Harga referensi: Rp4.000/kg

Estimasi:

5 × 4.000 = Rp20.000

### Ketentuan perhitungan

1. Berat harus dimasukkan oleh pengguna.
2. Sistem tidak boleh memperkirakan berat berdasarkan ukuran bounding box atau luas gambar.
3. Harga harus memiliki material dan satuan yang sesuai.
4. Harga per pcs tidak boleh diperlakukan sebagai harga per kg.
5. Harga yang belum terverifikasi tidak digunakan sebagai harga pasti.
6. Jika harga tidak tersedia, tampilkan informasi bahwa estimasi belum dapat dihitung.
7. Hasil perhitungan harus diberi keterangan bahwa nilai tersebut merupakan estimasi, bukan jaminan harga transaksi.

### Jenis sumber harga

- Harga langsung fasilitas.
- Referensi median wilayah jika tersedia dan memenuhi persyaratan kualitas data.
- Referensi pembanding dari sumber lain.

Setiap sumber harus dibedakan dengan jelas.

Harga dari fasilitas lain tidak boleh ditampilkan seolah-olah merupakan harga langsung fasilitas yang dipilih pengguna.

### Informasi harga yang disimpan

- ID fasilitas apabila tersedia.
- Nama material.
- Kelas YOLO yang terkait setelah diverifikasi.
- Harga nominal.
- Satuan.
- Sumber harga.
- URL sumber.
- Tanggal pengambilan data.
- Status verifikasi.
- Tanggal berlaku apabila tersedia.

# 4.4 Modul Peta Fasilitas Pengolahan Sampah

### Deskripsi

Sistem menampilkan peta interaktif fasilitas pengolahan sampah di Jakarta Barat menggunakan Leaflet.

### Jenis fasilitas

- BSU.
- BSI.
- TPS3R.

### Data GIS

| Dataset | Format | Fungsi |
|---|---|---|
| fasilitas_pengolahan.gpkg | GeoPackage | Titik fasilitas |
| jaringan_jalan_jakbar.gpkg | GeoPackage | Jaringan jalan |
| batas_adm_jakbar.gpkg | GeoPackage | Batas administrasi |
| detail_harga_material.csv | CSV | Informasi harga material |

### CRS

- Penyimpanan spasial dan perhitungan jarak: EPSG:32748.
- Pertukaran koordinat dengan frontend: EPSG:4326.

### Fitur peta

- Menampilkan batas administrasi Jakarta Barat.
- Menampilkan marker fasilitas.
- Menampilkan jenis fasilitas.
- Menampilkan detail fasilitas.
- Menampilkan alamat dan wilayah administrasi.
- Menampilkan status data harga.
- Menampilkan informasi material yang diterima.
- Menampilkan lokasi pengguna jika izin browser diberikan.
- Menampilkan fasilitas yang direkomendasikan.

### Detail fasilitas

Informasi yang ditampilkan:
- Nama fasilitas.
- Jenis fasilitas.
- Alamat.
- Kecamatan.
- Kelurahan.
- Status operasional jika tersedia.
- Material yang diterima.
- Harga material jika tersedia.
- Status verifikasi informasi.

Fasilitas yang tidak memiliki informasi harga tetap dapat ditampilkan di peta.

# 4.5 Modul Rekomendasi Fasilitas Berbasis GIS

### Deskripsi

Sistem merekomendasikan fasilitas pengolahan berdasarkan material hasil deteksi dan lokasi pengguna.

### Alur rekomendasi

1. Pengguna melakukan deteksi sampah.
2. Sistem mendapatkan kelas sampah.
3. Sistem memetakan kelas YOLO ke jenis material.
4. Sistem meminta lokasi pengguna melalui browser Geolocation API.
5. Backend menerima koordinat pengguna.
6. PostGIS mencari fasilitas yang sesuai.
7. Sistem memfilter fasilitas berdasarkan material yang diterima.
8. Sistem menghitung jarak atau rute.
9. Sistem mengurutkan hasil rekomendasi.
10. Frontend menampilkan hasil dalam peta dan daftar fasilitas.

### Kriteria rekomendasi

Prioritas utama:
1. Kesesuaian material.
2. Status penerimaan material.
3. Status operasional fasilitas jika tersedia.
4. Jarak atau rute perjalanan.
5. Kelengkapan informasi fasilitas.

### Aturan penting

- Fasilitas yang tidak diketahui menerima material tidak boleh dianggap otomatis menerima material.
- Fasilitas yang memiliki harga material tidak otomatis dianggap menerima seluruh material tersebut.
- Fasilitas yang status operasionalnya tidak diketahui harus diberi penanda.
- Harga bukan syarat wajib untuk fasilitas dapat direkomendasikan.
- Fasilitas tanpa harga tetap dapat muncul jika informasi penerimaan materialnya terverifikasi.
- Jika tidak ada fasilitas yang sesuai, sistem harus menampilkan pesan yang jelas.

### Perhitungan jarak

Gunakan PostGIS untuk pencarian spasial awal.

Contoh pendekatan:
- ST_DWithin untuk pencarian fasilitas dalam radius tertentu.
- ST_Distance untuk pengurutan berdasarkan jarak geometris.
- ST_Transform untuk memastikan perhitungan menggunakan sistem koordinat yang sesuai.

Jika menggunakan rekomendasi berdasarkan rute jalan, integrasikan OSRM atau pgRouting.

Jangan menyebut jarak garis lurus sebagai jarak perjalanan jalan.

Jika routing belum tersedia, tampilkan jarak geometris dengan label yang sesuai.

---

# 5. DATA DAN SUMBER DATA

## 5.1 Data Fasilitas

Sumber utama:
- Data fasilitas BSU KLHK 2025.
- Data fasilitas BSI KLHK 2025.
- Data fasilitas TPS3R KLHK 2025.
- Data Bank Sampah Jakarta apabila digunakan sebagai pelengkap.

Semua fasilitas yang telah dikumpulkan digabungkan dalam satu master fasilitas dengan penanda jenis fasilitas.

## 5.2 Data Harga

Sumber:
- Hasil scraping website fasilitas atau bank sampah.
- Data referensi harga yang diperoleh dari sumber yang dapat ditelusuri.

Data yang tidak berhasil dicocokkan dengan fasilitas KLHK tetap dapat disimpan sebagai data mentah untuk audit, tetapi tidak boleh dianggap sebagai harga langsung fasilitas KLHK.

## 5.3 Data Jalan dan Administrasi

Sumber:
- OpenStreetMap untuk jaringan jalan.
- Data batas administrasi dari sumber geospasial yang digunakan dalam pengolahan QGIS.

## 5.4 Ketentuan Integritas Data

- Jangan membuat data fasilitas fiktif.
- Jangan membuat harga fiktif.
- Jangan mengisi koordinat yang hilang dengan perkiraan.
- Jangan mengubah nama fasilitas sumber tanpa menyimpan nama aslinya.
- Jangan menghapus data mentah.
- Simpan sumber dan tanggal pengambilan data.
- Data yang tidak terverifikasi harus memiliki status yang jelas.

---

# 6. ARSITEKTUR SISTEM

## 6.1 Arsitektur Umum

Frontend Vue 3 berkomunikasi dengan backend Node.js melalui REST API.

Backend berkomunikasi dengan:
- PostgreSQL + PostGIS untuk data GIS dan informasi aplikasi.
- Python AI Service untuk inferensi YOLO11s.
- Layanan routing apabila digunakan.

Alur:

1. Pengguna menggunakan frontend Vue.
2. Frontend mengirim permintaan ke Node.js.
3. Node.js memvalidasi permintaan.
4. Untuk deteksi, Node.js mengirim gambar ke Python AI Service.
5. Python menjalankan YOLO11s.
6. Hasil dikembalikan ke Node.js.
7. Node.js mengambil data referensi dari PostgreSQL/PostGIS.
8. Hasil dikirim kembali ke frontend.
9. Vue menampilkan hasil deteksi, rekomendasi, estimasi, dan peta.

## 6.2 Tanggung Jawab Komponen

### Frontend Vue 3

- Antarmuka pengguna.
- Upload gambar.
- Hasil deteksi.
- Rekomendasi pemilahan.
- Estimasi nilai ekonomi.
- Peta Leaflet.
- Lokasi pengguna.
- Dashboard administrator.

### Backend Node.js

- REST API.
- Validasi permintaan.
- Autentikasi dan otorisasi.
- Integrasi database.
- Integrasi AI Service.
- Perhitungan estimasi ekonomi.
- Rekomendasi fasilitas.
- Penanganan error.

### Python AI Service

- Memuat model YOLO11s.
- Melakukan inferensi.
- Memproses hasil deteksi.
- Menghasilkan bounding box dan confidence.
- Mengembalikan hasil dalam format JSON.

### PostgreSQL + PostGIS

- Menyimpan data fasilitas.
- Menyimpan geometri.
- Menyimpan jaringan jalan.
- Menyimpan batas administrasi.
- Menyimpan material yang diterima.
- Menyimpan harga material.
- Menyediakan query spasial.

---

# 7. RANCANGAN DATABASE

Database menggunakan PostgreSQL dengan ekstensi PostGIS.

## 7.1 Tabel facilities

| Kolom | Tipe |
|---|---|
| id | UUID / BIGSERIAL |
| facility_code | VARCHAR |
| name | VARCHAR |
| facility_type | VARCHAR |
| address | TEXT |
| district | VARCHAR |
| subdistrict | VARCHAR |
| latitude | DOUBLE PRECISION |
| longitude | DOUBLE PRECISION |
| geom | GEOMETRY(Point, 32748) |
| operational_status | VARCHAR |
| price_data_status | VARCHAR |
| created_at | TIMESTAMP |
| updated_at | TIMESTAMP |

`facility_code` menyimpan ID referensi asli KLHK dan harus unik jika tersedia.

## 7.2 Tabel waste_classes

| Kolom | Tipe |
|---|---|
| id | BIGSERIAL |
| class_code | VARCHAR |
| class_name | VARCHAR |
| display_name | VARCHAR |
| category | VARCHAR |
| sorting_instruction | TEXT |
| handling_instruction | TEXT |
| created_at | TIMESTAMP |
| updated_at | TIMESTAMP |

## 7.3 Tabel material_mapping

| Kolom | Tipe |
|---|---|
| id | BIGSERIAL |
| waste_class_id | BIGINT |
| material_name | VARCHAR |
| mapping_status | VARCHAR |
| verification_notes | TEXT |

Mapping harus dapat menyatakan verified, conditional, atau unmapped.

## 7.4 Tabel facility_materials

| Kolom | Tipe |
|---|---|
| id | BIGSERIAL |
| facility_id | BIGINT |
| material_name | VARCHAR |
| waste_class_id | BIGINT NULL |
| acceptance_status | VARCHAR |
| verification_status | VARCHAR |
| source | TEXT |
| verified_at | TIMESTAMP NULL |

## 7.5 Tabel facility_material_prices

| Kolom | Tipe |
|---|---|
| id | BIGSERIAL |
| facility_id | BIGINT NULL |
| material_name | VARCHAR |
| waste_class_id | BIGINT NULL |
| price | NUMERIC |
| unit | VARCHAR |
| source_type | VARCHAR |
| source_url | TEXT |
| scraped_at | TIMESTAMP |
| verification_status | VARCHAR |

Harga tanpa ID fasilitas dapat disimpan sebagai referensi umum, tetapi harus tetap dibedakan dari harga langsung fasilitas.

## 7.6 Tabel detection_reports

| Kolom | Tipe |
|---|---|
| id | UUID |
| image_path | TEXT |
| detection_status | VARCHAR |
| detected_at | TIMESTAMP |
| latitude | DOUBLE PRECISION NULL |
| longitude | DOUBLE PRECISION NULL |

## 7.7 Tabel detection_items

| Kolom | Tipe |
|---|---|
| id | BIGSERIAL |
| report_id | UUID |
| waste_class_id | BIGINT |
| confidence | NUMERIC |
| x_min | NUMERIC |
| y_min | NUMERIC |
| x_max | NUMERIC |
| y_max | NUMERIC |
| actual_weight_kg | NUMERIC NULL |

## 7.8 Tabel road_network

| Kolom | Tipe |
|---|---|
| id | BIGSERIAL |
| osm_id | VARCHAR NULL |
| road_name | VARCHAR NULL |
| highway_type | VARCHAR |
| one_way | VARCHAR NULL |
| geom | GEOMETRY(LineString, 32748) |

Struktur final harus disesuaikan dengan kolom aktual dataset OSM.

## 7.9 Tabel administrative_boundaries

| Kolom | Tipe |
|---|---|
| id | BIGSERIAL |
| name | VARCHAR |
| administrative_level | VARCHAR |
| geom | GEOMETRY(MultiPolygon, 32748) |

## 7.10 Relasi Database

- facilities memiliki banyak facility_materials.
- facilities memiliki banyak facility_material_prices.
- waste_classes memiliki banyak detection_items.
- waste_classes dapat memiliki pemetaan ke material.
- detection_reports memiliki banyak detection_items.

Gunakan foreign key dan indeks yang sesuai.

Buat indeks GiST untuk kolom geometri.

Jangan menyimpan seluruh detail harga sebagai satu string gabungan apabila data tersebut akan digunakan untuk perhitungan.

---

# 8. RANCANGAN REST API

Semua endpoint menggunakan prefix `/api/v1`.

## 8.1 Detection

POST `/api/v1/detections`

Mengirim gambar untuk deteksi.

GET `/api/v1/detections/:id`

Mengambil detail hasil deteksi.

## 8.2 Waste Classes

GET `/api/v1/waste-classes`

Mengambil daftar 15 kelas sampah dan informasi penanganan.

GET `/api/v1/waste-classes/:id`

Mengambil detail kelas.

## 8.3 Economic Estimation

POST `/api/v1/estimations`

Input:
- waste_class_id.
- actual_weight_kg.
- facility_id atau referensi harga yang dipilih jika diperlukan.

Output:
- material.
- berat aktual.
- harga referensi.
- sumber harga.
- satuan.
- estimasi nilai.
- status ketersediaan dan verifikasi harga.

## 8.4 Facilities

GET `/api/v1/facilities`

Mengambil daftar fasilitas dengan filter wilayah dan jenis fasilitas.

GET `/api/v1/facilities/:id`

Mengambil detail fasilitas.

GET `/api/v1/facilities/:id/materials`

Mengambil material yang diterima fasilitas.

GET `/api/v1/facilities/:id/prices`

Mengambil informasi harga fasilitas.

## 8.5 GIS

GET `/api/v1/gis/boundaries`

Mengambil batas administrasi dalam GeoJSON.

GET `/api/v1/gis/facilities`

Mengambil titik fasilitas dalam GeoJSON.

GET `/api/v1/gis/roads`

Mengambil jaringan jalan jika diperlukan berdasarkan area atau kebutuhan tampilan.

## 8.6 Facility Recommendation

GET `/api/v1/recommendations/facilities`

Parameter:
- latitude.
- longitude.
- waste_class_id atau material.
- radius.
- sort_by.

Output:
- fasilitas.
- jenis fasilitas.
- material yang diterima.
- status penerimaan.
- jarak.
- rute jika tersedia.
- harga referensi jika tersedia.

---

# 9. RANCANGAN ANTARMUKA

## 9.1 Halaman Beranda

Komponen:
- Navigasi.
- Hero section.
- Penjelasan sistem.
- Tombol mulai deteksi.
- Ringkasan fitur.
- Informasi cakupan Jakarta Barat.

## 9.2 Halaman Deteksi Sampah

Komponen:
- Upload gambar.
- Preview gambar.
- Tombol proses deteksi.
- Loading state.
- Hasil deteksi.
- Bounding box.
- Daftar kelas dan confidence.
- Rekomendasi pemilahan.
- Tombol menuju estimasi ekonomi.
- Tombol menuju rekomendasi fasilitas.

## 9.3 Halaman Estimasi Ekonomi

Komponen:
- Daftar material terdeteksi.
- Input berat aktual.
- Pilihan harga yang tersedia.
- Informasi sumber harga.
- Estimasi nilai ekonomi.
- Informasi keterbatasan harga.

## 9.4 Halaman Peta Fasilitas

Komponen:
- Peta Leaflet.
- Filter jenis fasilitas.
- Filter kecamatan.
- Filter material.
- Pencarian nama fasilitas.
- Marker fasilitas.
- Detail fasilitas.
- Lokasi pengguna.
- Daftar hasil fasilitas.

## 9.5 Halaman Rekomendasi Fasilitas

Komponen:
- Material yang dicari.
- Lokasi pengguna.
- Daftar fasilitas yang sesuai.
- Jarak fasilitas.
- Informasi material yang diterima.
- Harga jika tersedia.
- Rute jika tersedia.

## 9.6 Halaman Administrator

Komponen:
- Dashboard.
- Manajemen fasilitas.
- Manajemen material.
- Manajemen harga.
- Manajemen pemetaan kelas.
- Manajemen status dan verifikasi data.

---

# 10. KEBUTUHAN FUNGSIONAL

| ID | Kebutuhan | Prioritas |
|---|---|---|
| FR-01 | Pengguna dapat mengunggah gambar | Must |
| FR-02 | Sistem mendeteksi 15 kelas YOLO11s | Must |
| FR-03 | Sistem menampilkan bounding box | Must |
| FR-04 | Sistem menampilkan confidence | Must |
| FR-05 | Sistem memberikan rekomendasi pemilahan | Must |
| FR-06 | Pengguna dapat memasukkan berat aktual | Must |
| FR-07 | Sistem menghitung estimasi ekonomi | Must |
| FR-08 | Sistem menampilkan harga dan sumbernya | Must |
| FR-09 | Sistem menampilkan peta fasilitas | Must |
| FR-10 | Sistem menampilkan detail fasilitas | Must |
| FR-11 | Sistem memfilter fasilitas berdasarkan material | Must |
| FR-12 | Sistem mendapatkan lokasi pengguna | Must |
| FR-13 | Sistem mengurutkan fasilitas berdasarkan jarak | Must |
| FR-14 | Sistem menampilkan rute perjalanan | Should |
| FR-15 | Administrator mengelola fasilitas | Must |
| FR-16 | Administrator mengelola material diterima | Must |
| FR-17 | Administrator mengelola harga | Must |
| FR-18 | Administrator mengelola verifikasi data | Must |

---

# 11. KEBUTUHAN NONFUNGSIONAL

## 11.1 Performance

- API harus memiliki respons yang efisien.
- Query spasial harus menggunakan indeks yang sesuai.
- Gambar harus divalidasi sebelum diproses.
- Frontend tidak boleh mengunduh seluruh jaringan jalan tanpa kebutuhan.
- Data peta harus dimuat secara bertahap sesuai kebutuhan.
- Proses inferensi harus menampilkan loading state.

## 11.2 Security

- Validasi semua input backend.
- Batasi tipe dan ukuran file upload.
- Lindungi endpoint administrator.
- Simpan password menggunakan hashing yang aman.
- Gunakan environment variables untuk kredensial.
- Jangan mengirim kredensial database ke frontend.
- Terapkan validasi file untuk mencegah upload file berbahaya.
- Batasi akses file gambar.
- Terapkan rate limiting pada endpoint yang relevan.

## 11.3 Reliability

- Sistem harus menangani AI Service yang tidak tersedia.
- Sistem harus menangani database yang tidak dapat diakses.
- Sistem harus menampilkan pesan error yang jelas.
- Sistem tidak boleh mengembalikan harga atau fasilitas fiktif ketika data tidak ditemukan.
- Data asli harus tetap dapat dipulihkan.

## 11.4 Maintainability

- Struktur folder harus modular.
- Pisahkan business logic, controller, repository, dan service.
- Hindari duplikasi kode.
- Gunakan penamaan konsisten.
- Setiap modul harus dapat diuji secara terpisah.
- Dokumentasikan konfigurasi dan API.

---

# 12. STANDAR KUALITAS DAN KEBERSIHAN KODE

Bagian ini merupakan ketentuan wajib untuk AI Agent selama proses pengembangan.

## 12.1 Prinsip Clean Code

Gunakan prinsip berikut:

1. Single Responsibility Principle.
2. Separation of Concerns.
3. DRY (Don't Repeat Yourself).
4. KISS (Keep It Simple).
5. YAGNI (You Aren't Gonna Need It).
6. Explicit over Implicit.
7. Composition over unnecessary inheritance.

## 12.2 Aturan Struktur Kode

- Jangan membuat satu file yang menangani seluruh fitur.
- Jangan mencampurkan business logic dengan tampilan.
- Jangan menulis query SQL kompleks langsung di komponen Vue.
- Jangan menempatkan semua endpoint dalam satu file besar.
- Jangan membuat fungsi dengan terlalu banyak tanggung jawab.
- Jangan membuat komponen Vue yang terlalu besar.
- Jangan membuat utility yang hanya membungkus satu fungsi tanpa manfaat nyata.
- Jangan membuat abstraksi berlebihan.
- Jangan menyalin kode yang sama di banyak file.
- Jangan menggunakan nama variabel yang tidak jelas.
- Jangan meninggalkan kode yang tidak digunakan.
- Jangan meninggalkan console.log untuk debugging dalam kode produksi.
- Jangan menggunakan any secara sembarangan jika TypeScript digunakan.
- Jangan menggunakan komentar untuk menjelaskan kode yang sebenarnya dapat dibuat lebih jelas melalui penamaan.

## 12.3 Struktur Frontend yang Disarankan

Struktur berikut merupakan target modular dan harus disesuaikan dengan repository aktual.

```text
frontend/
├── src/
│   ├── assets/
│   ├── components/
│   │   ├── common/
│   │   ├── detection/
│   │   ├── facilities/
│   │   ├── gis/
│   │   └── estimation/
│   ├── pages/
│   ├── layouts/
│   ├── composables/
│   ├── services/
│   ├── stores/
│   ├── router/
│   ├── types/
│   ├── utils/
│   └── App.vue
├── public/
├── tests/
└── package.json
```

Ketentuan:
- Komponen untuk elemen UI yang dapat digunakan ulang.
- Pages hanya mengatur komposisi halaman.
- Services menangani komunikasi API.
- Composables menangani reusable reactive logic.
- Stores mengelola state global jika diperlukan.
- Utils berisi fungsi murni dan reusable.
- Types berisi tipe data jika menggunakan TypeScript.

## 12.4 Struktur Backend yang Disarankan

```text
backend/
├── src/
│   ├── config/
│   ├── controllers/
│   ├── services/
│   ├── repositories/
│   ├── routes/
│   ├── middlewares/
│   ├── validators/
│   ├── utils/
│   ├── database/
│   │   ├── migrations/
│   │   └── seeds/
│   ├── types/
│   └── app.js
├── tests/
├── .env.example
└── package.json
```

Ketentuan:
- Controller hanya mengatur request dan response.
- Service berisi business logic.
- Repository menangani akses database.
- Validator memvalidasi input.
- Middleware menangani autentikasi, otorisasi, dan error.
- Konfigurasi database dipisahkan dari kode aplikasi.

## 12.5 Struktur Python AI Service

```text
ai-service/
├── app/
│   ├── api/
│   ├── core/
│   ├── models/
│   ├── schemas/
│   ├── services/
│   ├── utils/
│   └── main.py
├── weights/
├── tests/
├── requirements.txt
└── .env.example
```

Ketentuan:
- Model hanya dimuat sekali saat service berjalan.
- Inferensi dipisahkan dari endpoint API.
- Validasi gambar dilakukan sebelum inferensi.
- Hasil deteksi memiliki format response yang konsisten.
- Jangan memuat ulang model pada setiap request.
- Jangan menyimpan gambar secara permanen tanpa kebutuhan dan kebijakan penyimpanan yang jelas.

## 12.6 Penamaan

Gunakan:
- camelCase untuk variabel dan fungsi JavaScript.
- PascalCase untuk komponen Vue dan class.
- snake_case untuk Python.
- UPPER_SNAKE_CASE untuk environment constants.
- Nama tabel database menggunakan snake_case.
- Nama endpoint konsisten dan menggunakan resource-based naming.

## 12.7 Error Handling

- Gunakan error handling terpusat.
- Jangan menelan error menggunakan catch kosong.
- Jangan mengirim stack trace ke pengguna.
- Log error pada server.
- Gunakan HTTP status code sesuai kondisi.
- Response API harus konsisten.
- Tampilkan pesan error yang mudah dipahami pengguna.

## 12.8 Komentar dan Dokumentasi

- Komentar digunakan untuk menjelaskan alasan atau logika yang tidak langsung terlihat.
- Hindari komentar yang hanya mengulang nama fungsi.
- Dokumentasikan fungsi kompleks.
- Dokumentasikan struktur database.
- Dokumentasikan endpoint.
- Dokumentasikan environment variables.
- Dokumentasikan proses instalasi dan menjalankan aplikasi.

---

# 13. ATURAN KHUSUS UNTUK AI AGENT DI VS CODE

AI Agent harus mengikuti aturan berikut:

1. Sebelum membuat kode, periksa seluruh struktur repository.
2. Identifikasi framework, dependency, konvensi, dan pola arsitektur yang sudah digunakan.
3. Jangan membuat ulang proyek jika repository sudah memiliki implementasi.
4. Jangan mengganti framework atau library tanpa persetujuan.
5. Jangan menghapus file atau fitur yang sudah berjalan tanpa alasan teknis yang jelas.
6. Jangan membuat file duplikat hanya karena tidak memahami implementasi yang sudah ada.
7. Jangan mengubah struktur database tanpa migration.
8. Jangan mengubah nama kolom sumber data tanpa dokumentasi mapping.
9. Jangan mengasumsikan nama kolom GIS sebelum membaca dataset.
10. Jangan membuat data dummy yang seolah-olah merupakan data asli.
11. Jika data tidak tersedia, tampilkan kondisi kosong.
12. Jika struktur dataset berbeda dari PRD, dokumentasikan perbedaannya dan sesuaikan implementasi.
13. Jangan melakukan perubahan besar pada banyak modul sekaligus tanpa membagi pekerjaan.
14. Setelah implementasi, jalankan lint, type check, test, dan build yang tersedia.
15. Perbaiki error yang ditemukan sebelum menyatakan pekerjaan selesai.
16. Jangan menyatakan fitur berhasil jika belum diuji.
17. Laporkan file yang dibuat, diubah, dan dihapus.
18. Jangan menyimpan secret atau password di source code.
19. Jangan menggunakan dependency baru jika fitur dapat diselesaikan menggunakan dependency yang sudah tersedia.
20. Jangan menambahkan fitur di luar PRD tanpa persetujuan.

## 13.1 Prosedur Sebelum Mengedit

Sebelum implementasi, AI Agent harus:

- Membaca struktur folder.
- Membaca package.json.
- Membaca konfigurasi environment.
- Membaca konfigurasi database.
- Membaca router dan struktur API.
- Memeriksa komponen yang sudah ada.
- Mengidentifikasi fitur yang sudah berjalan.
- Membuat ringkasan rencana perubahan.

## 13.2 Prosedur Setelah Mengedit

Setiap modul yang selesai harus melalui:

1. Pemeriksaan sintaks.
2. Lint.
3. Type check jika tersedia.
4. Unit test.
5. Integration test jika relevan.
6. Build.
7. Pemeriksaan manual alur fitur.

Jika terdapat error, perbaiki terlebih dahulu.

---

# 14. TESTING DAN EVALUASI

## 14.1 Pengujian Computer Vision

Metrik:
- Precision.
- Recall.
- F1-score.
- mAP50.
- mAP50-95.
- Confusion matrix.

Evaluasi dilakukan pada 15 kelas secara keseluruhan dan per kelas.

## 14.2 Pengujian Rekomendasi Pemilahan

- Pastikan setiap kelas memiliki rekomendasi yang benar.
- Pastikan kelas tanpa aturan tidak menghasilkan rekomendasi fiktif.
- Pastikan kelas dengan status khusus mendapat instruksi penanganan yang sesuai.

## 14.3 Pengujian Estimasi Ekonomi

- Berat nol.
- Berat negatif.
- Berat valid.
- Harga tersedia.
- Harga tidak tersedia.
- Satuan berbeda.
- Harga tidak terverifikasi.
- Material tidak memiliki mapping.

## 14.4 Pengujian GIS

- Koordinat fasilitas.
- Geometri valid.
- CRS benar.
- Marker tampil pada lokasi yang benar.
- Filter jenis fasilitas.
- Filter wilayah.
- Pencarian fasilitas.
- Pencarian fasilitas berdasarkan material.
- Pengurutan berdasarkan jarak.
- Penanganan lokasi pengguna yang ditolak browser.

## 14.5 Pengujian Backend

- Validasi input.
- Respons API.
- Database connection.
- Error handling.
- Authentication.
- Authorization.
- Integrasi AI Service.
- Query spasial.

## 14.6 Pengujian Frontend

- Responsif.
- Form validation.
- Loading state.
- Empty state.
- Error state.
- Navigasi.
- Integrasi API.
- Tampilan peta.

---

# 15. ACCEPTANCE CRITERIA

Sistem dianggap memenuhi kebutuhan minimum apabila:

1. Pengguna dapat mengunggah gambar.
2. Sistem dapat melakukan deteksi menggunakan model YOLO11s.
3. Hasil deteksi menampilkan kelas, bounding box, dan confidence.
4. Sistem dapat memberikan rekomendasi pemilahan untuk kelas yang memiliki aturan.
5. Pengguna dapat memasukkan berat aktual.
6. Sistem menghitung nilai ekonomi berdasarkan harga dan satuan yang valid.
7. Sistem tidak mengarang harga jika data tidak tersedia.
8. Seluruh fasilitas dalam master dapat ditampilkan sesuai kualitas data koordinatnya.
9. Sistem dapat menampilkan BSU, BSI, dan TPS3R.
10. Sistem dapat memfilter fasilitas berdasarkan material yang diterima dan status verifikasinya.
11. Sistem dapat memperoleh lokasi pengguna dengan izin browser.
12. Sistem dapat mengurutkan fasilitas berdasarkan jarak.
13. Sistem dapat menampilkan informasi fasilitas dan harga secara terpisah.
14. Administrator dapat mengelola data fasilitas, material, dan harga.
15. Seluruh fitur utama memiliki pengujian dasar.
16. Aplikasi dapat dijalankan tanpa error build yang belum terselesaikan.

---

# 16. TAHAPAN PENGEMBANGAN

## Fase 1: Audit dan Persiapan Data

- Audit GeoPackage.
- Audit CSV.
- Validasi CRS.
- Validasi koordinat.
- Validasi ID.
- Validasi relasi harga.
- Dokumentasi hasil audit.

Output: laporan audit dataset.

## Fase 2: Database

- Menyiapkan PostgreSQL.
- Mengaktifkan PostGIS.
- Membuat migration.
- Import fasilitas.
- Import jalan.
- Import batas administrasi.
- Import detail harga.
- Membuat relasi dan indeks.

Output: database GIS siap digunakan.

## Fase 3: Backend

- Setup API.
- Koneksi database.
- Modul fasilitas.
- Modul harga.
- Modul material.
- Modul GIS.
- Modul rekomendasi.

Output: REST API.

## Fase 4: AI Service

- Integrasi model YOLO11s.
- Endpoint deteksi.
- Validasi gambar.
- Format response.
- Pengujian inferensi.

Output: Python AI Service.

## Fase 5: Frontend

- Halaman utama.
- Halaman deteksi.
- Halaman hasil deteksi.
- Halaman estimasi.
- Halaman peta.
- Halaman rekomendasi.
- Dashboard administrator.

Output: aplikasi web terintegrasi.

## Fase 6: Testing dan Evaluasi

- Pengujian model.
- Pengujian API.
- Pengujian GIS.
- Pengujian ekonomi.
- Pengujian rekomendasi.
- Pengujian fungsional.
- Perbaikan bug.
- Dokumentasi.

Output: prototype aplikasi yang siap didemonstrasikan.

---

# 17. RISIKO DAN MITIGASI

| Risiko | Mitigasi |
|---|---|
| Koordinat fasilitas tidak lengkap | Tetap simpan fasilitas dan tandai koordinat tidak tersedia |
| Harga tidak tersedia | Tampilkan harga belum tersedia |
| Harga berbeda antar fasilitas | Pertahankan sumber dan identitas fasilitas |
| Data material tidak terverifikasi | Gunakan status verifikasi |
| Deteksi salah | Confidence threshold dan evaluasi model |
| Material mirip secara visual | Gunakan batasan klasifikasi dan konfirmasi pengguna |
| Fasilitas tidak menerima material | Jangan rekomendasikan sebagai fasilitas terkonfirmasi |
| Jaringan jalan tidak terhubung | Validasi topologi sebelum routing |
| AI Service gagal | Error handling dan retry yang terkendali |
| Data GIS terlalu besar | Query berdasarkan area dan kebutuhan tampilan |

---

# 18. BATASAN DAN ASUMSI

1. Sistem berfokus pada Jakarta Barat.
2. Sistem menggunakan 15 kelas YOLO11s.
3. Input model berupa gambar, bukan video real-time.
4. Berat sampah berasal dari input pengguna.
5. Harga merupakan referensi, bukan jaminan harga transaksi.
6. Data fasilitas dapat memiliki atribut yang belum lengkap.
7. Data penerimaan material harus diverifikasi.
8. Lokasi pengguna diperoleh melalui izin browser.
9. Jarak geometris dan jarak rute merupakan dua jenis informasi berbeda.
10. Sistem tidak melakukan transaksi jual beli atau pemesanan fasilitas.

---

# 19. DEFINITION OF DONE

Sebuah fitur dinyatakan selesai apabila:

- Implementasi sesuai kebutuhan PRD.
- Tidak ada duplikasi kode yang tidak diperlukan.
- Tidak ada error lint yang belum diselesaikan.
- Tidak ada error type check yang belum diselesaikan jika menggunakan TypeScript.
- Test yang relevan berhasil.
- Build berhasil.
- Error handling tersedia.
- Loading, empty, dan error state ditangani.
- Tidak ada secret dalam source code.
- Dokumentasi diperbarui.
- Perubahan tidak merusak fitur yang sudah ada.

**PRD ini menjadi acuan utama pengembangan. Setiap perubahan ruang lingkup harus didokumentasikan sebelum implementasi.**