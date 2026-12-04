# Deployment dan Operasional

Dokumen ini merangkum persiapan produksi, healthcheck, pembatasan login, serta backup/restore database JAKSI.

## 1. Prasyarat

- Node.js 22.5 atau lebih baru dan PostgreSQL/PostGIS yang sama versi mayor dengan server produksi.
- `pg_dump`, `pg_restore`, dan `psql` tersedia di `PATH` mesin operasi.
- Berkas `.env` backend berisi kredensial database dan secret yang kuat. Jangan commit `.env`.
- Database `pilahin_jakarta` (utama) dan `pilahin_kebakaran` (modul kebakaran) sudah dimigrasi.

## 2. Konfigurasi Produksi

Isi minimal variabel berikut pada `backend/.env`:

```ini
NODE_ENV=production
CORS_ORIGIN=https://domain-aplikasi.example
JWT_SECRET=<acak-minimal-32-karakter>
JWT_EXPIRES_HOURS=8
SESSION_IDLE_MINUTES=30
NIK_ENCRYPTION_KEY=<acak-minimal-32-karakter>
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=pilahin_jakarta
DB_USER=pilahin_app
DB_PASSWORD=<password-kuat>
TRUST_PROXY=false
LOGIN_RATE_LIMIT_MAX=10
REGISTER_RATE_LIMIT_MAX=5
```

Catatan:

- `NODE_ENV=production` membuat cookie sesi memakai atribut `Secure`, sehingga aplikasi harus diakses melalui HTTPS.
- Cookie login adalah cookie sesi (tanpa `Max-Age`), jadi menutup browser mengakhiri sesi. `SESSION_IDLE_MINUTES` (default 30) mengakhiri sesi yang tidak aktif; `JWT_EXPIRES_HOURS` tetap menjadi batas absolut.
- `TRUST_PROXY=true` hanya bila backend berada di belakang reverse proxy tepercaya. Tanpa ini, semua klien terlihat memakai IP proxy dan rate limit bersama. Jangan aktifkan bila backend terekspos langsung.
- Rate limit disimpan di memori proses. Untuk beberapa instance backend, gunakan penyimpanan bersama (mis. Redis) sebelum menaikkan jumlah instance.
- `NIK_ENCRYPTION_KEY` harus disimpan permanen; menggantinya membuat NIK lama tidak dapat didekripsi.

## 3. Healthcheck

| Endpoint | Fungsi | Perilaku |
| --- | --- | --- |
| `GET /api/v1/health/live` | Liveness | `200` selama proses hidup; tidak menyentuh database |
| `GET /api/v1/health/ready` | Readiness | `200` bila database utama dapat di-query; `503` bila tidak |
| `GET /api/v1/health` | Kompatibilitas | Alias readiness |

Respons readiness memuat `database`, `database_latency_ms`, `uptime_seconds`, dan `email_configured`. Gunakan `/health/live` untuk restart otomatis container dan `/health/ready` untuk mengarahkan trafik.

Contoh pemeriksaan manual:

```powershell
Invoke-RestMethod http://127.0.0.1:3000/api/v1/health/ready
```

## 4. Menjalankan Backend

```powershell
cd backend
npm ci --omit=dev
npm run db:migrate
npm start
```

Gunakan process manager (systemd, NSSM, atau container) agar proses dijalankan ulang saat gagal. Server menangani `SIGINT`/`SIGTERM` dengan menutup koneksi database dan dispatcher email.

## 5. Backup Database

Simpan cadangan di luar direktori aplikasi, misalnya `D:\backup\jaksi`. Jangan gunakan format teks biasa untuk data sensitif tanpa enkripsi penyimpanan.

```powershell
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$target = "D:\backup\jaksi\$stamp"
New-Item -ItemType Directory -Path $target -Force | Out-Null

$env:PGPASSWORD = $env:DB_PASSWORD

pg_dump -h $env:DB_HOST -p $env:DB_PORT -U $env:DB_USER -d $env:DB_NAME `
  --format=custom --no-owner --file "$target\pilahin_jakarta.dump"

pg_dump -h $env:KEBAKARAN_DB_HOST -p $env:KEBAKARAN_DB_PORT -U $env:KEBAKARAN_DB_USER `
  -d $env:KEBAKARAN_DB_NAME --format=custom --no-owner `
  --file "$target\pilahin_kebakaran.dump"

Remove-Item Env:PGPASSWORD
```

Praktik yang disarankan:

- Jalankan backup harian dan simpan minimal 7-30 hari sesuai kebijakan.
- Uji restore secara berkala ke database terpisah.
- Batasi izin direktori backup hanya untuk akun operator.
- Backup bukan pengganti WAL/arsip transaksi bila membutuhkan point-in-time recovery.

## 6. Restore Database

Restore ke database baru terlebih dahulu agar produksi tidak terganggu. Hentikan backend sebelum mengganti database aktif.

```powershell
$env:PGPASSWORD = $env:DB_PASSWORD

createdb -h $env:DB_HOST -p $env:DB_PORT -U $env:DB_USER pilahin_jakarta_restore
pg_restore -h $env:DB_HOST -p $env:DB_PORT -U $env:DB_USER `
  --no-owner --dbname pilahin_jakarta_restore "D:\backup\jaksi\20261125-020000\pilahin_jakarta.dump"

Remove-Item Env:PGPASSWORD
```

Langkah verifikasi:

1. Arahkan sementara `DB_NAME` pada `.env` ke database hasil restore.
2. Jalankan `npm run db:migrate` untuk memastikan semua migrasi tercatat.
3. Jalankan `npm run db:verify` untuk memeriksa kelengkapan dataset GIS.
4. Jalankan `npm run db:reconcile-balances`, lalu pastikan `drift_count` bernilai `0`.
5. Periksa `GET /api/v1/health/ready`, login satu akun uji, dan buka laporan transaksi.
6. Setelah valid, ganti nama database aktif atau arahkan `DB_NAME` ke database hasil restore dan mulai ulang backend.

Untuk modul kebakaran, ulangi restore ke `pilahin_kebakaran_restore`, lalu jalankan `npm run db:kebakaran:verify` dan arahkan `KEBAKARAN_DB_NAME` bila hasilnya sesuai. Jangan memakai `pg_restore --clean` pada database produksi aktif karena akan menghapus objek yang sedang dipakai.

## 7. Checklist Go-Live

- [ ] `.env` produksi terisi dan tidak dapat dibaca pengguna lain.
- [ ] HTTPS aktif dan `CORS_ORIGIN` menunjuk domain aplikasi.
- [ ] Migrasi terbaru diterapkan dan `npm run db:verify` lulus.
- [ ] `db:reconcile-balances` melaporkan `0` drift.
- [ ] `/health/live` dan `/health/ready` dipantau monitoring.
- [ ] Backup otomatis berjalan dan satu restore sudah diuji.
- [ ] Rate limit login/register diuji dari IP nyata.
- [ ] SMTP dikonfigurasi atau laporan email dipantau bila email dinonaktifkan.
