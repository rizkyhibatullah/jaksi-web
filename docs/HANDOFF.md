# Handoff Konteks Proyek

> **Cara pakai:** Di sesi baru, minta agen membaca `AGENTS.md`, file ini, dan dokumentasi di `docs/` sebelum melakukan perubahan. Jangan mengandalkan riwayat chat lama.

Terakhir diperbarui: 4 Desember 2026 (Penyegaran landing page publik: section bank sampah digital, tanya jawab, label bagian bernomor, CTA pendaftaran nasabah, navigasi hash yang berfungsi dari halaman publik lain, dan aturan cetak untuk animasi reveal. Sebelumnya: fitur tukar poin/reward dan konversi poin ke saldo, katalog reward global, penukaran reward, konversi poin ke saldo dengan approval admin, pengaturan rate oleh admin, snapshot rate, pengembalian poin/stok, notifikasi in-app, serta migrasi `019` dan `020`. Rename aplikasi ditunda atas permintaan pengguna).

## 1. Ringkasan Produk

JAKSI (Jakarta Siaga) adalah aplikasi web pemilahan sampah berbasis YOLO11s dan GIS untuk Jakarta Barat. Ruang lingkup diperluas menjadi **Bank Sampah Digital Berbasis Unit RT/RW**:

- Nasabah menabung sampah dalam rupiah.
- Pengelola unit RT/RW mencatat setoran dan memproses pencairan manual.
- Super admin mengawasi pengguna, unit, transaksi lintas unit, dan audit log.
- NIK dilindungi; bukan identifier login.

Stack:

- Backend: Node.js 22, Express 5, PostgreSQL/PostGIS, `pg`, JWT + cookie httpOnly, bcrypt.
- Frontend: Vue 3, Pinia, Vue Router, Vite, Tailwind.
- AI service: Python/FastAPI + YOLO11s (terpisah).
- E2E: Playwright + Microsoft Edge.

## 2. Status Saat Ini

Sudah selesai:

- Identitas tiga tingkat: `super_admin`, `module_admin`, `unit_manager`, `nasabah`.
- Login email/nomor HP, registrasi nasabah, verifikasi, password sementara.
- Isolasi data per unit RT/RW.
- NIK hash HMAC-SHA256 + enkripsi AES-256-GCM + masking `nik_last4`.
- Setoran sampah multi-item dengan snapshot harga/kg.
- Harga acuan bank sampah global per kelas material × kondisi (`clean`, `mixed`, `contaminated`), versi append-only per `effective_from`, snapshot pada item setoran, halaman admin `/admin/harga-sampah` beserta grafik tren dan riwayat, dan harga read-only pada formulir/impor CSV pengelola.
- Ledger saldo rupiah dan saldo `nasabah_profiles.balance`.
- Pencairan manual: pengajuan, tahan saldo, bayar dengan bukti transfer, tolak/batal + refund.
- Koreksi pencairan yang sudah `paid`: status `reversed`, ledger `withdrawal_reversal`, saldo kembali, audit log + notifikasi.
- Void setoran dengan ledger `deposit_reversal`.
- Laporan unit + ekspor CSV (`deposits`, `withdrawals`, `nasabah`).
- Notifikasi in-app + lonceng topbar + tandai dibaca, termasuk notifikasi perubahan harga acuan ke pengelola unit aktif dan nasabah aktif saat versi baru menggantikan versi sebelumnya (khusus nasabah, notifikasi harga bersifat in-app tanpa email).
- Berita harga read-only publik di `/info-harga` yang menampilkan versi harga terbaru lintas material/kondisi beserta harga sebelumnya dan selisihnya.
- Level nasabah (Bronze/Silver/Gold/Platinum/Diamond) berbasis total nilai setoran valid dan grafik pertumbuhan setoran 12/24 bulan di ringkasan nasabah.
- Harga jual global append-only per material × kondisi, terpisah dari harga beli, dengan snapshot pada item setoran. Harga jual opsional; setoran tanpa harga jual tetap dapat dicatat.
- Margin harga beli vs jual: margin per item/setoran, periode terealisasi, dan dasbor `/admin/margin` serta `/pengelola/margin` (read-only untuk pengelola).
- Poin otomatis nasabah berbasis margin: `floor(total_margin / 1000)` per setoran `posted`, ditampilkan pada ringkasan nasabah, riwayat setoran, notifikasi setoran, dan dasbor margin. Void setoran otomatis mengeluarkan margin/poin dari ringkasan.
- Tukar poin/reward: katalog reward global (poin, stok opsional, status aktif), penukaran oleh nasabah aktif, riwayat penukaran, approval/tolak admin, pengembalian stok saat reject, serta notifikasi in-app. Poin pending dan fulfilled mengurangi poin tersedia; poin bukan saldo dan hanya masuk ke saldo melalui konversi yang disetujui.
- Konversi poin ke saldo: pengajuan nasabah dengan rate dan batas yang diatur admin, poin ditahan saat pending, approval menambah saldo rupiah melalui ledger `point_conversion`, reject mengembalikan poin, snapshot rate per pengajuan, riwayat nasabah, antrean admin, audit, dan notifikasi in-app. Fitur default nonaktif sampai rate diatur.
- Notifikasi email opsional via SMTP melalui antrean `notification_email_outbox`, dispatcher otomatis + `npm run db:send-emails`.
- Pengawasan transaksi lintas unit dan audit log untuk `super_admin`.
- Pembersihan operasional: sesi, notifikasi lama, antrean email lama, bukti transfer orphan.
- Trigger konsistensi saldo + skrip rekonsiliasi `balance_entries` dan `nasabah_profiles.balance`.
- Ekspor CSV pengawasan lintas unit (`deposits`, `withdrawals`, `summary`) dan filter tanggal audit log.
- Ekspor CSV audit log sesuai filter aksi, tipe entitas, dan rentang tanggal.
- Impor setoran massal CSV oleh pengelola unit: pratinjau tanpa menulis data, validasi penuh, atomik, pengelompokan multi-item, isolasi unit, dan unduhan template dari UI.
- Ledger append-only: `UPDATE`/`DELETE`/`TRUNCATE` pada `balance_entries` ditolak; pemeliharaan data uji memakai `withLedgerMaintenance()`.
- Laporan status email: super admin melihat rekap antrean per status + daftar penerima/error; pengguna melihat `email_status` pada notifikasi in-app.
- Hardening deployment: healthcheck liveness/readiness, rate limit login/register yang dapat dikonfigurasi, dukungan `TRUST_PROXY`, dan panduan backup/restore di `docs/deployment.md`.
- Preferensi email per pengguna (`email_notifications_enabled`) dan kirim ulang manual email `failed` dari laporan admin beserta audit log.
- Sesi aman: cookie login berupa cookie sesi (menutup browser = logout), idle timeout server-side `SESSION_IDLE_MINUTES` (default 30 menit) berbasis `admin_sessions.last_seen_at`, redirect otomatis ke `/masuk` saat 401, dan logout tersinkron antar-tab.
- Navigasi sidebar berbasis peran: tamu memakai menu publik; nasabah mendapat Tabungan (Ringkasan, Setoran, Pencairan) + Edukasi (Deteksi, Panduan); pengelola unit mendapat Ringkasan, Nasabah, Setoran, Pencairan, dan Laporan; `module_admin` mendapat Ringkasan, Data Fasilitas, Bank Sampah (Harga Acuan), serta Pengguna & Unit; `super_admin` menambah Lingkungan serta Pengawasan (Transaksi/Email/Audit). Estimasi disembunyikan dari alur Deteksi dan Panduan untuk nasabah.
- Halaman administrator dipecah: `/admin` (ringkasan + pintasan), `/admin/fasilitas` (daftar/tambah/ubah), `/admin/fasilitas/:id/verifikasi` (material & harga), `/admin/taksonomi` (pemetaan material + instruksi), dan `/admin/harga-sampah` (harga acuan global + riwayat). Panel login internal lama di `AdminView.vue` dihapus; login tetap melalui `/masuk`.
- Modul kebakaran v3.0.0: 141 hidran presisi, 20 usulan hidran baru MCLP, 200 blind spot >200 m, analisis radius 100/200 m, endpoint hidran/rekomendasi/statistik, grafik Chart.js, serta halaman admin `/admin/kebakaran` untuk tambah/edit dan verifikasi hidran.

Hasil verifikasi terakhir:

- Backend: **160 tes lulus, 0 gagal** (`npm test`, 3 Desember 2026; termasuk 12 subtes reward dan 8 subtes konversi poin, 8 tes harga acuan global, 9 tes harga jual/margin/poin, notifikasi perubahan harga ke pengelola dan nasabah, berita harga publik, level nasabah dan grafik pertumbuhan setoran, 7 tes kebakaran, endpoint hidran presisi/rekomendasi/statistik, otorisasi tulis hidran, validasi, duplikat 15 m, dan update 404).
- Database kebakaran: `db:kebakaran:verify` lulus untuk 56 kelurahan (20/12/24), 225 hotspot, 200 blind spot, 141 hidran presisi (87/53/1), 20 rekomendasi, 21 pos, dan 0 geometri kosong.
- Frontend build: **185 modul, berhasil** (`npm run build`, 4 Desember 2026; termasuk halaman reward nasabah/admin, panel katalog, antrean penukaran, pengaturan konversi, antrean konversi, margin admin/pengelola, harga acuan, grafik tren, info harga, level, grafik pertumbuhan 12/24 bulan, dan poin nasabah, serta section landing bank sampah digital dan tanya jawab).
- E2E: **52 dari 53 tes lulus** (`npm run test:e2e`, 4 Desember 2026), termasuk alur reward dan konversi poin end-to-end, 6 tes transaksi (termasuk pemilih rentang grafik pertumbuhan 12/24 bulan), serta suite landing, dashboard, peta, estimasi, kebakaran, banjir, dan UI. Satu kegagalan pada `rewards.spec.js`: selector `Catatan (opsional)` ambigu karena konversi poin sudah aktif di DB lokal sebelum tes berjalan; 13 tes landing lulus.
- Migrasi utama `001` sampai `020` sudah diterapkan.
- Migrasi kebakaran `001` dan `002` sudah diterapkan.
- `npm run db:reconcile-balances` pada 25 November 2026: 0 drift.

## 3. Peran dan Hak Akses

| Peran | Akses utama |
| --- | --- |
| `super_admin` | Semua modul, pengguna, unit, transaksi lintas unit, audit log |
| `module_admin` | Verifikasi data fasilitas, pengguna, unit, harga beli/jual bank sampah, katalog reward, pengaturan dan antrean konversi poin, antrean penukaran reward, margin; tanpa audit/oversight super admin |
| `unit_manager` | Nasabah, setoran, pencairan, laporan unit sendiri; harga, margin, dan reward/konversi hanya baca/tidak mengelola |
| `nasabah` | Profil, rekening, riwayat setoran/pencairan, katalog reward, penukaran reward, konversi poin ke saldo, notifikasi sendiri |

Middleware: `requireAuth`, `requireRole`, `requirePasswordChanged`, `requireActiveNasabah`.

## 4. Alur Bisnis Penting

- Registrasi warga: status `pending`; pengelola verifikasi menjadi `active`.
- Setoran: hanya pengelola untuk nasabah `active` di unitnya; pengelola tidak mengisi harga. Harga beli/kg diambil dari harga global pada tanggal bisnis `deposited_at` (Asia/Jakarta), disimpan sebagai snapshot (`unit_price`, `price_reference_id`, `price_effective_from`), dan total = `round(berat_kg × unit_price)` per item. Kombinasi tanpa harga beli ditolak `409 PRICE_UNAVAILABLE`; impor CSV menolak baris tersebut. Bila harga jual tersedia pada tanggal itu, item juga menyimpan `sell_price`, `sell_amount`, dan `margin_amount`; setoran menyimpan `total_margin` dan `points_earned = floor(total_margin / 1000)`.
- Pencairan: satu pengajuan `pending` per nasabah; saldo ditahan saat pengajuan; pembayaran wajib bukti JPG/PNG.
- Void setoran: tidak menghapus data; membuat entri `deposit_reversal`; ditolak jika saldo tidak cukup atau poin setoran sudah terpakai (`409 POINTS_IN_USE`).
- Penolakan/pembatalan pencairan: refund melalui `withdrawal_refund`.
- Koreksi pencairan `paid` (transfer gagal/batal di bank): status `reversed`, saldo kembali melalui `withdrawal_reversal`, bukti transfer tetap disimpan.
- Harga beli/jual: versi baru per `(waste_class_id, condition, effective_from)`, tanpa edit/hapus. Versi aktif adalah baris terbaru dengan `effective_from <= tanggal`; tanggal mulai duplikat ditolak `409 CONFLICT`. Pembuatan versi dicatat sebagai `waste_price_created` atau `waste_sell_price_created`.
- Poin: hanya setoran `posted` yang dihitung; void otomatis menghapus kontribusi margin/poin. Poin bukan saldo dan tidak dapat dicairkan.
- Reward: nasabah aktif menukar poin dengan reward aktif; stok `NULL` berarti tidak terbatas. Stok dipotong saat pengajuan (`pending`), penolakan mengembalikan stok, persetujuan tidak mengembalikan stok. Poin pending dan fulfilled mengurangi poin tersedia; reject mengembalikan poin. Nama reward disimpan sebagai snapshot pada penukaran.
- Konversi poin ke saldo: admin mengaktifkan fitur dan mengatur rate/minimum/maksimum. Nasabah mengajukan jumlah poin; poin ditahan saat `pending`. Approval menambah saldo rupiah melalui `balance_entries` (`point_conversion`) dan tidak mengubah poin lagi; reject mengembalikan poin. Rate disimpan sebagai snapshot per pengajuan. Fitur default nonaktif tanpa rate.
- Semua perubahan finansial memakai transaksi DB dan audit log.

## 5. Database

Migrasi:

1. `001_extensions.sql`
2. `002_schema.sql`
3. `003_indexes.sql`
4. `004_detection_annotated_image.sql`
5. `005_admin_auth.sql`
6. `006_identity_units.sql`
7. `007_transactions.sql`
8. `008_deposit_voids.sql`
9. `009_notifications.sql`
10. `010_balance_integrity.sql`
11. `011_withdrawal_reversals.sql`
12. `012_notification_email_outbox.sql`
13. `013_balance_entries_append_only.sql`
14. `014_email_notification_preferences.sql`
15. `015_session_idle_timeout.sql`
16. `016_waste_price_master.sql`
17. `017_waste_price_notifications.sql`
18. `018_waste_sell_prices_and_points.sql`
19. `019_rewards_and_redemptions.sql`
20. `020_point_conversions.sql`

Database kebakaran terpisah `pilahin_kebakaran` memakai migrasi `001_schema.sql` dan `002_kebakaran_hidran_v3.sql`. Migrasi `002` menambahkan atribut risiko/hotspot v3, `tb_titik_hidran_presisi`, `tb_rekomendasi_hidran_baru`, dan `vw_cakupan_hidran_kejadian_jakbar`.

Tabel penting tambahan:

- `admin_users` menyimpan semua peran (nama lama dipertahankan untuk kompatibilitas).
- `admin_sessions` sesi JWT.
- `waste_units` unit RT/RW dan pengelola.
- `nasabah_profiles` profil + saldo rupiah + status.
- `bank_accounts` rekening pencairan.
- `waste_deposits`, `waste_deposit_items` (termasuk snapshot harga beli/jual, `margin_amount`, `total_margin`, dan `points_earned`).
- `waste_price_references` versi harga beli global per kelas/kondisi/tanggal.
- `waste_sell_price_references` versi harga jual global per kelas/kondisi/tanggal.
- `balance_entries` ledger bertanda dengan `balance_after`.
- `withdrawals` + snapshot rekening + `proof_path`.
- `rewards` katalog reward global dengan `points_cost`, `stock` (NULL = tidak terbatas), dan `is_active`.
- `reward_redemptions` riwayat penukaran dengan snapshot nama reward, poin, status, dan pemroses.
- `point_conversion_settings` pengaturan tunggal konversi poin: status aktif, rate rupiah/poin, minimum, dan maksimum per pengajuan.
- `point_conversions` pengajuan konversi poin ke saldo dengan snapshot rate, nilai rupiah, status, pemroses, dan referensi entri ledger.
- `notifications`.
- `notification_email_outbox` antrean email notifikasi.
- `audit_logs`.

Aturan integritas:

- Saldo tidak boleh negatif.
- `balance_after` wajib sama dengan saldo saat ini + `amount`; trigger menyelaraskan `nasabah_profiles.balance` dan menolak perubahan manual yang tidak sesuai ledger terakhir.
- Satu pencairan `pending` per nasabah.
- Ledger unik per `(reference_type, reference_id, entry_type)`.
- Setoran/pencairan tidak dihapus; koreksi dengan status/ledger pembalik.
- `balance_entries` append-only: `UPDATE`/`DELETE`/`TRUNCATE` ditolak trigger; pemeliharaan data uji memakai `withLedgerMaintenance()` dengan GUC lokal.
- Status pencairan `reversed` menyimpan `reversal_reason`, `reversed_at`, dan `reversed_by`.
- Harga beli dan harga jual unik per `(waste_class_id, condition, effective_from)`; referensi harga pada item setoran memakai `ON DELETE RESTRICT`; setoran lama boleh `NULL`.
- `total_margin` setoran `NULL` bila ada item tanpa harga jual; tidak pernah dianggap nol. `points_earned` hanya berasal dari margin positif (`floor(total_margin / 1000)`).
- Harga jual opsional saat setoran; harga beli tetap wajib.
- Reward unik berdasarkan `lower(name)`; `points_cost > 0`; `stock NULL` atau `>= 0`; penukaran hanya `pending -> fulfilled/rejected` dan tidak dihapus.
- `reward_redemptions.reward_id` memakai `ON DELETE RESTRICT`; penukaran menyimpan `reward_name` sebagai snapshot.
- Penukaran `pending`/`fulfilled` mengurangi poin tersedia; `processed_at` dan `processed_by` wajib terisi untuk status final.
- Konversi `pending`/`fulfilled` juga mengurangi poin tersedia; `fulfilled` wajib memiliki `balance_entry_id`, `rejected` tidak. `cash_amount = points_spent × rupiah_per_point`.
- Saldo hasil konversi hanya boleh masuk melalui `balance_entries` dengan `entry_type`/`reference_type` `point_conversion`; konversi tidak dihapus.
- NIK asli tidak disimpan plaintext.

## 6. Backend

Lokasi utama:

- `backend/src/routes/` — route per domain.
- `backend/src/controllers/` — controller tipis.
- `backend/src/services/` — logika bisnis.
- `backend/src/repositories/` — query SQL.
- `backend/src/validators/` — express-validator.
- `backend/src/middlewares/` — auth, validate, upload, rate limit, error handler.
- `backend/src/utils/` — crypto, csv, fileStorage, response, httpError.

Endpoint domain utama:

- `/api/v1/auth` — login, register, me, logout, change-password.
- `/api/v1/admin/users`, `/admin/units`, `/admin/audit`, `/admin/transactions`, `/admin/emails`, `/admin/waste-prices` (GET/POST) + `/admin/waste-prices/history`, `/admin/waste-sell-prices` (GET/POST) + history, `/admin/waste-price-margins`, `/admin/rewards` (GET/POST/PATCH) + `/admin/rewards/redemptions` (GET/PATCH), `/admin/points/conversions` (GET/PATCH) + `/admin/points/conversion-settings` (GET/PATCH).
- `/api/v1/unit` — pengelola: nasabah, harga beli read-only (`GET /unit/waste-prices`), margin unit (`GET /unit/waste-price-margins`), setoran, pencairan, laporan.
- `/api/v1/nasabah` — profil, level, poin margin (`points` pada `GET /nasabah/me`), grafik pertumbuhan (`GET /nasabah/growth`), rekening, setoran, ledger, pencairan, katalog reward (`GET /nasabah/rewards`), riwayat penukaran (`GET /nasabah/rewards/redemptions`), penukaran (`POST /nasabah/rewards/:id/redeem`), ringkasan poin/konversi (`GET /nasabah/points`), riwayat konversi (`GET /nasabah/points/conversions`), pengajuan konversi (`POST /nasabah/points/conversions`).
- `/api/v1/notifications`.
- Modul lama: `/facilities`, `/detections`, `/gis`, `/kebakaran`, dll.
- Kebakaran v3: `GET /kebakaran/hidran-presisi`, `GET /kebakaran/rekomendasi-hidran-baru`, `GET /kebakaran/statistik-grafik`, `POST /kebakaran/hidran-presisi`, dan `PATCH /kebakaran/hidran-presisi/:id_hidran` (tulis khusus admin).

Konfigurasi penting di `.env` (lihat `.env.example`):

- `JWT_SECRET`, `JWT_EXPIRES_HOURS`, `SESSION_IDLE_MINUTES`, `AUTH_COOKIE_NAME`
- `NIK_ENCRYPTION_KEY` (disarankan minimal 32 karakter)
- `NASABAH_DEFAULT_PASSWORD`
- `WITHDRAWAL_STORAGE_DIR`, `WITHDRAWAL_MAX_UPLOAD_MB`
- `DEPOSIT_IMPORT_MAX_UPLOAD_MB`, `DEPOSIT_IMPORT_MAX_ROWS`
- `SESSION_RETENTION_DAYS`, `NOTIFICATION_RETENTION_DAYS`, `WITHDRAWAL_ORPHAN_AGE_HOURS`
- `LOGIN_RATE_LIMIT_MAX`, `REGISTER_RATE_LIMIT_MAX`, `TRUST_PROXY`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `APP_PUBLIC_URL`
- `EMAIL_DISPATCH_INTERVAL_SECONDS`, `EMAIL_MAX_ATTEMPTS`, `EMAIL_RETRY_DELAY_SECONDS`

Catatan: bila `NIK_ENCRYPTION_KEY` kosong, kunci diturunkan dari `JWT_SECRET`; mengganti `JWT_SECRET` membuat NIK lama tidak dapat didekripsi.

## 7. Frontend

Route penting:

- `/masuk`, `/daftar`, `/ganti-password`
- `/nasabah` — ringkasan tabungan dan rekening
- `/nasabah/setoran` — riwayat setoran
- `/nasabah/pencairan` — pengajuan dan riwayat pencairan
- `/nasabah/reward` — katalog reward, poin tersedia, konversi poin ke saldo, riwayat penukaran, dan riwayat konversi
- `/pengelola` — ringkasan unit dan statistik
- `/pengelola/nasabah` — daftar, filter, pembuatan, verifikasi, dan status nasabah
- `/pengelola/setoran` — formulir setoran, pratinjau dan impor CSV, riwayat, dan pembatalan
- `/pengelola/pencairan` — antrean pencairan dan koreksi
- `/pengelola/laporan` — laporan unit dan unduhan CSV
- `/pengelola/margin` — margin harga beli vs jual unit (read-only)
- `/admin` — ringkasan administrator dan pintasan pengelolaan
- `/admin/fasilitas` — daftar, tambah, dan ubah fasilitas
- `/admin/fasilitas/:id/verifikasi` — verifikasi status, material, dan harga per fasilitas
- `/admin/taksonomi` — pemetaan material dan instruksi pemilahan/penanganan
- `/admin/harga-sampah` — harga beli global, matriks material × kondisi, versi baru, grafik tren, dan riwayat
- `/admin/margin` — harga jual, dasbor margin beli vs jual, margin terealisasi, dan poin
- `/admin/reward` — katalog reward, antrean penukaran reward, pengaturan konversi poin, dan antrean konversi saldo
- `/info-harga` - berita perubahan harga beli read-only untuk semua pengguna
- `/admin/pengguna`, `/admin/unit`
- `/admin/kebakaran` — verifikasi hidran presisi untuk `super_admin` dan `module_admin`
- `/admin/transaksi`, `/admin/email`, `/admin/audit` — hanya `super_admin`

Komponen penting:

- Landing publik: `components/landing/LandingHero.vue`, `LandingStats.vue`, `ServiceGrid.vue`, `WasteBankBand.vue`, `DetectionSpotlight.vue`, `FireReadinessBand.vue`, `DataTransparency.vue`, `LandingFaq.vue`, dan `LandingSectionLabel.vue`.
- `stores/auth.js` — sumber tunggal sesi; `adminAuth.js` re-export.
- `composables/useSessionGuard.js` — idle timeout, sinkronisasi logout antar-tab, dan redirect 401.
- `composables/useNasabahAccount.js`, `composables/useManagerUnit.js` — state dan aksi halaman nasabah/pengelola yang dibagikan lewat `provide/inject`.
- `NotificationBell.vue` — notifikasi in-app, status email, dan preferensi email.
- `DepositHistory.vue`, `WithdrawalHistory.vue`.
- `nasabah/ProfileCard.vue`, `nasabah/BankAccountsCard.vue`, `nasabah/WithdrawalForm.vue`.
- `manager/NasabahListCard.vue`, `manager/DepositForm.vue` (harga read-only dari master), `manager/DepositImportForm.vue`, `manager/WithdrawalReview.vue`, `manager/UnitReportPanel.vue`.
- `api/wastePrices.js`, `utils/date.js` — endpoint harga beli/jual, margin, dan helper tanggal Jakarta.
- `NasabahLayoutView.vue`, `NasabahSummaryView.vue`, `NasabahDepositsView.vue`, `NasabahWithdrawalsView.vue`.
- `LevelCard.vue`, `DepositGrowthChart.vue` - level, poin/grafik pertumbuhan setoran nasabah.
- `components/rewards/RewardCard.vue`, `components/rewards/RedemptionHistory.vue` - katalog dan riwayat penukaran reward nasabah.
- `components/rewards/PointConversionPanel.vue`, `components/rewards/PointConversionHistory.vue` - pengajuan dan riwayat konversi poin nasabah.
- `NasabahRewardsView.vue` - halaman tukar poin dan konversi saldo nasabah.
- `components/admin/AdminRewardCatalogPanel.vue`, `components/admin/AdminRewardRedemptionPanel.vue` - katalog dan antrean penukaran reward admin.
- `components/admin/AdminPointConversionSettingsPanel.vue`, `components/admin/AdminPointConversionPanel.vue` - pengaturan dan antrean konversi poin admin.
- `AdminRewardsView.vue` - halaman reward dan konversi administrator.
- `ManagerLayoutView.vue`, `ManagerSummaryView.vue`, `ManagerNasabahView.vue`, `ManagerDepositsView.vue`, `ManagerWithdrawalsView.vue`, `ManagerReportsView.vue`, `ManagerMarginView.vue`.
- `PriceNewsView.vue` - berita perubahan harga beli read-only.
- `AdminFacilitiesView.vue`, `AdminFacilityVerificationView.vue`, `AdminTaxonomyView.vue`, `AdminWastePricesView.vue`, `AdminWastePricesPanel.vue`, `WastePriceTrendChart.vue`, `AdminMarginView.vue`, `WastePriceMarginPanel.vue`, `WastePriceMarginChart.vue`, `AdminUsersView.vue`, `AdminUnitsView.vue`.
- `AdminTransactionsView.vue`, `AdminEmailView.vue` (termasuk kirim ulang email gagal), `AdminAuditView.vue`.
- `KebakaranView.vue`, `AdminKebakaranView.vue`, `FireRiskMap.vue`, `KebakaranPriorityPanel.vue`, `KebakaranDetailPanel.vue`, `KebakaranCharts.vue`, `AdminHydrantTable.vue`, `AdminHydrantForm.vue`.

## 8. Menjalankan dan Menguji

```powershell
# backend
cd backend
npm install
npm run db:migrate
npm test

# frontend
cd frontend
npm install
npm run build
npm run test:e2e
```

Perintah operasional:

```powershell
cd backend
npm run db:cleanup
npm run db:send-emails
npm run db:reconcile-balances
```

Healthcheck produksi: `GET /api/v1/health/live` (liveness) dan `GET /api/v1/health/ready` (database). Panduan lengkap deployment, rate limit, serta backup/restore ada di `docs/deployment.md`.

## 9. Keputusan Desain

- Saldo memakai **rupiah**, bukan poin. Level nasabah dihitung dari total nilai setoran valid, bukan saldo. Poin adalah metrik gamifikasi terpisah dari saldo dan tidak dapat dicairkan.
- Poin otomatis dihitung dari margin setoran (`harga jual - harga beli`): 1 poin per Rp1.000 margin, dibulatkan ke bawah, hanya untuk margin positif. Penerima poin adalah nasabah. Poin disimpan pada setoran `posted`, bukan diturunkan ulang setiap request, sehingga stabil terhadap perubahan harga setelahnya.
- Reward dan konversi saldo memakai satu saldo poin. Reward menukar poin dengan barang/stok; konversi menukar poin dengan saldo rupiah melalui approval admin. Konversi bukan kredit otomatis: poin ditahan saat pengajuan, saldo baru masuk lewat ledger setelah `fulfilled`, dan rate disimpan sebagai snapshot. Fitur konversi default nonaktif sampai admin mengisi rate.
- Harga jual global dan append-only, dikelola administrator. Harga jual opsional saat setoran; tanpa harga jual, margin `NULL` dan poin 0 (bukan nol).
- Harga transaksi disimpan sebagai snapshot; harga referensi fasilitas tidak otomatis dianggap harga bank sampah.
- Harga beli dan harga jual bank sampah bersifat global lintas unit dan append-only. Backdated deposit memakai versi harga pada `deposited_at`, bukan versi terbaru; data lama tidak dihitung ulang saat harga baru dibuat.
- Tidak ada seed harga beli/jual. Administrator harus mengisi harga beli sebelum setoran dapat dicatat; nilai kosong tidak pernah dianggap nol.
- Rename aplikasi dari JAKSI/Jakarta Siaga ditunda atas permintaan pengguna; belum ada nama pengganti yang ditetapkan.
- Pencairan manual; sistem bukan payment gateway.
- Notifikasi in-app selalu dibuat; email opsional via SMTP. WhatsApp tidak dipakai karena berbayar per pesan template.
- Email dikirim dari antrean di luar transaksi keuangan agar kegagalan SMTP tidak membatalkan transaksi.
- `admin_users` dipakai untuk semua peran agar modul lama tetap kompatibel.
- Audit log append-only dan terpisah dari notifikasi.
- Setoran/pencairan tidak dihapus; koreksi lewat status/ledger.

## 10. Keterbatasan / Utang Teknis

- Trigger DB menjaga konsistensi insert ledger dan update saldo, serta memblokir perubahan/penghapusan entri. Bila data pernah dimodifikasi sebelum migrasi `013`, drift masih dapat dideteksi lewat `npm run db:reconcile-balances`.
- Bypass `withLedgerMaintenance()` hanya untuk pemeliharaan data uji; jangan dipakai pada alur bisnis.
- Email hanya terkirim bila akun punya email, `email_notifications_enabled` bernilai true, dan SMTP dikonfigurasi. Preferensi hanya berlaku untuk antrean baru; antrean lama tidak dibatalkan.
- Ekspor CSV tersedia untuk audit log, pengawasan setoran/pencairan/rekap unit, dan laporan unit sesuai filter aktif.
- Koreksi pencairan `paid` mengasumsikan transfer benar-benar gagal; tidak ada rekonsiliasi otomatis dengan mutasi bank.
- Impor setoran massal mengelompokkan baris berdasarkan `telepon`, `tanggal`, dan `catatan`; dua setoran berbeda pada tanggal yang sama tanpa catatan akan digabung.
- Harga beli dimulai kosong setelah migrasi `016` dan belum ada seed. Setoran langsung gagal `409 PRICE_UNAVAILABLE` dan baris CSV gagal sampai harga beli diisi. Harga jual juga tanpa seed; setoran tetap diterima tetapi margin/poin 0 sampai harga jual diisi.
- Harga beli/jual tidak dapat diedit/dihapus; koreksi memakai versi baru. Kolom `harga_per_kg` CSV hanya validasi opsional dan tidak menggantikan harga master.
- Margin adalah selisih nilai jual dan nilai beli, belum memperhitungkan biaya operasional, penyusutan, atau pengangkutan. Dasbor margin bukan laporan laba bersih.
- Poin hanya dihitung saat setoran dibuat. Setoran lama sebelum migrasi `018` dan setoran tanpa harga jual bernilai 0 poin; menambahkan harga jual setelahnya tidak mengubah poin setoran lama.
- Reward dan konversi belum memiliki batas waktu otomatis untuk pengajuan `pending` atau batas jumlah `pending` per nasabah. Konversi yang sudah `fulfilled` belum memiliki alur reversal; koreksi harus dilakukan sebagai operasi baru setelah aturan disetujui. Notifikasi pengajuan baru belum di-fan-out ke admin; hanya nasabah yang menerima notifikasi in-app.
- Ringkasan margin/poin memakai snapshot; perubahan harga jual baru tidak menghitung ulang margin setoran lama.
- Bukti transfer yang masih dirujuk transaksi belum punya retensi otomatis.
- Beberapa teks UI lama masih memakai karakter en dash yang dapat tampil sebagai mojibake pada sebagian environment.
- Tidak ada script lint/typecheck di `package.json`.
- E2E landing kadang timeout saat mesin sangat sibuk; rerun biasanya lulus.
- E2E `rewards.spec.js` dapat gagal bila `point_conversion_settings.is_enabled` sudah aktif dari run sebelumnya: label `Catatan (opsional)` muncul pada form penukaran dan form konversi. Jalankan pada DB uji bersih atau persempit selector ke dialog penukaran.
- Rate limit disimpan di memori proses; beberapa instance backend memerlukan penyimpanan bersama (mis. Redis).
- `/health/ready` hanya memeriksa database utama, belum database kebakaran atau SMTP.
- Backup/restore masih berupa panduan manual di `docs/deployment.md`; belum ada skrip penjadwalan otomatis.
- Modul kebakaran: 53 dari 141 hidran presisi masih `Perlu Verifikasi`; 1 titik rusak (`HDR-JB-138`).
- Modul kebakaran: re-import `db:kebakaran:import` mereset perubahan admin hidran ke snapshot CSV.
- Modul kebakaran: status jangkauan pada tabel hotspot adalah snapshot model; statistik cakupan live dihitung dari view.
- Modul kebakaran: audit tulis hidran bersifat best-effort karena database kebakaran terpisah dari `audit_logs` utama.

## 11. Rekomendasi Berikutnya

1. Monitoring uptime/error dan jadwal backup otomatis mengacu `docs/deployment.md`.
2. Verifikasi lapangan 53 hidran presisi yang masih berstatus `Perlu Verifikasi` dan perbaikan `HDR-JB-138`.
3. Rename aplikasi (masih ditunda; perlu keputusan nama pengganti dari pemilik produk).
4. PWA/mobile experience (opsional, prioritas rendah).
5. E2E dasbor margin/poin dan unduhan CSV laporan beserta validasi isi berkas.
6. Tetapkan kebijakan kedaluwarsa pengajuan reward/konversi, batas `pending`, dan alur reversal konversi yang sudah `fulfilled` bila diperlukan.

## 12. Prompt untuk Sesi Baru

Gunakan prompt seperti:

> Baca `AGENTS.md`, `docs/HANDOFF.md`, `docs/api.md`, `docs/database.md`, dan `docs/frontend.md` terlebih dahulu. Inspect kode yang relevan, lalu lanjutkan **[tugas berikutnya]**. Jangan mengubah fitur yang sudah berjalan tanpa alasan teknis. Jalankan tes/build setelah perubahan.
