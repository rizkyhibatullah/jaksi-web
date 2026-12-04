import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { rateLimit } from '../src/middlewares/rateLimit.js';

function buildApp(max) {
  const app = express();
  app.get('/limited', rateLimit({ windowMs: 60_000, max, keyPrefix: 'rate-limit-test' }), (req, res) =>
    res.json({ data: { ok: true } }),
  );
  return app;
}

test('rate limiter membatasi permintaan berlebih dan mengirim Retry-After', async () => {
  const app = buildApp(2);

  await request(app).get('/limited').expect(200);
  await request(app).get('/limited').expect(200);

  const blocked = await request(app).get('/limited').expect(429);
  assert.equal(blocked.body.error.code, 'RATE_LIMITED');
  assert.ok(Number(blocked.headers['retry-after']) > 0);
});

test('rate limiter memakai penghitung terpisah per keyPrefix', async () => {
  const app = express();
  app.get(
    '/first',
    rateLimit({ windowMs: 60_000, max: 1, keyPrefix: 'rate-limit-first' }),
    (req, res) => res.json({ data: { ok: true } }),
  );
  app.get(
    '/second',
    rateLimit({ windowMs: 60_000, max: 1, keyPrefix: 'rate-limit-second' }),
    (req, res) => res.json({ data: { ok: true } }),
  );

  await request(app).get('/first').expect(200);
  await request(app).get('/first').expect(429);
  await request(app).get('/second').expect(200);
});
