import { outboxService } from './outbox.service.js';
import { enqueueEvent } from '../queues/queue.registry.js';
import type { EventEnvelope } from '../../../../../packages/shared/src/events/index.js';

let timer: NodeJS.Timeout | null = null;
let isPolling = false;

export async function publishPendingOutboxBatch(): Promise<number> {
  const batchSize = Number(process.env.OUTBOX_BATCH_SIZE ?? 20);
  const maxAttempts = Number(process.env.OUTBOX_MAX_ATTEMPTS ?? 5);
  const events = await outboxService.claimPendingEvents(batchSize);

  let published = 0;
  for (const record of events) {
    try {
      await enqueueEvent(record.payload as unknown as EventEnvelope);
      await outboxService.markPublished(record.id);
      published++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown publish error';
      await outboxService.markFailed(record.id, record.attempts, msg, maxAttempts);
    }
  }
  return published;
}

export function startOutboxPublisher(): void {
  if (timer) return;
  const intervalMs = Number(process.env.OUTBOX_POLL_INTERVAL_MS ?? 2000);
  timer = setInterval(async () => {
    if (isPolling) return;
    isPolling = true;
    try {
      await publishPendingOutboxBatch();
    } catch (err) {
      console.error('Outbox publisher error:', err);
    } finally {
      isPolling = false;
    }
  }, intervalMs);
}

export function stopOutboxPublisher(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
