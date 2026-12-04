import { bodyValue, queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import * as pointConversionsService from '../services/pointConversions.service.js';

export async function getPoints(req, res) {
  return sendData(res, await pointConversionsService.getNasabahPoints(req.user.id));
}

export async function listConversions(req, res) {
  const { rows, meta } = await pointConversionsService.listNasabahConversions(
    req.user.id,
    {
      page: queryValue(req, 'page', 1),
      limit: queryValue(req, 'limit', 20),
    },
  );
  return sendData(res, rows, meta);
}

export async function createConversion(req, res) {
  const result = await pointConversionsService.requestConversion(req.user, {
    points: bodyValue(req, 'points'),
    note: bodyValue(req, 'note'),
  });
  res.status(201);
  return sendData(res, result);
}

export async function adminListConversions(req, res) {
  const { rows, meta } = await pointConversionsService.listAdminConversions({
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
    status: queryValue(req, 'status'),
    search: queryValue(req, 'search'),
  });
  return sendData(res, rows, meta);
}

export async function adminProcessConversion(req, res) {
  const conversion = await pointConversionsService.processConversion(
    req.user,
    req.validatedParams.id,
    {
      status: bodyValue(req, 'status'),
      admin_note: bodyValue(req, 'admin_note'),
    },
  );
  return sendData(res, { conversion });
}

export async function adminGetSettings(req, res) {
  return sendData(res, {
    settings: await pointConversionsService.getAdminSettings(),
  });
}

export async function adminUpdateSettings(req, res) {
  const settings = await pointConversionsService.updateSettings(req.user, {
    is_enabled: bodyValue(req, 'is_enabled'),
    rupiah_per_point: bodyValue(req, 'rupiah_per_point'),
    min_points: bodyValue(req, 'min_points'),
    max_points_per_request: bodyValue(req, 'max_points_per_request'),
  });
  return sendData(res, { settings });
}
