import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const configDir = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(configDir, '../../.env') });

const emailEnabled = Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM);
const configuredSessionIdleMinutes = Number(process.env.SESSION_IDLE_MINUTES ?? 30);
const sessionIdleMinutes =
  Number.isFinite(configuredSessionIdleMinutes) && configuredSessionIdleMinutes > 0
    ? configuredSessionIdleMinutes
    : 30;

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Environment variable ${name} belum diatur. Salin backend/.env.example menjadi backend/.env.`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 300),
  loginRateLimitMax: Number(process.env.LOGIN_RATE_LIMIT_MAX ?? 10),
  registerRateLimitMax: Number(process.env.REGISTER_RATE_LIMIT_MAX ?? 5),
  trustProxy: process.env.TRUST_PROXY === 'true',
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresHours: Number(process.env.JWT_EXPIRES_HOURS ?? 8),
  sessionIdleMinutes,
  authCookieName: process.env.AUTH_COOKIE_NAME ?? 'pilahin_admin',
  nikEncryptionKey: process.env.NIK_ENCRYPTION_KEY ?? null,
  nasabahDefaultPassword: process.env.NASABAH_DEFAULT_PASSWORD ?? null,
  aiServiceUrl: process.env.AI_SERVICE_URL ?? 'http://localhost:8000',
  aiServiceTimeoutMs: Number(process.env.AI_SERVICE_TIMEOUT_MS ?? 30000),
  detectionStorageDir: process.env.DETECTION_STORAGE_DIR
    ? path.resolve(configDir, '../..', process.env.DETECTION_STORAGE_DIR)
    : path.resolve(configDir, '../../storage/detections'),
  detectionMaxUploadMb: Number(process.env.DETECTION_MAX_UPLOAD_MB ?? 10),
  withdrawalStorageDir: process.env.WITHDRAWAL_STORAGE_DIR
    ? path.resolve(configDir, '../..', process.env.WITHDRAWAL_STORAGE_DIR)
    : path.resolve(configDir, '../../storage/withdrawals'),
  withdrawalMaxUploadMb: Number(process.env.WITHDRAWAL_MAX_UPLOAD_MB ?? 5),
  depositImportMaxUploadMb: Number(process.env.DEPOSIT_IMPORT_MAX_UPLOAD_MB ?? 1),
  depositImportMaxRows: Number(process.env.DEPOSIT_IMPORT_MAX_ROWS ?? 500),
  appPublicUrl: process.env.APP_PUBLIC_URL ?? 'http://localhost:5173',
  emailEnabled,
  smtpHost: process.env.SMTP_HOST ?? null,
  smtpPort: Number(process.env.SMTP_PORT ?? 587),
  smtpSecure: process.env.SMTP_SECURE === 'true',
  smtpUser: process.env.SMTP_USER ?? null,
  smtpPassword: process.env.SMTP_PASSWORD ?? null,
  smtpFrom: process.env.SMTP_FROM ?? null,
  emailDispatchIntervalSeconds: Number(process.env.EMAIL_DISPATCH_INTERVAL_SECONDS ?? 60),
  emailMaxAttempts: Number(process.env.EMAIL_MAX_ATTEMPTS ?? 3),
  emailRetryDelaySeconds: Number(process.env.EMAIL_RETRY_DELAY_SECONDS ?? 300),
  sessionRetentionDays: Number(process.env.SESSION_RETENTION_DAYS ?? 30),
  notificationRetentionDays: Number(process.env.NOTIFICATION_RETENTION_DAYS ?? 90),
  withdrawalOrphanAgeHours: Number(process.env.WITHDRAWAL_ORPHAN_AGE_HOURS ?? 24),
  reviewConfidenceThreshold: Number(process.env.DETECTION_REVIEW_CONFIDENCE_THRESHOLD ?? 0.5),
  dbHost: process.env.DB_HOST ?? 'localhost',
  dbPort: Number(process.env.DB_PORT ?? 5432),
  dbName: process.env.DB_NAME ?? 'pilahin_jakarta',
  dbUser: required('DB_USER'),
  dbPassword: required('DB_PASSWORD'),
  kebakaranDbHost: process.env.KEBAKARAN_DB_HOST ?? process.env.DB_HOST ?? 'localhost',
  kebakaranDbPort: Number(process.env.KEBAKARAN_DB_PORT ?? process.env.DB_PORT ?? 5432),
  kebakaranDbName: process.env.KEBAKARAN_DB_NAME ?? 'pilahin_kebakaran',
  kebakaranDbUser: process.env.KEBAKARAN_DB_USER ?? process.env.DB_USER,
  kebakaranDbPassword: process.env.KEBAKARAN_DB_PASSWORD ?? process.env.DB_PASSWORD,
  dataGisDir: process.env.DATA_GIS_DIR
    ? path.resolve(process.env.DATA_GIS_DIR)
    : path.resolve(configDir, '../../../data-gis'),
  kebakaranModelDir: process.env.KEBAKARAN_MODEL_DIR
    ? path.resolve(configDir, '../../..', process.env.KEBAKARAN_MODEL_DIR)
    : path.resolve(configDir, '../../../kebakaran-model'),
  kebakaranPython: process.env.KEBAKARAN_PYTHON ?? 'python',
  kebakaranModelTimeoutSeconds: Number(process.env.KEBAKARAN_MODEL_TIMEOUT_SECONDS ?? 900),
};

