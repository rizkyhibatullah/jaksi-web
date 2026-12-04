# Layanan AI Deteksi Sampah

Layanan Python berbasis FastAPI yang menjalankan model YOLO11s untuk mendeteksi 15 kelas sampah. Model dimuat satu kali saat layanan mulai berjalan, bukan pada setiap permintaan.

## Struktur

```text
ai-service/
  app/
    api/routes.py
    core/config.py
    models/detector.py
    schemas/detection.py
    services/detection.py
    utils/errors.py
    main.py
  tests/test_api.py
  weights/README.md
  requirements.txt
  requirements-dev.txt
  .env.example
```

## Instalasi

```powershell
cd ai-service
python -m pip install -r requirements-dev.txt
```

Model default berada di `weights/best.pt` relatif terhadap direktori `ai-service`. Ubah `MODEL_PATH` bila bobot disimpan di lokasi lain.

## Konfigurasi

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `MODEL_PATH` | `weights/best.pt` | Lokasi bobot YOLO11s |
| `MODEL_DEVICE` | `cpu` | Perangkat inferensi (`cpu`, `cuda`, atau indeks GPU) |
| `CONFIDENCE_THRESHOLD` | `0.25` | Ambang confidence minimum |
| `IOU_THRESHOLD` | `0.45` | Ambang IoU untuk Non-Maximum Suppression |
| `REVIEW_CONFIDENCE_THRESHOLD` | `0.5` | Ambang penanda `needs_review` |
| `MAX_UPLOAD_MB` | `10` | Batas ukuran gambar |

Salin `.env.example` menjadi `.env` bila ingin mengubah nilai default.

## Menjalankan

```powershell
cd ai-service
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Perintah harus dijalankan dari direktori `ai-service`, bukan dari dalam `app`. Menjalankan `python app/main.py` akan gagal karena relative import memerlukan konteks package.

Bila file model tidak ditemukan, layanan gagal start dengan pesan `File model tidak ditemukan: <path>`. Ini disengaja agar kesalahan konfigurasi tidak tersembunyi.

## Endpoint

### GET /health

```json
{ "status": "ok", "model_loaded": true, "class_count": 15 }
```

### GET /waste-classes

Daftar `class_code` yang dikenali model, terurut alfabetis. Kode ini sama dengan `waste_classes.class_code` pada database.

### POST /detect

Multipart form dengan field `file`. Format yang diterima `image/jpeg` dan `image/png`. Isi file diverifikasi dengan Pillow dan harus cocok dengan tipe MIME yang dikirim.

Contoh respons:

```json
{
  "detected_count": 1,
  "image_width": 640,
  "image_height": 480,
  "items": [
    {
      "class_code": "pet_bottle",
      "confidence": 0.87,
      "needs_review": false,
      "bbox": { "x_min": 12.5, "y_min": 20.1, "x_max": 110.4, "y_max": 180.9 }
    }
  ],
  "thresholds": { "confidence": 0.25, "review": 0.5 },
  "annotated_image_base64": "<JPEG base64>"
}
```

Nilai pada contoh hanya ilustrasi struktur. `bbox` memakai koordinat piksel gambar asli. `needs_review` bernilai `true` bila confidence di bawah ambang review.

Error menggunakan format yang konsisten:

```json
{ "error": { "code": "INVALID_IMAGE", "message": "File bukan gambar yang valid." } }
```

| Kode | HTTP | Arti |
| --- | --- | --- |
| `INVALID_IMAGE` | 400 | Isi file bukan gambar valid atau tidak cocok dengan MIME |
| `UNSUPPORTED_IMAGE_TYPE` | 415 | Tipe MIME tidak didukung |
| `IMAGE_TOO_LARGE` | 413 | Melebihi `MAX_UPLOAD_MB` |
| `VALIDATION_ERROR` | 400 | Field multipart tidak lengkap |
| `INTERNAL_ERROR` | 500 | Kesalahan tak terduga |

## Integrasi Backend

Backend Node.js memanggil `POST {AI_SERVICE_URL}/detect` menggunakan `fetch` dan `FormData`. Variabel terkait pada `backend/.env`:

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `AI_SERVICE_URL` | `http://localhost:8000` | Alamat layanan AI |
| `AI_SERVICE_TIMEOUT_MS` | `30000` | Batas waktu permintaan ke layanan AI |
| `DETECTION_MAX_UPLOAD_MB` | `10` | Batas ukuran unggahan di backend |
| `DETECTION_STORAGE_DIR` | `storage/detections` | Direktori penyimpanan gambar |
| `DETECTION_REVIEW_CONFIDENCE_THRESHOLD` | `0.5` | Ambang `needs_review` saat membaca ulang hasil |

Bila layanan AI tidak dapat dihubungi, backend mengembalikan 503 `AI_SERVICE_UNAVAILABLE`. Bila respons AI tidak valid, backend mengembalikan 502 `AI_SERVICE_ERROR`.

## Pengujian

```powershell
cd ai-service
python -m pytest tests -q
```

6 tes lulus pada 15 November 2026, mencakup health, daftar kelas, inferensi gambar sintetis, penolakan tipe tidak didukung, penolakan isi bukan gambar, dan penolakan ketidakcocokan MIME dengan isi. Durasi sekitar 29 detik karena model dimuat sekali pada awal sesi tes.

## Batasan

- Inferensi berjalan di CPU secara default sehingga waktu proses bergantung pada perangkat.
- Layanan internal ini belum memiliki autentikasi; akses dibatasi melalui alamat bind lokal dan backend sebagai satu-satunya pemanggil.
- Belum ada pengujian dengan foto sampah nyata karena repositori tidak menyimpan contoh gambar; pengujian inferensi memakai gambar sintetis dan hasil tanpa objek terdeteksi.
- Bobot model tersedia di `ai-service/weights/best.pt` dan dipakai sebagai default. Arahkan `MODEL_PATH` bila file dipindahkan.
