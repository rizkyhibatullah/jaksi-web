import { env } from '../config/env.js';
import { bodyValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import * as authService from '../services/auth.service.js';

function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
  };
}

function clearCookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
  };
}

export async function login(req, res) {
  const identifier = bodyValue(req, 'identifier') ?? bodyValue(req, 'email');
  const { token, expiresAt, user } = await authService.login({
    identifier,
    password: bodyValue(req, 'password'),
  });
  res.cookie(env.authCookieName, token, cookieOptions());
  return sendData(res, {
    user,
    admin: user,
    expires_at: expiresAt.toISOString(),
  });
}

export async function register(req, res) {
  const user = await authService.registerNasabah({
    displayName: bodyValue(req, 'display_name'),
    nik: bodyValue(req, 'nik'),
    phone: bodyValue(req, 'phone'),
    email: bodyValue(req, 'email', null),
    password: bodyValue(req, 'password'),
    address: bodyValue(req, 'address', null),
    district: bodyValue(req, 'district', null),
    subdistrict: bodyValue(req, 'subdistrict', null),
    rw: bodyValue(req, 'rw', null),
    rt: bodyValue(req, 'rt', null),
    unitId: bodyValue(req, 'unit_id', null),
  });
  res.status(201);
  return sendData(res, { user });
}

export async function logout(req, res) {
  const token = req.cookies?.[env.authCookieName];
  await authService.logout(token);
  res.clearCookie(env.authCookieName, clearCookieOptions());
  return res.status(204).end();
}

export async function me(req, res) {
  return sendData(res, {
    user: req.user,
    admin: req.user,
    expires_at: new Date(req.authSession.expires_at).toISOString(),
  });
}

export async function changePassword(req, res) {
  const result = await authService.changePassword(req.user.id, {
    currentPassword: bodyValue(req, 'current_password'),
    newPassword: bodyValue(req, 'new_password'),
  });
  return sendData(res, result);
}

export async function updateMe(req, res) {
  const user = await authService.updateOwnProfile(req.user.id, {
    display_name: bodyValue(req, 'display_name'),
    email: bodyValue(req, 'email'),
    phone: bodyValue(req, 'phone'),
    address: bodyValue(req, 'address'),
    district: bodyValue(req, 'district'),
    subdistrict: bodyValue(req, 'subdistrict'),
    rw: bodyValue(req, 'rw'),
    rt: bodyValue(req, 'rt'),
    email_notifications_enabled: bodyValue(req, 'email_notifications_enabled'),
  });
  return sendData(res, { user });
}
