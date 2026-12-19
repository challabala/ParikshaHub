import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/utils/auth.js';
import { ROLES } from '../src/config/rbac.js';

describe('Phase 7 Critical Workflows — Validation & RBAC', () => {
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

  it('validates payment initiation payload with Zod (400)', async () => {
    const app = createApp();
    const token = signAccessToken('cand-1', [ROLES.CANDIDATE]);
    const res = await request(app)
      .post('/api/v1/payments/initiate')
      .set('Authorization', `Bearer ${token}`)
      .send({ applicationId: 'invalid-uuid' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('restricts QR verification to authorized staff (403 for CANDIDATE)', async () => {
    const app = createApp();
    const token = signAccessToken('cand-1', [ROLES.CANDIDATE]);
    const res = await request(app)
      .post('/api/v1/exam-verification/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ qrHash: 'some-hash' });
    expect(res.status).toBe(403);
  });

  it('validates resumable upload session creation (400)', async () => {
    const app = createApp();
    const token = signAccessToken('admin-1', [ROLES.ADMIN]);
    const res = await request(app)
      .post('/api/v1/admin/scan-uploads')
      .set('Authorization', `Bearer ${token}`)
      .send({ fileName: '' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });

  it('restricts re-scoring to ADMIN or EVALUATOR (403 for CANDIDATE)', async () => {
    const app = createApp();
    const token = signAccessToken('cand-1', [ROLES.CANDIDATE]);
    const res = await request(app)
      .post('/api/v1/admin/exams/11111111-1111-4111-8111-111111111111/re-score')
      .set('Authorization', `Bearer ${token}`)
      .send({ answerKeyId: '11111111-1111-4111-8111-111111111111', reason: 'test' });
    expect(res.status).toBe(403);
  });
});
