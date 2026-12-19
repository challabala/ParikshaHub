import { Queue } from 'bullmq';
import { getRedisConnection } from './redis.connection.js';
import {
  QUEUE_NAMES,
  EVENT_TYPES,
  type QueueName,
  type EventEnvelope,
} from '../../../../../packages/shared/src/events/index.js';

const queues = new Map<QueueName, Queue>();

export function getQueue(name: QueueName): Queue {
  let queue = queues.get(name);
  if (!queue) {
    queue = new Queue(name, {
      connection: getRedisConnection(),
      prefix: process.env.QUEUE_PREFIX ?? 'parikshahub',
      defaultJobOptions: {
        attempts: Number(process.env.QUEUE_JOB_ATTEMPTS ?? 3),
        backoff: {
          type: 'exponential',
          delay: Number(process.env.QUEUE_BACKOFF_DELAY_MS ?? 1000),
        },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    });
    queues.set(name, queue);
  }
  return queue;
}

export function resolveQueueForEventType(eventType: string): QueueName {
  if (eventType.startsWith('application.')) return QUEUE_NAMES.APPLICATION_EVENTS;
  if (eventType.startsWith('allocation.')) return QUEUE_NAMES.ALLOCATION_EVENTS;
  if (
    eventType.startsWith('admit_card.') ||
    eventType.startsWith('attendance.') ||
    eventType.startsWith('scan_batch.')
  ) {
    return QUEUE_NAMES.EXAM_EVENTS;
  }
  if (eventType.startsWith('evaluation.') || eventType.startsWith('results.')) {
    return QUEUE_NAMES.EVALUATION_EVENTS;
  }
  if (eventType.startsWith('notification.')) return QUEUE_NAMES.NOTIFICATION_EVENTS;
  if (eventType === EVENT_TYPES.APPLICATION_SUBMITTED) return QUEUE_NAMES.APPLICATION_EVENTS;
  return QUEUE_NAMES.DEAD_LETTER_EVENTS;
}

export async function enqueueEvent(envelope: EventEnvelope): Promise<void> {
  const queueName = resolveQueueForEventType(envelope.eventType);
  const queue = getQueue(queueName);
  await queue.add(envelope.eventType, envelope, {
    jobId: envelope.eventId,
  });
}

export async function closeAllQueues(): Promise<void> {
  await Promise.all(Array.from(queues.values()).map((q) => q.close()));
  queues.clear();
}
