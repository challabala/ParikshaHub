import 'dotenv/config';
import { Worker, type Job } from 'bullmq';
import { getRedisConnection, closeRedisConnection } from '../../apps/api/src/infrastructure/queues/redis.connection.js';
import { withIdempotentConsumer } from '../../apps/api/src/infrastructure/idempotency/idempotency.service.js';
import { prisma } from '../../apps/api/src/lib/prisma.js';
import { QUEUE_NAMES, type EventEnvelope } from '../../packages/shared/src/events/index.js';

const concurrency = Number(process.env.WORKER_CONCURRENCY ?? 5);
const prefix = process.env.QUEUE_PREFIX ?? 'parikshahub';
const workers: Worker[] = [];

async function recordDeadLetter(queueName: string, job: Job | undefined, err: Error): Promise<void> {
  if (!job) return;
  const envelope = job.data as Partial<EventEnvelope>;
  await prisma.deadLetterEvent.create({
    data: {
      eventId: envelope.eventId ?? job.id ?? 'unknown',
      eventType: envelope.eventType ?? job.name,
      eventVersion: envelope.eventVersion ?? 1,
      sourceQueue: queueName,
      correlationId: envelope.correlationId ?? 'unknown',
      failureReason: err.message.slice(0, 500),
      attempts: job.attemptsMade,
      payload: (job.data ?? {}) as object,
    },
  });
}

function registerWorker(queueName: string, consumerName: string): void {
  const worker = new Worker(
    queueName,
    async (job: Job) => {
      await withIdempotentConsumer(consumerName, job.data, async (_tx, envelope) => {
        console.log(
          JSON.stringify({
            level: 'info',
            worker: consumerName,
            queue: queueName,
            jobId: job.id,
            eventId: envelope.eventId,
            eventType: envelope.eventType,
            correlationId: envelope.correlationId,
            attempt: job.attemptsMade + 1,
          }),
        );
        return { processedAt: new Date().toISOString() };
      });
    },
    {
      connection: getRedisConnection(),
      prefix,
      concurrency,
    },
  );

  worker.on('failed', async (job, err) => {
    const maxAttempts = job?.opts?.attempts ?? 3;
    if (job && job.attemptsMade >= maxAttempts) {
      await recordDeadLetter(queueName, job, err).catch((e) =>
        console.error('Failed to record dead-letter event:', e),
      );
    }
  });

  workers.push(worker);
}

export function startWorkers(): void {
  registerWorker(QUEUE_NAMES.APPLICATION_EVENTS, 'application-worker');
  registerWorker(QUEUE_NAMES.ALLOCATION_EVENTS, 'allocation-worker');
  registerWorker(QUEUE_NAMES.EXAM_EVENTS, 'exam-worker');
  registerWorker(QUEUE_NAMES.EVALUATION_EVENTS, 'evaluation-worker');
  registerWorker(QUEUE_NAMES.NOTIFICATION_EVENTS, 'notification-worker');
}

async function shutdown(): Promise<void> {
  await Promise.all(workers.map((w) => w.close()));
  await closeRedisConnection();
  await prisma.$disconnect();
  process.exit(0);
}

if (process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js')) {
  startWorkers();
  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}
