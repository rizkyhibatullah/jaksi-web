import { notFoundError, validationError } from '../utils/httpError.js';
import * as detectionsRepository from '../repositories/detections.repository.js';
import * as estimationsService from './estimations.service.js';

function assertUniqueItems(items) {
  const seen = new Set();
  for (const item of items) {
    const key = String(item.itemId);
    if (seen.has(key)) {
      throw validationError([
        { field: 'items', message: `Item deteksi ${item.itemId} dikirim lebih dari sekali.` },
      ]);
    }
    seen.add(key);
  }
}

function buildTotal(estimations) {
  const computed = estimations.filter(
    (estimation) => estimation.estimation_status === 'computed' && estimation.estimated_value !== null,
  );
  const total = computed.reduce((sum, estimation) => sum + estimation.estimated_value, 0);
  return {
    totalEstimatedValue: computed.length > 0 ? Number(total.toFixed(2)) : null,
    computedCount: computed.length,
  };
}

export async function estimateDetectionItems({ reportId, items }) {
  const report = await detectionsRepository.findById(reportId);
  if (!report) {
    throw notFoundError('Hasil deteksi tidak ditemukan.');
  }

  assertUniqueItems(items);

  const itemById = new Map(report.items.map((item) => [String(item.id), item]));
  const prepared = items.map((item) => {
    const detectionItem = itemById.get(String(item.itemId));
    if (!detectionItem) {
      throw notFoundError(`Item deteksi ${item.itemId} tidak ditemukan pada laporan ini.`);
    }
    return {
      detectionItem,
      actualWeightKg: item.actualWeightKg,
      facilityId: item.facilityId ?? null,
      materialName: item.materialName ?? null,
    };
  });

  const estimations = await Promise.all(
    prepared.map(async (entry) => ({
      ...entry,
      estimation: await estimationsService.createEstimation({
        wasteClassId: entry.detectionItem.waste_class_id,
        actualWeightKg: entry.actualWeightKg,
        facilityId: entry.facilityId,
        materialName: entry.materialName,
      }),
    })),
  );

  const updatedCount = await detectionsRepository.updateItemWeights(
    reportId,
    prepared.map((entry) => ({
      itemId: entry.detectionItem.id,
      actualWeightKg: entry.actualWeightKg,
    })),
  );
  if (updatedCount !== prepared.length) {
    throw notFoundError('Sebagian item deteksi tidak lagi tersedia.');
  }

  const { totalEstimatedValue, computedCount } = buildTotal(
    estimations.map((entry) => entry.estimation),
  );

  return {
    detection_id: report.id,
    items: estimations.map(({ detectionItem, actualWeightKg, estimation }) => ({
      item_id: detectionItem.id,
      waste_class_id: detectionItem.waste_class_id,
      class_code: detectionItem.class_code,
      display_name: detectionItem.display_name,
      actual_weight_kg: actualWeightKg,
      estimation,
    })),
    total_estimated_value: totalEstimatedValue,
    computed_count: computedCount,
    pending_count: estimations.length - computedCount,
    is_partial: computedCount > 0 && computedCount < estimations.length,
  };
}
