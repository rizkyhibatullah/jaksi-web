import { post } from './client.js';

export async function createEstimation({ wasteClassId, actualWeightKg, facilityId = null, materialName = null }) {
  const payload = await post('/estimations', {
    waste_class_id: wasteClassId,
    actual_weight_kg: actualWeightKg,
    facility_id: facilityId,
    material_name: materialName,
  });
  return payload.data;
}
