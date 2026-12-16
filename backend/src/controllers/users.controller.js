import { bodyValue, queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import * as usersService from '../services/users.service.js';

function parseBoolean(value) {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
}

export async function list(req, res) {
  const { rows, meta } = await usersService.listUsers({
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
    search: queryValue(req, 'search'),
    role: queryValue(req, 'role'),
    status: queryValue(req, 'status'),
    unit_id: queryValue(req, 'unit_id'),
    is_active: parseBoolean(queryValue(req, 'is_active')),
  });
  return sendData(res, rows, meta);
}

export async function stats(req, res) {
  return sendData(res, await usersService.getAdminStats());
}

export async function detail(req, res) {
  return sendData(res, await usersService.getUserDetail(req.validatedParams.id));
}

export async function listUnitNasabah(req, res) {
  const { rows, meta } = await usersService.listUnitNasabah(req.user, {
    page: queryValue(req, 'page', 1),
    limit: queryValue(req, 'limit', 20),
    search: queryValue(req, 'search'),
    status: queryValue(req, 'status'),
  });
  return sendData(res, rows, meta);
}

export async function unitNasabahDetail(req, res) {
  return sendData(res, await usersService.getUnitNasabah(req.user, req.validatedParams.id));
}

export async function createManager(req, res) {
  const result = await usersService.createManager(req.user, {
    display_name: bodyValue(req, 'display_name'),
    email: bodyValue(req, 'email', null),
    phone: bodyValue(req, 'phone'),
    unit_id: bodyValue(req, 'unit_id'),
    temporary_password: bodyValue(req, 'temporary_password'),
  });
  res.status(201);
  return sendData(res, result);
}

export async function createAdmin(req, res) {
  const result = await usersService.createAdmin(req.user, {
    display_name: bodyValue(req, 'display_name'),
    email: bodyValue(req, 'email'),
    phone: bodyValue(req, 'phone', null),
    role: bodyValue(req, 'role', null),
    temporary_password: bodyValue(req, 'temporary_password'),
  });
  res.status(201);
  return sendData(res, result);
}

export async function createNasabah(req, res) {
  const result = await usersService.createNasabah(req.user, {
    display_name: bodyValue(req, 'display_name'),
    nik: bodyValue(req, 'nik'),
    phone: bodyValue(req, 'phone'),
    email: bodyValue(req, 'email', null),
    unit_id: bodyValue(req, 'unit_id'),
    address: bodyValue(req, 'address', null),
    district: bodyValue(req, 'district', null),
    subdistrict: bodyValue(req, 'subdistrict', null),
    rw: bodyValue(req, 'rw', null),
    rt: bodyValue(req, 'rt', null),
    temporary_password: bodyValue(req, 'temporary_password'),
  });
  res.status(201);
  return sendData(res, result);
}

export async function update(req, res) {
  const user = await usersService.updateUser(req.user, req.validatedParams.id, {
    display_name: bodyValue(req, 'display_name'),
    email: bodyValue(req, 'email'),
    phone: bodyValue(req, 'phone'),
    role: bodyValue(req, 'role'),
    is_active: bodyValue(req, 'is_active'),
    unit_id: bodyValue(req, 'unit_id'),
  });
  return sendData(res, { user });
}

export async function resetPassword(req, res) {
  const result = await usersService.resetPassword(req.user, req.validatedParams.id);
  return sendData(res, result);
}

export async function verify(req, res) {
  const result = await usersService.verifyNasabah(req.user, req.validatedParams.id);
  return sendData(res, result);
}

export async function setStatus(req, res) {
  const result = await usersService.setNasabahStatus(
    req.user,
    req.validatedParams.id,
    bodyValue(req, 'status'),
  );
  return sendData(res, result);
}
