import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';
import { ROLES } from '../constants/roles.js';
import { verifyToken, loadSession, touchSession } from '../services/auth.service.js';

function unauthorized() {
  return new HttpError(401, 'AUTH_REQUIRED', 'Sesi tidak valid atau sudah berakhir.');
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[env.authCookieName];
    if (!token) {
      throw unauthorized();
    }

    const payload = verifyToken(token);
    if (!payload) {
      throw unauthorized();
    }

    const session = await loadSession(payload.sessionId, env.sessionIdleMinutes);
    if (!session || String(session.admin_user_id) !== String(payload.userId)) {
      throw unauthorized();
    }

    await touchSession(session.id);

    const user = {
      id: session.admin_user_id,
      email: session.email,
      phone: session.phone,
      display_name: session.display_name,
      role: session.role,
      must_change_password: session.must_change_password,
      email_notifications_enabled: session.email_notifications_enabled !== false,
      unit_id: session.unit_id ?? null,
      unit_name: session.unit_name ?? null,
      nasabah_status: session.nasabah_status ?? null,
    };

    req.user = user;
    req.admin = user;
    req.authSession = {
      id: session.id,
      expires_at: session.expires_at,
    };
    req.adminSession = req.authSession;
    return next();
  } catch (error) {
    return next(error);
  }
}

export async function optionalAuth(req, res, next) {
  const clearUser = () => {
    req.user = null;
    req.admin = null;
    req.authSession = null;
    req.adminSession = null;
  };

  try {
    const token = req.cookies?.[env.authCookieName];
    if (!token) {
      clearUser();
      return next();
    }

    const payload = verifyToken(token);
    if (!payload) {
      clearUser();
      return next();
    }

    const session = await loadSession(payload.sessionId, env.sessionIdleMinutes);
    if (!session || String(session.admin_user_id) !== String(payload.userId)) {
      clearUser();
      return next();
    }

    await touchSession(session.id);

    const user = {
      id: session.admin_user_id,
      email: session.email,
      phone: session.phone,
      display_name: session.display_name,
      role: session.role,
      must_change_password: session.must_change_password,
      email_notifications_enabled: session.email_notifications_enabled !== false,
      unit_id: session.unit_id ?? null,
      unit_name: session.unit_name ?? null,
      nasabah_status: session.nasabah_status ?? null,
    };

    req.user = user;
    req.admin = user;
    req.authSession = {
      id: session.id,
      expires_at: session.expires_at,
    };
    req.adminSession = req.authSession;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(unauthorized());
    }
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke fitur ini.'));
    }
    return next();
  };
}

export function requireActiveNasabah(req, res, next) {
  if (req.user?.role === ROLES.NASABAH && req.user.nasabah_status !== 'active') {
    return next(
      new HttpError(
        403,
        'NASABAH_NOT_ACTIVE',
        'Akun nasabah belum aktif. Tunggu verifikasi pengelola unit.',
      ),
    );
  }
  return next();
}

export function requirePasswordChanged(req, res, next) {
  if (req.user?.must_change_password) {
    return next(
      new HttpError(
        403,
        'PASSWORD_CHANGE_REQUIRED',
        'Ubah password sementara Anda sebelum melanjutkan.',
      ),
    );
  }
  return next();
}
