import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { HttpError, notFoundError, validationError } from '../utils/httpError.js';
import { detectImageFormat, extensionForMime } from '../utils/imageFormat.js';
import { removeDetectionFile, resolveStoredFile, saveDetectionFile } from '../utils/fileStorage.js';
import * as detectionsRepository from '../repositories/detections.repository.js';
import * as wasteClassesRepository from '../repositories/wasteClasses.repository.js';

function aiServiceError(message) {
  return new HttpError(502, 'AI_SERVICE_ERROR', message);
}

async function callAiService(buffer, mimeType) {
  const form = new FormData();
  const filename = `upload.${extensionForMime(mimeType)}`;
  form.append('file', new Blob([buffer], { type: mimeType }), filename);

  let response;
  try {
    response = await fetch(`${env.aiServiceUrl}/detect`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(env.aiServiceTimeoutMs),
    });
  } catch (error) {
    console.error('Layanan AI tidak dapat dihubungi:', error.message);
    throw new HttpError(
      503,
      'AI_SERVICE_UNAVAILABLE',
      'Layanan deteksi tidak tersedia. Coba lagi nanti.',
    );
  }

  if (!response.ok) {
    let detail = null;
    try {
      detail = await response.json();
    } catch {
      detail = null;
    }
    console.error('Layanan AI menolak permintaan:', response.status, JSON.stringify(detail));

    if (response.status === 413) {
      throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Ukuran gambar melebihi batas unggah.');
    }
    if (response.status === 415) {
      throw new HttpError(415, 'UNSUPPORTED_IMAGE_TYPE', 'Format gambar tidak didukung layanan AI.');
    }
    if (response.status === 400) {
      throw validationError([{ field: 'image', message: 'Gambar ditolak oleh layanan deteksi.' }]);
    }
    throw aiServiceError('Layanan deteksi gagal memproses gambar.');
  }

  return response.json();
}

function parseAiResponse(payload) {
  const invalid = () =>
    aiServiceError('Layanan deteksi mengembalikan respons yang tidak valid.');

  if (!payload || !Number.isInteger(payload.detected_count) || !Array.isArray(payload.items)) {
    throw invalid();
  }
  if (typeof payload.annotated_image_base64 !== 'string' || payload.annotated_image_base64.length === 0) {
    throw invalid();
  }
  for (const item of payload.items) {
    const validItem =
      typeof item?.class_code === 'string' &&
      Number.isFinite(item.confidence) &&
      item.confidence >= 0 &&
      item.confidence <= 1 &&
      Number.isFinite(item.bbox?.x_min) &&
      Number.isFinite(item.bbox?.y_min) &&
      Number.isFinite(item.bbox?.x_max) &&
      Number.isFinite(item.bbox?.y_max);
    if (!validItem) {
      throw invalid();
    }
  }
  return payload;
}

function mapReport(report) {
  return {
    id: report.id,
    detection_status: report.detection_status,
    detected_at: report.detected_at,
    latitude: report.latitude,
    longitude: report.longitude,
    detected_count: report.items.length,
    image_url: `/api/v1/detections/${report.id}/image`,
    annotated_image_url: `/api/v1/detections/${report.id}/annotated-image`,
    notes:
      report.items.length === 0
        ? ['Tidak ada objek sampah yang terdeteksi pada gambar.']
        : [],
    items: report.items.map((item) => {
      const confidence = Number(item.confidence);
      return {
        id: item.id,
        waste_class_id: item.waste_class_id,
        class_code: item.class_code,
        display_name: item.display_name,
        category: item.category,
        confidence,
        needs_review: confidence < env.reviewConfidenceThreshold,
        bbox: {
          x_min: Number(item.x_min),
          y_min: Number(item.y_min),
          x_max: Number(item.x_max),
          y_max: Number(item.y_max),
        },
        actual_weight_kg: item.actual_weight_kg === null ? null : Number(item.actual_weight_kg),
        sorting_instruction: item.sorting_instruction,
        handling_instruction: item.handling_instruction,
      };
    }),
  };
}

export async function createDetection({ buffer, mimeType }) {
  if (!buffer || buffer.length === 0) {
    throw validationError([{ field: 'image', message: 'File gambar wajib diunggah.' }]);
  }

  const format = detectImageFormat(buffer);
  if (format === null) {
    throw validationError([
      { field: 'image', message: 'File bukan gambar JPG, JPEG, atau PNG yang valid.' },
    ]);
  }
  if (format !== mimeType) {
    throw validationError([
      { field: 'image', message: 'Isi file tidak sesuai dengan tipe gambar yang dikirim.' },
    ]);
  }

  const payload = parseAiResponse(await callAiService(buffer, mimeType));

  const classCodes = [...new Set(payload.items.map((item) => item.class_code))];
  const classes = await wasteClassesRepository.findIdsByCodes(classCodes);
  const classIdByCode = new Map(classes.map((row) => [row.class_code, row.id]));
  for (const code of classCodes) {
    if (!classIdByCode.has(code)) {
      console.error('Kelas dari layanan AI tidak dikenal:', code);
      throw aiServiceError('Layanan deteksi mengembalikan kelas sampah yang tidak dikenal.');
    }
  }

  const reportId = randomUUID();
  const imagePath = await saveDetectionFile(
    `${reportId}.${extensionForMime(mimeType)}`,
    buffer,
  );

  let annotatedPath = null;
  try {
    const annotatedBuffer = Buffer.from(payload.annotated_image_base64, 'base64');
    if (annotatedBuffer.length === 0) {
      throw aiServiceError('Layanan deteksi mengembalikan gambar anotasi yang tidak valid.');
    }
    annotatedPath = await saveDetectionFile(`${reportId}_annotated.jpg`, annotatedBuffer);

    await detectionsRepository.createReport({
      id: reportId,
      imagePath,
      annotatedImagePath: annotatedPath,
      detectionStatus: 'completed',
      items: payload.items.map((item) => ({
        wasteClassId: classIdByCode.get(item.class_code),
        confidence: item.confidence,
        xMin: item.bbox.x_min,
        yMin: item.bbox.y_min,
        xMax: item.bbox.x_max,
        yMax: item.bbox.y_max,
      })),
    });
  } catch (error) {
    await removeDetectionFile(imagePath);
    await removeDetectionFile(annotatedPath);
    throw error;
  }

  return getDetectionById(reportId);
}

export async function getDetectionById(id) {
  const report = await detectionsRepository.findById(id);
  if (!report) {
    throw notFoundError('Hasil deteksi tidak ditemukan.');
  }
  return mapReport(report);
}

export async function getDetectionImagePath(id, variant) {
  const paths = await detectionsRepository.findPaths(id);
  if (!paths) {
    throw notFoundError('Hasil deteksi tidak ditemukan.');
  }
  const filePath = variant === 'annotated' ? paths.annotated_image_path : paths.image_path;
  if (!filePath) {
    throw notFoundError('Gambar deteksi tidak tersedia.');
  }
  return resolveStoredFile(filePath);
}
