import { Router, type Request, type Response, type NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { ROLES } from '../config/rbac.js';
import { getRedisConnection } from '../infrastructure/queues/redis.connection.js';
import { getQueue } from '../infrastructure/queues/queue.registry.js';
import { enqueueEvent } from '../infrastructure/queues/queue.registry.js';
import { NotFoundError, BusinessRuleError } from '../errors/AppError.js';
import {
  QUEUE_NAMES,
  eventEnvelopeSchema,
  type EventEnvelope,
} from '../../../../packages/shared/src/events/index.js';

export const eventsRouter = Router();

// Public minimal worker/Redis health
eventsRouter.get('/health/workers', async (_req: Request, res: Response) => {
  let redisStatus = 'disconnected';
  try {
    const redis = getRedisConnection();
    const pong = await redis.ping();
    if (pong === 'PONG') redisStatus = 'connected';
  } catch {
    redisStatus = 'disconnected';
  }

  res.json({
    success: true,
    data: {
      redis: redisStatus,
      queues: Object.values(QUEUE_NAMES),
      checkedAt: new Date().toISOString(),
    },
  });
});

// Admin: queue & outbox diagnostics
eventsRouter.get(
  '/admin/queues',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [outboxPending, outboxProcessing, outboxFailed, dlqCount] = await Promise.all([
        prisma.outboxEvent.count({ where: { status: 'PENDING' } }),
        prisma.outboxEvent.count({ where: { status: 'PROCESSING' } }),
        prisma.outboxEvent.count({ where: { status: 'FAILED' } }),
        prisma.deadLetterEvent.count(),
      ]);

      const queueStats = await Promise.all(
        Object.values(QUEUE_NAMES).map(async (name) => {
          try {
            const q = getQueue(name);
            const counts = await q.getJobCounts('waiting', 'active', 'completed', 'failed');
            return { name, ...counts };
          } catch {
            return { name, waiting: 0, active: 0, completed: 0, failed: 0 };
          }
        }),
      );

      res.json({
        success: true,
        data: {
          outbox: { pending: outboxPending, processing: outboxProcessing, failed: outboxFailed },
          deadLetterCount: dlqCount,
          queues: queueStats,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// Admin: list dead-letter events
eventsRouter.get(
  '/admin/events/dead-letter',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const items = await prisma.deadLetterEvent.findMany({
        orderBy: { failedAt: 'desc' },
        take: 50,
      });
      res.json({ success: true, data: items });
    } catch (err) {
      next(err);
    }
  },
);

// Admin: get dead-letter event by id
eventsRouter.get(
  '/admin/events/dead-letter/:id',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const item = await prisma.deadLetterEvent.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!item) throw new NotFoundError('Dead-letter event not found');
      res.json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  },
);

// Admin: replay dead-letter event safely
eventsRouter.post(
  '/admin/events/dead-letter/:id/replay',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const item = await prisma.deadLetterEvent.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!item) throw new NotFoundError('Dead-letter event not found');
      if (item.replayedAt) {
        throw new BusinessRuleError('Dead-letter event has already been replayed');
      }

      const parsed = eventEnvelopeSchema.safeParse(item.payload);
      if (!parsed.success) {
        throw new BusinessRuleError('Cannot replay invalid or unsupported event contract');
      }

      await enqueueEvent(parsed.data as EventEnvelope);

      const updated = await prisma.deadLetterEvent.update({
        where: { id: item.id },
        data: { replayedAt: new Date(), replayedBy: req.user!.id },
      });

      res.json({ success: true, message: 'Dead-letter event replayed', data: updated });
    } catch (err) {
      next(err);
    }
  },
);
