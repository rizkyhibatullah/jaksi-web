# Dokumentasi Frontend

Frontend JAKSI (Jakarta Siaga) adalah aplikasi Vue 3 yang menampilkan data nyata dari REST API backend. Sebagian besar angka, fasilitas, harga, kelas sampah, dan hasil deteksi berasal dari database atau layanan AI. Modul banjir memakai data statis yang diekstrak dari dashboard banjir Jakarta Barat dan disimpan di `src/data/floodData.js`; data tersebut bukan data contoh dan tidak memanggil API.

## Teknologi

- Vue 3.5.45
- Vue Router 4.6.5
- Pinia 3.0.4
- Vite 7.3.8
- Tailwind CSS 4.3.5 melalui `@tailwindcss/vite`
- Leaflet 1.9.4 dengan tile OpenStreetMap

## Menjalankan

Prasyarat: PostgreSQL/PostGIS sudah terisi, backend berjalan, dan layanan AI berjalan bila halaman deteksi digunakan.

```powershell
cd frontend
npm install
npm run dev
```

Aplikasi tersedia pada `http://localhost:5173`. Landing page publik berada di `/`, sedangkan aplikasi operasional berada di `/dashboard`. Landing page tidak memerlukan akun.

Urutan layanan yang disarankan:

```powershell
# terminal 1
cd ai-service
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# terminal 2
cd backend
npm start

# terminal 3
cd frontend
npm run dev
```

## Konfigurasi

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `/api/v1` | Basis URL REST API yang dipanggil browser |

Pada mode pengembangan dan pratinjau, Vite memproksikan `/api` ke `http://localhost:3000` sehingga `VITE_API_BASE_URL` tidak perlu diisi. Untuk deployment dengan domain API berbeda, isi `VITE_API_BASE_URL` dengan URL absolut, misalnya `https://api.contoh.go.id/api/v1`, lalu jalankan build ulang.

Backend memerlukan `JWT_SECRET` pada `backend/.env` agar autentikasi administrator dapat berjalan. Detail variabel backend dijelaskan pada `docs/api.md`.

URL gambar deteksi dari backend berbentuk `/api/v1/detections/:id/image`. Helper `src/utils/media.js` menyesuaikan URL tersebut bila `VITE_API_BASE_URL` berupa URL absolut.

Geolokasi browser hanya berjalan pada `localhost` atau HTTPS. Titik juga dapat dipilih langsung pada peta dengan mengklik atau menggeser marker, sehingga pengguna tidak perlu mengetahui angka koordinat. Input koordinat manual tetap tersedia sebagai cadangan.

## Bahasa Visual

Antarmuka memakai nuansa layanan publik: latar krem hangat `#f6f4ee`, panel putih gading, hijau hutan `#20392b` untuk navigasi dan aksi utama, serta garis tipis sebagai pemisah. Judul memakai Fraunces, teks antarmuka memakai Inter, dan angka teknis memakai JetBrains Mono. Gradien dekoratif, bayangan tebal, dan elemen hiasan tidak digunakan. Warna status tetap hijau, kuning, merah, dan biru keabu-abuan dengan kontras teks yang memadai pada latar krem.

Sidebar dapat diringkas menjadi tampilan ikon pada layar desktop. Tombol ringkas dan perluas berada di header sidebar, label grup serta teks menu disembunyikan saat ringkas, dan setiap ikon memiliki tooltip. Pilihan ini disimpan di `localStorage` sehingga tetap berlaku setelah reload. Pada layar kecil, sidebar tetap berupa drawer penuh.

## Struktur

```text
frontend/
  index.html
  public/favicon.svg
  vite.config.js
  src/
    main.js
    App.vue
    assets/main.css
    router/index.js
    api/                  client.js, wasteClasses.js, facilities.js,
                          detections.js, estimations.js, recommendations.js,
                          gis.js, stats.js, admin.js, kebakaran.js,
                          auth.js, users.js, units.js, nasabah.js,
                          transactions.js, notifications.js, adminTransactions.js,
                          adminAudit.js, wastePrices.js
    composables/          useAsync.js, useNasabahAccount.js, useManagerUnit.js
    stores/detection.js, auth.js, adminAuth.js
    data/floodData.js
    layouts/              AppLayout.vue, PublicLayout.vue
    components/landing/   LandingHero.vue, ServiceGrid.vue,
                          UseCaseSection.vue, HowItWorks.vue, ImpactSection.vue,
                          FireSection.vue, DataTransparency.vue
    components/layout/    AppSidebar.vue, AppTopbar.vue, BrandMark.vue,
                          NotificationBell.vue
    components/ui/        PageHeader.vue, StatCard.vue, AsyncState.vue,
                          TypeBadge.vue, StatusPill.vue, ConfidenceBar.vue,
                          AppIcon.vue
    components/dashboard/ TypeBreakdownCard.vue, DataReadinessCard.vue,
                          SubdistrictBreakdownCard.vue, CompactFacilityMap.vue
    components/detection/ DetectionEstimationPanel.vue, DetectionImageViewer.vue,
                          DetectionRecommendations.vue
    components/flood/     FloodMap.vue, FloodDetail.vue, FloodTable.vue
    components/map/       LeafletMap.vue, FireRiskMap.vue
    components/admin/     AdminFacilityForm.vue, AdminTaxonomyPanel.vue,
                          AdminVerificationPanel.vue, AdminWastePricesPanel.vue,
                          WastePriceTrendChart.vue, WastePriceMarginPanel.vue,
                          WastePriceMarginChart.vue, AdminRewardCatalogPanel.vue,
                          AdminRewardRedemptionPanel.vue, AdminPointConversionSettingsPanel.vue,
                          AdminPointConversionPanel.vue
    components/kebakaran/ KebakaranCharts.vue, KebakaranPriorityPanel.vue,
                          KebakaranDetailPanel.vue, AdminHydrantTable.vue,
                          AdminHydrantForm.vue
    components/manager/   DepositForm.vue, DepositImportForm.vue, NasabahListCard.vue,
                         WithdrawalReview.vue, UnitReportPanel.vue
    components/nasabah/   ProfileCard.vue, BankAccountsCard.vue, WithdrawalForm.vue,
                          LevelCard.vue, DepositGrowthChart.vue
    components/rewards/   RewardCard.vue, RedemptionHistory.vue,
                          PointConversionPanel.vue, PointConversionHistory.vue
    components/transactions/ DepositHistory.vue, WithdrawalHistory.vue
    utils/                format.js, flood.js, media.js, date.js, rewards.js
    views/                LandingView.vue, DashboardView.vue,
                          DetectionView.vue, SortingView.vue,
                          EstimationView.vue, MapView.vue,
                          RecommendationView.vue, KebakaranView.vue,
                          FloodView.vue, PriceNewsView.vue, AdminView.vue, NotFoundView.vue,
                          LoginView.vue, RegisterView.vue,
                          ChangePasswordView.vue,
                          NasabahLayoutView.vue, NasabahSummaryView.vue,
                          NasabahDepositsView.vue, NasabahWithdrawalsView.vue,
                          NasabahRewardsView.vue,
                          ManagerLayoutView.vue, ManagerSummaryView.vue,
                          ManagerNasabahView.vue, ManagerDepositsView.vue,
                          ManagerWithdrawalsView.vue, ManagerReportsView.vue,
                          AdminFacilitiesView.vue,
                          AdminFacilityVerificationView.vue,
                          AdminTaxonomyView.vue, AdminWastePricesView.vue,
                          AdminMarginView.vue, ManagerMarginView.vue,
                          AdminRewardsView.vue,
                          AdminUsersView.vue, AdminUnitsView.vue,
                          AdminTransactionsView.vue, AdminEmailView.vue,
                          AdminAuditView.vue, AdminKebakaranView.vue
  tests/e2e/              admin.spec.js, admin-prices.spec.js, dashboard.spec.js,
                          detection-estimation.spec.js, estimation.spec.js,
                          flood.spec.js, global-setup.js, global-teardown.js,
                          kebakaran.spec.js, kebakaran-admin.spec.js,
                          landing.spec.js, map.spec.js,
                          recommendation.spec.js, sorting.spec.js, state.js,
                          transactions.spec.js, rewards.spec.js, ui.spec.js
  playwright.config.js
```

## Autentikasi dan Peran

Store `stores/auth.js` menjadi sumber tunggal sesi. Store memuat `user` (alias `admin`), status login, peran, unit, dan status nasabah, lalu menyediakan `login(identifier, password)`, `register`, `changePassword`, `updateProfile`, `logout`, serta `fetchCurrentUser` (alias `fetchCurrentAdmin`). `stores/adminAuth.js` hanya mengekspor ulang store tersebut agar halaman administrator lama tetap berjalan.

Router memasang guard berikut:

- `guestOnly` pada `/masuk` dan `/daftar`; pengguna yang sudah masuk diarahkan ke beranda sesuai peran.
- `requiresAuth` pada `/ganti-password`, `/nasabah` beserta sub-rutenya, `/pengelola` beserta sub-rutenya, `/admin`, `/admin/fasilitas`, `/admin/fasilitas/:id/verifikasi`, `/admin/taksonomi`, `/admin/harga-sampah`, `/admin/margin`, `/admin/reward`, `/admin/pengguna`, `/admin/unit`, `/admin/kebakaran`, `/admin/transaksi`, `/admin/email`, dan `/admin/audit`.
- `roles` membatasi `/nasabah` ke `nasabah`, `/pengelola` ke `unit_manager`, serta halaman administrator ke `super_admin` dan `module_admin`. Meta pada rute induk diwarisi oleh sub-rute.
- `must_change_password` memaksa pengguna ke `/ganti-password` sebelum mengakses halaman lain.

`homeRouteName(role)` menentukan tujuan setelah login: nasabah ke `/nasabah`, pengelola ke `/pengelola`, dan admin ke `/admin`. Sidebar (`AppSidebar.vue`) menyusun menu per status/peran dan menyediakan tombol keluar:

- Tamu: Dashboard, Layanan (Deteksi, Panduan, Estimasi), Fasilitas (Peta, Rekomendasi), Kebencanaan (Kebakaran, Banjir), dan Akun.
- Nasabah: Tabungan (Ringkasan `/nasabah`, Setoran `/nasabah/setoran`, Pencairan `/nasabah/pencairan`, Reward `/nasabah/reward`) serta Edukasi (Deteksi Sampah, Panduan Pemilahan, Info Harga).
- Pengelola unit: Ringkasan (`/pengelola`), Nasabah (`/pengelola/nasabah`), Setoran (`/pengelola/setoran`), Pencairan (`/pengelola/pencairan`), Laporan (`/pengelola/laporan`), Margin Harga (`/pengelola/margin`), dan Info Harga (`/info-harga`).
- Module admin: Ringkasan (Dashboard, Administrator), Data Fasilitas (Daftar Fasilitas, Pemetaan Material, Hidran Kebakaran, Peta Fasilitas, Rekomendasi Fasilitas), Bank Sampah (Harga Acuan, Margin Harga, Reward, Info Harga), serta Pengguna & Unit (Pengguna, Unit RT/RW).
- Super admin: menu module admin ditambah Lingkungan (Pencegahan Kebakaran, Banjir Berulang) serta Pengawasan (Transaksi, Email Notifikasi, Audit Log).

Modul publik tetap dapat diakses lewat landing/footer dan URL langsung. `PublicLayout` menampilkan tautan Masuk dan Daftar Nasabah pada header, menu mobile, dan footer.

## Halaman

### Landing Page

Landing page publik di `/` memakai `PublicLayout` tanpa sidebar dan tidak memerlukan akun. Halaman disusun sebagai alur bernomor: `LandingHero` dengan peta Leaflet non-interaktif, `LandingStats` dari `GET /stats/overview`, `ServiceGrid`, `WasteBankBand` yang menjelaskan alur bank sampah digital, `DetectionSpotlight` dari daftar kelas sampah, `FireReadinessBand` dari `GET /kebakaran/ringkasan-eksekutif`, `DataTransparency`, dan `LandingFaq`. Saat permintaan data gagal, setiap bagian menampilkan fallback dan tombol coba lagi tanpa mengarang angka. Label bagian memakai `LandingSectionLabel`, sedangkan animasi muncul memakai direktif `v-reveal` dan tetap dimatikan saat `prefers-reduced-motion` atau saat dicetak. Navigasi header memakai tautan hash ke `#layanan`, `#tabungan`, `#data`, dan `#tanya` sehingga tetap berfungsi dari halaman publik lain.

Tombol `Buka Aplikasi` mengarah ke `/dashboard`. Halaman 404 juga memakai layout publik dan menyediakan tautan kembali ke landing page maupun dashboard.

### Dashboard

Menampilkan hero pengantar dengan tombol mulai deteksi dan jelajahi peta, empat KPI utama, serta diagram dari `GET /stats/overview` dan `GET /stats/dashboard`.

Baris diagram pertama berisi komposisi tipe fasilitas (BSU, TPS3R, BSI), kesiapan data (koordinat, harga terverifikasi, material accepted), dan peta ringkas 240px. Peta memakai `LeafletMap` dengan legenda tipe dan tombol ke `/peta`. Baris kedua menampilkan fasilitas per kecamatan, termasuk kategori `Belum terisi`, serta catatan data yang dihitung dari respons API. Alur penggunaan tetap ditampilkan di bawahnya.

Diagram memakai bar horizontal, bukan pie chart, karena komposisi BSU sangat dominan. Angka yang belum tersedia tidak diganti nol: fasilitas tanpa kecamatan tetap dihitung sebagai `Belum terisi`, dan material `unknown` ditampilkan terpisah. Endpoint `/stats/dashboard` bersifat aditif sehingga landing dan administrator tetap memakai `/stats/overview`.

### Deteksi Sampah

Mengunggah, menyeret, atau mengambil foto (JPG/PNG, maksimum 10 MB) ke `POST /detections`. Area unggah dapat diklik, menerima drag and drop, dan menampilkan pratinjau. Hasil menampilkan gambar asli atau anotasi melalui tab, jumlah objek, kelas unik, rata-rata confidence, objek yang perlu ditinjau, catatan dari layanan AI, rekomendasi pemilahan dan penanganan yang dikelompokkan per kelas agar tidak berulang, serta tautan ke panduan lengkap dan estimasi untuk setiap kelas.

Di bawah hasil deteksi, `DetectionEstimationPanel` memungkinkan pengguna mengisi berat total per kelas (mode default) atau berat per objek melalui mode rinci, lalu menghitung estimasi melalui `POST /detections/:id/estimations`. Pada mode per kelas, berat total dibagi rata ke seluruh objek dalam kelas dan setiap objek tetap disimpan dengan berat hasil pembagian tersebut. Pengguna dapat memilih fasilitas referensi per kelas atau per objek sesuai mode. Total estimasi hanya menjumlahkan objek yang berhasil dihitung dan ditandai parsial bila sebagian objek belum dapat dihitung. Hasil deteksi terakhir disimpan di Pinia selama sesi tab berlangsung dan tidak dipersistenkan.

### Rekomendasi Pemilahan

Menampilkan 15 kelas sampah dari `GET /waste-classes`, lengkap dengan kategori, instruksi pemilahan, instruksi penanganan, dan material sumber beserta status pemetaannya. Bila instruksi belum tersedia, kartu menampilkan fallback yang menjelaskan bahwa administrator dapat menambahkannya. Mendukung pencarian, filter kategori, serta sorotan kelas dari tautan deteksi.

### Estimasi Nilai Ekonomi

Mengirim `POST /estimations` dengan kelas sampah dan berat aktual. Bila harga tersedia dari beberapa fasilitas, pengguna memilih satu baris opsi harga; frontend mengirim `facility_id` dan `material_name` dari baris tersebut agar harga tetap tepat ketika satu kelas memiliki beberapa material pada fasilitas yang sama. Harga terverifikasi ditampilkan lebih dahulu. Frontend menampilkan status estimasi apa adanya. Nilai tidak dihitung ketika harga belum terverifikasi (`price_unverified`) atau satuan harga belum tersedia/bukan satuan berat.

### Peta Fasilitas

Memuat `GET /gis/boundaries` (disederhanakan 30 m) dan `GET /gis/facilities` (410 titik). Mendukung filter tipe, kecamatan, material yang diterima, serta pencarian nama/alamat/kode, tampilan batas kelurahan, daftar fasilitas, dan detail fasilitas dari `GET /facilities/:id`, `/materials`, dan `/prices`. Daftar material pada filter berasal dari properti `materials` pada respons GIS. Tombol "Gunakan lokasi saya" meminta izin geolokasi browser, menampilkan marker lokasi pengguna, dan memusatkan peta; koordinat pengguna tidak disimpan. Status verifikasi data diturunkan dari `material_count`, `verified_material_count`, `price_count`, dan `verified_price_count` pada respons GIS, lalu ditampilkan pada daftar, popup peta, dan detail fasilitas.

### Rekomendasi Fasilitas

Membutuhkan lokasi. Pengguna dapat memakai geolokasi browser, memilih titik langsung pada peta dengan klik atau geser marker, atau mengisi koordinat manual. Setelah lokasi dan kelas sampah ditentukan, frontend mengirim `GET /recommendations/facilities` dengan radius, urutan, dan opsi `verified_only`. Hasil menampilkan jarak garis lurus, material beserta status penerimaan/verifikasinya, harga yang tercatat, peta, dan catatan bahwa jarak bukan jarak tempuh. Material `rejected` tidak ditampilkan. Material `unknown` tetap muncul dengan label belum terverifikasi. Opsi "Hanya material terverifikasi" menyaring fasilitas yang tidak memiliki material `accepted` dan `verified`. Fasilitas tanpa koordinat tidak dapat muncul. Mengubah titik lokasi membersihkan hasil pencarian sebelumnya.

### Pencegahan Kebakaran

Memuat data dari sembilan endpoint kebakaran dan `GET /gis/boundaries`. Halaman menampilkan kartu ringkasan (termasuk 141 hidran presisi, 200 blind spot, dan 20 usulan hidran), peta risiko, hotspot ST-DBSCAN, pos pemadam, hidran presisi, usulan hidran, radius 100/200 m, filter kecamatan/kategori/klaster/blind spot, panel prioritas kelurahan dan usulan, detail risiko/hidran/rekomendasi, tabel jarak garis lurus, serta lima grafik Chart.js. Koordinat pos ditandai sebagai perkiraan dari centroid kelurahan. Detail ada di `docs/kebakaran.md`.

### Banjir Berulang

Halaman `/banjir` memakai data statis `src/data/floodData.js` yang diekstrak dari dashboard banjir Jakarta Barat. Data mencakup 56 kelurahan, empat periode (2020, 2023, 2024, 2025), nilai Moran’s I `0,7087`, dan 30 titik rawan resmi 2024. Halaman tidak memanggil endpoint banjir dan tidak membutuhkan tabel database baru.

`FloodView` menampilkan kartu ringkasan, peta SVG interaktif, panel rincian kelurahan, tabel peringkat, catatan keterbatasan, dan glosarium. Pengguna dapat mengganti lapisan peta (kelas kekambuhan, skor kronis, klaster rawan, pola tetangga), memfilter kecamatan, mencari kelurahan, dan menampilkan titik rawan. Warna mempertahankan makna sumber: merah tua untuk kronis, oranye untuk berulang, kuning untuk insidental, abu-abu untuk tidak tercatat, serta biru untuk coldspot.

`FloodMap`, `FloodDetail`, dan `FloodTable` memisahkan peta, rincian, dan tabel. Helper di `utils/flood.js` menyimpan warna, label, legenda, glosarium, catatan, ringkasan, dan proyeksi koordinat. Data statis ini adalah cuplikan sumber, bukan pengganti analisis banjir terbaru.

### Info Harga Sampah

Halaman `/info-harga` menampilkan berita perubahan harga acuan terbaru lintas material dan kondisi dari `GET /waste-prices/news` (publik). Setiap kartu memuat nama material, kategori, kondisi, harga per kg, harga sebelumnya, selisih nominal/persentase, tanggal berlaku, catatan versi, dan waktu pencatatan. Halaman menangani loading, error, dan keadaan kosong; data harga tetap append-only dan tidak dapat diubah dari halaman ini.

### Administrator

Halaman administrator memerlukan login dan dipecah menjadi beberapa halaman agar tiap tugas fokus:

- `/admin` � Ringkasan: KPI agregat, kualitas data, dan pintasan ke area pengelolaan.
- `/admin/fasilitas` � daftar fasilitas dengan pencarian, filter tipe, pagination, serta tombol `Tambah` dan `Ubah`.
- `/admin/fasilitas/:id/verifikasi` � panel verifikasi status operasional, material, dan harga untuk satu fasilitas.
- `/admin/taksonomi` � pemetaan material ke kelas sampah serta editor instruksi pemilahan dan penanganan.
- `/admin/harga-sampah` � harga acuan bank sampah global, matriks material � kondisi, pembuatan versi, grafik tren, dan riwayat.
- `/admin/margin` � dasbor margin harga beli vs jual, pengelolaan harga jual, margin terealisasi, dan poin nasabah.
- `/admin/reward` � katalog reward, stok, status aktif, antrean penukaran reward nasabah, pengaturan konversi, dan antrean konversi saldo.
- `/pengelola/margin` � dasbor margin read-only untuk unit pengelola.

Pengguna yang belum masuk diarahkan ke `/masuk` oleh router guard. Panel login internal lama di `AdminView.vue` sudah dihapus.

Administrator dapat menambah fasilitas baru, mengubah data inti fasilitas (nama, tipe, alamat, kecamatan/kelurahan, koordinat, status operasional, status data harga), dan menonaktifkan fasilitas. Kode fasilitas hanya dapat diisi saat pembuatan. Penghapusan permanen tidak disediakan agar material dan harga historis tetap utuh.

Panel verifikasi memuat detail fasilitas, material, dan harga dari endpoint publik, lalu menyimpan perubahan melalui endpoint administrator:

- status operasional fasilitas,
- status penerimaan dan verifikasi material,
- satuan dan status verifikasi harga.

Panel `AdminTaxonomyPanel` menampilkan seluruh pemetaan material ke kelas sampah dengan pencarian dan filter status. Administrator dapat mengubah kelas, status pemetaan, dan catatan verifikasi; perubahan kelas ikut menyinkronkan data material dan harga fasilitas. Panel yang sama menyediakan editor instruksi pemilahan dan penanganan untuk setiap kelas sampah.

Halaman `AdminWastePricesView` (`/admin/harga-sampah`) memakai `AdminWastePricesPanel` untuk mengelola harga acuan bank sampah global. Panel menampilkan statistik kombinasi yang sudah/belum diatur, pemilih tanggal, formulir versi baru (material, kondisi, harga/kg, mulai berlaku, catatan), matriks 15 material � 3 kondisi, pencarian material, serta riwayat versi per sel. `WastePriceTrendChart` menampilkan grafik langkah harga terhadap tanggal mulai berlaku untuk kombinasi yang dipilih, dengan tooltip harga dan catatan versi. Harga bersifat append-only: tanggal mulai yang sudah dipakai ditolak, dan perubahan dilakukan dengan versi baru. Halaman tersedia untuk `super_admin` dan `module_admin`; pengelola unit hanya dapat membaca harga lewat formulir setoran.

Halaman `AdminMarginView` (`/admin/margin`) dan `ManagerMarginView` (`/pengelola/margin`) memakai `WastePriceMarginPanel` untuk membandingkan harga beli dan harga jual per material × kondisi. Panel menampilkan kartu margin terealisasi, nilai beli, nilai jual, poin nasabah, jumlah kombinasi yang lengkap, harga jual yang belum diatur, serta rata-rata margin/kg. Administrator mendapat formulir versi harga jual baru (append-only) dan grafik delapan kombinasi dengan margin/kg tertinggi (`WastePriceMarginChart`); pengelola unit hanya melihat data unitnya. Tabel margin memuat harga beli/jual aktif, margin per kg dan persentase, berat terealisasi, serta margin terealisasi dari setoran `posted`. Harga jual opsional: setoran tanpa harga jual tetap tercatat, tetapi tidak menambah margin atau poin.

Halaman `AdminRewardsView` (`/admin/reward`) memakai `AdminRewardCatalogPanel` untuk membuat dan mengubah reward (nama, deskripsi, biaya poin, stok opsional, status aktif), `AdminRewardRedemptionPanel` untuk memfilter dan memproses antrean penukaran, `AdminPointConversionSettingsPanel` untuk mengatur rate/minimum/maksimum dan status konversi saldo, serta `AdminPointConversionPanel` untuk memproses pengajuan konversi. Menolak penukaran mengembalikan stok dan poin; menyetujui penukaran tidak mengubah saldo rupiah. Menyetujui konversi menambah saldo rupiah melalui ledger dan tidak mengubah poin lagi; menolak konversi mengembalikan poin. Ringkasan katalog dan jumlah penukaran/konversi per status ditampilkan di panel. Halaman tersedia untuk `super_admin` dan `module_admin`.

Halaman `AdminKebakaranView` (`/admin/kebakaran`) menampilkan ringkasan dan tabel 141 hidran presisi dengan filter kondisi/akses/pencarian. Administrator dapat menambah hidran melalui formulir dengan pemilih koordinat dari peta (`LeafletMap`) serta memperbarui kondisi, akses, nama lokasi, dan alamat. Endpoint tulis hidran dilindungi role `super_admin` dan `module_admin`.

Sesi disimpan pada cookie httpOnly yang dikirim otomatis oleh browser. Cookie login adalah cookie sesi sehingga menutup browser mengakhiri sesi. `composables/useSessionGuard.js` memantau aktivitas pengguna, mengakhiri sesi setelah `SESSION_IDLE_MINUTES` tanpa aktivitas (default 30 menit), dan mengarahkan ke `/masuk` dengan pesan sesi berakhir. Handler 401 global di `api/client.js` membersihkan sesi bila backend menolak token yang kedaluwarsa atau idle. Logout mencabut sesi di backend. Bila sesi berakhir saat menyimpan, panel mengembalikan pengguna ke formulir login.

Akun administrator dibuat melalui seeder pada backend:

```powershell
cd backend
$env:ADMIN_EMAIL="admin@contoh.go.id"
$env:ADMIN_PASSWORD="password-kuat-minimal-12-karakter"
$env:ADMIN_NAME="Administrator"
npm run db:seed-admin
```

Super admin memiliki halaman pengawasan transaksi lintas unit (AdminTransactionsView) dan audit log (AdminAuditView) dengan filter, pagination, serta unduhan CSV audit sesuai filter aktif. Pengawasan transaksi menyediakan unduhan CSV rekap per unit, setoran, dan pencairan sesuai filter unit/tanggal. Audit log dapat difilter berdasarkan aksi, tipe entitas, dan rentang tanggal. Halaman Email Notifikasi menampilkan rekap antrean email per status, peringatan bila SMTP belum dikonfigurasi, serta daftar penerima, subjek, percobaan, waktu terkirim, dan error terakhir dengan filter status/penerima/tanggal. Baris `failed` dapat dijadwalkan ulang lewat tombol Kirim ulang. Halaman administrator memerlukan sesi; bila sesi berakhir, `useSessionGuard` mengarahkan pengguna ke `/masuk`. `AdminUsersView` menampilkan daftar pengguna dengan filter peran/status/unit, pembuatan pengelola dan nasabah, verifikasi, perubahan status, serta reset password. `AdminUnitsView` mengelola unit RT/RW, penugasan pengelola, jadwal layanan, dan status aktif. Menu audit hanya tersedia untuk `super_admin`.

### Masuk, Daftar, dan Ganti Password

`LoginView` menerima email atau nomor HP dan mengarahkan pengguna sesuai peran. `RegisterView` mendaftarkan warga sebagai nasabah `pending` dengan NIK 16 digit, nomor HP, unit RT/RW opsional, dan alamat. `ChangePasswordView` dipakai untuk password sementara pengelola/nasabah dan dapat diakses tanpa layout aplikasi.

### Tabungan Nasabah

Halaman nasabah dipecah menjadi layout dan tiga sub-halaman agar tidak padat. `NasabahLayoutView` memuat data sekali melalui `composables/useNasabahAccount.js` lalu membagikannya ke sub-halaman dengan `provide/inject`:

- `/nasabah` � Ringkasan: status verifikasi, unit, saldo rupiah, level keanggotaan, grafik pertumbuhan setoran 12/24 bulan, rekening bank, dan aksi pengelolaan rekening.
- `/nasabah/setoran` � riwayat setoran yang dapat dibuka untuk melihat item, berat, harga/kg snapshot, kondisi, nilai, dan status pembatalan.
- `/nasabah/pencairan` � formulir pengajuan pencairan dan riwayat pencairan; pengajuan `pending` dapat dibatalkan dan pengajuan `paid` menampilkan tautan bukti transfer.
- `/nasabah/reward` � poin tersedia, katalog reward aktif, tombol tukar sesuai kecukupan poin/stok, konversi poin ke saldo sesuai pengaturan admin, serta riwayat penukaran dan konversi beserta status serta catatan admin.

Selama status `pending` atau `suspended`, pengelolaan rekening dan transaksi dinonaktifkan. Header layout menampilkan judul dan subjudul sesuai sub-halaman aktif.

Menu Edukasi menyediakan Deteksi Sampah dan Panduan Pemilahan. Panel estimasi dan tautan Estimasi Nilai di halaman Deteksi maupun Panduan Pemilahan disembunyikan untuk nasabah agar estimasi berbasis harga fasilitas tidak disalahpahami sebagai saldo tabungan berbasis harga snapshot unit.

### Pengelola Unit

Halaman pengelola dipecah menjadi layout dan lima sub-halaman. `ManagerLayoutView` memuat data sekali melalui `composables/useManagerUnit.js` lalu membagikannya ke sub-halaman dengan `provide/inject`; tombol header `Catat setoran` dan `Impor CSV` mengarah ke `/pengelola/setoran` dan membuka formulir terkait.

- `/pengelola` � Ringkasan: unit, statistik nasabah, dan ringkasan transaksi.
- `/pengelola/nasabah` � daftar/filter nasabah unit, pembuatan nasabah, verifikasi nasabah `pending`, dan perubahan status.
- `/pengelola/setoran` � formulir setoran multi-item, pratinjau dan impor setoran massal CSV, riwayat setoran, dan pembatalan setoran dengan alasan.
- `/pengelola/pencairan` � antrean pencairan: tandai dibayar dengan bukti transfer, tolak dengan alasan, atau koreksi pembayaran `paid` yang gagal di bank menjadi `reversed`; koreksi mengembalikan saldo nasabah.
- `/pengelola/laporan` � laporan unit dengan filter tanggal dan unduhan CSV.
- `/pengelola/margin` � margin harga beli vs jual unit, termasuk margin terealisasi dan poin nasabah.

Impor CSV memakai `POST /unit/deposits/import/preview` untuk menampilkan ringkasan, rincian per setoran, dan error per baris sebelum tombol `Simpan impor` aktif. Penyimpanan tetap atomik: bila ada baris tidak valid, tidak ada setoran yang dibuat.

Pengelola mencatat berat per item; harga/kg tidak lagi diisi manual. `DepositForm` memuat harga acuan dari `GET /unit/waste-prices`, menampilkan harga read-only, menghitung estimasi total dari harga master, dan menonaktifkan simpan bila kombinasi material/kondisi belum memiliki harga. `useManagerUnit` memuat harga bersama data unit. Data selalu dibatasi ke unit pengelola; nasabah dan transaksi unit lain tidak ditampilkan.

## Endpoint yang Digunakan

| Halaman | Endpoint |
| --- | --- |
| Landing | `GET /stats/overview` |
| Dashboard | `GET /stats/overview`, `GET /stats/dashboard`, `GET /gis/boundaries`, `GET /gis/facilities` |
| Deteksi | `POST /detections`, `POST /detections/:id/estimations`, `GET /waste-classes` |
| Pemilahan | `GET /waste-classes` |
| Estimasi | `GET /waste-classes`, `POST /estimations` |
| Peta | `GET /gis/boundaries`, `GET /gis/facilities`, `GET /facilities/:id`, `GET /facilities/:id/materials`, `GET /facilities/:id/prices` |
| Rekomendasi | `GET /waste-classes`, `GET /gis/boundaries`, `GET /recommendations/facilities` |
| Kebakaran | `GET /kebakaran/ringkasan-eksekutif`, `GET /kebakaran/risiko-kelurahan`, `GET /kebakaran/hotspot-stdbscan`, `GET /kebakaran/pos-pemadam`, `GET /kebakaran/hidran`, `GET /kebakaran/hidran-presisi`, `GET /kebakaran/rekomendasi-hidran-baru`, `GET /kebakaran/statistik-grafik`, `GET /kebakaran/analisis-jarak-mitigasi`, `GET /gis/boundaries` |
| Hidran kebakaran (admin) | `POST /kebakaran/hidran-presisi`, `PATCH /kebakaran/hidran-presisi/:id_hidran` |
| Banjir | Tidak ada endpoint; data statis di `src/data/floodData.js` |
| Administrator | `GET /stats/overview`, `GET /facilities`, `POST /admin/auth/login`, `POST /admin/auth/logout`, `GET /admin/auth/me`, `PATCH /admin/facilities/:id`, `PATCH /admin/facilities/:id/materials/:materialId`, `PATCH /admin/prices/:id`, `GET /admin/material-mappings`, `PATCH /admin/material-mappings/:id`, `PATCH /admin/waste-classes/:id` |
| Harga acuan (admin) | `GET /admin/waste-prices`, `POST /admin/waste-prices`, `GET /admin/waste-prices/history` |
| Harga jual & margin (admin) | `GET /admin/waste-sell-prices`, `POST /admin/waste-sell-prices`, `GET /admin/waste-sell-prices/history`, `GET /admin/waste-price-margins` |
| Reward (admin) | `GET /admin/rewards`, `POST /admin/rewards`, `PATCH /admin/rewards/:id`, `GET /admin/rewards/redemptions`, `PATCH /admin/rewards/redemptions/:id`, `GET /admin/points/conversion-settings`, `PATCH /admin/points/conversion-settings`, `GET /admin/points/conversions`, `PATCH /admin/points/conversions/:id` |
| Masuk/Daftar | `POST /auth/login`, `POST /auth/register`, `GET /auth/me`, `POST /auth/logout`, `POST /auth/change-password`, `PATCH /auth/me`, `GET /units` |
| Pengguna (admin) | `GET /admin/users`, `GET /admin/users/stats`, `POST /admin/users/managers`, `POST /admin/users/nasabah`, `GET /admin/users/:id`, `PATCH /admin/users/:id`, `POST /admin/users/:id/reset-password`, `POST /admin/users/:id/verify`, `PATCH /admin/users/:id/status` |
| Unit (admin) | `GET /admin/units`, `GET /admin/units/options`, `POST /admin/units`, `GET /admin/units/:id`, `PATCH /admin/units/:id`, `POST /admin/units/:id/deactivate`, `GET /admin/audit` |
| Transaksi (super admin) | `GET /admin/transactions/summary`, `GET /admin/transactions/export`, `GET /admin/transactions/deposits`, `GET /admin/transactions/deposits/:id`, `GET /admin/transactions/withdrawals`, `GET /admin/transactions/withdrawals/:id`, `GET /admin/transactions/withdrawals/:id/proof`, `GET /admin/audit`, `GET /admin/audit/export` |
| Pengelola | `GET /unit/me`, `GET /unit/stats`, `GET /unit/nasabah`, `POST /unit/nasabah`, `GET /unit/nasabah/:id`, `POST /unit/nasabah/:id/verify`, `PATCH /unit/nasabah/:id/status`, `GET /unit/waste-prices`, `GET /unit/waste-price-margins`, `GET /unit/deposits`, `POST /unit/deposits`, `POST /unit/deposits/import`, `GET /unit/deposits/:id`, `POST /unit/deposits/:id/void`, `GET /unit/withdrawals`, `POST /unit/withdrawals/:id/pay`, `POST /unit/withdrawals/:id/reject`, `POST /unit/withdrawals/:id/reverse`, `GET /unit/withdrawals/:id/proof`, `GET /unit/transactions/summary`, `GET /unit/reports/summary`, `GET /unit/reports/export` |
| Notifikasi | GET /notifications, PATCH /notifications/:id/read, POST /notifications/read-all |
| Email (super admin) | `GET /admin/emails/summary`, `GET /admin/emails` |
| Nasabah | `GET /nasabah/me`, `GET /nasabah/growth`, `GET /nasabah/bank-accounts`, `POST /nasabah/bank-accounts`, `DELETE /nasabah/bank-accounts/:id`, `PATCH /nasabah/bank-accounts/:id/primary`, `GET /nasabah/deposits`, `GET /nasabah/deposits/:id`, `GET /nasabah/ledger`, `GET /nasabah/withdrawals`, `POST /nasabah/withdrawals`, `POST /nasabah/withdrawals/:id/cancel`, `GET /nasabah/withdrawals/:id/proof`, `GET /nasabah/rewards`, `GET /nasabah/rewards/redemptions`, `POST /nasabah/rewards/:id/redeem`, `GET /nasabah/points`, `GET /nasabah/points/conversions`, `POST /nasabah/points/conversions` |

## Keterbatasan yang Ditampilkan

- Sebagian besar satuan harga belum tersedia; estimasi nilai hanya dihitung untuk harga yang sudah diverifikasi dengan satuan berat.
- 116 dari 526 fasilitas tidak memiliki koordinat.
- 34 fasilitas berada di luar batas administrasi Jakarta Barat dan diberi penanda.
- Jarak rekomendasi adalah jarak garis lurus.
- Harga acuan bank sampah dimulai kosong setelah migrasi `016`; tidak ada seed harga. Setoran langsung ditolak `409 PRICE_UNAVAILABLE` dan baris CSV ditolak sampai administrator mengisi harga untuk kombinasi material/kondisi pada tanggal berlaku.
- Harga acuan bersifat append-only: koreksi dilakukan dengan versi baru, bukan edit atau hapus. Versi yang sudah dipakai setoran dilindungi foreign key.
- Setoran mundur memakai harga pada tanggal bisnis `deposited_at` (Asia/Jakarta), bukan harga saat data dimasukkan.
- Kolom `harga_per_kg` pada CSV bersifat opsional; bila diisi harus sama dengan harga master dan tidak menggantikan harga master.
- Status verifikasi pada peta adalah ringkasan verifikasi data material/harga, bukan status verifikasi entitas fasilitas.
- Administrator dapat membuat fasilitas, mengubah data inti fasilitas, menonaktifkan fasilitas, mengelola status operasional, penerimaan dan verifikasi material, satuan dan verifikasi harga, pemetaan material ke kelas sampah, serta instruksi pemilahan dan penanganan. Penghapusan permanen fasilitas belum tersedia; gunakan penonaktifan.
- Deteksi memerlukan layanan AI yang berjalan dan dibatasi 10 permintaan per menit per alamat IP.
- Pencairan saldo diproses manual oleh pengelola; tidak ada transfer otomatis atau payment gateway.
- Setoran tidak diedit/dihapus; koreksi dilakukan dengan pembatalan dan alasan. Pembatalan ditolak bila saldo nasabah tidak mencukupi. Pencairan `paid` hanya dapat dikoreksi bila transfer gagal/batal; status menjadi `reversed` dan saldo dikembalikan.
- Bukti transfer orphan dibersihkan oleh 
pm run db:cleanup; belum ada retensi otomatis untuk berkas yang masih dirujuk transaksi.
- Ekspor CSV memuat seluruh baris pada periode terpilih; UI menyarankan filter tanggal untuk unit besar. Pengawasan super admin menyediakan CSV rekap unit, setoran, dan pencairan.
- Audit log dapat difilter berdasarkan aksi, tipe entitas, dan rentang tanggal serta diekspor ke CSV sesuai filter.
- Notifikasi tersedia di dalam aplikasi (lonceng topbar); salinan email dikirim bila backend dikonfigurasi SMTP dan akun memiliki email. Notifikasi perubahan harga acuan untuk nasabah hanya dibuat in-app agar tidak membanjiri email. WhatsApp tidak digunakan karena berbayar per pesan template.
- Reward mengurangi poin tanpa mengubah saldo rupiah; konversi poin menambah saldo setelah disetujui admin. Belum ada kedaluwarsa otomatis pengajuan `pending`, batas jumlah `pending`, atau notifikasi pengajuan baru ke admin. Stok reward `null` berarti tidak terbatas. Fitur konversi default nonaktif sampai admin mengisi rate.
- Saldo dan ledger diperbarui oleh backend dalam satu transaksi; belum ada trigger database untuk penulisan manual di luar service.
- NIK hanya ditampilkan dalam bentuk empat digit terakhir. NIK lengkap tidak pernah dikirim ke browser.
- Pengelola unit tidak dapat melihat atau mengubah nasabah di luar unitnya; percobaan tersebut ditolak backend.
- Koordinat pos pemadam pada halaman kebakaran adalah perkiraan dari centroid kelurahan, bukan lokasi asli.
- Jarak pada halaman kebakaran adalah jarak garis lurus, bukan jarak tempuh.
- 53 dari 141 hidran presisi masih berstatus `Perlu Verifikasi`; 1 titik rusak (`HDR-JB-138`).
- Re-import database kebakaran mereset perubahan admin hidran ke snapshot CSV.
- Status jangkauan pada tabel hotspot adalah snapshot model; statistik cakupan live dihitung dari view.
- Data banjir hanya mencakup empat periode; data 2021 dan 2022 tidak tersedia.
- Kelurahan "tidak tercatat" pada data banjir belum bisa dibedakan antara jarang banjir dan pelaporan kurang lengkap.
- Batas kelurahan pada peta banjir disederhanakan, dan peta tidak memuat jalan atau sungai.
- Sebagian koordinat titik rawan 2024 bergeser ke kelurahan sebelah; rincian menampilkan hitungan menurut nama dan menurut koordinat.
- Bila `GET /stats/overview` gagal, landing page menampilkan ringkasan fallback dan tidak menampilkan angka pengganti.

## Build dan Verifikasi

```powershell
cd frontend
npm run build
npm run preview
npm run test:e2e
```

Build produksi menghasilkan `dist/`. Pratinjau memakai port 4173 dan memproksikan `/api` ke `http://localhost:3000`.

`npm run test:e2e` menjalankan Playwright dengan kanal Microsoft Edge yang terpasang pada mesin. Pengujian memakai backend pada port 3100 dan Vite pada port 5273 melalui `VITE_PROXY_TARGET`, sehingga tidak bergantung pada server pengembangan yang sedang berjalan. Batas rate limit server uji dinaikkan melalui `RATE_LIMIT_MAX`, `LOGIN_RATE_LIMIT_MAX`, dan `REGISTER_RATE_LIMIT_MAX` agar suite panjang tidak terblokir. Konfigurasi membuat akun admin serta fasilitas uji sementara melalui skrip backend, lalu menghapus seluruh data uji setelah tes selesai. Spesifikasi transaksi juga membuat unit, pengelola, dan nasabah sementara beserta bukti transfer, lalu membersihkannya di akhir. Spesifikasi reward membuat unit, pengelola, nasabah, harga, dan reward sementara melalui fixture khusus, lalu membersihkannya di akhir.

Verifikasi frontend:

- `npm run build` berhasil pada 3 Desember 2026 dan menghasilkan 182 modul, termasuk halaman masuk, daftar, ganti password, sub-halaman nasabah/pengelola, halaman administrator terpisah (ringkasan, daftar fasilitas, verifikasi fasilitas, pemetaan material, harga acuan, margin harga beli vs jual, reward dan konversi saldo), halaman margin pengelola, halaman reward/konversi nasabah, halaman publik info harga, pengguna, unit RT/RW, hidran kebakaran, serta panel setoran/pencairan, pengawasan transaksi, email notifikasi, dan audit log. Landing page sekitar 24 KB, halaman banjir sekitar 63 KB, dashboard sekitar 17 KB, dan halaman kebakaran sekitar 254 KB karena Chart.js.
- Render headless Microsoft Edge pada mode pengembangan dan pratinjau produksi berhasil untuk landing page, dashboard, deteksi, pemilahan, estimasi, peta, rekomendasi, kebakaran, banjir, ringkasan administrator, daftar fasilitas, verifikasi fasilitas, pemetaan material, dan halaman 404.
- Landing page menampilkan ringkasan fasilitas dari API, kartu layanan, alur penggunaan, dan CTA ke dashboard.
- Dashboard menampilkan 526 fasilitas, komposisi BSU/TPS3R/BSI, kesiapan koordinat/harga/material, fasilitas per kecamatan termasuk 262 `Belum terisi`, serta peta ringkas Leaflet 240px dengan 410 titik.
- Peta menampilkan 410 fasilitas berkoordinat.
- Halaman kebakaran menampilkan 56 kelurahan, 20 risiko tinggi, 225 hotspot (130 klaster, 95 noise), 21 pos, 91 unit hidran, 141 hidran presisi, 200 blind spot, dan 20 usulan hidran. Filter kategori Tinggi menyisakan 20 kelurahan, opsi hanya klaster aktif menyisakan 130 hotspot, dan grafik analitik tampil di bawah peta.
- Playwright: 51 tes lulus pada 3 Desember 2026, mencakup alur reward end-to-end (katalog, penukaran, persetujuan, penolakan, pengembalian poin/stok, notifikasi), landing page tanpa sidebar, ilustrasi hero dan section dampak, layout landing mobile, CTA landing ke dashboard, kartu layanan ke deteksi, kartu banjir ke halaman banjir, menu mobile landing, fallback statistik landing, pengalihan halaman admin ke formulir masuk, formulir masuk dengan email atau nomor HP, penolakan password salah, login berhasil, navigasi halaman administrator terpisah (ringkasan, daftar fasilitas, verifikasi, pemetaan material), pengalihan ke halaman masuk setelah keluar, pengawasan transaksi, email notifikasi, dan audit log super admin termasuk unduhan CSV pengawasan, unduhan CSV audit, dan filter tanggal audit, alur setoran pengelola dan pencairan nasabah dengan bukti transfer, penolakan dan koreksi pencairan beserta pengembalian saldo, impor setoran massal CSV termasuk pratinjau, unduhan template, dan penolakan berkas tidak valid, pembuatan/verifikasi nasabah pengelola dan pembatalan setoran, pembatalan pencairan nasabah dan pembatalan setoran hasil impor, pembuatan dan perubahan fasilitas oleh administrator, verifikasi status fasilitas, verifikasi material, verifikasi harga, pemetaan material ke kelas sampah, logout, pemilihan titik rekomendasi melalui klik peta, status material dan filter fasilitas terverifikasi pada rekomendasi, pemblokiran harga belum terverifikasi pada estimasi, rekomendasi per objek dan gambar asli pada deteksi, pengelompokan berat total per kelas pada estimasi deteksi, fallback instruksi pemilahan, hero dashboard, diagram komposisi/kesiapan/kecamatan, tautan peta ringkas, layout dashboard mobile, filter material pada peta, status verifikasi data fasilitas pada peta, geolokasi pengguna pada peta, sidebar ringkas, navigasi sidebar per peran ke sub-halaman nasabah/pengelola, penyembunyian Estimasi untuk nasabah, penyimpanan berat dan estimasi per objek deteksi, pemilihan opsi harga berdasarkan fasilitas dan material, ringkasan kebakaran, filter risiko kebakaran, detail kelurahan, penyembunyian noise hotspot, peta banjir, layout banjir mobile tanpa overflow, rincian kelurahan, filter kecamatan, pencarian kelurahan, pengaturan ulang filter, pergantian lapisan peta, titik rawan 2024, serta pembuatan versi harga acuan, grafik tren, riwayatnya di `/admin/harga-sampah`, dan halaman publik `/info-harga`, serta level dan grafik pertumbuhan setoran nasabah.
- E2E kebakaran v3: 4 tes lulus, mencakup ringkasan 20 risiko tinggi, filter klaster/blind spot, layer hidran/usulan/radius, grafik Chart.js, detail usulan hidran, halaman `/admin/kebakaran`, serta pembukaan form tambah/ubah hidran.
- E2E reward dan konversi: 1 tes lulus, mencakup deposit pengelola, pembuatan/pengubahan reward admin, penukaran nasabah, persetujuan/penolakan admin, pengembalian poin/stok, pengaturan konversi saldo, pengajuan konversi, persetujuan konversi, dan notifikasi in-app.
- Backend: 160 tes lulus pada 3 Desember 2026, termasuk 12 subtes reward (katalog, penukaran, approval, reject, void guard, notifikasi) dan 8 subtes konversi poin (pengaturan, snapshot rate, approval, reject, ledger, void guard), 8 tes harga acuan global (matriks, versi, riwayat, berita harga publik, snapshot setoran, penolakan tanpa harga, CSV), 9 tes margin/poin (harga jual, margin setoran, poin nasabah, dasbor admin/pengelola, void menghapus margin, audit harga jual, aturan poin), level nasabah dan grafik pertumbuhan setoran, 7 tes kebakaran v3 (hidran presisi, rekomendasi, statistik grafik, otorisasi tulis, duplikat 15 m, update 404), pratinjau dan impor setoran massal CSV, ledger append-only, laporan status email, kirim ulang email, preferensi email, healthcheck liveness/readiness, rate limiter, antrean email notifikasi dan koreksi pencairan paid, agregat `/stats/dashboard`, estimasi per objek deteksi, pemblokiran harga belum terverifikasi, prioritas harga terverifikasi, filter material, status material dan filter `verified_only` pada rekomendasi, sanitasi query Express 5, ringkasan verifikasi data pada GIS, pemetaan material, instruksi pemilahan, autentikasi, CRUD fasilitas administrator, verifikasi administrator, identitas tiga tingkat (registrasi, login nomor HP, password sementara, verifikasi nasabah, isolasi unit, NIK bermasker), setoran sampah, pembatalan setoran, ledger saldo, konsistensi saldo dan rekonsiliasi, pencairan manual dengan bukti transfer, isolasi transaksi antar-unit, pengawasan super admin lintas unit, ekspor CSV pengawasan, ekspor CSV audit, filter tanggal audit, pengecualian fasilitas nonaktif dari rekomendasi, sembilan endpoint baca dan dua endpoint tulis kebakaran.
- E2E Playwright sudah mencakup alur masuk administrator, pengelolaan harga acuan, grafik tren, dan riwayatnya, katalog/penukaran/approval reward, pengaturan dan approval konversi poin ke saldo, pengawasan transaksi/email/audit super admin, setoran tanpa input harga manual, pratinjau dan impor setoran massal CSV tanpa kolom harga wajib beserta unduhan template dan penolakan berkas tidak valid, pencairan, pembatalan pencairan, void setoran manual maupun hasil impor, notifikasi in-app termasuk preferensi email, serta tampilan panel laporan dan tautan CSV. Unduhan CSV laporan, halaman daftar, ganti password, pengguna, dan unit RT/RW masih diverifikasi melalui build frontend dan tes integrasi backend.
- Verifikasi 3 Desember 2026: backend 160 tes lulus, build 182 modul berhasil, full E2E 51 tes lulus (termasuk reward dan konversi poin end-to-end, serta pemilih rentang grafik pertumbuhan 12/24 bulan).

## Deployment

1. Jalankan `npm run build`.
2. Sajikan isi `dist/` melalui web server statis dengan fallback SPA ke `index.html`.
3. Arahkan `/api` ke backend melalui reverse proxy, atau isi `VITE_API_BASE_URL` sebelum build.
4. Pastikan HTTPS aktif agar geolokasi dan cookie `Secure` dapat digunakan.
5. Setel `NODE_ENV=production`, `JWT_SECRET`, dan `CORS_ORIGIN` pada backend.
6. Tempatkan frontend dan API pada situs yang sama atau subdomain satu situs. Cookie sesi memakai `SameSite=Lax` sehingga tidak dikirim pada permintaan lintas situs.
7. Jadwalkan `npm run db:cleanup` di backend untuk membersihkan sesi kedaluwarsa, notifikasi lama, dan bukti transfer orphan.













