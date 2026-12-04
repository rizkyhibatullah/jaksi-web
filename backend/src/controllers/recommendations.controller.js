import * as recommendationsService from '../services/recommendations.service.js';
import { queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';

export async function facilities(req, res) {
  const result = await recommendationsService.recommendFacilities({
    latitude: queryValue(req, 'latitude'),
    longitude: queryValue(req, 'longitude'),
    wasteClassId: queryValue(req, 'waste_class_id'),
    materialName: queryValue(req, 'material'),
    verifiedOnly: queryValue(req, 'verified_only', false),
    radius: queryValue(req, 'radius'),
    sortBy: queryValue(req, 'sort_by', 'distance'),
    limit: queryValue(req, 'limit', 20),
  });
  return sendData(res, result.facilities, result.meta);
}