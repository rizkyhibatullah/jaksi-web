# JAKSI — Jakarta Siaga

JAKSI adalah aplikasi web pemilahan sampah berbasis YOLO11s dan GIS untuk Jakarta Barat. Aplikasi ini menggabungkan peta fasilitas pengolahan sampah, deteksi jenis sampah dari foto, estimasi nilai ekonomi, serta **Bank Sampah Digital berbasis unit RT/RW**.

Nasabah dapat menabung sampah dalam rupiah, pengelola unit mencatat setoran dan memproses pencairan, sedangkan administrator mengawasi pengguna, unit, transaksi, harga acuan, reward, dan audit log.

> Repositori: <https://github.com/rizkyhibatullah/jaksi-web>

## Daftar Isi

- [Fitur Utama](#fitur-utama)
- [Arsitektur](#arsitektur)
- [Teknologi](#teknologi)
- [Struktur Repositori](#struktur-repositori)
- [Prasyarat](#prasyarat)
- [Menjalankan Secara Lokal](#menjalankan-secara-lokal)
- [Konfigurasi](#konfigurasi)
- [Peran Pengguna](#peran-pengguna)
- [Pengujian](#pengujian)
- [Dokumentasi](#dokumentasi)
- [Keamanan](#keamanan)
- [Catatan](#catatan)

## Fitur Utama

### Layanan publik
- Landing page informatif dengan data nyata dari API.
- Peta fasilitas pengolahan sampah dan rekomendasi fasilitas berdasarkan jarak.
- Deteksi sampah dari foto menggunakan model YOLO11s (15 kelas).
- Panduan pemilahan dan estimasi nilai ekonomi sampah.
- Informasi harga sampah terbaru.
- Modul pencegahan kebakaran: hidran, rekomendasi titik hidran, dan statistik risiko.
- Modul banjir berulang (data statis terkurasi di frontend).

### Bank Sampah Digital
- Registrasi dan verifikasi nasabah per unit RT/RW.
- Setoran sampah multi-item dengan snapshot harga beli/jual per kilogram.
- Ledger saldo rupiah yang konsisten dan append-only.
- Pencairan manual: pengajuan, penahanan saldo, pembayaran dengan bukti transfer, penolakan, pembatalan, dan koreksi.
- Laporan unit dan ekspor CSV.
- Notifikasi in-app dan email opsional.
- Level nasabah, grafik pertumbuhan setoran, poin, katalog reward, dan konversi poin ke saldo.
- Harga acuan global per material dan kondisi, margin harga beli vs jual, serta audit log.

### Administrasi
- Empat peran: `super_admin`, `module_admin`, `unit_manager`, dan `nasabah`.
- Isolasi data per unit RT/RW.
- Verifikasi fasilitas dan material yang diterima.
- Pengawasan transaksi lintas unit, email, dan audit log.

## Arsitektur

```text
┌─────────────────────┐
│  Frontend (Vue 3)   │  Vite + Tailwind + Pinia + Vue Router
│  localhost:5173     │  Leaflet, Chart.js
└──────────┬──────────┘
           │ /api (proxy)
           ▼
┌─────────────────────┐        ┌──────────────────────┐
│ Backend (Express 5) │───────▶│ AI Service (FastAPI) │
│ localhost:3000      │  HTTP  │ localhost:8000       │
└──────────┬──────────┘        │ YOLO11s              │
           │                   └──────────────────────┘
           ▼
┌─────────────────────┐
│ PostgreSQL/PostGIS  │
│ pilahin_jakarta     │
│ pilahin_kebakaran   │
└─────────────────────┘
```

## Teknologi

| Bagian | Teknologi |
| --- | --- |
| Frontend | Vue 3.5, Vite 7, Pinia 3, Vue Router 4, Tailwind CSS 4, Leaflet 1.9, Chart.js 4 |
| Backend | Node.js 22, Express 5, PostgreSQL/PostGIS, `pg`, JWT + cookie httpOnly, bcrypt, Multer, Nodemailer |
| AI Service | Python 3.12, FastAPI, Uvicorn, Ultralytics YOLO11s, Pillow, NumPy |
| Pengujian | Node.js test runner, pytest, Playwright (Microsoft Edge) |

## Struktur Repositori

```text
jaksi-web/
├── ai-service/          # FastAPI + model YOLO11s
│   ├── app/             # routes, config, detector, service
│   ├── tests/
│   └── weights/         # best.pt (model default)
├── backend/             # REST API Express
│   ├── scripts/         # pembuatan database
│   ├── src/
│   │   ├── config/      # environment
│   │   ├── controllers/ # controller tipis
│   │   ├── services/    # logika bisnis
│   │   ├── repositories/# query SQL
│   │   ├── routes/      # endpoint per domain
│   │   ├── validators/  # validasi input
│   │   ├── middlewares/ # auth, upload, rate limit, error
│   │   └── database/    # migrasi, impor, seed, verifikasi
│   └── tests/
├── data-gis/            # dataset GIS (GeoPackage, CSV, GeoJSON)
├── docs/                # dokumentasi teknis
├── frontend/            # SPA Vue 3
│   ├── src/
│   │   ├── api/         # pemanggilan REST API
│   │   ├── components/  # komponen UI
│   │   ├── views/       # halaman
│   │   ├── layouts/     # layout publik dan aplikasi
│   │   ├── stores/      # Pinia
│   │   └── router/
│   └── tests/e2e/       # Playwright
├── README.md
└── .gitignore
```

## Prasyarat

- **Node.js 22.12+** dan npm (backend mensyaratkan minimal 22.5; proyek diuji pada Node 22.20).
- **PostgreSQL 18 + PostGIS** (sesuaikan dengan versi yang tersedia; proyek diuji pada PostgreSQL 18).
- **Python 3.12** dan pip.
- **Git**.
- **Microsoft Edge** untuk menjalankan E2E Playwright (konfigurasi memakai `channel: 'msedge'`).
- `psql`, `pg_dump`, dan `pg_restore` tersedia di `PATH` bila ingin memakai perintah database dari terminal.

## Menjalankan Secara Lokal

Urutan yang disarankan: database → backend → AI service → frontend.

### 1. Clone repositori

```powershell
git clone https://github.com/rizkyhibatullah/jaksi-web.git
cd jaksi-web
```

### 2. Siapkan database dan backend

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Buka `backend/.env`, lalu isi minimal:

```ini
DB_HOST=localhost
DB_PORT=5432
DB_NAME=pilahin_jakarta
DB_USER=postgres
DB_PASSWORD=<password-database>
JWT_SECRET=<secret-acak-minimal-32-karakter>
NIK_ENCRYPTION_KEY=<kunci-enkripsi-acak-minimal-32-karakter>
```

Buat database utama (sekali saja):

```powershell
$env:PGPASSWORD = "<password-postgres>"
psql -U postgres -h localhost -d postgres -f scripts/create-database.sql
Remove-Item Env:PGPASSWORD
```

Jalankan migrasi, impor dataset GIS, dan verifikasi:

```powershell
npm run db:migrate
npm run db:import
npm run db:verify
```

Buat akun administrator pertama. Isi `ADMIN_EMAIL`, `ADMIN_PASSWORD` (minimal 12 karakter), dan `ADMIN_NAME` di `backend/.env` terlebih dahulu, lalu:

```powershell
npm run db:seed-admin
```

Siapkan database modul kebakaran:

```powershell
npm run db:kebakaran:setup
```

Jalankan backend:

```powershell
npm start
```

Backend tersedia di `http://localhost:3000`. Cek kesehatan layanan:

```powershell
Invoke-RestMethod http://localhost:3000/api/v1/health/ready
```

### 3. Jalankan AI service

Buka terminal baru:

```powershell
cd ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements-dev.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Untuk Linux/macOS, aktifkan virtual environment dengan:

```bash
source .venv/bin/activate
```

Model default berada di `ai-service/weights/best.pt`. Perintah Uvicorn harus dijalankan dari direktori `ai-service`, bukan dari dalam `app`. Konfigurasi AI opsional dapat diatur melalui variabel lingkungan; daftar variabelnya ada di `ai-service/.env.example`.

### 4. Jalankan frontend

Buka terminal baru:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Frontend tersedia di `http://localhost:5173`. Pada mode pengembangan, Vite memproksikan `/api` ke `http://localhost:3000`, sehingga `VITE_API_BASE_URL` boleh dikosongkan.

## Konfigurasi

Semua konfigurasi sensitif memakai file `.env` yang **tidak boleh di-commit**.

| File contoh | Isi utama |
| --- | --- |
| `backend/.env.example` | Database, JWT, kunci NIK, storage upload, rate limit, SMTP, URL publik |
| `frontend/.env.example` | `VITE_API_BASE_URL`, `VITE_SESSION_IDLE_MINUTES`, tile peta |
| `ai-service/.env.example` | `MODEL_PATH`, `MODEL_DEVICE`, ambang confidence/IoU, batas upload |

Catatan penting:

- `JWT_SECRET` wajib diisi.
- `NIK_ENCRYPTION_KEY` harus disimpan permanen. Menggantinya membuat NIK lama tidak dapat didekripsi.
- `NODE_ENV=production` membuat cookie sesi memakai atribut `Secure`, sehingga aplikasi harus diakses melalui HTTPS.
- Jangan meng-commit `.env`, bukti transfer, atau file upload pengguna.

## Peran Pengguna

| Peran | Akses utama |
| --- | --- |
| `super_admin` | Semua modul, pengguna, unit, transaksi lintas unit, audit log |
| `module_admin` | Verifikasi fasilitas, pengguna, unit, harga acuan, reward, konversi poin, margin |
| `unit_manager` | Nasabah, setoran, pencairan, laporan, dan margin unit sendiri |
| `nasabah` | Profil, rekening, riwayat setoran/pencairan, reward, konversi poin, notifikasi |

## Pengujian

Jalankan perintah berikut dari root repositori pada terminal terpisah.

**Backend**

```powershell
cd backend
npm test
```

**AI service**

```powershell
cd ai-service
python -m pytest tests -q
```

**Build frontend**

```powershell
cd frontend
npm run build
```

**E2E (Playwright + Microsoft Edge)**

```powershell
cd frontend
npm run test:e2e
```

Konfigurasi Playwright menjalankan backend dan frontend uji secara otomatis pada port terpisah (`3100` dan `5273`). Pastikan database sudah dimigrasi dan berisi data uji yang dibutuhkan.

Status verifikasi terakhir, jumlah tes, dan kegagalan yang diketahui dicatat di [`docs/HANDOFF.md`](docs/HANDOFF.md).

## Dokumentasi

- [`docs/HANDOFF.md`](docs/HANDOFF.md) — status proyek, arsitektur, dan catatan pengembangan.
- [`docs/SRS.md`](docs/SRS.md) — spesifikasi kebutuhan perangkat lunak seluruh modul.
- [`docs/api.md`](docs/api.md) — endpoint REST API dan format respons.
- [`docs/database.md`](docs/database.md) — skema, migrasi, impor, dan verifikasi database.
- [`docs/gis.md`](docs/gis.md) — pengolahan data GIS dan peta.
- [`docs/ai-service.md`](docs/ai-service.md) — layanan deteksi YOLO11s.
- [`docs/frontend.md`](docs/frontend.md) — struktur frontend, rute, dan komponen.
- [`docs/kebakaran.md`](docs/kebakaran.md) — modul pencegahan kebakaran.
- [`docs/modul-kebakaran-banjir.md`](docs/modul-kebakaran-banjir.md) — modul kebakaran dan banjir.
- [`docs/deployment.md`](docs/deployment.md) — deployment, healthcheck, backup, dan restore.
- [`docs/bab3-metodologi-pemilahan-sampah.md`](docs/bab3-metodologi-pemilahan-sampah.md) — metodologi pemilahan sampah.

## Keamanan

- NIK disimpan sebagai hash HMAC-SHA256 dan ciphertext AES-256-GCM; NIK asli tidak disimpan dalam bentuk plaintext.
- Autentikasi memakai JWT di cookie httpOnly, bcrypt untuk password, dan idle timeout sesi.
- Endpoint administrator dilindungi middleware peran.
- Upload gambar dan CSV divalidasi tipe serta ukurannya.
- Rate limit diterapkan pada API, login, dan registrasi.
- Ledger saldo bersifat append-only dan dilindungi trigger database.

## Catatan

- Modul banjir memakai data statis terkurasi di `frontend/src/data/floodData.js`, bukan data contoh.
- Layanan AI berjalan sebagai layanan internal tanpa autentikasi; batasi aksesnya ke localhost dan gunakan backend sebagai satu-satunya pemanggil.
- Harga, fasilitas, dan hasil deteksi berasal dari dataset/API. Nilai yang belum tersedia dikembalikan sebagai `null`, bukan angka nol.
