# Dokumentasi Database Fase 2

**Proyek:** JAKSI (Jakarta Siaga)
**Database:** PostgreSQL 18 + PostGIS, nama database `pilahin_jakarta`
**Status:** Selesai dan terverifikasi pada 3 Desember 2026

Dokumen ini menjelaskan cara menyiapkan, mengisi, dan memverifikasi database modul sampah. Latar belakang temuan data ada di `docs/gis_data_audit.md`.

> Modul kebakaran memakai database terpisah `pilahin_kebakaran` agar `pilahin_jakarta` tetap hanya berisi tabel modul sampah. Lihat bagian 9 dan `docs/kebakaran.md`.

## 1. Prasyarat

- PostgreSQL 18 dengan ekstensi PostGIS terpasang.
- Node.js 22.5 atau lebih baru (skrip impor memakai `node:sqlite`).
- File dataset asli di `data-gis/` tidak diubah dan tidak dipindahkan.

## 2. Langkah Setup

```powershell
cd backend
npm install
Copy-Item .env.example .env
# isi DB_PASSWORD pada backend/.env
```

Membuat database (sekali saja):

```powershell
$env:PGPASSWORD = "<password postgres>"
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -h localhost -d postgres -f scripts/create-database.sql
```

Menjalankan migrasi, impor, dan verifikasi:

```powershell
npm run db:migrate
npm run db:import
npm run db:verify
```

Semua perintah memakai kredensial dari `backend/.env`. File tersebut tidak boleh di-commit.

## 3. Struktur Skema

Sembilan tabel inti sesuai PRD bagian 7, ditambah tabel autentikasi/identitas, unit RT/RW, profil nasabah, rekening bank, transaksi bank sampah, harga acuan, audit log, dan tabel `schema_migrations` untuk pelacakan migrasi.

| Tabel | Isi | Kunci relasi |
|---|---|---|
| `waste_classes` | 15 kelas YOLO, kategori, instruksi pemilahan dan penanganan | `class_code` unik |
| `administrative_boundaries` | 56 kelurahan Jakarta Barat, MULTIPOLYGON 32748 | `(name, district)` unik |
| `facilities` | 526 fasilitas KLHK, POINT 32748, atribut sumber dan hasil join spasial | `facility_code` unik |
| `material_mapping` | 76 nama material mentah dan padanan kelas YOLO | `material_name` unik, FK ke `waste_classes` |
| `facility_materials` | Relasi fasilitas dan material yang tercatat pada daftar harga | FK `facilities`, `waste_classes` |
| `facility_material_prices` | 2.183 baris harga, satuan, sumber, status verifikasi | FK `facilities`, `waste_classes` |
| `detection_reports` | Laporan deteksi dengan path gambar asli dan gambar anotasi | `id` UUID |
| `detection_items` | Item hasil deteksi per laporan | FK `detection_reports`, `waste_classes` |
| `road_network` | 40.611 segmen jalan OSM, LINESTRING 32748 | `osm_id` unik |
| `admin_users` | Seluruh akun pengguna: super admin, module admin, pengelola unit, nasabah; hash bcrypt, peran, NIK terlindungi | `lower(email)` unik bila email terisi; `nik_hash` dan `phone` unik parsial |
| `admin_sessions` | Sesi pengguna yang dapat dicabut, terhubung ke klaim `jti` JWT, dengan `last_seen_at` untuk idle timeout | FK `admin_users` |
| `waste_units` | Unit pengelola sampah tingkat RT/RW sebagai batas isolasi data | `code` unik; FK `admin_users` (pengelola), `facilities` |
| `nasabah_profiles` | Profil nasabah, unit, alamat, status verifikasi, saldo rupiah | PK/FK `admin_users`; FK `waste_units` |
| `bank_accounts` | Rekening bank nasabah untuk pencairan | FK `admin_users` |
| `audit_logs` | Jejak tindakan identitas/unit/nasabah | FK `admin_users` (pelaku, ON DELETE SET NULL) |
| `waste_deposits` | Setoran sampah per nasabah dan unit, total berat/nilai, margin, dan poin | FK `waste_units`, `admin_users` |
| `waste_deposit_items` | Item setoran dengan snapshot material, kondisi, harga beli/jual, margin, dan referensi versi harga | FK `waste_deposits`, `waste_classes`, `waste_price_references`, `waste_sell_price_references` |
| `waste_price_references` | Versi harga beli acuan bank sampah global per kelas dan kondisi | FK `waste_classes`, `admin_users` (pembuat) |
| `waste_sell_price_references` | Versi harga jual bank sampah ke offtaker per kelas dan kondisi | FK `waste_classes`, `admin_users` (pembuat) |
| `balance_entries` | Ledger saldo rupiah bertanda dengan `balance_after` | FK `admin_users`, `waste_units` |
| `withdrawals` | Pengajuan pencairan, snapshot rekening, status, dan bukti transfer | FK `waste_units`, `admin_users`, `bank_accounts` |
| `notifications` | Notifikasi in-app per pengguna dan status baca | FK `admin_users` |
| `notification_email_outbox` | Antrean email notifikasi beserta status kirim, percobaan, dan error | FK `notifications`, `admin_users` |
| `rewards` | Katalog reward global: nama unik, biaya poin, stok opsional, status aktif | FK `admin_users` (pembuat/pengubah) |
| `reward_redemptions` | Riwayat penukaran poin dengan snapshot nama reward dan status | FK `rewards`, `admin_users`, `waste_units` |
| `point_conversion_settings` | Pengaturan tunggal rate, minimum, maksimum, dan status konversi poin | FK `admin_users` (pengubah) |
| `point_conversions` | Pengajuan konversi poin ke saldo dengan snapshot rate dan nilai rupiah | FK `admin_users`, `waste_units`, `balance_entries` |

Indeks GiST dibuat untuk `facilities.geom`, `administrative_boundaries.geom`, dan `road_network.geom`. Indeks B-tree ditambahkan untuk kolom filter (tipe fasilitas, kecamatan, kelurahan, status koordinat, status harga, jenis jalan) dan kolom join.

Kolom tambahan di luar PRD yang diperlukan untuk integritas data:

| Kolom | Tabel | Fungsi |
|---|---|---|
| `source_district`, `source_subdistrict` | facilities | Nilai mentah dari KLHK sebelum normalisasi |
| `computed_district`, `computed_subdistrict` | facilities | Hasil join spasial ke batas kelurahan |
| `coordinate_status` | facilities | `inside_boundary`, `outside_boundary`, atau `missing` |
| `duplicate_coordinate_group` | facilities | Nomor kelompok fasilitas dengan koordinat identik |
| `facility_name_source` | facility_material_prices | Nama fasilitas untuk baris tanpa ID KLHK |
| `source_type` | facility_material_prices | `direct_facility` atau `regional_reference_raw` |
| `verification_status` | facility_material_prices | `verified`, `unverified_unit`, atau `unverified_conflict` |

Kolom identitas dan unit (migrasi `006_identity_units.sql`):

| Kolom | Tabel | Fungsi |
|---|---|---|
| `role` | admin_users | `super_admin`, `module_admin`, `unit_manager`, atau `nasabah`; default `super_admin` untuk kompatibilitas akun lama |
| `phone` | admin_users | Nomor HP untuk login; unik parsial bila terisi |
| `nik_hash` | admin_users | HMAC-SHA256 NIK untuk deteksi duplikat; unik parsial |
| `nik_encrypted` | admin_users | NIK terenkripsi AES-256-GCM (`v1.iv.tag.ciphertext`) |
| `nik_last4` | admin_users | Empat digit terakhir untuk tampilan bermasker |
| `must_change_password` | admin_users | Memaksa ganti password sementara sebelum akses fitur |
| `created_by` | admin_users | Akun pembuat; `ON DELETE SET NULL` |
| `balance` | nasabah_profiles | Saldo tabungan dalam rupiah, `CHECK (balance >= 0)` |
| `status` | nasabah_profiles | `pending`, `active`, atau `suspended` |
| `verified_at`, `verified_by` | nasabah_profiles | Jejak verifikasi oleh pengelola/admin |

`admin_users.email` kini nullable karena nasabah dapat memakai nomor HP saja. Indeks unik `lower(email)` yang lama tetap aman karena nilai NULL tidak saling bentrok. Indeks tambahan mencakup `nik_hash`, `phone`, `role`, `created_by`, `waste_units.subdistrict`, `waste_units.manager_user_id`, `waste_units.is_active`, `nasabah_profiles.unit_id`, `nasabah_profiles.status`, `bank_accounts.user_id`, dan `audit_logs` (pelaku, entitas, waktu).

Tabel transaksi (migrasi `007_transactions.sql`):

| Tabel / kolom | Fungsi |
|---|---|
| `waste_deposits` | Satu setoran: unit, nasabah, pencatat, waktu, total berat/nilai, catatan |
| `waste_deposit_items.condition` | `clean`, `mixed`, atau `contaminated` |
| `waste_deposit_items.unit_price` | Snapshot harga per kg (rupiah) saat setoran dicatat |
| `waste_deposit_items.price_reference_id` | FK versi harga acuan yang dipakai; `NULL` untuk setoran lama |
| `waste_deposit_items.price_effective_from` | Tanggal mulai versi harga yang dipakai; `NULL` untuk setoran lama |
| `waste_deposit_items.sell_price`, `sell_price_reference_id`, `sell_price_effective_from` | Snapshot harga jual dan versinya; `NULL` bila harga jual belum diatur |
| `waste_deposit_items.sell_amount`, `margin_amount` | Nilai jual item dan selisihnya terhadap nilai beli; `NULL` tanpa harga jual |
| `waste_deposit_items.amount` | `round(weight_kg Ã— unit_price)` dalam rupiah |
| `waste_deposits.total_sell_amount`, `total_margin`, `points_earned` | Total nilai jual, margin, dan poin otomatis setoran; total margin `NULL` bila ada item tanpa harga jual |
| `balance_entries.amount` | Bertanda: positif untuk setoran/refund, negatif untuk pencairan |
| `balance_entries.balance_after` | Saldo setelah entri; sumber kebenaran ledger |
| `withdrawals.status` | `pending`, `paid`, `rejected`, `cancelled`, atau `reversed` |
| `withdrawals.proof_path` | Bukti transfer yang diunggah pengelola saat `paid` |
| `withdrawals.reversal_reason`, `reversed_at`, `reversed_by` | Jejak koreksi pencairan `paid` menjadi `reversed` |

Notifikasi (migrasi `009_notifications.sql`) menyimpan `type`, `title`, `body`, `reference_type`, `reference_id`, `read_at`, dan `created_at`. Indeks parsial `user_id WHERE read_at IS NULL` mempercepat hitungan belum dibaca. Notifikasi bukan pengganti `audit_logs` dan tidak memiliki foreign key ke transaksi agar riwayat notifikasi tetap ada.

Preferensi email (migrasi `014_email_notification_preferences.sql`) menambahkan `admin_users.email_notifications_enabled` (default `true`). Bila `false`, notifikasi in-app tetap dibuat tetapi tidak dimasukkan ke `notification_email_outbox`.

Antrean email (migrasi `012_notification_email_outbox.sql`) memisahkan pengiriman SMTP dari transaksi keuangan. Setiap notifikasi pengguna yang memiliki email menghasilkan satu baris `notification_email_outbox` dengan status `pending`, `sending`, `sent`, atau `failed`, jumlah `attempts`, `last_error`, dan `scheduled_at` untuk backoff. Dispatcher berjalan di proses backend dan dapat dijalankan manual melalui `npm run db:send-emails`.

Harga acuan bank sampah (migrasi `016_waste_price_master.sql`):

- `waste_price_references` menyimpan versi harga append-only dengan `waste_class_id`, `condition`, `unit` (selalu `kg`), `price`, `effective_from`, `notes`, dan `created_by`.
- Versi aktif pada tanggal tertentu adalah baris terbaru dengan `effective_from <= tanggal`; tidak ada kolom `effective_to` atau `status`. Tanggal akhir versi dihitung dari `effective_from` versi berikutnya.
- Indeks unik `(waste_class_id, condition, effective_from)` mencegah dua versi pada tanggal yang sama; indeks lookup `(waste_class_id, condition, effective_from DESC)` mempercepat pencarian harga aktif dan riwayat.
- `price` dibatasi lebih dari 0; `unit` dibatasi `kg`.
- `waste_deposit_items` mendapat `price_reference_id` dan `price_effective_from` agar nilai setoran dapat ditelusuri ke versi harga saat itu. Keduanya nullable untuk menjaga setoran lama.
- `price_reference_id` memakai `ON DELETE RESTRICT`, sehingga versi harga yang sudah dipakai setoran tidak dapat dihapus.

Notifikasi perubahan harga (migrasi `017_waste_price_notifications.sql`) menambahkan tipe `waste_price_updated` pada `notifications.type`. Saat versi harga beli baru menggantikan versi sebelumnya, seluruh pengelola unit aktif menerima notifikasi in-app berisi material, kondisi, harga lama/baru, dan tanggal berlaku. Versi pertama untuk suatu kombinasi tidak memicu notifikasi. Perubahan harga jual tidak mengirim notifikasi.

Harga jual dan poin (migrasi `018_waste_sell_prices_and_points.sql`):

- `waste_sell_price_references` menyimpan versi harga jual append-only dengan struktur dan indeks unik `(waste_class_id, condition, effective_from)` yang sama seperti harga beli.
- `waste_deposit_items` mendapat snapshot `sell_price_reference_id`, `sell_price`, `sell_price_effective_from`, `sell_amount`, dan `margin_amount`. Semua nullable agar setoran tanpa harga jual tetap valid.
- `waste_deposits` mendapat `total_sell_amount`, `total_margin`, dan `points_earned`. `total_margin` tetap `NULL` bila ada item tanpa harga jual; poin hanya dihitung dari margin positif.
- Poin disimpan pada setoran, bukan saldo rupiah, sehingga pembatalan (`voided`) otomatis mengeluarkan margin dan poin dari ringkasan tanpa entri pembalik terpisah.
- Aturan poin: `floor(total_margin / 1000)` per setoran `posted`; margin negatif atau tidak tersedia menghasilkan 0 poin.

Reward dan penukaran poin (migrasi `019_rewards_and_redemptions.sql`):

- `rewards` menyimpan katalog global: `name` (unik case-insensitive), `description`, `points_cost` (> 0), `stock` (`NULL` = tidak terbatas, atau `>= 0`), `is_active`, serta jejak `created_by`/`updated_by`.
- `reward_redemptions` menyimpan `reward_id`, `nasabah_user_id`, `unit_id`, snapshot `reward_name`, `points_spent`, `status` (`pending`, `fulfilled`, `rejected`), `note`, `admin_note`, `requested_at`, `processed_at`, dan `processed_by`.
- Constraint status memaksa `pending` belum memiliki `processed_at`/`processed_by`, sedangkan status final wajib memiliki keduanya. `points_spent > 0`.
- Stok dipotong saat pengajuan; reject menambah stok kembali; fulfill tidak mengubah stok. Poin tersedia = `sum(points_earned)` setoran `posted` - `sum(points_spent)` redemption `pending` dan `fulfilled`. Redemption `rejected` tidak mengurangi poin.
- `reward_id` memakai `ON DELETE RESTRICT`; reward tidak dihapus, hanya dinonaktifkan. Penukaran tidak dihapus.
- `notifications.type` menerima `reward_redeemed`, `reward_fulfilled`, dan `reward_rejected`.
- Tidak ada ledger poin terpisah; konversi ke rupiah ditambahkan pada migrasi `020` di bawah.

Konversi poin ke saldo (migrasi `020_point_conversions.sql`):

- `point_conversion_settings` adalah baris tunggal (`id = 1`) berisi `is_enabled`, `rupiah_per_point`, `min_points`, `max_points_per_request`, dan `updated_by`. Fitur default nonaktif dan rate boleh `NULL` sampai diisi admin.
- `point_conversions` menyimpan `points_spent`, snapshot `rupiah_per_point`, `cash_amount`, `status` (`pending`, `fulfilled`, `rejected`), `note`, `admin_note`, `requested_at`, `processed_at`, `processed_by`, dan `balance_entry_id`.
- Constraint memastikan `cash_amount = points_spent × rupiah_per_point`; `fulfilled` wajib memiliki `balance_entry_id`, sedangkan `pending`/`rejected` tidak.
- Poin tersedia mengurangi konversi `pending` dan `fulfilled`. `pending` menahan poin tanpa mengubah saldo; `fulfilled` mengkredit saldo melalui `balance_entries`; `rejected` tidak mengubah saldo dan poin tersedia kembali.
- `balance_entries.entry_type` dan `reference_type` menerima `point_conversion`; indeks unik referensi mencegah kredit ganda.
- `notifications.type` menerima `point_conversion_requested`, `point_conversion_fulfilled`, dan `point_conversion_rejected`.
- Rate disimpan sebagai snapshot agar perubahan pengaturan tidak mengubah pengajuan lama.

Level nasabah dan grafik pertumbuhan dihitung dari agregat `waste_deposits` berstatus `posted`; setoran `voided` tidak dihitung. Level memakai total nilai setoran, sedangkan grafik memakai agregasi bulanan zona `Asia/Jakarta`. Tidak ada tabel baru untuk fitur ini.

Constraint penting: saldo pada `nasabah_profiles` dan `balance_entries.balance_after` tidak boleh negatif; berat item > 0; harga/nilai >= 0; nilai pencairan > 0; dan hanya satu pencairan `pending` per nasabah melalui indeks unik parsial. Kombinasi `(reference_type, reference_id, entry_type)` pada ledger unik untuk mencegah pencatatan ganda. Setoran dan pencairan tidak dihapus; pembatalan/penolakan/koreksi menggunakan status dan entri pembalik.

Koreksi pencairan yang sudah dibayar (migrasi `011_withdrawal_reversals.sql`):

- `withdrawals` mendapat kolom `reversal_reason`, `reversed_at`, dan `reversed_by`; status `reversed` ditambahkan pada constraint.
- `balance_entries.entry_type` menerima `withdrawal_reversal`; entri ini menambah saldo kembali sebesar nilai pencairan.
- `withdrawals` yang berstatus `reversed` tidak lagi dihitung sebagai `paid` pada laporan, sehingga total pencairan dibayar mengikuti kondisi terkini.
- `notifications.type` menerima `withdrawal_reversed` dan `waste_price_updated`.

Konsistensi saldo (migrasi `010_balance_integrity.sql`):

- Trigger `balance_entries_validate_insert_trg` menolak entri ledger yang `balance_after`-nya bukan saldo saat ini ditambah `amount`.
- Trigger `balance_entries_sync_profile_trg` menyelaraskan `nasabah_profiles.balance` dengan `balance_after` entri terbaru.
- Trigger `nasabah_profiles_validate_balance_trg` menolak perubahan saldo manual yang tidak sesuai entri ledger terakhir.
- Pemeriksaan rekonsiliasi tersedia melalui `npm run db:reconcile-balances`; tambahkan `--fix` untuk menyelaraskan saldo yang masih dapat diperbaiki.

Ledger append-only (migrasi `013_balance_entries_append_only.sql`):

- Trigger `balance_entries_block_update_trg` menolak semua `UPDATE` pada `balance_entries`, kecuali perubahan metadata `created_by` menjadi NULL akibat FK `ON DELETE SET NULL`.
- Trigger `balance_entries_block_delete_trg` menolak `DELETE`, dan `balance_entries_block_truncate_trg` menolak `TRUNCATE`.
- Koreksi finansial tetap memakai entri pembalik baru (`deposit_reversal`, `withdrawal_refund`, `withdrawal_reversal`).
- Pengecualian hanya untuk pemeliharaan eksplisit melalui GUC lokal transaksi `pilahin.allow_ledger_maintenance = 'on'`; helper `withLedgerMaintenance()` dipakai skrip pembersihan data uji.

## 4. Perilaku Impor

1. **Koreksi CRS fasilitas.** Blob geometri sumber menyimpan derajat EPSG:4326 meskipun header menyatakan 32748. Impor memakai atribut `lat`/`lng` (terbukti identik dengan blob pada 410 dari 410 geometri valid), membangun titik dengan `ST_SetSRID(ST_MakePoint(lng, lat), 4326)`, lalu `ST_Transform` ke 32748.
2. **Batas dan jalan** diimpor dari WKB asli dengan SRID 32748. Impor gagal jika menemukan `srs_id` selain 32748 atau geometri kosong.
3. **Normalisasi wilayah.** Kecamatan dan kelurahan dinormalisasi ke Title Case, spasi ganda dirapikan, dan alias diterapkan: `Tamansari`, `Taman Sari` menjadi `Taman Sari`; `Kali Deres` menjadi `Kalideres`. Nilai mentah tetap disimpan di kolom `source_*`.
4. **Status koordinat** dihitung dengan `ST_Covers` ke 56 poligon kelurahan, deterministik dengan `ORDER BY ab.id`.
5. **Kelompok koordinat duplikat** dihitung dari pembulatan 6 desimal.
6. **Harga.** Baris dengan ID KLHK masuk sebagai `direct_facility`, baris tanpa ID masuk sebagai `regional_reference_raw`. Satuan kosong disimpan sebagai NULL dengan status `unverified_unit`. Duplikat dengan harga berbeda ditandai `unverified_conflict`; tidak ada harga yang dihapus.
7. **Relasi fasilitas-material** diisi dari pasangan unik (fasilitas, material) pada daftar harga dengan `acceptance_status = 'unknown'` karena penerimaan material belum diverifikasi.
8. **Idempotensi.** Setiap skrip impor menjalankan `TRUNCATE ... RESTART IDENTITY` di dalam transaksi sebelum mengisi ulang. Migrasi dicatat di `schema_migrations` dan tidak dijalankan dua kali.

## 5. Hasil Verifikasi

Keluaran `npm run db:verify` pada 15 November 2026:

| Pemeriksaan | Hasil |
|---|---|
| Fasilitas | 526 |
| Fasilitas di dalam batas | 376 |
| Fasilitas di luar batas | 34 |
| Fasilitas tanpa koordinat | 116 |
| Fasilitas dengan harga tersedia | 96 |
| Kelurahan | 56 |
| Segmen jalan | 40.611 |
| Baris harga | 2.183 |
| Harga langsung fasilitas | 1.391 |
| Harga referensi tanpa ID | 792 |
| Harga duplikat berkonflik | 150 |
| Kelas sampah | 15 |
| Mapping material | 76 |
| Relasi fasilitas-material | 1.341 |
| Kode fasilitas duplikat | 0 |
| SRID selain 32748 | 0 pada ketiga tabel geometri |
| Koordinat tidak sesuai atribut | 0 |
| Geometri tidak valid | 0 pada batas dan jalan |

Sebaran kelurahan per kecamatan: Cengkareng 6, Grogol Petamburan 7, Kalideres 5, Kebon Jeruk 7, Kembangan 6, Palmerah 6, Taman Sari 8, Tambora 11.

Extent geometri:

| Layer | Extent UTM 48S |
|---|---|
| Batas | 686.549 sampai 702.314 ; 9.311.322 sampai 9.325.936 |
| Jalan | 686.454 sampai 708.947 ; 9.310.240 sampai 9.326.210 |
| Fasilitas | 656.367 sampai 710.319 ; 9.235.887 sampai 9.328.200 |

Extent fasilitas melebar karena outlier koordinat yang memang ada pada sumber dan sudah ditandai `outside_boundary`.

## 6. Catatan Kualitas Data di Database

1. **Satuan harga NULL pada seluruh 2.183 baris.** Tidak ada klaim per kg. Admin harus memverifikasi satuan sebelum harga dipakai untuk estimasi.
2. **150 baris harga berkonflik**: 100 baris berasal dari 50 pasangan (fasilitas, material) ber-ID, 50 baris dari 25 pasangan tanpa ID. Semua tetap disimpan.
3. **34 fasilitas dalam 10 kelompok koordinat identik.** Contoh: 10 fasilitas pada satu titik di Kota Bambu Utara.
4. **Selisih atribut wilayah**: 43 fasilitas memiliki kecamatan berbeda dari hasil join spasial, 85 berbeda kelurahan, dihitung hanya pada fasilitas dengan atribut terisi dan koordinat valid. Angka ini berbeda dari laporan audit (52 dan 62) karena audit memakai uji titik-dalam-poligon yang belum menangani lubang poligon dan membandingkan judul mentah; database memakai `ST_Covers` yang benar dan nama ternormalisasi.
5. **24 dari 76 material belum terpetakan** ke kelas YOLO, mencakup 591 baris harga. Mapping `conditional` (29 material) perlu verifikasi manual sebelum dipakai untuk rekomendasi.
6. **22 fasilitas berharga tidak memiliki koordinat.** Harga tetap tersedia, tetapi fasilitas tidak dapat masuk rekomendasi berbasis jarak.
7. **Jalan**: kolom yang diimpor hanya `osm_id`, `osm_type`, `road_name`, `highway_type`, `one_way`, `lanes`, `surface`, `maxspeed`, `geom`. Sekitar 100 kolom sumber yang hampir kosong tidak diimpor.

## 7. Batasan

- Trigger `updated_at` belum dibuat; pembaruan manual harus mengisi `updated_at`.
- Akun super admin dibuat melalui `npm run db:seed-admin` dengan `ADMIN_EMAIL`, `ADMIN_PASSWORD`, dan `ADMIN_NAME` dari environment. Seeder tidak menimpa akun yang sudah ada dan memberi peran `super_admin`.
- Tabel `admin_users` kini menyimpan seluruh peran; nama tabel dipertahankan agar modul lama tetap berjalan. Email boleh kosong untuk nasabah yang hanya memakai nomor HP.
- NIK asli tidak disimpan sebagai teks biasa. `NIK_ENCRYPTION_KEY` sebaiknya diisi minimal 32 karakter; bila kosong, kunci diturunkan dari `JWT_SECRET` sehingga rotasi `JWT_SECRET` membuat NIK lama tidak dapat didekripsi.
- Sesi pengguna disimpan di `admin_sessions`. Logout mencabut sesi. Migrasi `015` menambahkan `last_seen_at`; sesi yang tidak dipakai melebihi `SESSION_IDLE_MINUTES` (default 30 menit) ditolak walaupun belum mencapai `expires_at`. Sesi kedaluwarsa dan sesi yang dicabut melewati `SESSION_RETENTION_DAYS` dibersihkan oleh `npm run db:cleanup`.
- `nasabah_profiles.balance` adalah saldo rupiah yang dijaga non-negatif. Trigger `010_balance_integrity.sql` memaksa `balance_after` konsisten dengan saldo saat entri ledger dibuat, menyelaraskan `nasabah_profiles.balance`, dan menolak perubahan saldo manual yang tidak sesuai ledger terakhir. Sejak migrasi `013`, `UPDATE`/`DELETE`/`TRUNCATE` pada `balance_entries` ditolak kecuali pemeliharaan eksplisit; `npm run db:reconcile-balances` mendeteksi drift dan `--fix` menyelaraskan saldo bila rantai ledger masih konsisten. Bila `latest_balance_after` tidak sama dengan total `amount`, baris dilaporkan sebagai tidak dapat diperbaiki otomatis.
- Setoran tidak diedit atau dihapus; koreksi dilakukan dengan status `voided` dan entri ledger `deposit_reversal`. Void ditolak bila saldo tidak mencukupi atau poin setoran sudah terpakai penukaran reward/konversi saldo. Pencairan dapat dibatalkan/ditolak dengan entri refund, dan pembayaran wajib menyertakan bukti transfer. Pencairan `paid` dapat dikoreksi menjadi `reversed` dengan entri `withdrawal_reversal` bila transfer gagal; bukti transfer tetap disimpan.
- Audit log saat ini mencatat pembuatan pengguna/unit, verifikasi nasabah, perubahan status, reset password, pembuatan setoran, alur pencairan, pembuatan versi harga beli (`waste_price_created`), pembuatan versi harga jual (`waste_sell_price_created`), serta pembuatan/pengubahan reward (`reward_created`/`reward_updated`), penukaran reward (`reward_redeemed`/`reward_fulfilled`/`reward_rejected`), dan konversi poin (`point_conversion_requested`/`point_conversion_fulfilled`/`point_conversion_rejected`/`point_conversion_settings_updated`). Perubahan fasilitas/material/harga fasilitas belum tercatat di `audit_logs`.
- Bukti transfer disimpan pada `WITHDRAWAL_STORAGE_DIR`. Berkas orphan yang tidak lagi dirujuk database dan lebih lama dari `WITHDRAWAL_ORPHAN_AGE_HOURS` dibersihkan oleh `npm run db:cleanup`.
- Notifikasi yang sudah dibaca dan lebih lama dari `NOTIFICATION_RETENTION_DAYS` dibersihkan oleh `npm run db:cleanup`; notifikasi belum dibaca tidak dihapus.
- Antrean email berstatus `sent`/`failed` yang lebih lama dari `NOTIFICATION_RETENTION_DAYS` ikut dibersihkan oleh `npm run db:cleanup`. Baris `pending`/`sending` tidak dihapus.
- Email hanya dibuat untuk pengguna yang memiliki alamat email dan hanya dikirim bila SMTP dikonfigurasi. WhatsApp tidak dipakai karena biaya per pesan template.
- Endpoint autentikasi, unit, nasabah, transaksi, dan verifikasi administrator didokumentasikan di `docs/api.md`.
- Tabel deteksi terisi saat endpoint `POST /api/v1/detections` dipakai; layanan AI dijelaskan di `docs/ai-service.md`.
- Topologi routing belum dibuat; rekomendasi pada fase berikutnya memakai jarak geometris dan harus dilabeli sebagai jarak garis lurus.
- `node:sqlite` masih berstatus experimental dan menampilkan peringatan saat impor.

## 8. Langkah Berikutnya

Fase identitas dan transaksi sudah mencakup migrasi 006-020, autentikasi tiga tingkat, unit RT/RW, profil nasabah, rekening bank, setoran sampah, koreksi void, ledger saldo rupiah, pencairan manual dengan bukti transfer, laporan/ekspor unit, notifikasi in-app, antrean email notifikasi, preferensi email, audit log, pembersihan operasional, impor setoran massal, harga beli dan harga jual global dengan riwayat versi dan snapshot setoran, notifikasi perubahan harga beli ke pengelola unit, margin beli vs jual, poin otomatis berbasis margin, katalog reward dan penukaran poin dengan approval admin, konversi poin ke saldo dengan pengaturan rate dan approval admin, serta trigger konsistensi saldo dan penguatan append-only ledger. Langkah berikutnya adalah monitoring operasional, rename aplikasi, PWA/mobile experience (opsional), serta kebijakan kedaluwarsa/reversal reward dan konversi.

### 8.1 Pembersihan Operasional

```powershell
cd backend
npm run db:cleanup
```

Perintah ini menghapus sesi kedaluwarsa/dicabut lama, notifikasi terbaca lama, antrean email `sent`/`failed` lama, dan berkas bukti transfer orphan. Konfigurasi:

| Variabel | Default | Fungsi |
| --- | --- | --- |
| `SESSION_RETENTION_DAYS` | 30 | Retensi sesi yang sudah dicabut |
| `NOTIFICATION_RETENTION_DAYS` | 90 | Retensi notifikasi yang sudah dibaca |
| `WITHDRAWAL_ORPHAN_AGE_HOURS` | 24 | Usia minimum berkas orphan sebelum dihapus |

Jadwalkan perintah ini melalui Task Scheduler/cron. Skrip aman dijalankan berulang dan tidak menghapus berkas yang masih dirujuk `withdrawals.proof_path`.

### 8.2 Pengiriman Email Notifikasi

```powershell
cd backend
npm run db:send-emails
```

Perintah ini mengirim antrean `pending` yang sudah jatuh tempo dan aman dijalankan berulang. Backend juga menjalankan dispatcher otomatis setiap `EMAIL_DISPATCH_INTERVAL_SECONDS`. Konfigurasi SMTP:

| Variabel | Default | Fungsi |
| --- | --- | --- |
| `SMTP_HOST` | kosong | Host SMTP; email nonaktif bila kosong |
| `SMTP_PORT` | 587 | Port SMTP |
| `SMTP_SECURE` | false | `true` untuk koneksi TLS langsung |
| `SMTP_USER` | kosong | Username autentikasi SMTP |
| `SMTP_PASSWORD` | kosong | Password autentikasi SMTP |
| `SMTP_FROM` | kosong | Alamat pengirim; wajib untuk mengaktifkan email |
| `APP_PUBLIC_URL` | `http://localhost:5173` | Basis tautan pada email |
| `EMAIL_DISPATCH_INTERVAL_SECONDS` | 60 | Interval dispatcher otomatis |
| `EMAIL_MAX_ATTEMPTS` | 3 | Percobaan maksimum per email |
| `EMAIL_RETRY_DELAY_SECONDS` | 300 | Jeda sebelum percobaan ulang |

### 8.3 Rekonsiliasi Saldo

```powershell
cd backend
npm run db:reconcile-balances
npm run db:reconcile-balances -- --fix
npm run db:reconcile-balances -- --user-id=12
```

Tanpa `--fix`, perintah hanya melaporkan selisih antara `nasabah_profiles.balance` dan `balance_after` entri ledger terakhir, serta menandai ledger yang tidak konsisten. Kode keluar bernilai 1 bila ada drift. Dengan `--fix`, saldo yang masih dapat diperbaiki diselaraskan dalam satu transaksi; baris dengan rantai ledger tidak konsisten dilewati dan tetap dilaporkan. `--user-id` membatasi pemeriksaan ke satu nasabah.

## 9. Database Modul Kebakaran (Terpisah)

Modul Pencegahan Kebakaran Jakarta Barat tidak menambah tabel ke `pilahin_jakarta`. Modul ini memakai database sendiri, default `pilahin_kebakaran`, dengan migrasi dan skrip impor terpisah.

Konfigurasi di `backend/.env`:

```dotenv
KEBAKARAN_DB_HOST=localhost
KEBAKARAN_DB_PORT=5432
KEBAKARAN_DB_NAME=pilahin_kebakaran
KEBAKARAN_DB_USER=postgres
KEBAKARAN_DB_PASSWORD=<password>
```

Bila variabel tersebut tidak diisi, host, port, user, dan password mengikuti `DB_*`; nama database tetap default `pilahin_kebakaran`.

Setup dari folder `backend`:

```powershell
npm run db:kebakaran:setup
```

Perintah tersebut membuat database, menjalankan migrasi `001_schema.sql` dan `002_kebakaran_hidran_v3.sql` di `backend/src/database/kebakaran/migrations/`, mengimpor data dari `data-gis/kebakaran/`, lalu memverifikasi hasilnya.

| Tabel / View | Isi |
|---|---|
| `tb_kebakaran_metadata` | Metrik evaluasi, cakupan radius, dan provenance |
| `tb_risiko_kelurahan_rf` | 56 kelurahan risiko Random Forest, termasuk blind spot dan usulan hidran |
| `tb_hotspot_stdbscan` | 225 titik hotspot ST-DBSCAN dengan jarak dan status jangkauan hidran |
| `tb_rekap_hidran_2024` | 34 baris rekap hidran, total 91 unit |
| `tb_titik_hidran_presisi` | 141 titik hidran presisi; perubahan admin disimpan di sini |
| `tb_rekomendasi_hidran_baru` | 20 usulan hidran baru hasil Greedy MCLP |
| `tb_pos_pemadam_aktif` | 21 pos pemadam aktif |
| `vw_analisis_jarak_mitigasi_jakbar` | Jarak garis lurus ke pos terdekat dan atribut blind spot |
| `vw_cakupan_hidran_kejadian_jakbar` | Jarak dan status jangkauan hotspot ke hidran aktif terdekat |

Hasil `npm run db:kebakaran:verify`: 56 kelurahan (20 tinggi, 12 sedang, 24 rendah), 225 hotspot (4 klaster, 95 noise, 200 blind spot), 34 baris hidran dengan total 91 unit, 141 hidran presisi (87 aktif, 53 perlu verifikasi, 1 rusak), 20 rekomendasi, 21 pos, 0 ID wilayah duplikat, 0 peringkat rekomendasi duplikat, 0 geometri kosong, 56 baris view jarak, dan 225 baris view cakupan.

Perintah `npm run db:migrate` dan `npm run db:import` tetap hanya mengelola `pilahin_jakarta`. Detail arsitektur, endpoint, dan batasan data ada di `docs/kebakaran.md`.






