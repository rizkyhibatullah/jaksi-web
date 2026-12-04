import { bodyValue, queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import * as unitsService from '../services/wasteUnits.service.js';

function parseBoolean(value) {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

export async function list(req, res) {
  const { rows, meta } = await unitsService.listUnits({
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
    search: queryValue(req, 'search'),
    district: queryValue(req, 'district'),
    subdistrict: queryValue(req, 'subdistrict'),
    is_active: parseBoolean(queryValue(req, 'is_active')),
  });
  return sendData(res, rows, meta);
}

export async function publicList(req, res) {
  return sendData(res, await unitsService.listPublicUnits());
}

export async function options(req, res) {
  return sendData(res, await unitsService.listOptions());
}

export async function detail(req, res) {
  return sendData(res, await unitsService.getUnit(req.validatedParams.id));
}

export async function create(req, res) {
  const unit = await unitsService.createUnit(req.user, {
    code: bodyValue(req, 'code'),
    name: bodyValue(req, 'name'),
    district: bodyValue(req, 'district'),
    subdistrict: bodyValue(req, 'subdistrict'),
    rw: bodyValue(req, 'rw', null),
    rt: bodyValue(req, 'rt', null),
    manager_user_id: bodyValue(req, 'manager_user_id', null),
    facility_id: bodyValue(req, 'facility_id', null),
    phone: bodyValue(req, 'phone', null),
    service_schedule: bodyValue(req, 'service_schedule', null),
    is_active: bodyValue(req, 'is_active', true),
  });
  res.status(201);
  return sendData(res, { unit });
}

export async function update(req, res) {
  const unit = await unitsService.updateUnit(req.user, req.validatedParams.id, {
    name: bodyValue(req, 'name'),
    district: bodyValue(req, 'district'),
    subdistrict: bodyValue(req, 'subdistrict'),
    rw: bodyValue(req, 'rw'),
    rt: bodyValue(req, 'rt'),
    manager_user_id: bodyValue(req, 'manager_user_id'),
    facility_id: bodyValue(req, 'facility_id'),
    phone: bodyValue(req, 'phone'),
    service_schedule: bodyValue(req, 'service_schedule'),
    is_active: bodyValue(req, 'is_active'),
  });
  return sendData(res, { unit });
}

export async function deactivate(req, res) {
  const result = await unitsService.deactivateUnit(req.user, req.validatedParams.id);
  return sendData(res, result);
}

export async function managerMe(req, res) {
  return sendData(res, await unitsService.getManagerUnit(req.user));
}

export async function managerStats(req, res) {
  return sendData(res, await unitsService.getManagerStats(req.user));
}
