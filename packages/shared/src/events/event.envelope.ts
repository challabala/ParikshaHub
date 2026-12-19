import { z } from 'zod';
import { SUPPORTED_EVENT_VERSION } from './event.constants.js';

export const eventEnvelopeSchema = z.object({
  eventId: z.string().uuid(),
  eventType: z.string().min(1),
  eventVersion: z.number().int().refine((v) => v === SUPPORTED_EVENT_VERSION, {
    message: `Unsupported eventVersion; only version ${SUPPORTED_EVENT_VERSION} is supported`,
  }),
  occurredAt: z.string().datetime(),
  producer: z.string().min(1),
  correlationId: z.string().min(1),
  causationId: z.string().nullable(),
  aggregateType: z.string().min(1),
  aggregateId: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
});

export type EventEnvelope<TPayload = Record<string, unknown>> = Omit<
  z.infer<typeof eventEnvelopeSchema>,
  'payload'
> & {
  payload: TPayload;
};
