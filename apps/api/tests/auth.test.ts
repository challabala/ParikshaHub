import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  verifyAccessToken,
  generateOpaqueRefreshToken,
  hashRefreshToken,
} from '../src/utils/auth.js';
import { ROLES } from '../src/config/rbac.js';

describe('Auth & RBAC Security Tests', () => {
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
    process.env.BCRYPT_ROUNDS = '8';
  });

  it('hashes and verifies passwords securely without plaintext', async () => {
    const hash = await hashPassword('StrongPass@123');
    expect(hash).not.toBe('StrongPass@123');
    expect(await verifyPassword('StrongPass@123', hash)).toBe(true);
    expect(await verifyPassword('WrongPass@123', hash)).toBe(false);
  });

  it('signs and verifies JWT access tokens with issuer and audience', () => {
    const token = signAccessToken('user-123', [ROLES.CANDIDATE]);
    const payload = verifyAccessToken(token);
    expect(payload.sub).toBe('user-123');
    expect(payload.roles).toEqual([ROLES.CANDIDATE]);
    expect(payload.iss).toBe('parikshahub-api');
    expect(payload.aud).toBe('parikshahub-client');
  });

  it('rejects tampered JWT tokens', () => {
    const token = signAccessToken('user-123', [ROLES.CANDIDATE]);
    const tampered = token.slice(0, -4) + 'xxxx';
    expect(() => verifyAccessToken(tampered)).toThrow();
  });

  it('generates and hashes opaque refresh tokens', () => {
    const raw = generateOpaqueRefreshToken();
    const hashed = hashRefreshToken(raw);
    expect(raw.length).toBeGreaterThanOrEqual(64);
    expect(hashed).not.toBe(raw);
    expect(hashRefreshToken(raw)).toBe(hashed);
  });

  it('rejects unauthenticated requests to protected endpoints with 401', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/admin/users');
    expect(res.status).toBe(401);
  });

  it('rejects CANDIDATE accessing ADMIN endpoint with 403', async () => {
    const app = createApp();
    const token = signAccessToken('user-cand-1', [ROLES.CANDIDATE]);
    const res = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('rejects EVALUATOR accessing ADMIN endpoint with 403', async () => {
    const app = createApp();
    const token = signAccessToken('user-eval-1', [ROLES.EVALUATOR]);
    const res = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('rejects DEPARTMENT accessing CANDIDATE endpoint with 403', async () => {
    const app = createApp();
    const token = signAccessToken('user-dept-1', [ROLES.DEPARTMENT]);
    const res = await request(app)
      .get('/api/v1/candidate/profile')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it('prevents ADMIN from modifying their own roles (403)', async () => {
    const app = createApp();
    const adminId = '11111111-1111-4111-8111-111111111111';
    const token = signAccessToken(adminId, [ROLES.ADMIN]);
    const res = await request(app)
      .post(`/api/v1/admin/users/${adminId}/roles`)
      .set('Authorization', `Bearer ${token}`)
      .send({ roleName: ROLES.EVALUATOR });
    expect(res.status).toBe(403);
  });
});
