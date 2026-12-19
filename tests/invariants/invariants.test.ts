import { describe, it, expect, beforeEach } from 'vitest';
import { failureEngine } from '../../simulators/shared/failure-engine.js';
import {
  createEventEnvelope,
  eventEnvelopeSchema,
  EVENT_TYPES,
} from '../../packages/shared/src/events/index.js';

describe('Business Invariant Tests — Event Contracts & Failure Engine', () => {
  beforeEach(() => {
    failureEngine.resetAll();
  });

  it('enforces bounded maxActivations on failure rules', () => {
    failureEngine.addFailureRule({
      simulator: 'payment-gateway',
      mode: 'TIMEOUT',
      maxActivations: 2,
    });

    expect(failureEngine.evaluate('payment-gateway')?.mode).toBe('TIMEOUT');
    expect(failureEngine.evaluate('payment-gateway')?.mode).toBe('TIMEOUT');
    expect(failureEngine.evaluate('payment-gateway')).toBeNull();
  });

  it('enforces strict event envelope versioning', () => {
    const valid = createEventEnvelope({
      eventType: EVENT_TYPES.ALLOCATION_COMPLETED,
      producer: 'allocation-service',
      correlationId: 'corr-inv-1',
      aggregateType: 'Exam',
      aggregateId: 'exam-1',
      payload: { allocated: 10 },
    });
    expect(eventEnvelopeSchema.safeParse(valid).success).toBe(true);
    expect(eventEnvelopeSchema.safeParse({ ...valid, eventVersion: 2 }).success).toBe(false);
  });
});
