import { randomUUID } from 'node:crypto';
import { AdmitCardStatus, AllocationStatus, AttendanceStatus, ProcessingStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AuthorizationError, ConflictError, NotFoundError } from '../../errors/AppError.js';
import { buildPaginationMeta } from '../../utils/pagination.js';

export const examService = {
  async listExams(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.exam.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { examDate: 'desc' },
        include: { recruitment: { select: { code: true, title: true } } },
      }),
      prisma.exam.count(),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async getExamById(id: string) {
    const exam = await prisma.exam.findUnique({
      where: { id },
      include: { recruitment: true, shifts: true },
    });
    if (!exam) throw new NotFoundError('Examination not found');
    return exam;
  },

  async getCandidateExamDetails(userId: string, examId: string) {
    const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundError('Candidate profile not found');

    const allocation = await prisma.candidateAllocation.findUnique({
      where: { candidateId_examId: { candidateId: profile.id, examId } },
      include: {
        exam: true,
        shift: true,
        centre: true,
        room: true,
        seat: true,
      },
    });
    if (!allocation) throw new NotFoundError('No allocation found for this examination');
    return allocation;
  },

  async getMyAdmitCards(userId: string) {
    const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) return [];

    return prisma.admitCard.findMany({
      where: {
        isActive: true,
        application: { candidateId: profile.id },
      },
      include: {
        application: {
          select: {
            applicationNumber: true,
            exam: { select: { id: true, code: true, title: true, examDate: true } },
          },
        },
      },
    });
  },

  async getAdmitCardById(userId: string, roles: string[], admitCardId: string) {
    const card = await prisma.admitCard.findUnique({
      where: { id: admitCardId },
      include: {
        application: {
          include: {
            candidate: { select: { userId: true, fullName: true, registrationNumber: true } },
            exam: true,
          },
        },
      },
    });
    if (!card) throw new NotFoundError('Admit card not found');
    if (!roles.includes('ADMIN') && card.application.candidate.userId !== userId) {
      throw new AuthorizationError('You cannot access another candidate admit card');
    }
    return card;
  },

  async generateAdmitCards(examId: string) {
    const exam = await prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new NotFoundError('Examination not found');

    return prisma.$transaction(async (tx) => {
      const allocations = await tx.candidateAllocation.findMany({
        where: { examId, status: AllocationStatus.ALLOCATED },
      });

      let generatedCount = 0;
      for (const alloc of allocations) {
        const app = await tx.application.findUnique({
          where: { candidateId_examId: { candidateId: alloc.candidateId, examId } },
        });
        if (!app) continue;

        const existing = await tx.admitCard.findFirst({
          where: { applicationId: app.id, isActive: true },
        });
        if (existing) continue;

        const cardNo = `AC-${exam.code}-${randomUUID().slice(0, 6).toUpperCase()}`;
        await tx.admitCard.create({
          data: {
            applicationId: app.id,
            admitCardNumber: cardNo,
            version: 1,
            objectKey: `admit-cards/${cardNo}.pdf`,
            qrHash: randomUUID(),
            status: AdmitCardStatus.GENERATED,
            isActive: true,
            generatedAt: new Date(),
          },
        });
        generatedCount++;
      }

      return { examId, eligibleAllocations: allocations.length, newlyGenerated: generatedCount };
    });
  },

  async recordAttendance(adminUserId: string, allocationId: string, status: AttendanceStatus) {
    const alloc = await prisma.candidateAllocation.findUnique({ where: { id: allocationId } });
    if (!alloc) throw new NotFoundError('Candidate allocation not found');

    const existing = await prisma.attendance.findUnique({ where: { allocationId } });
    if (existing) throw new ConflictError('Attendance already recorded for this allocation');

    return prisma.attendance.create({
      data: {
        allocationId,
        status,
        markedBy: adminUserId,
      },
    });
  },

  async listAttendance(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.attendance.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { markedAt: 'desc' },
        include: {
          allocation: {
            select: {
              examId: true,
              candidate: { select: { registrationNumber: true, fullName: true } },
            },
          },
        },
      }),
      prisma.attendance.count(),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async registerScanBatch(input: {
    batchCode: string;
    examId: string;
    centreId: string;
    totalSheets: number;
  }) {
    const existing = await prisma.scanBatch.findUnique({ where: { batchCode: input.batchCode } });
    if (existing) throw new ConflictError('Scan batch with this code already exists');

    return prisma.scanBatch.create({
      data: {
        batchCode: input.batchCode,
        examId: input.examId,
        centreId: input.centreId,
        totalSheets: input.totalSheets,
        processedSheets: 0,
        status: ProcessingStatus.PENDING,
      },
    });
  },

  async getScanBatchById(id: string) {
    const batch = await prisma.scanBatch.findUnique({
      where: { id },
      include: { records: true },
    });
    if (!batch) throw new NotFoundError('Scan batch not found');
    return batch;
  },

  async regenerateAdmitCard(adminUserId: string, admitCardId: string, reason: string) {
    const existing = await prisma.admitCard.findUnique({
      where: { id: admitCardId },
      include: { application: true },
    });
    if (!existing) throw new NotFoundError('Admit card not found');

    return prisma.$transaction(async (tx) => {
      await tx.admitCard.update({
        where: { id: existing.id },
        data: { status: AdmitCardStatus.SUPERSEDED, isActive: false },
      });

      const nextVersion = existing.version + 1;
      const newCardNo = `${existing.admitCardNumber}-V${nextVersion}`;
      const newCard = await tx.admitCard.create({
        data: {
          applicationId: existing.applicationId,
          admitCardNumber: newCardNo,
          version: nextVersion,
          objectKey: `admit-cards/${newCardNo}.pdf`,
          qrHash: randomUUID(),
          status: AdmitCardStatus.GENERATED,
          isActive: true,
          generatedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminUserId,
          actorRole: 'ADMIN',
          action: 'REGENERATE_ADMIT_CARD',
          entityType: 'AdmitCard',
          entityId: newCard.id,
          beforeState: { id: existing.id, version: existing.version, status: existing.status },
          afterState: { id: newCard.id, version: newCard.version, reason },
        },
      });

      return newCard;
    });
  },

  async verifyQrCredential(qrHash: string) {
    const card = await prisma.admitCard.findUnique({
      where: { qrHash },
      include: {
        application: {
          include: {
            candidate: { select: { id: true, fullName: true, registrationNumber: true } },
            exam: { select: { id: true, code: true, title: true } },
          },
        },
      },
    });

    if (!card) {
      return { outcome: 'INVALID', valid: false };
    }
    if (card.status === AdmitCardStatus.SUPERSEDED || !card.isActive) {
      return { outcome: 'SUPERSEDED', valid: false, version: card.version };
    }

    const allocation = await prisma.candidateAllocation.findUnique({
      where: {
        candidateId_examId: {
          candidateId: card.application.candidateId,
          examId: card.application.examId,
        },
      },
      include: {
        centre: { select: { code: true, name: true } },
        shift: { select: { shiftCode: true } },
      },
    });

    if (!allocation || allocation.status !== AllocationStatus.ALLOCATED) {
      return { outcome: 'NOT_ALLOCATED', valid: false };
    }

    return {
      outcome: 'VALID',
      valid: true,
      admitCardNumber: card.admitCardNumber,
      version: card.version,
      candidate: card.application.candidate,
      exam: card.application.exam,
      centre: allocation.centre,
      shift: allocation.shift,
    };
  },
};
