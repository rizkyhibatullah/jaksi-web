# BAB 3 METODOLOGI PENELITIAN

> **Catatan penyusunan:** Dokumen ini disusun untuk keperluan Seminar Proposal (Sempro) dan dibatasi pada modul pemilahan sampah serta modul GIS pendukung rekomendasi fasilitas. Angka, konfigurasi, dan hasil evaluasi diambil dari artefak pelatihan pada proyek `yolo-train-15cls` serta implementasi layanan AI dan GIS pada repositori ini. Penomoran gambar, tabel, dan sitasi dapat disesuaikan dengan pedoman penulisan kampus.

## 3.1 Jenis dan Pendekatan Penelitian

Penelitian ini merupakan penelitian terapan (*applied research*) dengan pendekatan kuantitatif. Pendekatan kuantitatif digunakan karena kualitas model deteksi objek diukur melalui metrik numerik yang dapat dibandingkan, yaitu *precision*, *recall*, *mean Average Precision* (mAP), dan matriks konfusi. Selain itu, penelitian ini juga menghasilkan artefak perangkat lunak, sehingga proses pengembangan sistem dievaluasi melalui pengujian fungsional dan pengujian integrasi.

Metode utama yang digunakan adalah *Research and Development* (R&D) dengan siklus pengembangan iteratif-incremental. Siklus tersebut terdiri atas analisis kebutuhan, perancangan, implementasi, pengujian, dan evaluasi. Setiap iterasi menghasilkan prototipe yang diuji, kemudian diperbaiki berdasarkan hasil evaluasi. Pendekatan ini sesuai dengan karakteristik penelitian yang menggabungkan eksperimen model pembelajaran mesin dengan pengembangan layanan perangkat lunak.

Secara lebih spesifik, penelitian ini memiliki dua jalur utama yang saling terkait, dengan modul GIS sebagai pendukung:

1. **Jalur eksperimen model:** pengumpulan dan praproses data, perancangan model, pelatihan, serta evaluasi model YOLO11s untuk 15 kelas sampah.
2. **Jalur pengembangan sistem:** implementasi layanan inferensi, integrasi dengan backend dan frontend, serta pengujian alur deteksi hingga penyajian rekomendasi pemilahan.
3. **Modul pendukung GIS:** pengelolaan data spasial fasilitas dan batas wilayah, rekomendasi fasilitas berdasarkan kelas sampah dan jarak, serta penyajian peta. Modul ini tidak melakukan routing jalan.

Cakupan bab ini dibatasi pada pipeline deteksi, rekomendasi pemilahan, dan modul GIS pendukung rekomendasi fasilitas. Modul bank sampah digital, estimasi nilai ekonomi, serta modul kebakaran dan banjir tidak dibahas secara rinci karena berada di luar fokus penelitian ini. Deteksi yang dihasilkan dapat digunakan oleh modul lain, tetapi pembahasan pada bab ini berhenti pada penyajian kelas sampah, tingkat keyakinan model, status tinjauan, instruksi pemilahan, dan rekomendasi fasilitas berbasis jarak garis lurus.

**Tabel 3.1** Peta metode penelitian per subbab.

| Subbab | Metode utama | Keluaran |
|---|---|---|
| 3.2 | Perumusan alur penelitian | Diagram alur dan tahapan penelitian |
| 3.3 | Studi dokumentasi dan pengumpulan dataset | Dataset 15 kelas dan pembagian data |
| 3.4 | Analisis data eksploratif (EDA) dengan statistik deskriptif dan visualisasi | Temuan kualitas dan karakteristik data |
| 3.5 | Pembersihan data, konversi COCO ke YOLO, *stratified group split*, dan verifikasi | Dataset siap latih |
| 3.6 | Perancangan model *one-stage* YOLO11s dan *transfer learning* | Arsitektur dan strategi model |
| 3.7 | Pelatihan *supervised* dengan AdamW, *early stopping*, dan AMP | Bobot model `best.pt` |
| 3.8 | Evaluasi *hold-out* dengan *precision*, *recall*, mAP, dan matriks konfusi | Metrik kuantitatif per kelas |
| 3.9 | Use case, arsitektur berorientasi layanan, REST API, dan validasi input | Use case dan layanan deteksi terintegrasi |
| 3.10 | PostGIS, *spatial join*, `ST_DWithin`/`ST_Distance`, GeoJSON, dan Leaflet | Peta fasilitas dan rekomendasi berbasis jarak |
| 3.11 | *Unit testing*, *integration testing*, dan *black-box/E2E testing* | Bukti pengujian fungsional |
| 3.12 | Analisis keterbatasan dan ancaman validitas | Batasan penelitian |

## 3.2 Alur Penelitian

Alur penelitian dirancang agar proses eksperimen model dan pengembangan sistem berjalan secara terukur. Dataset terlebih dahulu dianalisis sebelum diproses, karena kualitas pembagian data sangat memengaruhi validitas hasil evaluasi. Setelah dataset dinyatakan layak, model dilatih, dievaluasi, lalu diimplementasikan sebagai layanan inferensi. Jika hasil evaluasi belum memadai, proses kembali ke tahap penyesuaian hyperparameter atau augmentasi. Siklus ini ditunjukkan pada Gambar 3.1.

**Gambar 3.1** Alur penelitian pemilahan sampah berbasis YOLO11s.

```mermaid
flowchart TD
    A["Studi literatur<br/>dan identifikasi masalah"] --> B["Pengumpulan dataset<br/>15 kelas sampah"]
    B --> C["Analisis data eksploratif<br/>(EDA)"]
    C --> D["Praproses dan re-split<br/>dataset"]
    D --> E["Perancangan model<br/>YOLO11s"]
    E --> F["Pelatihan model<br/>(transfer learning)"]
    F --> G["Evaluasi model<br/>validasi dan test"]
    G --> H{"Metrik evaluasi<br/>memadai?"}
    H -- "Belum" --> I["Penyesuaian hyperparameter<br/>atau augmentasi"]
    I --> F
    H -- "Ya" --> J["Implementasi layanan AI<br/>(FastAPI)"]
    J --> K["Integrasi backend<br/>dan frontend"]
    K --> L["Pengujian sistem<br/>(unit, integrasi, E2E)"]
    L --> M["Analisis hasil<br/>dan kesimpulan"]
```

Tahapan pada Gambar 3.1 dijelaskan sebagai berikut.

1. **Studi literatur dan identifikasi masalah.** Mengkaji kebutuhan pemilahan sampah, karakteristik deteksi objek, serta pendekatan YOLO yang sesuai untuk layanan berbasis web.
2. **Pengumpulan dataset.** Menggunakan dataset 15 kelas sampah dalam format COCO hasil ekspor Roboflow.
3. **Analisis data eksploratif.** Memeriksa distribusi kelas, ukuran *bounding box*, ukuran gambar, duplikasi sumber, dan potensi kebocoran data antar-split.
4. **Praproses dan re-split.** Mengubah anotasi COCO menjadi format YOLO, mengelompokkan gambar berdasarkan sumber, lalu membagi ulang data agar tidak ada sumber yang muncul di lebih dari satu split.
5. **Perancangan model.** Menetapkan YOLO11s sebagai model *one-stage* dengan bobot awal COCO, lalu menyesuaikan *head* untuk 15 kelas sampah.
6. **Pelatihan model.** Melatih model dengan *transfer learning*, optimizer AdamW, *early stopping*, dan *automatic mixed precision* (AMP).
7. **Evaluasi model.** Mengukur *precision*, *recall*, mAP50, mAP50-95, serta AP per kelas pada data validasi dan test.
8. **Implementasi layanan AI.** Membungkus model dalam layanan FastAPI yang memuat bobot satu kali saat startup.
9. **Integrasi backend dan frontend.** Menghubungkan layanan AI dengan backend Express dan antarmuka Vue untuk unggah gambar, validasi, penyimpanan hasil, dan penyajian rekomendasi.
10. **Pengujian sistem.** Melakukan pengujian unit, integrasi, dan *end-to-end* pada alur deteksi hingga rekomendasi pemilahan.
11. **Analisis hasil dan kesimpulan.** Menafsirkan metrik, mengidentifikasi keterbatasan, dan merumuskan rekomendasi perbaikan.

Modul GIS mengikuti jalur integrasi yang sama dengan layanan deteksi. Perbedaannya, modul ini menggunakan data spasial fasilitas, batas administrasi, dan jaringan jalan, lalu menyajikan hasilnya melalui peta dan rekomendasi fasilitas. Rincian metodologinya dijelaskan pada Subbab 3.10.

## 3.3 Data Penelitian

### 3.3.1 Sumber dan Karakteristik Data

Data yang digunakan adalah dataset citra sampah 15 kelas dalam format COCO hasil ekspor Roboflow. Dataset tersebut terdiri atas 11.995 gambar berukuran 640 × 640 piksel dengan total 25.978 anotasi. Anotasi yang digunakan adalah anotasi yang telah tersedia pada dataset sumber; penelitian ini tidak melakukan anotasi ulang. Nama kelas teknis dipertahankan agar konsisten dengan keluaran model dan basis data, sedangkan nama tampilan dalam bahasa Indonesia digunakan pada antarmuka.

Desain 15 kelas merupakan revisi dari eksperimen sebelumnya yang menggunakan 17 kelas. Kelas `multilayer_sachet` dan `plastic_film` dihapus karena nilai daur ulangnya rendah dan performa deteksinya tidak memadai; material tersebut diarahkan ke kategori residu. Penghapusan ini bertujuan agar model lebih fokus pada kelas yang relevan untuk pemilahan.

**Tabel 3.2** Kelas sampah, kategori, jumlah anotasi, dan inti rekomendasi pemilahan.

| No | Kode kelas | Nama tampilan | Kategori | Anotasi | Inti rekomendasi pemilahan |
|---:|---|---|---|---:|---|
| 1 | `cardboard_box` | Kardus | Daur ulang | 437 | Lepaskan lakban dan klip, lipat, simpan kering. |
| 2 | `e_waste_hazard` | Limbah Elektronik/B3 | Limbah elektronik/B3 khusus | 1.010 | Jangan campur sampah rumah tangga; salurkan ke fasilitas khusus. |
| 3 | `glass_container` | Wadah Kaca | Daur ulang | 813 | Lepaskan label/tutup; bungkus pecahan; simpan aman. |
| 4 | `hdpe_rigid` | HDPE Kaku | Daur ulang | 4.329 | Cek kode daur ulang 2; cuci, keringkan, pisahkan dari plastik tipis. |
| 5 | `ldpe_containers` | LDPE | Daur ulang | 1.202 | Bersihkan, lipat, dan konfirmasi penerimaan fasilitas. |
| 6 | `metal_scrap` | Logam | Daur ulang | 1.745 | Lepaskan label; pisahkan jenis logam bila memungkinkan. |
| 7 | `organic_animal` | Organik Hewani | Organik | 1.208 | Tangani higienis; pisahkan dari material daur ulang. |
| 8 | `organic_food` | Sisa Makanan | Organik | 2.148 | Salurkan ke komposting atau maggot dalam waktu kurang dari 24 jam. |
| 9 | `paper_contaminated` | Kertas Tercemar | Residu/penanganan khusus | 485 | Pisahkan dari kertas kering; tidak didaur ulang menjadi kertas baru. |
| 10 | `paper_high_grade` | Kertas High Grade | Daur ulang | 434 | Luruskan lipatan, lepas klip, dan jaga tetap kering. |
| 11 | `pet_bottle` | Botol PET | Daur ulang | 1.647 | Kosongkan, bilas, dan pisahkan tutup atau label. |
| 12 | `pp_rigid` | PP Kaku | Daur ulang | 969 | Cuci bersih, keringkan, dan pisahkan dari plastik lain. |
| 13 | `ps_eps` | PS/EPS | Daur ulang bersyarat | 1.111 | Bersihkan dan konfirmasi penerimaan sebelum dikirim. |
| 14 | `pvc_material` | PVC | Daur ulang bersyarat | 1.715 | Pisahkan tegas dari PET dan plastik lain. |
| 15 | `sanitary_residual` | Sanitasi/Residu | Residu | 781 | Bungkus dengan aman dan pisahkan dari sampah daur ulang. |

Jumlah anotasi pada Tabel 3.2 adalah jumlah setelah pembagian ulang dataset (Subbab 3.3.2). Total anotasi seluruh kelas adalah 20.034. Sebaran ini menunjukkan ketidakseimbangan kelas yang cukup besar: kelas `hdpe_rigid` memiliki 4.329 anotasi, sedangkan `paper_high_grade` hanya 434 anotasi.

### 3.3.2 Pembagian Data dan Pencegahan Kebocoran

Ekspor awal Roboflow telah memiliki split `train`, `valid`, dan `test`, tetapi hasil EDA menunjukkan adanya kebocoran data. Beberapa gambar merupakan versi augmentasi dari sumber yang sama, dan sumber yang sama dapat muncul di lebih dari satu split. Irisan sumber yang ditemukan adalah `train ∩ valid = 959`, `train ∩ test = 662`, dan `valid ∩ test = 496`. Jika kondisi ini dibiarkan, model dapat melihat versi augmentasi dari gambar yang sama pada data latih dan data uji, sehingga metrik evaluasi menjadi terlalu optimistis.

Untuk mengatasi masalah tersebut, dilakukan *re-split by source* dengan langkah berikut:

1. **Ekstraksi *source key*.** Nama berkas diproses untuk memperoleh identitas sumber, misalnya dengan menghapus pola akhiran augmentasi Roboflow.
2. **Pengelompokan sumber.** Semua gambar yang berasal dari sumber yang sama dimasukkan ke dalam satu grup.
3. **Stratified group split.** Setiap grup diberi label kelas mayoritas, lalu dibagi secara stratifikasi dengan rasio 70% *train*, 20% *valid*, dan 10% *test* menggunakan *seed* 42.
4. **Pengaturan versi per split.** Pada *train*, seluruh versi augmentasi dari sumber yang masuk *train* dipertahankan. Pada *valid* dan *test*, hanya satu versi per sumber yang diambil, yaitu versi dengan jumlah anotasi terbanyak.
5. **Verifikasi.** Dipastikan tidak ada *source key* yang muncul di lebih dari satu split.

**Tabel 3.3** Perbandingan pembagian data sebelum dan setelah *re-split*.

| Split | Ekspor awal (gambar/anotasi) | Setelah *re-split* (gambar/anotasi) | Keterangan |
|---|---:|---:|---|
| Train | 8.396 / 18.282 | 8.446 / 17.664 | Seluruh versi augmentasi sumber *train* dipertahankan |
| Valid | 2.399 / 5.102 | 833 / 1.516 | Satu versi per sumber |
| Test | 1.200 / 2.594 | 418 / 854 | Satu versi per sumber |
| **Total** | **11.995 / 25.978** | **9.697 / 20.034** | Tidak ada sumber yang melintasi split |

Penurunan jumlah gambar pada *valid* dan *test* bukan berarti data hilang, melainkan konsekuensi dari penghapusan duplikasi versi augmentasi pada data evaluasi. Dengan cara ini, evaluasi mengukur kemampuan model pada sumber yang benar-benar belum pernah dilihat, bukan pada variasi augmentasi dari gambar yang sudah ada di *train*.

### 3.3.3 Lingkungan dan Perangkat Penelitian

Penelitian dilakukan menggunakan lingkungan Python untuk pelatihan dan layanan AI, serta lingkungan Node.js dan Vue untuk backend dan frontend. Perangkat lunak utama yang digunakan ditunjukkan pada Tabel 3.4.

**Tabel 3.4** Lingkungan dan perangkat penelitian.

| Komponen | Keterangan |
|---|---|
| Dataset | Format COCO, 15 kelas, citra 640 × 640 piksel |
| Bahasa dan model | Python 3.12, Ultralytics 8.4.191, YOLO11s |
| Perangkat pelatihan | GPU (device 0), batch 8, imgsz 640, AMP |
| Layanan AI | FastAPI 0.116.1, Uvicorn 0.35.0, Pillow 10.4.0, NumPy 2.1.2 |
| Backend | Node.js 22, Express 5, PostgreSQL |
| Frontend | Vue 3, Pinia, Vue Router, Vite, Tailwind |
| Pengujian | pytest 9.1.0, Playwright, Microsoft Edge |

Konfigurasi pelatihan disimpan terpusat pada `config/train_config.yaml`, sedangkan konfigurasi aktual setiap *run* tercatat pada `args.yaml` di direktori keluaran model. Pemisahan ini memudahkan reproduksi eksperimen dan penelusuran perubahan hyperparameter.

## 3.4 Analisis Data Eksploratif (EDA)

Analisis data eksploratif dilakukan untuk memahami karakteristik dataset sebelum pelatihan. Metode yang digunakan adalah statistik deskriptif dan visualisasi, meliputi ringkasan split, distribusi kelas, statistik *bounding box*, *heatmap* lokasi objek, analisis duplikasi sumber, dan contoh anotasi per kelas. Alur EDA ditunjukkan pada Gambar 3.2.

**Gambar 3.2** Alur analisis data eksploratif.

```mermaid
flowchart LR
    A["Muat anotasi COCO<br/>train, valid, test"] --> B["Ringkasan split<br/>dan jumlah sumber"]
    B --> C["Distribusi kelas<br/>per split"]
    C --> D["Statistik bounding box<br/>dan ukuran citra"]
    D --> E["Heatmap lokasi objek"]
    E --> F["Analisis duplikasi<br/>dan irisan sumber"]
    F --> G["Contoh anotasi<br/>per kelas"]
    G --> H["Temuan dan implikasi<br/>untuk praproses"]
```

Temuan utama EDA dirangkum pada Tabel 3.5.

**Tabel 3.5** Temuan EDA dan implikasinya.

| Aspek | Temuan | Implikasi |
|---|---|---|
| Ringkasan split | 8.396 gambar *train*, 2.399 *valid*, 1.200 *test*; total 25.978 anotasi | Perlu pembagian ulang yang bebas kebocoran |
| Distribusi kelas | 15 kelas; rasio kelas terbesar terhadap terkecil 13,1× | Evaluasi harus per kelas; augmentasi perlu dimanfaatkan |
| Ukuran *bounding box* | Area relatif p50 = 0,0858; p95 = 0,8291; 0,48% *bbox* sangat kecil; 0 *out-of-bounds* | Objek bervariasi dari kecil hingga besar; augmentasi skala relevan |
| Ukuran citra | Seluruh citra *train* berukuran 640 × 640 | Tidak diperlukan penyeragaman ukuran yang kompleks |
| Duplikasi sumber | 4.168 sumber unik untuk 11.995 gambar; sekitar 2,9 versi augmentasi per sumber; 6.361 dari 8.396 gambar *train* berada dalam grup duplikat | Duplikasi versi augmentasi harus dikendalikan |
| Kebocoran lintas split | `train ∩ valid = 959`, `train ∩ test = 662`, `valid ∩ test = 496` | *Re-split by source* wajib dilakukan |
| Kualitas anotasi | Tidak ada *bbox* di luar batas citra; kategori superclass `Pilah-Sampah` tidak memiliki anotasi objek | Kategori superclass diabaikan saat konversi |

Temuan EDA menjadi dasar tiga keputusan metodologis. Pertama, dataset dibagi ulang berdasarkan sumber untuk menghilangkan kebocoran. Kedua, augmentasi geometri dan fotometri digunakan selama pelatihan untuk meningkatkan variasi data tanpa menambah duplikasi pada data evaluasi. Ketiga, evaluasi dilaporkan tidak hanya sebagai rata-rata seluruh kelas, tetapi juga per kelas, agar performa kelas minoritas tidak tertutup oleh kelas mayoritas.

## 3.5 Praproses Data

Praproses data bertujuan mengubah anotasi COCO menjadi format YOLO yang siap dilatih, sekaligus memastikan integritas pembagian data. Metode yang digunakan meliputi pembersihan data, konversi format, normalisasi koordinat, *stratified group split*, dan verifikasi otomatis. Alur praproses ditunjukkan pada Gambar 3.3.

**Gambar 3.3** Pipeline praproses dan pembentukan dataset YOLO.

```mermaid
flowchart LR
    A["Ekspor Roboflow<br/>format COCO"] --> B["Baca anotasi<br/>train, valid, test"]
    B --> C["Buang kategori<br/>superclass id 0"]
    C --> D["Ekstraksi source key<br/>dari nama berkas"]
    D --> E["Kelompokkan gambar<br/>berdasarkan sumber"]
    E --> F["Stratified group split<br/>70/20/10, seed 42"]
    F --> G["Konversi bbox COCO<br/>ke format YOLO"]
    G --> H["Normalisasi koordinat<br/>dan remap kelas 0-14"]
    H --> I["Tulis images/ dan labels/"]
    I --> J["Verifikasi integritas<br/>dan data.yaml"]
    J --> K["Dataset siap latih<br/>15 kelas"]
```

Langkah praproses secara rinci adalah sebagai berikut.

1. **Membaca anotasi COCO.** Setiap split memiliki berkas `_annotations.coco.json` yang memuat daftar gambar, anotasi, dan kategori.
2. **Menghapus kategori superclass.** Kategori dengan `id = 0` (`Pilah-Sampah`) bukan objek yang dideteksi, sehingga seluruh anotasi dengan kategori tersebut diabaikan.
3. **Mengubah format *bounding box*.** COCO menyimpan *bbox* dalam format `[x, y, w, h]` dengan titik asal di kiri atas. YOLO memerlukan format `[class_id, x_center, y_center, w, h]` yang dinormalisasi terhadap lebar dan tinggi citra.
4. **Normalisasi koordinat.** Konversi dilakukan dengan rumus berikut:
   - `x_center = (x + w / 2) / W`
   - `y_center = (y + h / 2) / H`
   - `w_norm = w / W`
   - `h_norm = h / H`
   - `class_id = category_id - 1`
5. **Remap kelas.** Kategori COCO memiliki `id` 1–15, sedangkan YOLO menggunakan indeks 0–14. Remap dilakukan agar urutan kelas sesuai dengan `data.yaml`.
6. **Pengelompokan sumber.** Gambar dikelompokkan berdasarkan *source key* untuk mengidentifikasi versi augmentasi dari sumber yang sama.
7. **Pembagian data.** Dilakukan *stratified group split* 70/20/10 dengan *seed* 42, seperti dijelaskan pada Subbab 3.3.2.
8. **Penulisan berkas.** Gambar disalin ke `images/train`, `images/valid`, dan `images/test`; label ditulis ke direktori `labels/` dengan nama berkas yang sama. Nama berkas dibuat unik untuk menghindari tabrakan.
9. **Verifikasi.** Dilakukan pemeriksaan otomatis terhadap kebocoran sumber, kelengkapan label, validitas *class id*, dan keberadaan anotasi untuk seluruh kelas.
10. **Pembuatan `data.yaml`.** Berkas ini memuat `path`, lokasi *train/val/test*, `nc = 15`, dan daftar nama kelas.

**Tabel 3.6** Hasil verifikasi dataset.

| Pemeriksaan | Kriteria | Hasil |
|---|---|---|
| Kebocoran sumber | Tidak ada *source key* yang muncul di lebih dari satu split | Lulus |
| Kelengkapan label | Setiap gambar memiliki berkas label | Lulus |
| Validitas *class id* | `0 ≤ class_id < 15` | Lulus |
| Kelengkapan kelas | Seluruh 15 kelas memiliki anotasi | Lulus |
| *Bounding box* | Tidak ada *bbox* di luar batas citra | Lulus |
| Masalah lain | Tidak ada masalah yang tercatat | Lulus |

Hasil verifikasi menunjukkan tidak ada masalah pada dataset hasil praproses. Dataset akhir terdiri atas 8.446 gambar *train*, 833 gambar *valid*, dan 418 gambar *test*, dengan total 20.034 anotasi. Dataset inilah yang digunakan pada seluruh eksperimen pelatihan dan evaluasi.

## 3.6 Perancangan Model Deteksi

Model yang digunakan adalah YOLO11s, yaitu model deteksi objek *one-stage* yang memprediksi *bounding box* dan kelas objek secara langsung dalam satu kali *forward pass*. YOLO11s dipilih karena merupakan varian *small* yang relatif ringan dibandingkan varian *medium*, *large*, dan *extra large*, tetapi tetap mampu menangkap objek dengan ukuran dan skala yang bervariasi. Karakteristik *one-stage* juga sesuai untuk layanan inferensi berbasis web yang membutuhkan waktu respons yang wajar.

Arsitektur YOLO11s terdiri atas tiga bagian utama, yaitu *backbone*, *neck*, dan *head*. *Backbone* mengekstraksi fitur citra melalui blok konvolusi, C3k2, SPPF, dan C2PSA. *Neck* menggunakan struktur PAN-FPN untuk menggabungkan fitur semantik tingkat tinggi dengan fitur spasial tingkat rendah. *Head* bersifat *decoupled* dan *anchor-free*, dengan cabang terpisah untuk prediksi *bounding box* dan klasifikasi kelas. Skema arsitektur ditunjukkan pada Gambar 3.4.

**Gambar 3.4** Arsitektur ringkas YOLO11s untuk deteksi 15 kelas sampah.

```mermaid
flowchart LR
    A["Input citra<br/>640 x 640 x 3"] --> B["Backbone<br/>Conv + C3k2 + SPPF + C2PSA"]
    B --> C["Neck<br/>PAN-FPN + C3k2"]
    C --> D["Detection Head<br/>decoupled, anchor-free"]
    D --> E["Prediksi bounding box<br/>dan kelas"]
    E --> F["Non-Maximum Suppression<br/>IoU 0,45"]
    F --> G["Hasil deteksi<br/>15 kelas sampah"]
```

Pelatihan menggunakan *transfer learning*. Bobot awal berasal dari model YOLO11s yang telah dilatih pada dataset COCO, kemudian *head* deteksi disesuaikan untuk 15 kelas sampah. Strategi ini dipilih karena dataset penelitian lebih kecil daripada COCO, sehingga fitur umum dari COCO dapat mempercepat konvergensi dan mengurangi risiko *overfitting* dibandingkan pelatihan dari nol.

Fungsi kerugian yang dioptimalkan mencakup tiga komponen, yaitu *box loss* untuk akurasi lokasi *bounding box*, *classification loss* untuk ketepatan kelas, dan *distribution focal loss* (DFL) untuk distribusi batas objek. Pada tahap inferensi, *Non-Maximum Suppression* (NMS) digunakan untuk menghilangkan deteksi ganda pada objek yang sama.

## 3.7 Pelatihan Model

Pelatihan dilakukan dengan metode *supervised learning* menggunakan data *train* dan dipantau melalui data *valid*. Optimizer yang digunakan adalah AdamW dengan *learning rate* awal 0,001 dan faktor penurunan 0,01. Pelatihan menerapkan *early stopping* dengan *patience* 20 epoch, *automatic mixed precision* (AMP), dan *seed* 42 yang deterministik agar hasil dapat direproduksi. Hyperparameter pelatihan ditunjukkan pada Tabel 3.7.

**Tabel 3.7** Hyperparameter pelatihan.

| Parameter | Nilai |
|---|---|
| Model awal | `yolo11s.pt` (pretrained COCO) |
| Checkpoint lanjutan | `pilah_ds2_s/weights/last.pt` |
| Epoch maksimum | 100 |
| *Patience* | 20 |
| Batch | 8 |
| Ukuran citra | 640 × 640 |
| Optimizer | AdamW |
| *Learning rate* awal | 0,001 |
| Faktor *learning rate* akhir | 0,01 |
| Momentum | 0,9 |
| *Weight decay* | 0,0005 |
| *Warmup* | 3 epoch |
| *Close mosaic* | 10 epoch terakhir |
| AMP | Aktif |
| *Workers* | 4 |
| *Cache* | Nonaktif |
| *Seed* | 42 |
| Deterministik | Aktif |
| Perangkat | GPU (device 0) |
| Augmentasi | HSV (`h=0,015`, `s=0,7`, `v=0,4`), *translate* 0,1, *scale* 0,5, *fliplr* 0,5, *mosaic* 1,0 |
| Augmentasi nonaktif | *Mixup* 0, *cutmix* 0, *copy-paste* 0, rotasi 0, *shear* 0, *perspective* 0, *flipud* 0 |

Alur pelatihan ditunjukkan pada Gambar 3.5. Setiap epoch terdiri atas *forward pass*, perhitungan *loss*, *backpropagation*, pembaruan bobot, dan validasi. Jika metrik validasi tidak membaik selama 20 epoch, pelatihan dihentikan dan bobot terbaik disimpan sebagai `best.pt`.

**Gambar 3.5** Alur pelatihan dengan *early stopping*.

```mermaid
flowchart TD
    A["Muat bobot pretrained<br/>yolo11s.pt"] --> B["Forward pass<br/>batch 8, imgsz 640"]
    B --> C["Hitung loss<br/>box + classification + DFL"]
    C --> D["Backpropagation<br/>AdamW"]
    D --> E["Perbarui bobot"]
    E --> F["Validasi per epoch"]
    F --> G{"mAP50-95<br/>membaik?"}
    G -- "Ya" --> H["Simpan best.pt<br/>reset patience"]
    G -- "Tidak" --> I["Tambah patience"]
    I --> J{"Patience<br/>mencapai 20?"}
    J -- "Belum" --> B
    J -- "Ya" --> K["Early stopping"]
    H --> L{"Epoch<br/>mencapai 100?"}
    L -- "Belum" --> B
    L -- "Ya" --> K
```

Hasil pelatihan menunjukkan bahwa epoch terbaik tercapai pada epoch ke-54. Pelatihan berhenti pada epoch ke-74 karena *early stopping*, yaitu 20 epoch setelah epoch terbaik. Waktu pelatihan yang tercatat adalah sekitar 9,6 jam pada sesi lanjutan, dengan total sekitar 10,7 jam bila digabungkan dengan sesi awal. Bobot terbaik disimpan sebagai `outputs/models/pilah_ds2_s-2/weights/best.pt` dan digunakan pada tahap evaluasi serta layanan AI.

Augmentasi *mosaic* dinonaktifkan pada 10 epoch terakhir melalui `close_mosaic`. Tujuannya agar model beradaptasi dengan citra tunggal yang lebih realistis pada akhir pelatihan. AMP digunakan untuk mempercepat pelatihan dan mengurangi penggunaan memori tanpa mengubah arsitektur model secara berarti. *Seed* 42 dan mode deterministik diterapkan agar pembagian data dan inisialisasi bobot dapat direproduksi.

## 3.8 Evaluasi Model

Evaluasi dilakukan dengan metode *hold-out* pada data *valid* dan *test* yang tidak digunakan selama pelatihan. Model yang dievaluasi adalah `best.pt` hasil pelatihan. Metrik yang digunakan adalah *precision*, *recall*, mAP50, mAP50-95, dan AP per kelas. *Precision* mengukur proporsi deteksi yang benar di antara seluruh deteksi yang dihasilkan, sedangkan *recall* mengukur proporsi objek yang berhasil ditemukan di antara seluruh objek yang seharusnya terdeteksi.

Rumus dasar yang digunakan adalah:

- `Precision = TP / (TP + FP)`
- `Recall = TP / (TP + FN)`
- `AP = luas di bawah kurva precision-recall`
- `mAP50 = rata-rata AP pada IoU 0,5`
- `mAP50-95 = rata-rata AP pada IoU 0,5 hingga 0,95 dengan langkah 0,05`

Evaluasi dijalankan pada ukuran citra 640 × 640 dengan batch 16 tanpa *test-time augmentation* (TTA). Hasil evaluasi keseluruhan ditunjukkan pada Tabel 3.8, sedangkan hasil per kelas ditunjukkan pada Tabel 3.9.

**Tabel 3.8** Metrik evaluasi keseluruhan.

| Split | Precision | Recall | mAP50 | mAP50-95 |
|---|---:|---:|---:|---:|
| Validasi | 0,7323 | 0,5257 | 0,5828 | 0,4386 |
| Test | 0,7262 | 0,5600 | 0,6258 | 0,4667 |

**Tabel 3.9** AP50 dan AP50-95 per kelas.

| Kelas | AP50 valid | AP50-95 valid | AP50 test | AP50-95 test |
|---|---:|---:|---:|---:|
| `cardboard_box` | 0,627 | 0,494 | 0,732 | 0,549 |
| `e_waste_hazard` | 0,716 | 0,484 | 0,751 | 0,490 |
| `glass_container` | 0,603 | 0,429 | 0,977 | 0,715 |
| `hdpe_rigid` | 0,442 | 0,316 | 0,436 | 0,234 |
| `ldpe_containers` | 0,603 | 0,335 | 0,519 | 0,391 |
| `metal_scrap` | 0,649 | 0,482 | 0,598 | 0,458 |
| `organic_animal` | 0,467 | 0,314 | 0,602 | 0,356 |
| `organic_food` | 0,708 | 0,473 | 0,776 | 0,520 |
| `paper_contaminated` | 0,994 | 0,901 | 0,991 | 0,911 |
| `paper_high_grade` | 0,915 | 0,884 | 0,972 | 0,949 |
| `pet_bottle` | 0,476 | 0,319 | 0,224 | 0,126 |
| `pp_rigid` | 0,185 | 0,126 | 0,201 | 0,165 |
| `ps_eps` | 0,340 | 0,307 | 0,455 | 0,397 |
| `pvc_material` | 0,104 | 0,039 | 0,270 | 0,109 |
| `sanitary_residual` | 0,914 | 0,677 | 0,883 | 0,630 |

Alur evaluasi ditunjukkan pada Gambar 3.6. Selain metrik agregat, evaluasi menghasilkan matriks konfusi, kurva *precision-recall*, dan visualisasi prediksi pada *batch* validasi. Artefak tersebut digunakan untuk menelusuri kelas yang sering tertukar dan objek yang gagal terdeteksi.

**Gambar 3.6** Alur evaluasi model.

```mermaid
flowchart LR
    A["best.pt"] --> B["Evaluasi data validasi"]
    A --> C["Evaluasi data test"]
    B --> D["Hitung precision, recall,<br/>mAP50, mAP50-95"]
    C --> D
    D --> E["Matriks konfusi<br/>dan AP per kelas"]
    E --> F["Analisis kekuatan<br/>dan kelemahan model"]
```

Hasil evaluasi menunjukkan bahwa model mencapai mAP50 sebesar 0,5828 pada data validasi dan 0,6258 pada data test, dengan mAP50-95 sebesar 0,4386 dan 0,4667. Nilai mAP50 test tersebut berada di atas target perencanaan 0,59–0,62 dan di atas baseline dataset 17 kelas yang memiliki mAP50 test 0,562. Dengan demikian, pengurangan jumlah kelas dan penambahan data pada kelas tertentu memberikan peningkatan performa yang terukur.

*Precision* yang lebih tinggi daripada *recall* menunjukkan bahwa model cenderung konservatif: deteksi yang dihasilkan relatif dapat dipercaya, tetapi masih ada objek yang terlewat. Pada data test, *recall* sebesar 0,5600 berarti sekitar 56% objek pada data uji berhasil ditemukan. Untuk aplikasi pemilahan, kondisi ini ditangani dengan menampilkan status `needs_review` pada deteksi berkeyakinan rendah dan mengarahkan pengguna untuk memverifikasi hasil secara manual.

Kelas dengan performa terbaik pada data test adalah `paper_contaminated` (AP50 0,991), `glass_container` (0,977), `paper_high_grade` (0,972), dan `sanitary_residual` (0,883). Kelas dengan performa terendah adalah `pp_rigid` (0,201), `pet_bottle` (0,224), `pvc_material` (0,270), dan `hdpe_rigid` (0,436). Kelas-kelas tersebut merupakan plastik kaku yang secara visual mirip, transparan, atau reflektif, sehingga lebih sulit dibedakan. Ketidakseimbangan kelas dapat memengaruhi kelas minoritas, sedangkan `hdpe_rigid` yang jumlah anotasinya paling besar tetap sulit dibedakan karena kemiripan visual dengan kelas plastik kaku lain.

Nilai mAP50 test yang lebih tinggi daripada validasi dapat terjadi karena perbedaan komposisi data dan tingkat kesulitan objek antar-split. Meskipun demikian, selisih tersebut tidak menunjukkan *overfitting* berat pada data validasi. Evaluasi tetap perlu dilanjutkan dengan data lapangan karena distribusi citra pada dataset tidak sepenuhnya mewakili kondisi sampah di Jakarta Barat.

## 3.9 Perancangan dan Implementasi Sistem

### 3.9.1 Use Case Sistem

Batas sistem pada bab ini mencakup deteksi sampah, rekomendasi pemilahan, peta fasilitas, dan verifikasi data GIS. Sistem memiliki empat peran, yaitu `super_admin`, `module_admin`, `unit_manager`, dan `nasabah`. Pada bab ini, aktor yang dibahas adalah **Pengguna** untuk fitur publik, **Admin** (`super_admin` dan `module_admin`) untuk pengelolaan dan verifikasi data fasilitas, material, dan harga, serta **Layanan AI** sebagai aktor pendukung. Peran `unit_manager` dan `nasabah` berada pada modul bank sampah digital dan tidak dibahas pada bab ini.

Fitur deteksi, pemilahan, peta, dan rekomendasi fasilitas bersifat publik dan tidak memerlukan login. Fitur admin memerlukan login; karena itu `Masuk` menjadi use case yang di-`<<include>>` oleh use case admin. `<<include>>` berarti perilaku wajib yang selalu dijalankan, sedangkan `<<extend>>` berarti perilaku opsional yang memperluas use case dasar pada titik tertentu.

Use case yang tersedia adalah:

**Pengguna publik:**
1. Mengunggah dan mendeteksi sampah.
2. Melihat rekomendasi pemilahan.
3. Meninjau deteksi berkeyakinan rendah.
4. Melihat peta fasilitas.
5. Melihat detail fasilitas, material, dan harga.
6. Mencari fasilitas terdekat berdasarkan kelas sampah.
7. Menyaring fasilitas berdasarkan material.

**Admin:**
8. Masuk.
9. Mengelola data fasilitas.
10. Memverifikasi material dan harga.

Hubungan aktor dan use case ditunjukkan pada Gambar 3.7.

**Gambar 3.7** Use case sistem pemilahan sampah, rekomendasi fasilitas, dan verifikasi data GIS.

```mermaid
flowchart LR
    P(["Pengguna"])
    A(["Admin<br/>super_admin / module_admin"])
    AI(["Layanan AI"])
    subgraph S["Sistem Pemilahan Sampah"]
        direction TB
        U1(["Mengunggah dan mendeteksi sampah"])
        U2(["Melihat rekomendasi pemilahan"])
        U3(["Meninjau deteksi berkeyakinan rendah"])
        U4(["Melihat peta fasilitas"])
        U5(["Melihat detail fasilitas"])
        U6(["Mencari fasilitas terdekat"])
        U7(["Menyaring fasilitas berdasarkan material"])
        A1(["Masuk"])
        A2(["Mengelola data fasilitas"])
        A3(["Memverifikasi material dan harga"])
    end
    P --- U1
    P --- U2
    P --- U4
    P --- U6
    U3 -.->|"<<extend>>"| U2
    U5 -.->|"<<extend>>"| U4
    U7 -.->|"<<extend>>"| U4
    A --- A1
    A --- A2
    A --- A3
    A2 -.->|"<<include>>"| A1
    A3 -.->|"<<include>>"| A1
    U1 --- AI
```

Relasi `<<extend>>` menunjukkan perilaku opsional. "Meninjau deteksi berkeyakinan rendah" memperluas "Melihat rekomendasi pemilahan" ketika pengguna memeriksa objek dengan *confidence* di bawah 0,5. "Melihat detail fasilitas" memperluas "Melihat peta fasilitas" ketika pengguna memilih marker. "Menyaring fasilitas berdasarkan material" memperluas "Melihat peta fasilitas" ketika pengguna menambahkan filter material. Relasi `<<include>>` menunjukkan bahwa kedua use case admin selalu memerlukan "Masuk".

Use case "Mencari fasilitas terdekat" memerlukan kelas sampah atau nama material sebagai filter; tanpa salah satunya, sistem menolak permintaan. Use case pengelolaan dan verifikasi hanya dapat diakses oleh `super_admin` dan `module_admin` melalui endpoint `/api/v1/admin` setelah login, sehingga pengguna publik tidak dapat mengubah data fasilitas, material, atau harga.

### 3.9.2 Arsitektur Sistem

Layanan deteksi dirancang dengan arsitektur berorientasi layanan (*service-oriented architecture*) agar tanggung jawab setiap komponen terpisah. Frontend bertugas menerima unggahan dan menampilkan hasil, backend bertugas memvalidasi permintaan, mengorkestrasi pemanggilan layanan AI, menyimpan data, dan menyusun rekomendasi, sedangkan layanan AI bertugas menjalankan inferensi YOLO11s. Basis data menyimpan kelas sampah, laporan deteksi, dan item deteksi. Berkas gambar asli dan gambar anotasi disimpan pada penyimpanan berkas. Arsitektur sistem ditunjukkan pada Gambar 3.8.

**Gambar 3.8** Arsitektur sistem pemilahan sampah.

```mermaid
flowchart LR
    U["Pengguna"] --> FE["Frontend Vue 3"]
    FE --> BE["Backend Express 5"]
    BE --> AI["Layanan AI FastAPI"]
    AI --> M["Model YOLO11s<br/>best.pt"]
    BE --> DB["PostgreSQL<br/>waste_classes, detection_reports, detection_items"]
    BE --> FS["Penyimpanan berkas<br/>gambar asli dan anotasi"]
    DB --> BE
    FS --> BE
    BE --> FE
```

Pemisahan ini memberikan tiga keuntungan. Pertama, model dapat diganti atau ditingkatkan tanpa mengubah antarmuka pengguna. Kedua, validasi input dapat dilakukan berlapis di frontend, backend, dan layanan AI. Ketiga, kesalahan pada layanan AI dapat ditangani secara terkendali oleh backend tanpa membocorkan detail internal kepada pengguna.

### 3.9.3 Layanan AI

Layanan AI diimplementasikan menggunakan FastAPI. Model YOLO11s dimuat satu kali pada saat layanan mulai berjalan melalui mekanisme *lifespan*, bukan pada setiap permintaan. Jika berkas model tidak ditemukan, layanan gagal dimulai dengan pesan kesalahan yang jelas. Kebijakan ini disengaja agar kesalahan konfigurasi tidak tersembunyi.

Layanan menyediakan tiga endpoint utama:

- `GET /health` untuk memeriksa status layanan dan jumlah kelas model.
- `GET /waste-classes` untuk mengembalikan daftar `class_code` yang dikenali model.
- `POST /detect` untuk menerima gambar dan mengembalikan hasil deteksi.

Validasi input dilakukan berlapis. Layanan hanya menerima `image/jpeg` dan `image/png`, membatasi ukuran unggahan maksimum 10 MB, memverifikasi isi berkas menggunakan Pillow, dan memastikan format gambar sesuai dengan tipe MIME yang dikirim. Jika validasi gagal, layanan mengembalikan kode kesalahan yang konsisten, seperti `INVALID_IMAGE`, `UNSUPPORTED_IMAGE_TYPE`, atau `IMAGE_TOO_LARGE`.

Konfigurasi inferensi layanan AI ditunjukkan pada Tabel 3.10.

**Tabel 3.10** Konfigurasi layanan AI.

| Parameter | Nilai | Fungsi |
|---|---|---|
| `MODEL_PATH` | `weights/best.pt` | Lokasi bobot YOLO11s |
| `MODEL_DEVICE` | `cpu` | Perangkat inferensi default |
| `CONFIDENCE_THRESHOLD` | 0,25 | Ambang minimum confidence deteksi |
| `IOU_THRESHOLD` | 0,45 | Ambang IoU untuk NMS |
| `REVIEW_CONFIDENCE_THRESHOLD` | 0,5 | Ambang penanda `needs_review` |
| `MAX_UPLOAD_MB` | 10 | Batas ukuran gambar |
| Tipe yang diterima | JPEG, PNG | Format gambar yang didukung |

Keluaran layanan AI mencakup jumlah objek terdeteksi, dimensi gambar, daftar item deteksi, ambang yang digunakan, dan gambar anotasi dalam bentuk Base64. Setiap item memuat `class_code`, `confidence`, `needs_review`, dan koordinat *bounding box* dalam piksel gambar asli. Nilai `needs_review` bernilai `true` apabila *confidence* berada di bawah 0,5.

### 3.9.4 Backend dan Basis Data

Backend menerima gambar dari frontend, memvalidasi tipe MIME dan *magic bytes*, lalu meneruskan gambar ke layanan AI melalui `POST /detect` dengan batas waktu 30 detik. Jika layanan AI tidak dapat dihubungi, backend mengembalikan `503 AI_SERVICE_UNAVAILABLE`. Jika respons AI tidak valid, backend mengembalikan `502 AI_SERVICE_ERROR`. Kesalahan validasi dikembalikan sebagai `400`, ukuran berlebih sebagai `413`, dan tipe tidak didukung sebagai `415`.

Setelah respons AI diterima, backend memetakan setiap `class_code` ke tabel `waste_classes`. Jika ada kelas yang tidak dikenal, permintaan ditolak dengan `502` agar data yang tidak konsisten tidak tersimpan. Backend kemudian menyimpan gambar asli dan gambar anotasi, serta mencatat laporan deteksi dan item deteksi ke basis data. Jika penyimpanan metadata gagal, berkas yang sudah disimpan dibersihkan agar tidak menjadi berkas yatim.

Struktur data deteksi ditunjukkan pada Gambar 3.9. Tabel `waste_classes` menyimpan kode kelas, nama tampilan, kategori, dan instruksi pemilahan serta penanganan. Tabel `detection_reports` menyimpan identitas laporan, lokasi berkas gambar, status deteksi, dan waktu deteksi. Tabel `detection_items` menyimpan item deteksi yang menghubungkan laporan dengan kelas sampah, *confidence*, koordinat *bounding box*, dan berat aktual apabila diisi.

**Gambar 3.9** Hubungan tabel utama modul deteksi.

```mermaid
erDiagram
    waste_classes ||--o{ detection_items : "diklasifikasikan sebagai"
    detection_reports ||--o{ detection_items : "memiliki"
    waste_classes {
        bigint id PK
        varchar class_code
        varchar display_name
        varchar category
        text sorting_instruction
        text handling_instruction
    }
    detection_reports {
        uuid id PK
        text image_path
        text annotated_image_path
        varchar detection_status
        timestamptz detected_at
    }
    detection_items {
        bigint id PK
        uuid report_id FK
        bigint waste_class_id FK
        numeric confidence
        numeric x_min
        numeric y_min
        numeric x_max
        numeric y_max
        numeric actual_weight_kg
    }
```

Rekomendasi pemilahan tidak disimpan ulang pada setiap item deteksi. Backend mengambil `display_name`, `category`, `sorting_instruction`, dan `handling_instruction` dari `waste_classes` melalui relasi `waste_class_id`. Dengan demikian, perubahan teks rekomendasi cukup dilakukan pada satu tabel dan tidak menimbulkan duplikasi data.

### 3.9.5 Frontend

Frontend menyediakan tiga cara memasukkan gambar, yaitu memilih berkas, menyeret dan melepaskan berkas, serta mengambil foto melalui kamera perangkat. Sebelum dikirim, frontend memvalidasi tipe berkas (JPG atau PNG) dan ukuran maksimum 10 MB. Pratinjau gambar ditampilkan agar pengguna dapat memastikan gambar yang dipilih.

Setelah deteksi selesai, antarmuka menampilkan gambar asli atau gambar anotasi melalui tab, jumlah objek, jumlah kelas unik, rata-rata *confidence*, jumlah objek yang perlu ditinjau, dan tabel objek yang memuat kelas, kategori, *confidence*, serta status. Untuk setiap objek, pengguna dapat membuka panduan pemilahan lengkap. Rekomendasi pemilahan dan penanganan dikelompokkan per kelas agar instruksi yang sama tidak berulang, dengan jumlah objek ditampilkan pada setiap kartu.

Antarmuka menangani empat kondisi utama:

1. **Loading:** indikator proses ditampilkan selama gambar diunggah dan dianalisis.
2. **Empty:** jika tidak ada objek terdeteksi, ditampilkan pesan bahwa tidak ada objek sampah yang terdeteksi.
3. **Success:** hasil deteksi, tabel objek, dan rekomendasi ditampilkan.
4. **Error:** pesan kesalahan ditampilkan apabila format berkas tidak didukung, ukuran melebihi batas, atau layanan tidak tersedia.

### 3.9.6 Alur Rekomendasi Pemilahan

Alur rekomendasi pemilahan dimulai setelah layanan AI mengembalikan daftar kelas. Backend memetakan setiap `class_code` ke data kelas sampah, lalu mengirimkan hasilnya ke frontend. Frontend mengelompokkan item berdasarkan `waste_class_id`, menghitung jumlah objek per kelas, dan menampilkan instruksi pemilahan serta penanganan dari basis data. Deteksi dengan *confidence* di bawah 0,5 ditandai sebagai `needs_review` dan ditampilkan sebagai "Perlu ditinjau", sedangkan deteksi dengan *confidence* yang lebih tinggi ditampilkan sebagai "Yakin".

Alur keputusan pada proses deteksi ditunjukkan pada Gambar 3.10, sedangkan urutan interaksi antarkomponen ditunjukkan pada Gambar 3.11.

**Gambar 3.10** Activity diagram proses unggah dan deteksi sampah.

```mermaid
flowchart TD
    A([Mulai]) --> B["Pilih atau ambil foto sampah"]
    B --> C{"Format JPG/PNG dan ukuran maksimum 10 MB?"}
    C -- Tidak --> D["Tampilkan pesan kesalahan"]
    D --> B
    C -- Ya --> E["Kirim gambar ke backend"]
    E --> F{"Validasi MIME dan magic bytes lolos?"}
    F -- Tidak --> G["Kembalikan 400, 413, atau 415"]
    G --> D
    F -- Ya --> H["Panggil layanan AI"]
    H --> I{"Layanan AI tersedia?"}
    I -- Tidak --> J["Kembalikan 503"]
    J --> D
    I -- Ya --> K["Inferensi YOLO11s dan NMS"]
    K --> L{"Ada objek terdeteksi?"}
    L -- Tidak --> M["Tampilkan kondisi kosong"]
    M --> N([Selesai])
    L -- Ya --> O["Petakan class_code ke waste_classes"]
    O --> P{"Semua kelas dikenal?"}
    P -- Tidak --> Q["Kembalikan 502"]
    Q --> D
    P -- Ya --> R["Simpan laporan, item, dan gambar"]
    R --> S["Kelompokkan per kelas dan tandai needs_review"]
    S --> T["Tampilkan hasil dan rekomendasi"]
    T --> N
```

**Gambar 3.11** Urutan interaksi deteksi dan penyajian rekomendasi.

```mermaid
sequenceDiagram
    autonumber
    actor U as Pengguna
    participant FE as Frontend Vue
    participant BE as Backend Express
    participant AI as Layanan AI FastAPI
    participant DB as PostgreSQL

    U->>FE: Pilih atau ambil foto sampah
    FE->>FE: Validasi JPG/PNG dan maksimum 10 MB
    FE->>BE: POST /api/v1/detections
    BE->>BE: Validasi MIME dan magic bytes
    BE->>AI: POST /detect
    AI->>AI: Validasi gambar dengan Pillow
    AI->>AI: Inferensi YOLO11s dan NMS
    AI-->>BE: Bounding box, kelas, confidence, gambar anotasi
    BE->>DB: Simpan detection_reports dan detection_items
    DB-->>BE: ID laporan
    BE-->>FE: Hasil deteksi dan rekomendasi pemilahan
    FE-->>U: Tampilkan bounding box, confidence, status, dan panduan
```

Kategori kelas yang digunakan pada antarmuka dirangkum pada Tabel 3.11. Pengelompokan ini membantu pengguna memahami tindakan awal yang perlu dilakukan sebelum sampah disalurkan ke fasilitas pengolahan.

**Tabel 3.11** Pengelompokan kelas berdasarkan kategori penanganan.

| Kategori | Jumlah kelas | Kelas |
|---|---:|---|
| Daur ulang | 8 | `cardboard_box`, `glass_container`, `hdpe_rigid`, `ldpe_containers`, `metal_scrap`, `paper_high_grade`, `pet_bottle`, `pp_rigid` |
| Daur ulang bersyarat | 2 | `ps_eps`, `pvc_material` |
| Organik | 2 | `organic_animal`, `organic_food` |
| Limbah elektronik/B3 khusus | 1 | `e_waste_hazard` |
| Residu/penanganan khusus | 1 | `paper_contaminated` |
| Residu | 1 | `sanitary_residual` |

## 3.10 Perancangan dan Implementasi Modul GIS

Modul GIS berfungsi sebagai pendukung rekomendasi fasilitas. Setelah model mendeteksi kelas sampah, pengguna dapat memakai kelas tersebut untuk mencari fasilitas pengolahan yang menerima material terkait. Modul ini tidak menghitung rute perjalanan; jarak yang disajikan adalah jarak garis lurus pada bidang proyeksi.

### 3.10.1 Peran dan Cakupan GIS

GIS digunakan untuk tiga kebutuhan:

1. **Menampilkan sebaran fasilitas pengolahan sampah** yang terdiri atas BSU, BSI, dan TPS3R, serta batas administrasi 56 kelurahan Jakarta Barat.
2. **Menghubungkan fasilitas dengan wilayah administratif** melalui *spatial join* titik fasilitas ke poligon kelurahan.
3. **Merekomendasikan fasilitas terdekat** yang menerima kelas sampah tertentu berdasarkan radius dan jarak geometris.

Seluruh perhitungan spasial dilakukan di PostgreSQL/PostGIS. Frontend hanya menerima GeoJSON dalam EPSG:4326 dan merendernya dengan Leaflet; frontend tidak menghitung jarak dan tidak melakukan transformasi koordinat. Analisis yang tidak digunakan adalah routing jalan, buffer poligon permanen, overlay, clustering, density, interpolasi, dan network analysis. Karena itu, sistem tidak menyediakan waktu tempuh, biaya perjalanan, atau isochrone.

### 3.10.2 Sumber Data dan Kualitas Data

Modul GIS menggunakan empat dataset. Ringkasan karakteristik dan temuan kualitasnya disajikan pada Tabel 3.12.

**Tabel 3.12** Sumber data GIS dan karakteristiknya.

| Berkas | Isi | Geometri dan CRS | Jumlah | Catatan kualitas |
|---|---|---|---|---|
| `Batas Adm Jakbar.gpkg` | Batas kelurahan Jakarta Barat | `MULTIPOLYGON`, EPSG:32748 | 56 kelurahan | Valid dan lengkap; menjadi acuan *spatial join*. |
| `Fasilitas Pengolahan.gpkg` | Fasilitas BSU, BSI, dan TPS3R | `POINT`; header menyatakan 32748, koordinat aktual 4326 | 526 fasilitas (466 BSU, 59 TPS3R, 1 BSI) | 116 tanpa koordinat; 34 di luar batas; 34 berada dalam 10 klaster koordinat identik. |
| `jaringan jalan jakbar.gpkg` | Segmen jalan OpenStreetMap | `LINESTRING`, EPSG:32748 | 40.611 segmen | 133 kolom; hanya subset kolom yang diimpor; belum memiliki topologi routing. |
| `Detail_Harga_Material_Final.csv` | Harga material per fasilitas | Non-spasial | 2.183 baris; 96 ID fasilitas | Satuan harga kosong; dipakai sebagai atribut material dan harga, bukan geometri. |

Temuan paling penting adalah ketidakkonsistenan sistem koordinat pada dataset fasilitas. Blob geometri fasilitas berisi koordinat derajat WGS84, tetapi header GeoPackage menyatakan SRID 32748. Jika diimpor mentah, seluruh perhitungan jarak akan salah. Karena itu, impor tidak memercayai label SRID sumber: titik fasilitas dibangun dari atribut `lat`/`lng` sebagai EPSG:4326, lalu ditransformasi ke EPSG:32748.

Fasilitas tanpa koordinat tetap disimpan dengan `geom` NULL dan status `missing`. Fasilitas yang berada di luar batas Jakarta Barat tetap disimpan dengan status `outside_boundary`. Fasilitas yang berbagi koordinat identik diberi `duplicate_coordinate_group`. Atribut wilayah dari sumber dan hasil *spatial join* disimpan terpisah agar perbedaan tidak dikoreksi diam-diam.

### 3.10.3 Sistem Koordinat dan Model Data Spasial

Penyimpanan dan perhitungan menggunakan EPSG:32748 (WGS 84 / UTM zona 48S) karena satuannya meter dan sesuai untuk wilayah Jakarta. Pertukaran data ke browser menggunakan EPSG:4326 (WGS 84) karena merupakan standar GeoJSON dan konsumsi Leaflet. Aturan konversinya adalah:

- **Masuk:** koordinat pengguna dikirim dalam EPSG:4326, lalu diubah ke EPSG:32748 dengan `ST_Transform(ST_SetSRID(ST_MakePoint(lng, lat), 4326), 32748)`.
- **Keluar:** geometri EPSG:32748 diubah ke EPSG:4326 sebelum diserialisasi dengan `ST_AsGeoJSON(ST_Transform(geom, 4326), 7)`.
- **Fasilitas:** titik dibangun dari atribut `lat`/`lng` sumber, bukan dari blob yang label SRID-nya salah.
- **Batas dan jalan:** WKB sumber yang memang EPSG:32748 dimuat dengan `ST_GeomFromWKB(blob, 32748)`.

Model data spasial dan fungsi PostGIS yang digunakan dirangkum pada Tabel 3.13.

**Tabel 3.13** Model data spasial dan fungsi PostGIS yang digunakan.

| Tabel | Kolom geometri | Tipe | SRID | Peran dan fungsi PostGIS |
|---|---|---|---|---|
| `facilities` | `geom` | `Point` | 32748 | Titik fasilitas; `ST_DWithin` dan `ST_Distance` untuk rekomendasi. |
| `administrative_boundaries` | `geom` | `MultiPolygon` | 32748 | Batas kelurahan; `ST_Covers` untuk *spatial join* dan `ST_Intersects` untuk tampilan. |
| `road_network` | `geom` | `LineString` | 32748 | Segmen jalan; `ST_Intersects` + `ST_MakeEnvelope` untuk filter *viewport* dan `ST_SimplifyPreserveTopology` untuk penyederhanaan. |

Kolom turunan pada tabel `facilities` adalah `computed_district` dan `computed_subdistrict` (hasil *spatial join*), `coordinate_status` (`inside_boundary`, `outside_boundary`, atau `missing`), serta `duplicate_coordinate_group`. Indeks GiST dibuat pada ketiga kolom geometri untuk mempercepat `ST_DWithin` dan `ST_Intersects`. Indeks B-tree tambahan dibuat untuk filter non-spasial seperti `facility_type`, `district`, `subdistrict`, `coordinate_status`, dan `highway_type`.

### 3.10.4 Pipeline Impor dan Praproses Spasial

Seluruh impor bersifat idempoten: tabel tujuan di-`TRUNCATE` di dalam transaksi, lalu diisi ulang. Jika satu baris gagal divalidasi, transaksi di-rollback. Pipeline ini ditunjukkan pada Gambar 3.12.

**Gambar 3.12** Pipeline data GIS dari sumber hingga penyajian peta.

```mermaid
flowchart LR
    A["Batas Adm Jakbar.gpkg<br/>56 kelurahan"] --> D["Impor idempoten<br/>validasi SRID dan geometri"]
    B["Fasilitas Pengolahan.gpkg<br/>526 fasilitas"] --> D
    C["jaringan jalan jakbar.gpkg<br/>40.611 segmen"] --> D
    D --> E["PostGIS<br/>EPSG:32748"]
    E --> F["Spatial join<br/>ST_Covers"]
    E --> G["Radius dan jarak<br/>ST_DWithin, ST_Distance"]
    E --> H["GeoJSON<br/>ST_AsGeoJSON"]
    F --> H
    G --> H
    H --> I["Backend Express<br/>/gis dan /recommendations"]
    I --> J["Frontend Vue + Leaflet<br/>EPSG:4326"]
```

Langkah praprosesnya adalah sebagai berikut.

1. **Batas administrasi.** Membaca WKB, menolak `srs_id` selain 32748 dan geometri kosong, lalu menyimpan geometri dengan SRID 32748.
2. **Fasilitas.** Membangun titik dari `lng`/`lat` sebagai EPSG:4326, mentransformasinya ke EPSG:32748, melakukan *spatial join* ke batas kelurahan, dan mendeteksi koordinat duplikat hingga enam desimal.
3. **Jalan.** Membaca WKB, menolak `srs_id` selain 32748 dan geometri kosong, lalu mengimpor subset kolom yang relevan.
4. **Verifikasi.** Memeriksa jumlah baris, SRID, konsistensi koordinat hasil reproyeksi dengan atribut `latitude`/`longitude`, extent geometri, dan selisih atribut wilayah sumber terhadap hasil *spatial join*.

*Spatial join* wilayah menggunakan `ST_Covers` agar titik yang tepat berada di garis batas tetap dianggap berada di dalam wilayah. Jika terjadi tumpang tindih kecil antar poligon, `LIMIT 1` dengan `ORDER BY ab.id` membuat hasil deterministik.

### 3.10.5 Analisis Spasial dan Perhitungan Jarak

Fungsi PostGIS yang digunakan adalah `ST_MakePoint`, `ST_SetSRID`, dan `ST_Transform` untuk konstruksi dan reproyeksi; `ST_Covers` untuk *point-in-polygon*; `ST_DWithin` untuk pencarian dalam radius; `ST_Distance` untuk jarak planar; `ST_Intersects` dan `ST_MakeEnvelope` untuk filter *viewport* jalan; `ST_SimplifyPreserveTopology` untuk penyederhanaan geometri; serta `ST_AsGeoJSON` untuk serialisasi. Analisis yang tidak digunakan adalah buffer poligon permanen, overlay, clustering, density, interpolasi, dan network analysis.

Alur perhitungan rekomendasi fasilitas adalah sebagai berikut.

1. Titik pengguna dalam EPSG:4326 diubah ke EPSG:32748.
2. `ST_DWithin` menyaring fasilitas dalam radius meter memakai indeks GiST.
3. `ST_Distance` menghitung jarak setiap kandidat dan membulatkannya ke 0,1 meter.
4. Fasilitas disaring berdasarkan kelas sampah atau nama material, status aktif, dan status penerimaan material.
5. Hasil diurutkan dengan fasilitas yang memiliki material terverifikasi lebih dahulu, lalu berdasarkan jarak atau nama sesuai parameter.
6. Jumlah hasil dibatasi oleh parameter `limit`.

Parameter radius dibatasi 1–50.000 meter dengan default 3.000 meter. Parameter `limit` dibatasi 1–100 dengan default 20. Filter `waste_class_id` atau `material` wajib diisi. Jika `verified_only=true`, hanya fasilitas dengan material yang sudah `accepted` dan `verified` yang disertakan. Jarak dikembalikan sebagai `distance_m` dalam meter.

Jarak dihitung dengan `ST_Distance` pada geometri EPSG:32748, yaitu jarak Euclidean planar dalam satuan meter pada proyeksi UTM zona 48S. Jarak tersebut adalah jarak garis lurus, bukan jarak tempuh jalan. Setiap respons rekomendasi menyertakan `meta.distance_note` dengan nilai "Jarak berupa garis lurus, bukan jarak tempuh." Garis putus-putus pada peta adalah visualisasi hubungan titik pengguna ke sepuluh fasilitas teratas, bukan rute. `road_network` tersedia melalui endpoint untuk tampilan, tetapi belum dipakai oleh antarmuka peta dan belum memiliki topologi routing.

Alur keputusan pada rekomendasi fasilitas ditunjukkan pada Gambar 3.13, sedangkan urutan interaksi antarkomponen ditunjukkan pada Gambar 3.14.

**Gambar 3.13** Activity diagram rekomendasi fasilitas.

```mermaid
flowchart TD
    A([Mulai]) --> B["Pilih kelas sampah atau material"]
    B --> C["Tentukan lokasi pengguna"]
    C --> D{"Lokasi valid?"}
    D -- Tidak --> E["Tampilkan pesan lokasi tidak valid"]
    E --> C
    D -- Ya --> F["Pilih radius dan urutan"]
    F --> G["Kirim permintaan rekomendasi"]
    G --> H{"Parameter valid?"}
    H -- Tidak --> I["Tampilkan kesalahan validasi"]
    I --> F
    H -- Ya --> J["Transformasi titik ke EPSG:32748"]
    J --> K["Saring dengan ST_DWithin"]
    K --> L{"Ada fasilitas yang menerima material?"}
    L -- Tidak --> M["Tampilkan kondisi kosong"]
    M --> N([Selesai])
    L -- Ya --> O["Hitung ST_Distance dan urutkan"]
    O --> P["Tampilkan daftar, marker, dan garis ke 10 teratas"]
    P --> N
```

**Gambar 3.14** Urutan interaksi rekomendasi fasilitas.

```mermaid
sequenceDiagram
    autonumber
    actor U as Pengguna
    participant FE as Frontend Vue + Leaflet
    participant BE as Backend Express
    participant DB as PostgreSQL + PostGIS

    U->>FE: Pilih kelas sampah dan titik lokasi
    FE->>FE: Validasi koordinat dan radius
    FE->>BE: GET /api/v1/recommendations/facilities
    BE->>BE: Validasi parameter
    BE->>DB: Transformasi titik ke EPSG:32748
    DB->>DB: ST_DWithin dan ST_Distance
    DB->>DB: Filter fasilitas aktif dan material
    DB-->>BE: Fasilitas, jarak, material, dan harga
    BE-->>FE: Hasil terurut dan catatan jarak
    FE-->>U: Marker, garis putus-putus, dan daftar fasilitas
```

### 3.10.6 Penyajian Peta dan Integrasi Frontend

Endpoint GIS yang digunakan adalah `GET /api/v1/gis/boundaries` untuk GeoJSON 56 kelurahan dengan parameter `simplify` 0–100 meter, `GET /api/v1/gis/facilities` untuk GeoJSON fasilitas berkoordinat dengan filter jenis dan kecamatan, `GET /api/v1/gis/roads` untuk GeoJSON jalan dalam *bounding box* wajib dengan `limit` 1–2.000, serta `GET /api/v1/recommendations/facilities` untuk rekomendasi fasilitas.

Komponen `LeafletMap.vue` menampilkan tile OpenStreetMap, marker fasilitas berupa `divIcon` berlabel B (BSU), S (BSI), dan T (TPS3R), layer batas kelurahan yang dapat disembunyikan, marker lokasi pengguna yang dapat digeser atau ditentukan dengan klik peta, serta garis putus-putus dari titik pengguna ke sepuluh fasilitas teratas. Komponen ini membersihkan layer dan `ResizeObserver` saat dilepas.

Halaman peta memuat batas administrasi dengan `simplify` 30 meter dan seluruh fasilitas berkoordinat, lalu menyediakan filter jenis fasilitas, kecamatan, material, serta pencarian nama, alamat, kelurahan, atau kode fasilitas. Halaman rekomendasi memuat batas administrasi dengan `simplify` 40 meter, pilihan kelas sampah, radius 1, 3, 5, atau 10 km, urutan jarak atau nama, dan filter `verified_only`. Lokasi dapat diambil dari geolokasi perangkat, dimasukkan secara manual, atau dipilih dengan klik peta. Frontend tidak melakukan transformasi koordinat atau perhitungan jarak; seluruh nilai `distance_m` berasal dari backend.

### 3.10.7 Verifikasi dan Keterbatasan GIS

Verifikasi data spasial dijalankan dengan `npm run db:verify`. Pemeriksaan mencakup jumlah fasilitas 526, batas 56, dan jalan 40.611; fasilitas tanpa koordinat 116; fasilitas di dalam batas 376 dan di luar batas 34; tidak adanya SRID selain 32748 pada ketiga tabel geometri; konsistensi koordinat hasil reproyeksi dengan atribut `latitude`/`longitude` pada toleransi 0,000001 derajat; extent geometri setiap layer; serta selisih atribut wilayah sumber terhadap hasil *spatial join*.

Pengujian backend mencakup GeoJSON batas administrasi 56 kelurahan dalam WGS84, GeoJSON fasilitas yang hanya memuat 410 fasilitas berkoordinat, kewajiban *bounding box* pada endpoint jalan, rekomendasi yang mengembalikan `distance_note` dan urutan jarak, filter material dan `verified_only`, serta pengecualian fasilitas nonaktif. Pengujian *end-to-end* mencakup status verifikasi fasilitas pada peta, geolokasi pengguna, pemilihan titik pada peta, pencarian fasilitas, dan filter material terverifikasi. Batasan data dan analisis GIS dirangkum pada Tabel 3.14.

**Tabel 3.14** Batasan data dan analisis GIS beserta penanganannya.

| No | Batasan | Dampak | Penanganan |
|---|---|---|---|
| 1 | 116 fasilitas tanpa koordinat | Tidak tampil di peta dan tidak masuk rekomendasi | Disimpan dengan `geom` NULL dan status `missing`. |
| 2 | 34 fasilitas di luar batas Jakarta Barat | Marker berada di luar cakupan | Tetap disimpan dengan status `outside_boundary`. |
| 3 | 34 fasilitas berbagi 10 klaster koordinat identik | Presisi lokasi belum terverifikasi | Ditandai `duplicate_coordinate_group`; perlu verifikasi admin. |
| 4 | 52 atribut kecamatan dan 62 atribut kelurahan berbeda dari hasil join; 262 fasilitas tanpa atribut wilayah | Filter dan informasi wilayah tidak konsisten | Atribut sumber dan hasil join disimpan terpisah; hasil join dipakai untuk status wilayah. |
| 5 | Pemetaan 76 nama material mentah ke 15 kelas belum lengkap; status penerimaan material sebagian `unknown` | Sebagian fasilitas tidak muncul atau belum tentu menerima material | `mapping_status` dan `acceptance_status`; filter `verified_only`; verifikasi admin. |
| 6 | Jarak berupa garis lurus | Bukan jarak tempuh, waktu, atau biaya perjalanan | `meta.distance_note`; garis putus-putus bukan rute. |
| 7 | `road_network` belum memiliki topologi | Routing dan analisis jaringan belum tersedia | Endpoint tersedia untuk tampilan; belum dipakai UI; routing di luar cakupan. |
| 8 | Simplifikasi geometri | Bentuk batas atau jalan dapat berubah secara visual | Toleransi 0–100 meter; default 0; nilai besar hanya untuk tampilan. |
| 9 | Tidak ada clustering, density, overlay, atau interpolasi | Analisis spasial lanjutan tidak tersedia | Dinyatakan sebagai batasan, bukan fitur. |

## 3.11 Pengujian Sistem

Pengujian dilakukan pada beberapa tingkat, yaitu pengujian model, pengujian layanan AI, pengujian backend, pengujian antarmuka *end-to-end*, dan pemeriksaan *build* frontend. Pengujian model menggunakan metrik kuantitatif pada data *valid* dan *test*. Pengujian layanan AI menggunakan pytest untuk memeriksa kesehatan layanan, daftar kelas, inferensi gambar valid, serta penolakan input yang tidak valid. Pengujian backend menggunakan *test runner* Node.js dan SuperTest untuk memeriksa endpoint deteksi, penyimpanan hasil, pengambilan kembali, endpoint GIS, rekomendasi fasilitas, dan penanganan kesalahan. Pengujian antarmuka menggunakan Playwright untuk memeriksa alur unggah, deteksi, estimasi, tampilan pemilahan, peta, dan rekomendasi fasilitas.

**Tabel 3.15** Matriks pengujian.

| Tingkat | Cakupan | Instrumen | Hasil |
|---|---|---|---|
| Evaluasi model | Data *valid* dan *test* | Ultralytics `val` | mAP50 test 0,6258 |
| Layanan AI | *Health*, daftar kelas, inferensi gambar valid, penolakan input tidak valid | pytest | 6 tes lulus |
| Backend deteksi | Endpoint deteksi, penyimpanan, pengambilan, estimasi, penanganan kesalahan | Node.js test + SuperTest | 9 tes deteksi lulus; 129 tes backend lulus |
| Backend GIS | GeoJSON batas/fasilitas/jalan, rekomendasi jarak, filter material | Node.js test + SuperTest; `npm run db:verify` | 56 batas; 410 fasilitas; bbox jalan; rekomendasi terurut |
| Frontend E2E | Unggah, deteksi, estimasi, pemilahan, peta, rekomendasi fasilitas | Playwright + Microsoft Edge | 4 skenario deteksi/pemilahan + 4 skenario peta/rekomendasi; 50 tes E2E lulus |
| Build frontend | Kompilasi produksi | Vite | 167 modul, berhasil |

Pengujian layanan AI mencakup enam kasus, yaitu:

1. *Health check* memastikan model termuat dan jumlah kelas sama dengan 15.
2. Daftar kelas memastikan `class_code` yang dikembalikan sesuai dengan model dan terurut.
3. Inferensi gambar sintetis memastikan respons memiliki dimensi gambar, jumlah objek, ambang, dan gambar anotasi yang valid.
4. Penolakan tipe berkas yang tidak didukung.
5. Penolakan berkas yang isinya bukan gambar.
6. Penolakan ketidakcocokan antara tipe MIME dan isi berkas.

Pengujian backend mencakup penolakan deteksi tanpa berkas, penolakan tipe berkas yang tidak didukung, penolakan isi yang bukan gambar, penanganan layanan AI yang tidak tersedia, penyimpanan dan pengambilan hasil deteksi, penyimpanan berat aktual, validasi berat, serta penanganan ID yang tidak ditemukan atau bukan UUID. Pengujian *end-to-end* memastikan alur dari unggah gambar hingga tampilan rekomendasi berjalan pada antarmuka, termasuk ketika instruksi pemilahan kosong dan perlu ditampilkan *fallback*.

Pengujian GIS mencakup GeoJSON batas administrasi 56 kelurahan dalam WGS84, GeoJSON fasilitas yang hanya memuat 410 fasilitas berkoordinat, kewajiban *bounding box* pada endpoint jalan, rekomendasi yang mengembalikan `distance_note` dan urutan jarak, filter material dan `verified_only`, serta pengecualian fasilitas nonaktif. Verifikasi data spasial dijalankan melalui `npm run db:verify` untuk memeriksa jumlah, SRID, konsistensi koordinat, extent, dan selisih atribut wilayah. Pengujian *end-to-end* peta dan rekomendasi memeriksa status verifikasi fasilitas, geolokasi pengguna, pemilihan titik, pencarian fasilitas, dan filter material terverifikasi.

Perlu dicatat bahwa pengujian inferensi layanan AI menggunakan gambar sintetis dan *mock* respons, bukan foto sampah nyata. Pengujian tersebut memvalidasi kontrak API dan penanganan kesalahan, tetapi tidak menggantikan evaluasi kualitas deteksi pada data lapangan. Evaluasi kualitas model tetap mengacu pada metrik data *valid* dan *test* yang telah dijelaskan pada Subbab 3.8.

## 3.12 Keterbatasan Metodologi

Beberapa keterbatasan metodologis perlu dinyatakan secara terbuka agar hasil penelitian tidak ditafsirkan melebihi cakupannya.

1. **Domain dataset.** Dataset berasal dari ekspor Roboflow; sejauh mana distribusinya mewakili kondisi sampah rumah tangga di Jakarta Barat belum diverifikasi melalui pengujian lapangan. Perbedaan pencahayaan, latar belakang, dan kualitas kamera dapat memengaruhi performa model di lapangan.
2. **Ketidakseimbangan kelas.** Rasio kelas terbesar terhadap terkecil mencapai 13,1× pada data awal dan sekitar 10× setelah *re-split*. Kelas minoritas seperti `paper_high_grade` dan `cardboard_box` memiliki jumlah anotasi jauh lebih sedikit daripada `hdpe_rigid`.
3. **Kemiripan visual.** Kelas plastik kaku seperti `pp_rigid`, `pet_bottle`, `pvc_material`, dan `hdpe_rigid` memiliki kemiripan visual, transparansi, atau pantulan yang tinggi. Hal ini tercermin pada AP50 test yang rendah untuk sebagian kelas tersebut.
4. **Klasifikasi berbasis visual.** Model tidak dapat memastikan komposisi kimia atau jenis polimer secara pasti hanya dari citra. Hasil deteksi harus diperlakukan sebagai perkiraan visual, bukan analisis material.
5. **Satu label per objek.** Setiap *bounding box* diberi satu kelas. Model tidak menangani objek yang secara visual termasuk beberapa kelas sekaligus.
6. **Evaluasi *hold-out*.** Metrik dihitung pada data *valid* dan *test* yang berasal dari dataset yang sama. Belum dilakukan pengujian lapangan dengan foto sampah nyata dari lokasi penelitian.
7. **Recall yang belum tinggi.** *Recall* data test sebesar 0,5600 menunjukkan masih ada objek yang terlewat. Sistem mengandalkan penanda `needs_review` dan verifikasi manusia untuk deteksi berkeyakinan rendah.
8. **Inferensi CPU.** Layanan AI menggunakan CPU secara default, sehingga waktu respons bergantung pada perangkat. Penggunaan GPU dapat mempercepat inferensi, tetapi menambah kebutuhan infrastruktur.
9. **Rekomendasi statis.** Instruksi pemilahan berasal dari tabel `waste_classes` dan tidak menyesuaikan secara otomatis dengan kondisi fasilitas penerima. Sistem tidak menjamin bahwa fasilitas akan menerima material tertentu.
10. **Estimasi berat dari citra.** Sistem tidak menghitung berat sampah dari gambar. Berat aktual, apabila digunakan pada modul estimasi, diisi secara manual oleh pengguna.
11. **Keamanan layanan AI.** Layanan AI bersifat internal dan belum memiliki autentikasi; akses dibatasi melalui alamat *bind* lokal dan backend sebagai pemanggil utama.
12. **Cakupan sistem.** Modul bank sampah digital dan estimasi nilai ekonomi tidak dibahas pada bab ini. Modul GIS dan rekomendasi fasilitas dibahas pada Subbab 3.10, dengan batasan bahwa jarak yang digunakan adalah jarak garis lurus dan belum ada routing jalan.

## 3.13 Ringkasan Metode

Secara ringkas, metode yang digunakan dalam penelitian ini dapat dirumuskan sebagai berikut.

- **Data:** ekspor COCO 15 kelas, EDA dengan statistik deskriptif dan visualisasi, penyingkiran kategori superclass tanpa anotasi, konversi COCO ke YOLO, normalisasi koordinat, serta *stratified group split* 70/20/10 berbasis sumber dengan *seed* 42 untuk mencegah kebocoran data.
- **Model:** YOLO11s *one-stage* dan *anchor-free* dengan *transfer learning* dari bobot COCO, *head* disesuaikan untuk 15 kelas, serta *loss* gabungan *box*, klasifikasi, dan DFL.
- **Pelatihan:** *supervised learning* dengan AdamW, *learning rate* 0,001, batch 8, imgsz 640, *early stopping* 20 epoch, AMP, dan augmentasi HSV, translasi, skala, *flip*, serta *mosaic*.
- **Evaluasi:** *hold-out* pada data *valid* dan *test* dengan *precision*, *recall*, mAP50, mAP50-95, matriks konfusi, dan AP per kelas.
- **Implementasi:** layanan FastAPI yang memuat model satu kali, validasi input berlapis, backend Express untuk orkestrasi dan penyimpanan, PostgreSQL/PostGIS untuk data kelas, hasil deteksi, dan data spasial, serta frontend Vue untuk unggah gambar, peta, dan penyajian rekomendasi.
- **GIS:** penyimpanan geometri pada EPSG:32748, *spatial join* `ST_Covers`, pencarian radius `ST_DWithin`, jarak planar `ST_Distance`, indeks GiST, GeoJSON EPSG:4326, dan Leaflet untuk peta serta rekomendasi fasilitas berbasis jarak garis lurus.
- **Pengujian:** pengujian unit layanan AI, pengujian integrasi backend termasuk GIS, pengujian *end-to-end* frontend, verifikasi data spasial, dan evaluasi kuantitatif model.

Dengan kombinasi metode tersebut, penelitian ini tidak hanya menghasilkan model yang dapat mendeteksi 15 kelas sampah, tetapi juga menyediakan alur pemilahan dan rekomendasi fasilitas yang dapat digunakan pengguna melalui antarmuka web. Hasil evaluasi menunjukkan performa yang menjanjikan pada data *test*, dengan catatan bahwa validasi lapangan, peningkatan performa kelas plastik kaku, dan verifikasi koordinat fasilitas masih diperlukan.

---

## Catatan Reproduksibilitas (Lampiran Ringkas)

Bagian ini bukan bagian dari narasi Bab 3, tetapi disediakan untuk membantu reproduksi eksperimen. Sesuaikan formatnya apabila akan dimasukkan ke lampiran skripsi.

### Artefak utama

| Artefak | Lokasi |
|---|---|
| Dataset mentah (COCO) | `..\DATASET` relatif terhadap proyek pelatihan |
| Konfigurasi pelatihan | `config/train_config.yaml` |
| Dataset hasil praproses | `data/processed/yolo_dataset/` |
| Bobot model terbaik | `outputs/models/pilah_ds2_s-2/weights/best.pt` |
| Ringkasan evaluasi | `outputs/models/eval_summary.md` |
| Bobot layanan AI | `ai-service/weights/best.pt` |
| Laporan EDA | `outputs/eda/eda_summary.md` |
| Laporan praproses | `outputs/prepare_report.md` |
| Dokumentasi GIS | `docs/gis.md` dan `docs/gis_data_audit.md` |
| Dataset GIS mentah | `data-gis/` (tidak diubah oleh impor) |

### Perintah utama

```powershell
# Dari direktori proyek pelatihan
python scripts/01_eda.py
python scripts/02_prepare_dataset.py
python scripts/03_train.py
python scripts/04_evaluate.py
python scripts/05_infer.py

# Dari direktori ai-service
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
python -m pytest tests -q

# Dari direktori backend
npm run db:import
npm run db:verify
```

### Artefak evaluasi yang dapat dilampirkan

- `outputs/models/pilah_ds2_s-2/results.png` — kurva *loss* dan metrik pelatihan.
- `outputs/models/pilah_ds2_s-2/confusion_matrix.png` — matriks konfusi.
- `outputs/models/pilah_ds2_s-2/confusion_matrix_normalized.png` — matriks konfusi ternormalisasi.
- `outputs/models/pilah_ds2_s-2/BoxPR_curve.png` — kurva *precision-recall*.
- `outputs/models/pilah_ds2_s-2/BoxF1_curve.png` — kurva F1.
- `outputs/models/pilah_ds2_s-2/val_batch0_pred.jpg` — contoh prediksi pada data validasi.
- `outputs/models/eval_summary.md` — ringkasan metrik validasi dan test.

### Catatan angka

- Jumlah gambar dan anotasi mengikuti `outputs/eda/eda_summary.md` dan `outputs/prepare_report.md`.
- Hyperparameter mengikuti `outputs/models/pilah_ds2_s-2/args.yaml`.
- Metrik evaluasi mengikuti `outputs/models/eval_summary.md`.
- Waktu pelatihan mengikuti kolom `time` pada `outputs/models/pilah_ds2_s-2/results.csv`.
- Jumlah dan kualitas data GIS mengikuti `docs/gis_data_audit.md` serta hasil `npm run db:verify`.
