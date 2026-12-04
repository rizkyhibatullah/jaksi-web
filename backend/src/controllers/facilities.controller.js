import * as facilitiesService from '../services/facilities.service.js';
import { queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';

export async function list(req, res) {
  const limit = queryValue(req, 'limit', 50);
  const offset = queryValue(req, 'offset', 0);
  const { rows, total } = await facilitiesService.listFacilities({
    district: queryValue(req, 'district'),
    subdistrict: queryValue(req, 'subdistrict'),
    facilityType: queryValue(req, 'facility_type'),
    material: queryValue(req, 'material'),
    wasteClassId: queryValue(req, 'waste_class_id'),
    search: queryValue(req, 'search'),
    limit,
    offset,
  });
  return sendData(res, rows, { total, limit, offset });
}

export async function detail(req, res) {
  return sendData(res, await facilitiesService.getFacility(req.validatedParams.id));
}

export async function materials(req, res) {
  return sendData(res, await facilitiesService.getFacilityMaterials(req.validatedParams.id));
}

export async function prices(req, res) {
  return sendData(res, await facilitiesService.getFacilityPrices(req.validatedParams.id));
}