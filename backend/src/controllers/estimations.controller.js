import * as estimationsService from '../services/estimations.service.js';
import { bodyValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';

export async function create(req, res) {
  const estimation = await estimationsService.createEstimation({
    wasteClassId: bodyValue(req, 'waste_class_id'),
    actualWeightKg: bodyValue(req, 'actual_weight_kg'),
    facilityId: bodyValue(req, 'facility_id', null),
    materialName: bodyValue(req, 'material_name', null),
  });
  return sendData(res, estimation);
}