import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { rateLimit } from './middlewares/rateLimit.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.trustProxy) {
    app.set('trust proxy', 1);
  }
  app.use(cors({ origin: env.corsOrigin }));
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(
    '/api/v1',
    rateLimit({ windowMs: env.rateLimitWindowMs, max: env.rateLimitMax, keyPrefix: 'api' }),
    apiRoutes,
  );
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
