import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/utils/auth.js';
import { ROLES } from '../src/config/rbac.js';
import {
  createEventEnvelope,
  eventEnvelopeSchema,
  EVENT_TYPES,
  QUEUE_NAMES,
} from '../../../packages/shared/src/events/index.js';
import { resolveQueueForEventType } from '../src/infrastructure/queues/queue.registry.js';

describe('Phase 6 Event-Driven Architecture Tests', () => {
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

  it('validates a well-formed event envelope', () => {
    const envelope = createEventEnvelope({
      eventType: EVENT_TYPES.APPLICATION_SUBMITTED,
      producer: 'application-service',
      correlationId: 'corr-123',
      aggregateType: 'Application',
      aggregateId: 'app-123',
      payload: { applicationId: 'app-123' },
    });

    const parsed = eventEnvelopeSchema.safeParse(envelope);
    expect(parsed.success).toBe(true);
  });

  it('rejects an unsupported eventVersion', () => {
    const envelope = createEventEnvelope({
      eventType: EVENT_TYPES.APPLICATION_SUBMITTED,
      producer: 'application-service',
      correlationId: 'corr-123',
      aggregateType: 'Application',
      aggregateId: 'app-123',
      payload: {},
    });

    const parsed = eventEnvelopeSchema.safeParse({ ...envelope, eventVersion: 99 });
    expect(parsed.success).toBe(false);
  });

  it('routes event types to the correct BullMQ queue', () => {
    expect(resolveQueueForEventType(EVENT_TYPES.APPLICATION_SUBMITTED)).toBe(
      QUEUE_NAMES.APPLICATION_EVENTS,
    );
    expect(resolveQueueForEventType(EVENT_TYPES.ALLOCATION_REQUESTED)).toBe(
      QUEUE_NAMES.ALLOCATION_EVENTS,
    );
    expect(resolveQueueForEventType(EVENT_TYPES.ADMIT_CARD_GENERATION_REQUESTED)).toBe(
      QUEUE_NAMES.EXAM_EVENTS,
    );
    expect(resolveQueueForEventType(EVENT_TYPES.EVALUATION_REQUESTED)).toBe(
      QUEUE_NAMES.EVALUATION_EVENTS,
    );
    expect(resolveQueueForEventType(EVENT_TYPES.NOTIFICATION_REQUESTED)).toBe(
      QUEUE_NAMES.NOTIFICATION_EVENTS,
    );
  });

  it('exposes public /api/v1/health/workers endpoint', async () => {
    const app = createApp();
    const res = await request(app).get('/api/v1/health/workers');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.queues).toContain(QUEUE_NAMES.APPLICATION_EVENTS);
  });

  it('restricts /api/v1/admin/queues and dead-letter endpoints to ADMIN (403 for CANDIDATE)', async () => {
    const app = createApp();
    const token = signAccessToken('cand-1', [ROLES.CANDIDATE]);

    const resQueues = await request(app)
      .get('/api/v1/admin/queues')
      .set('Authorization', `Bearer ${token}`);
    expect(resQueues.status).toBe(403);

    const resDlq = await request(app)
      .get('/api/v1/admin/events/dead-letter')
      .set('Authorization', `Bearer ${token}`);
    expect(resDlq.status).toBe(403);
  });
});
