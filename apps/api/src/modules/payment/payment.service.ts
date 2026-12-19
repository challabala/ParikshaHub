import { randomUUID } from 'node:crypto';
import { ApplicationStatus, PaymentStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import {
  AuthorizationError,
  BusinessRuleError,
  ConflictError,
  NotFoundError,
} from '../../errors/AppError.js';
import { buildPaginationMeta } from '../../utils/pagination.js';
import { outboxService } from '../../infrastructure/outbox/outbox.service.js';
import { createEventEnvelope, EVENT_TYPES } from '../../../../../packages/shared/src/events/index.js';

export const paymentService = {
  async initiatePayment(userId: string, applicationId: string, idempotencyKey: string) {
    const existingByKey = await prisma.payment.findUnique({ where: { idempotencyKey } });
    if (existingByKey) return existingByKey;

    const app = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { candidate: { select: { userId: true } }, exam: true },
    });
    if (!app) throw new NotFoundError('Application not found');
    if (app.candidate.userId !== userId) {
      throw new AuthorizationError('Cannot initiate payment for another candidate');
    }

    const alreadyPaid = await prisma.payment.findFirst({
      where: { applicationId, status: PaymentStatus.SUCCESSFUL },
    });
    if (alreadyPaid) {
      throw new ConflictError('Application has already been paid');
    }

    return prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          applicationId,
          idempotencyKey,
          gatewayOrderId: `sim_order_${randomUUID().slice(0, 12)}`,
          amount: app.exam.applicationFee,
          currency: 'INR',
          status: PaymentStatus.PENDING,
        },
      });

      await tx.paymentEvent.create({
        data: {
          paymentId: payment.id,
          eventType: 'payment.initiated',
          payload: { gatewayOrderId: payment.gatewayOrderId, amount: payment.amount.toString() },
        },
      });

      return payment;
    });
  },

  async getMyPayments(userId: string) {
    const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) return [];

    return prisma.payment.findMany({
      where: { application: { candidateId: profile.id } },
      orderBy: { createdAt: 'desc' },
      include: { events: { orderBy: { receivedAt: 'desc' } } },
    });
  },

  async getPaymentById(userId: string, roles: string[], paymentId: string) {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        application: { include: { candidate: { select: { userId: true } } } },
        events: true,
      },
    });
    if (!payment) throw new NotFoundError('Payment not found');
    if (!roles.includes('ADMIN') && payment.application.candidate.userId !== userId) {
      throw new AuthorizationError('Cannot access another candidate payment');
    }
    return payment;
  },

  async processWebhook(input: {
    gatewayOrderId: string;
    gatewayTransactionId: string;
    gatewayEventId: string;
    status: 'SUCCESSFUL' | 'FAILED';
    amount?: number;
  }) {
    const duplicateEvent = await prisma.paymentEvent.findUnique({
      where: { gatewayEventId: input.gatewayEventId },
    });
    if (duplicateEvent) {
      return { idempotent: true, message: 'Duplicate webhook safely ignored' };
    }

    const payment = await prisma.payment.findUnique({
      where: { gatewayOrderId: input.gatewayOrderId },
    });
    if (!payment) throw new NotFoundError('Payment not found for gatewayOrderId');

    if (input.amount !== undefined && Number(payment.amount) !== input.amount) {
      throw new BusinessRuleError('Payment callback amount mismatch');
    }

    if (payment.status === PaymentStatus.SUCCESSFUL) {
      return { idempotent: true, message: 'Payment already marked SUCCESSFUL' };
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: input.status === 'SUCCESSFUL' ? PaymentStatus.SUCCESSFUL : PaymentStatus.FAILED,
          gatewayTransactionId: input.gatewayTransactionId,
          paidAt: input.status === 'SUCCESSFUL' ? new Date() : null,
        },
      });

      await tx.paymentEvent.create({
        data: {
          paymentId: payment.id,
          eventType: input.status === 'SUCCESSFUL' ? 'payment.succeeded' : 'payment.failed',
          gatewayEventId: input.gatewayEventId,
          payload: input as unknown as object,
        },
      });

      if (input.status === 'SUCCESSFUL') {
        await tx.application.update({
          where: { id: payment.applicationId },
          data: { status: ApplicationStatus.CONFIRMED },
        });
      }

      await outboxService.createInTransaction(
        tx,
        createEventEnvelope({
          eventType: EVENT_TYPES.APPLICATION_STATUS_CHANGED,
          producer: 'payment-service',
          correlationId: randomUUID(),
          aggregateType: 'Payment',
          aggregateId: payment.id,
          payload: {
            paymentId: payment.id,
            applicationId: payment.applicationId,
            status: updated.status,
          },
        }),
      );

      return { idempotent: false, payment: updated };
    });
  },

  async simulateComplete(paymentId: string) {
    const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment || !payment.gatewayOrderId) throw new NotFoundError('Payment not found');
    return this.processWebhook({
      gatewayOrderId: payment.gatewayOrderId,
      gatewayTransactionId: `sim_txn_${randomUUID().slice(0, 10)}`,
      gatewayEventId: `sim_evt_${randomUUID().slice(0, 10)}`,
      status: 'SUCCESSFUL',
    });
  },

  async simulateFail(paymentId: string) {
    const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment || !payment.gatewayOrderId) throw new NotFoundError('Payment not found');
    return this.processWebhook({
      gatewayOrderId: payment.gatewayOrderId,
      gatewayTransactionId: `sim_txn_fail_${randomUUID().slice(0, 8)}`,
      gatewayEventId: `sim_evt_fail_${randomUUID().slice(0, 8)}`,
      status: 'FAILED',
    });
  },

  async adminListPayments(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.payment.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.payment.count(),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },
};
