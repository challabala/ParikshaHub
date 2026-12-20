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

  async cancelAllocation(allocationId: string, reason?: string) {
    const alloc = await prisma.candidateAllocation.findUnique({
      where: { id: allocationId },
      include: { candidate: true },
    });
    if (!alloc) throw new NotFoundError('Allocation not found');
    if (alloc.status === AllocationStatus.CANCELLED) {
      return { idempotent: true, allocation: alloc, reallocatedTo: null };
    }

    return prisma.$transaction(async (tx) => {
      const updated = await tx.candidateAllocation.update({
        where: { id: allocationId },
        data: {
          status: AllocationStatus.CANCELLED,
        },
      });

      return { idempotent: false, allocation: updated, reallocatedTo: null };
    });
  },

  async reallocateAllocation(allocationId: string, reason?: string) {
    const alloc = await prisma.candidateAllocation.findUnique({
      where: { id: allocationId },
      include: { candidate: true },
    });
    if (!alloc) throw new NotFoundError('Allocation not found');
    if (alloc.status !== AllocationStatus.CANCELLED) {
      throw new BusinessRuleError('Only cancelled allocations can be reallocated');
    }

    return prisma.$transaction(async (tx) => {
      const existingOccupied = await tx.candidateAllocation.findMany({
        where: { examId: alloc.examId, status: AllocationStatus.ALLOCATED },
        select: { shiftId: true, seatId: true },
      });
      const occupiedSet = new Set(existingOccupied.map((a) => `${a.shiftId}:${a.seatId}`));

      const shifts = await tx.examShift.findMany({
        where: { examId: alloc.examId },
        orderBy: { shiftCode: 'asc' },
      });
      const seats = await tx.seat.findMany({
        where: {
          room: {
            centre: {
              isActive: true,
              id: { not: alloc.centreId },
            },
          },
        },
        include: { room: true },
        orderBy: [{ room: { centreId: 'asc' } }, { seatNumber: 'asc' }],
      });

      let replacement: { shiftId: string; centreId: string; roomId: string; seatId: string } | null = null;
      for (const shift of shifts) {
        for (const seat of seats) {
          if (occupiedSet.has(`${shift.id}:${seat.id}`)) continue;
          if (alloc.candidate.isPwD && !seat.isAccessible && !seat.room.isAccessible) continue;
          replacement = {
            shiftId: shift.id,
            centreId: seat.room.centreId,
            roomId: seat.roomId,
            seatId: seat.id,
          };
          occupiedSet.add(`${shift.id}:${seat.id}`);
          break;
        }
        if (replacement) break;
      }

      if (!replacement) {
        throw new BusinessRuleError(
          'Cannot reallocate allocation: no spare compatible seat capacity available',
        );
      }

      const updated = await tx.candidateAllocation.update({
        where: { id: allocationId },
        data: {
          status: AllocationStatus.REALLOCATED,
          shiftId: replacement.shiftId,
          centreId: replacement.centreId,
          roomId: replacement.roomId,
          seatId: replacement.seatId,
        },
      });

      return { allocation: updated, reallocatedTo: replacement };
    });
  },

  async cancelCentre(centreId: string, examId?: string, reason?: string) {
    const centre = await prisma.examinationCentre.findUnique({
      where: { id: centreId },
    });
    if (!centre) throw new NotFoundError('Examination centre not found');

    return prisma.$transaction(async (tx) => {
      const allocations = await tx.candidateAllocation.findMany({
        where: {
          centreId,
          status: AllocationStatus.ALLOCATED,
          ...(examId ? { examId } : {}),
        },
        include: { candidate: true },
      });

      if (allocations.length === 0) {
        return {
          centreId,
          examId,
          cancelledCount: 0,
          reallocatedCount: 0,
          unallocatedCount: 0,
          results: [],
        };
      }

      // Step 1: Cancel every active allocation at this centre
      for (const alloc of allocations) {
        await tx.candidateAllocation.update({
          where: { id: alloc.id },
          data: { status: AllocationStatus.CANCELLED },
        });
      }

      // Step 2: Reallocate each affected candidate to a different active centre
      const occupiedSeats = await tx.candidateAllocation.findMany({
        where: { status: AllocationStatus.ALLOCATED },
        select: { shiftId: true, seatId: true },
      });
      const occupiedSet = new Set(occupiedSeats.map((a) => `${a.shiftId}:${a.seatId}`));

      const shiftsByExam = new Map<string, any[]>();
      const seatsByExam = new Map<string, any[]>();

      const results: Array<{
        allocationId: string;
        candidateId: string;
        previousStatus: string;
        newStatus: string;
        newCentreId: string | null;
        newSeatId: string | null;
      }> = [];
      let reallocatedCount = 0;
      let unallocatedCount = 0;

      for (const alloc of allocations) {
        let shifts = shiftsByExam.get(alloc.examId);
        if (!shifts) {
          shifts = await tx.examShift.findMany({
            where: { examId: alloc.examId },
            orderBy: { shiftCode: 'asc' },
          });
          shiftsByExam.set(alloc.examId, shifts);
        }

        let seats = seatsByExam.get(alloc.examId);
        if (!seats) {
          seats = await tx.seat.findMany({
            where: {
              room: {
                centre: {
                  isActive: true,
                  id: { not: centreId },
                },
              },
            },
            include: { room: true },
            orderBy: [{ room: { centreId: 'asc' } }, { seatNumber: 'asc' }],
          });
          seatsByExam.set(alloc.examId, seats);
        }

        let replacement: { shiftId: string; centreId: string; roomId: string; seatId: string } | null = null;
        for (const shift of shifts) {
          for (const seat of seats) {
            const key = `${shift.id}:${seat.id}`;
            if (occupiedSet.has(key)) continue;
            if (alloc.candidate.isPwD && !seat.isAccessible && !seat.room.isAccessible) continue;
            replacement = {
              shiftId: shift.id,
              centreId: seat.room.centreId,
              roomId: seat.roomId,
              seatId: seat.id,
            };
            occupiedSet.add(key);
            break;
          }
          if (replacement) break;
        }

        if (replacement) {
          const updated = await tx.candidateAllocation.update({
            where: { id: alloc.id },
            data: {
              status: AllocationStatus.REALLOCATED,
              shiftId: replacement.shiftId,
              centreId: replacement.centreId,
              roomId: replacement.roomId,
              seatId: replacement.seatId,
            },
          });
          reallocatedCount++;
          results.push({
            allocationId: alloc.id,
            candidateId: alloc.candidateId,
            previousStatus: 'CANCELLED',
            newStatus: 'REALLOCATED',
            newCentreId: replacement.centreId,
            newSeatId: replacement.seatId,
          });
        } else {
          unallocatedCount++;
          results.push({
            allocationId: alloc.id,
            candidateId: alloc.candidateId,
            previousStatus: 'CANCELLED',
            newStatus: 'CANCELLED',
            newCentreId: null,
            newSeatId: null,
          });
        }
      }

      return {
        centreId,
        examId,
        cancelledCount: allocations.length,
        reallocatedCount,
        unallocatedCount,
        results,
      };
    });
  },
};
