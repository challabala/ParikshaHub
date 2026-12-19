import { type Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import {
  eventEnvelopeSchema,
  type EventEnvelope,
} from '../../../../../packages/shared/src/events/index.js';

export async function withIdempotentConsumer<TResult>(
  consumerName: string,
  rawEnvelope: unknown,
  handler: (tx: Prisma.TransactionClient, envelope: EventEnvelope) => Promise<TResult>,
): Promise<{ skipped: boolean; result?: TResult }> {
  const parsed = eventEnvelopeSchema.safeParse(rawEnvelope);
  if (!parsed.success) {
    throw new Error(`Invalid or unsupported event envelope: ${parsed.error.message}`);
  }
  const envelope = parsed.data as EventEnvelope;

  return prisma.$transaction(async (tx) => {
    const alreadyProcessed = await tx.processedEvent.findUnique({
      where: {
        consumerName_eventId: {
          consumerName,
          eventId: envelope.eventId,
        },
      },
    });

    if (alreadyProcessed) {
      return { skipped: true };
    }

    const result = await handler(tx, envelope);

    await tx.processedEvent.create({
      data: {
        consumerName,
        eventId: envelope.eventId,
        correlationId: envelope.correlationId,
        result: (result ?? null) as Prisma.InputJsonValue,
      },
    });

    return { skipped: false, result };
  });
}
