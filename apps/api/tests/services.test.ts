import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/utils/auth.js';
import { ROLES } from '../src/config/rbac.js';

describe('Phase 5 Core Services — Validation, RBAC & Error Handling', () => {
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

  it('rejects unauthenticated access to /api/v1/recruitments with 401', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/recruitments');
    expect(res.status).toBe(401);
  });

  it('validates Zod body on POST /api/v1/applications (400)', async () => {
    const app = createApp();
    const token = signAccessToken('cand-1', [ROLES.CANDIDATE]);
    const res = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${token}`)
      .send({ examId: 'not-a-uuid' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('enforces ADMIN role on POST /api/v1/admin/exams/:id/allocate (403 for CANDIDATE)', async () => {
    const app = createApp();
    const token = signAccessToken('cand-1', [ROLES.CANDIDATE]);
    const res = await request(app)
      .post('/api/v1/admin/exams/11111111-1111-4111-8111-111111111111/allocate')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('enforces EVALUATOR role on POST /api/v1/admin/evaluations/run (403 for ADMIN)', async () => {
    const app = createApp();
    const token = signAccessToken('admin-1', [ROLES.ADMIN]);
    const res = await request(app)
      .post('/api/v1/admin/evaluations/run')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect(res.status).toBe(403);
  });

  it('validates Zod body on POST /api/v1/admin/notifications (400)', async () => {
    const app = createApp();
    const token = signAccessToken('admin-1', [ROLES.ADMIN]);
    const res = await request(app)
      .post('/api/v1/admin/notifications')
      .set('Authorization', `Bearer ${token}`)
      .send({ channel: 'INVALID' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('propagates x-correlation-id in error responses', async () => {
    const app = createApp();
    const token = signAccessToken('admin-1', [ROLES.ADMIN]);
    const res = await request(app)
      .post('/api/v1/admin/notifications')
      .set('Authorization', `Bearer ${token}`)
      .set('x-correlation-id', 'corr-test-123')
      .send({});
    expect(res.status).toBe(400);
    expect(res.body.correlationId).toBe('corr-test-123');
  });
});
