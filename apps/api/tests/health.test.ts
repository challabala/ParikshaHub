import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

describe('Health Check', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('PORT', '4000');
    vi.stubEnv('FRONTEND_URL', 'http://localhost:5173');
    vi.stubEnv('DATABASE_URL', 'postgresql://test:test@localhost:5432/test');
    vi.stubEnv('REDIS_URL', 'redis://localhost:6379');
    vi.stubEnv('MINIO_ENDPOINT', 'localhost');
    vi.stubEnv('MINIO_PORT', '9000');
    vi.stubEnv('MINIO_ACCESS_KEY', 'test');
    vi.stubEnv('MINIO_SECRET_KEY', 'test');
    vi.stubEnv('MINIO_BUCKET', 'test');
    vi.stubEnv('JWT_SECRET', 'test-secret-key-minimum-32-characters-long');
    vi.stubEnv('JWT_ACCESS_SECRET', 'test-jwt-access-secret-at-least-32-chars');

    app = createApp();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('GET /api/health returns 200 with correct response', async () => {
    const response = await request(app).get('/api/health').expect(200);

    expect(response.body).toEqual({
      status: 'ok',
      service: 'parikshahub-api',
    });
  });

  it('GET /api/health returns correct content type', async () => {
    const response = await request(app).get('/api/health').expect('Content-Type', /json/);

    expect(response.body.status).toBe('ok');
  });
});
