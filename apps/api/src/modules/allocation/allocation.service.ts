import { AllocationStatus, ApplicationStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AuthorizationError, BusinessRuleError, NotFoundError } from '../../errors/AppError.js';
import { buildPaginationMeta } from '../../utils/pagination.js';

export const allocationService = {
  async listCentres(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.examinationCentre.findMany({
        where: { isActive: true },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { code: 'asc' },
        include: { district: { select: { name: true, code: true } } },
      }),
      prisma.examinationCentre.count({ where: { isActive: true } }),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async getCentreById(id: string) {
    const centre = await prisma.examinationCentre.findUnique({
      where: { id },
      include: { district: true, rooms: { include: { seats: true } } },
    });
    if (!centre) throw new NotFoundError('Examination centre not found');
    return centre;
  },

  async getAvailableCentresForExam(examId: string) {
    const exam = await prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new NotFoundError('Examination not found');

    return prisma.examinationCentre.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
      include: {
        district: true,
        rooms: { include: { _count: { select: { seats: true } } } },
      },
    });
  },

  async allocateExam(examId: string) {
    const exam = await prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new NotFoundError('Examination not found');

    return prisma.$transaction(async (tx) => {
      const applications = await tx.application.findMany({
        where: {
          examId,
          status: { in: [ApplicationStatus.SUBMITTED, ApplicationStatus.CONFIRMED] },
        },
        include: { candidate: true },
        orderBy: [{ submittedAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      });

      const shifts = await tx.examShift.findMany({
        where: { examId },
        orderBy: { shiftCode: 'asc' },
      });
      if (shifts.length === 0) {
        throw new BusinessRuleError('No examination shifts configured for this exam');
      }

      const seats = await tx.seat.findMany({
        where: { room: { centre: { isActive: true } } },
        include: { room: { include: { centre: true } } },
        orderBy: [
          { room: { centre: { code: 'asc' } } },
          { room: { roomNumber: 'asc' } },
          { seatNumber: 'asc' },
        ],
      });

      const existingAllocations = await tx.candidateAllocation.findMany({
        where: { examId, status: AllocationStatus.ALLOCATED },
      });

      const allocatedCandidates = new Set(existingAllocations.map((a) => a.candidateId));
      const occupiedShiftSeats = new Set(existingAllocations.map((a) => `${a.shiftId}:${a.seatId}`));

      let newlyAllocated = 0;
      const unallocatedCandidateIds: string[] = [];
      const centresUsed = new Set<string>(existingAllocations.map((a) => a.centreId));

      for (const app of applications) {
        if (allocatedCandidates.has(app.candidateId)) continue;

        let assigned = false;
        for (const shift of shifts) {
          for (const seat of seats) {
            const key = `${shift.id}:${seat.id}`;
            if (occupiedShiftSeats.has(key)) continue;
            if (app.candidate.isPwD && !seat.isAccessible && !seat.room.isAccessible) continue;

            await tx.candidateAllocation.create({
              data: {
                candidateId: app.candidateId,
                examId,
                shiftId: shift.id,
                centreId: seat.room.centreId,
                roomId: seat.roomId,
                seatId: seat.id,
                status: AllocationStatus.ALLOCATED,
              },
            });

            occupiedShiftSeats.add(key);
            allocatedCandidates.add(app.candidateId);
            centresUsed.add(seat.room.centreId);
            newlyAllocated++;
            assigned = true;
            break;
          }
          if (assigned) break;
        }

        if (!assigned) {
          unallocatedCandidateIds.push(app.candidateId);
        }
      }

      return {
        examId,
        totalEligibleCandidates: applications.length,
        newlyAllocatedCandidates: newlyAllocated,
        unallocatedCandidates: unallocatedCandidateIds.length,
        centresUsed: centresUsed.size,
        allocatedAt: new Date().toISOString(),
      };
    });
  },

  async getMyAllocations(userId: string) {
    const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) return [];

    return prisma.candidateAllocation.findMany({
      where: { candidateId: profile.id, status: AllocationStatus.ALLOCATED },
      include: {
        exam: { select: { id: true, code: true, title: true, examDate: true } },
        shift: { select: { shiftCode: true, startTime: true, endTime: true } },
        centre: { select: { code: true, name: true, address: true } },
        room: { select: { roomNumber: true, floor: true } },
        seat: { select: { seatNumber: true } },
      },
    });
  },

  async getAllocationById(userId: string, roles: string[], allocationId: string) {
    const alloc = await prisma.candidateAllocation.findUnique({
      where: { id: allocationId },
      include: {
        candidate: { select: { userId: true, fullName: true, registrationNumber: true } },
        exam: true,
        shift: true,
        centre: true,
        room: true,
        seat: true,
      },
    });
    if (!alloc) throw new NotFoundError('Allocation not found');
    if (!roles.includes('ADMIN') && alloc.candidate.userId !== userId) {
      throw new AuthorizationError('You cannot access another candidate allocation');
    }
    return alloc;
  },

  async adminListAllocations(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.candidateAllocation.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { allocatedAt: 'desc' },
        include: {
          candidate: { select: { registrationNumber: true, fullName: true } },
          centre: { select: { code: true, name: true } },
          shift: { select: { shiftCode: true } },
          seat: { select: { seatNumber: true } },
        },
      }),
      prisma.candidateAllocation.count(),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async cancelAllocation(allocationId: string) {
    const alloc = await prisma.candidateAllocation.findUnique({ where: { id: allocationId } });
    if (!alloc) throw new NotFoundError('Allocation not found');
    if (alloc.status === AllocationStatus.CANCELLED) {
      throw new BusinessRuleError('Allocation is already cancelled');
    }
    return prisma.candidateAllocation.update({
      where: { id: allocationId },
      data: { status: AllocationStatus.CANCELLED },
    });
  },
};
