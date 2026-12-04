import * as detectionsService from '../services/detections.service.js';
import * as detectionEstimationsService from '../services/detectionEstimations.service.js';
import { bodyValue } from '../middlewares/validate.js';
import { validationError } from '../utils/httpError.js';
import { sendData } from '../utils/response.js';

export async function create(req, res) {
  if (!req.file) {
    throw validationError([
      { field: 'image', message: 'File gambar wajib diunggah dengan field image.' },
    ]);
  }
  const detection = await detectionsService.createDetection({
    buffer: req.file.buffer,
    mimeType: req.file.mimetype,
  });
  return res.status(201).json({ data: detection });
}

export async function detail(req, res) {
  return sendData(res, await detectionsService.getDetectionById(req.validatedParams.id));
}

export async function estimate(req, res) {
  const items = bodyValue(req, 'items', []);
  const estimation = await detectionEstimationsService.estimateDetectionItems({
    reportId: req.validatedParams.id,
    items: items.map((item) => ({
      itemId: Number(item.item_id),
      actualWeightKg: Number(item.actual_weight_kg),
      facilityId:
        item.facility_id === null || item.facility_id === undefined
          ? null
          : Number(item.facility_id),
      materialName: item.material_name ?? null,
    })),
  });
  return sendData(res, estimation);
}

export async function image(req, res) {
  const filePath = await detectionsService.getDetectionImagePath(req.validatedParams.id, 'original');
  res.set('Cache-Control', 'private, max-age=31536000, immutable');
  return res.sendFile(filePath);
}

export async function annotatedImage(req, res) {
  const filePath = await detectionsService.getDetectionImagePath(req.validatedParams.id, 'annotated');
  res.set('Cache-Control', 'private, max-age=31536000, immutable');
  return res.sendFile(filePath);
}
