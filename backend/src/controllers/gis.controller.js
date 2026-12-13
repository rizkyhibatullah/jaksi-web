import * as gisService from '../services/gis.service.js';
import { queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';

export async function regions(req, res) {
  return sendData(res, await gisService.getRegions());
}

export async function boundaries(req, res) {
  return sendData(res, await gisService.getBoundaries({ simplify: queryValue(req, 'simplify', 0) }));
}

export async function facilities(req, res) {
  return sendData(
    res,
    await gisService.getFacilities({
      facilityType: queryValue(req, 'facility_type'),
      district: queryValue(req, 'district'),
    }),
  );
}

export async function roads(req, res) {
  return sendData(
    res,
    await gisService.getRoads({
      minLng: queryValue(req, 'min_lng'),
      minLat: queryValue(req, 'min_lat'),
      maxLng: queryValue(req, 'max_lng'),
      maxLat: queryValue(req, 'max_lat'),
      limit: queryValue(req, 'limit', 500),
      simplify: queryValue(req, 'simplify', 0),
    }),
  );
}