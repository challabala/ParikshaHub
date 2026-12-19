import { randomUUID } from 'node:crypto';
import { SUPPORTED_EVENT_VERSION, type EventType } from './event.constants.js';
import type { EventEnvelope } from './event.envelope.js';

export function createEventEnvelope<TPayload extends Record<string, unknown>>(params: {
  eventType: EventType;
  producer: string;
  correlationId: string;
  causationId?: string | null;
  aggregateType: string;
  aggregateId: string;
  payload: TPayload;
}): EventEnvelope<TPayload> {
  return {
    eventId: randomUUID(),
    eventType: params.eventType,
    eventVersion: SUPPORTED_EVENT_VERSION,
    occurredAt: new Date().toISOString(),
    producer: params.producer,
    correlationId: params.correlationId,
    causationId: params.causationId ?? null,
    aggregateType: params.aggregateType,
    aggregateId: params.aggregateId,
    payload: params.payload,
  };
}
