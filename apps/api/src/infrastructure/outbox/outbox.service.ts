import { OutboxStatus, type Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import type { EventEnvelope } from '../../../../../packages/shared/src/events/index.js';

export const outboxService = {
  async createInTransaction(tx: Prisma.TransactionClient, envelope: EventEnvelope) {
    return tx.outboxEvent.create({
      data: {
        eventId: envelope.eventId,
        eventType: envelope.eventType,
        eventVersion: envelope.eventVersion,
        aggregateType: envelope.aggregateType,
        aggregateId: envelope.aggregateId,
        correlationId: envelope.correlationId,
        causationId: envelope.causationId,
        payload: envelope as unknown as Prisma.InputJsonValue,
        status: OutboxStatus.PENDING,
        attempts: 0,
      },
    });
  },

  async claimPendingEvents(batchSize = 20) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "OutboxEvent"
        WHERE status = 'PENDING' AND "nextAttemptAt" <= NOW()
        ORDER BY "createdAt" ASC
        LIMIT ${batchSize}
        FOR UPDATE SKIP LOCKED
      `;

      if (rows.length === 0) return [];
      const ids = rows.map((r) => r.id);

      await tx.outboxEvent.updateMany({
        where: { id: { in: ids } },
        data: { status: OutboxStatus.PROCESSING, attempts: { increment: 1 } },
      });

      return tx.outboxEvent.findMany({ where: { id: { in: ids } } });
    });
  },

  async markPublished(id: string) {
    return prisma.outboxEvent.update({
      where: { id },
      data: { status: OutboxStatus.PUBLISHED, publishedAt: new Date(), lastError: null },
    });
  },

  async markFailed(id: string, attempts: number, errorMessage: string, maxAttempts = 5) {
    const isPermanent = attempts >= maxAttempts;
    const backoffMs = Math.min(60000, 1000 * Math.pow(2, attempts));
    return prisma.outboxEvent.update({
      where: { id },
      data: {
        status: isPermanent ? OutboxStatus.FAILED : OutboxStatus.PENDING,
        nextAttemptAt: new Date(Date.now() + backoffMs),
        lastError: errorMessage.slice(0, 500),
      },
    });
  },

  async recoverStaleProcessing(staleAfterMs = 30000) {
    const cutoff = new Date(Date.now() - staleAfterMs);
    return prisma.outboxEvent.updateMany({
      where: {
        status: OutboxStatus.PROCESSING,
        nextAttemptAt: { lt: cutoff },
      },
      data: { status: OutboxStatus.PENDING },
    });
  },
};
