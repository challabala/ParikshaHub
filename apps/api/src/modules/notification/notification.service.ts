import { randomUUID } from 'node:crypto';
import { NotificationChannel, NotificationStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../errors/AppError.js';
import { buildPaginationMeta } from '../../utils/pagination.js';

const MAX_RETRY_ATTEMPTS = 3;

function simulateProviderSend(
  channel: NotificationChannel,
  recipient: string,
  simulateFailure: boolean,
): { ok: boolean; providerMessageId?: string; failureReason?: string } {
  if (simulateFailure) {
    return { ok: false, failureReason: `Simulated ${channel} delivery failure for ${recipient}` };
  }
  return {
    ok: true,
    providerMessageId: `sim-${channel.toLowerCase()}-${randomUUID().slice(0, 8)}`,
  };
}

export const notificationService = {
  async listMyNotifications(userId: string, page: number, limit: number) {
    const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) return { items: [], meta: buildPaginationMeta(page, limit, 0) };

    const [items, total] = await Promise.all([
      prisma.notification.findMany({
        where: { candidateId: profile.id },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { attempts: { orderBy: { attemptNumber: 'asc' } } },
      }),
      prisma.notification.count({ where: { candidateId: profile.id } }),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async adminListNotifications(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.notification.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { attempts: { orderBy: { attemptNumber: 'asc' } } },
      }),
      prisma.notification.count(),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async createAndSendNotification(input: {
    candidateId?: string;
    channel: NotificationChannel;
    recipient: string;
    templateCode: string;
    idempotencyKey: string;
    simulateFailure: boolean;
  }) {
    const existing = await prisma.notification.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (existing) {
      throw new ConflictError('Notification with this idempotencyKey already exists');
    }

    const sim = simulateProviderSend(input.channel, input.recipient, input.simulateFailure);

    return prisma.$transaction(async (tx) => {
      const notif = await tx.notification.create({
        data: {
          candidateId: input.candidateId,
          channel: input.channel,
          recipient: input.recipient,
          templateCode: input.templateCode,
          idempotencyKey: input.idempotencyKey,
          status: sim.ok ? NotificationStatus.DELIVERED : NotificationStatus.FAILED,
        },
      });

      await tx.notificationAttempt.create({
        data: {
          notificationId: notif.id,
          attemptNumber: 1,
          providerMessageId: sim.providerMessageId,
          status: sim.ok ? 'DELIVERED' : 'FAILED',
          failureReason: sim.failureReason,
        },
      });

      return tx.notification.findUniqueOrThrow({
        where: { id: notif.id },
        include: { attempts: true },
      });
    });
  },

  async retryNotification(id: string) {
    const notif = await prisma.notification.findUnique({
      where: { id },
      include: { attempts: true },
    });
    if (!notif) throw new NotFoundError('Notification not found');

    if (notif.status === NotificationStatus.DELIVERED) {
      throw new BusinessRuleError('Notification is already delivered');
    }
    if (notif.attempts.length >= MAX_RETRY_ATTEMPTS) {
      throw new BusinessRuleError(`Maximum retry limit (${MAX_RETRY_ATTEMPTS}) reached`);
    }

    const sim = simulateProviderSend(notif.channel, notif.recipient, false);
    const nextAttempt = notif.attempts.length + 1;

    return prisma.$transaction(async (tx) => {
      await tx.notificationAttempt.create({
        data: {
          notificationId: notif.id,
          attemptNumber: nextAttempt,
          providerMessageId: sim.providerMessageId,
          status: sim.ok ? 'DELIVERED' : 'FAILED',
          failureReason: sim.failureReason,
        },
      });

      return tx.notification.update({
        where: { id: notif.id },
        data: { status: sim.ok ? NotificationStatus.DELIVERED : NotificationStatus.FAILED },
        include: { attempts: { orderBy: { attemptNumber: 'asc' } } },
      });
    });
  },

  async getNotificationById(id: string) {
    const notif = await prisma.notification.findUnique({
      where: { id },
      include: { attempts: { orderBy: { attemptNumber: 'asc' } } },
    });
    if (!notif) throw new NotFoundError('Notification not found');
    return notif;
  },
};
