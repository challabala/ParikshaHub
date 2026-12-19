import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/utils/auth.js';
import { ROLES } from '../src/config/rbac.js';
import { failureEngine } from '../../../simulators/shared/failure-engine.js';

describe('Phase 9 Simulators & Failure Injection Tests', () => {
  beforeAll(() => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = 'postgresql://postgres:change_me@localhost:5432/parikshahub';
    process.env.REDIS_URL = 'redis://localhost:6379';
    process.env.MINIO_ENDPOINT = 'localhost';
    process.env.MINIO_ACCESS_KEY = 'change_me';
    process.env.MINIO_SECRET_KEY = 'change_me';
    process.env.MINIO_BUCKET = 'parikshahub';
    process.env.JWT_ACCESS_SECRET = 'test-jwt-access-secret-at-least-32-chars';
    process.env.JWT_ISSUER = 'parikshahub-api';
    process.env.JWT_AUDIENCE = 'parikshahub-client';
  });

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    failureEngine.resetAll();
  });

  it('lists all 5 simulators for ADMIN', async () => {
    const app = createApp();
    const token = signAccessToken('admin-1', [ROLES.ADMIN]);
    const res = await request(app)
      .get('/api/v1/admin/simulators')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
  });

  it('injects and resets a failure rule', async () => {
    const app = createApp();
    const token = signAccessToken('admin-1', [ROLES.ADMIN]);

    const addRes = await request(app)
      .post('/api/v1/admin/simulators/payment-gateway/failures')
      .set('Authorization', `Bearer ${token}`)
      .send({ mode: 'SERVICE_UNAVAILABLE', maxActivations: 2 });
    expect(addRes.status).toBe(201);

    const rule = failureEngine.evaluate('payment-gateway');
    expect(rule?.mode).toBe('SERVICE_UNAVAILABLE');

    const resetRes = await request(app)
      .post('/api/v1/admin/simulators/reset')
      .set('Authorization', `Bearer ${token}`);
    expect(resetRes.status).toBe(200);
    expect(failureEngine.evaluate('payment-gateway')).toBeNull();
  });

  it('blocks CANDIDATE from accessing simulator controls (403)', async () => {
    const app = createApp();
    const token = signAccessToken('cand-1', [ROLES.CANDIDATE]);
    const res = await request(app)
      .get('/api/v1/admin/simulators')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('blocks simulator controls in production mode (403)', async () => {
    process.env.NODE_ENV = 'production';
    const app = createApp();
    const token = signAccessToken('admin-1', [ROLES.ADMIN]);
    const res = await request(app)
      .get('/api/v1/admin/simulators')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});
