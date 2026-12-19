import { randomUUID } from 'node:crypto';
import { ApplicationStatus } from '@prisma/client';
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

export const applicationService = {
  async listRecruitments(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.recruitment.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { startDate: 'desc' },
        include: { exams: { select: { id: true, code: true, title: true, examDate: true, status: true } } },
      }),
      prisma.recruitment.count(),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async getRecruitmentById(id: string) {
    const recruitment = await prisma.recruitment.findUnique({
      where: { id },
      include: { exams: true },
    });
    if (!recruitment) throw new NotFoundError('Recruitment not found');
    return recruitment;
  },

  async createApplication(
    userId: string,
    input: { examId: string; preferredDistrict1Id?: string; preferredDistrict2Id?: string },
  ) {
    const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundError('Candidate profile not found');

    const exam = await prisma.exam.findUnique({
      where: { id: input.examId },
      include: { recruitment: true },
    });
    if (!exam) throw new NotFoundError('Examination not found');

    if (new Date() > exam.recruitment.endDate) {
      throw new BusinessRuleError('Application deadline has passed for this recruitment');
    }

    const existing = await prisma.application.findUnique({
      where: { candidateId_examId: { candidateId: profile.id, examId: exam.id } },
    });
    if (existing && !exam.allowMultipleApplications) {
      throw new ConflictError('Duplicate application for this examination is not allowed');
    }

    return prisma.$transaction(async (tx) => {
      const appNo = `APP-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
      const app = await tx.application.create({
        data: {
          applicationNumber: appNo,
          candidateId: profile.id,
          examId: exam.id,
          status: ApplicationStatus.DRAFT,
          preferredDistrict1Id: input.preferredDistrict1Id,
          preferredDistrict2Id: input.preferredDistrict2Id,
        },
      });
      await tx.applicationStatusHistory.create({
        data: {
          applicationId: app.id,
          fromStatus: null,
          toStatus: ApplicationStatus.DRAFT,
          reason: 'Application created',
          changedBy: userId,
        },
      });
      return app;
    });
  },

  async listMyApplications(userId: string, page: number, limit: number) {
    const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) return { items: [], meta: buildPaginationMeta(page, limit, 0) };

    const [items, total] = await Promise.all([
      prisma.application.findMany({
        where: { candidateId: profile.id },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { exam: { select: { id: true, code: true, title: true, examDate: true } } },
      }),
      prisma.application.count({ where: { candidateId: profile.id } }),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async getApplicationById(userId: string, roles: string[], applicationId: string) {
    const app = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        candidate: { select: { userId: true, fullName: true, registrationNumber: true } },
        exam: { select: { id: true, code: true, title: true, examDate: true } },
        statusHistory: { orderBy: { changedAt: 'desc' } },
      },
    });
    if (!app) throw new NotFoundError('Application not found');

    const isAdmin = roles.includes('ADMIN');
    if (!isAdmin && app.candidate.userId !== userId) {
      throw new AuthorizationError('You cannot access another candidate application');
    }
    return app;
  },

  async updateDraftApplication(
    userId: string,
    applicationId: string,
    input: { preferredDistrict1Id?: string; preferredDistrict2Id?: string },
  ) {
    const app = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { candidate: { select: { userId: true } } },
    });
    if (!app) throw new NotFoundError('Application not found');
    if (app.candidate.userId !== userId) {
      throw new AuthorizationError('You cannot modify another candidate application');
    }
    if (app.status !== ApplicationStatus.DRAFT) {
      throw new BusinessRuleError('Only DRAFT applications can be edited');
    }

    return prisma.application.update({
      where: { id: applicationId },
      data: {
        preferredDistrict1Id: input.preferredDistrict1Id ?? app.preferredDistrict1Id,
        preferredDistrict2Id: input.preferredDistrict2Id ?? app.preferredDistrict2Id,
      },
    });
  },

  async submitApplication(userId: string, applicationId: string) {
    const app = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        candidate: { select: { userId: true } },
        exam: { include: { recruitment: true } },
      },
    });
    if (!app) throw new NotFoundError('Application not found');
    if (app.candidate.userId !== userId) {
      throw new AuthorizationError('You cannot submit another candidate application');
    }
    if (app.status !== ApplicationStatus.DRAFT) {
      throw new BusinessRuleError('Application has already been submitted');
    }
    if (new Date() > app.exam.recruitment.endDate) {
      throw new BusinessRuleError('Application deadline has passed');
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id: applicationId },
        data: { status: ApplicationStatus.SUBMITTED, submittedAt: new Date() },
      });
      await tx.applicationStatusHistory.create({
        data: {
          applicationId: updated.id,
          fromStatus: ApplicationStatus.DRAFT,
          toStatus: ApplicationStatus.SUBMITTED,
          reason: 'Submitted by candidate',
          changedBy: userId,
        },
      });
      await outboxService.createInTransaction(
        tx,
        createEventEnvelope({
          eventType: EVENT_TYPES.APPLICATION_SUBMITTED,
          producer: 'application-service',
          correlationId: randomUUID(),
          aggregateType: 'Application',
          aggregateId: updated.id,
          payload: {
            applicationId: updated.id,
            candidateId: updated.candidateId,
            examId: updated.examId,
          },
        }),
      );
      return updated;
    });
  },

  async adminListApplications(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.application.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          candidate: { select: { registrationNumber: true, fullName: true } },
          exam: { select: { code: true, title: true } },
        },
      }),
      prisma.application.count(),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async adminUpdateStatus(
    adminUserId: string,
    applicationId: string,
    status: ApplicationStatus,
    reason?: string,
  ) {
    const app = await prisma.application.findUnique({ where: { id: applicationId } });
    if (!app) throw new NotFoundError('Application not found');

    return prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id: applicationId },
        data: { status },
      });
      await tx.applicationStatusHistory.create({
        data: {
          applicationId: updated.id,
          fromStatus: app.status,
          toStatus: status,
          reason: reason ?? 'Updated by admin',
          changedBy: adminUserId,
        },
      });
      return updated;
    });
  },
};
