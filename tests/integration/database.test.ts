import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

describe('ParikshaHub Database Integration Tests', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('1. connects to PostgreSQL', async () => {
    const result = await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok`;
    expect(result[0]?.ok).toBe(1);
  });

  it('2-4. has seeded data without duplicates', async () => {
    const roles = await prisma.role.count();
    const candidates = await prisma.candidateProfile.count();
    const recruitments = await prisma.recruitment.count();
    const exams = await prisma.exam.count();

    expect(roles).toBe(5);
    expect(candidates).toBeGreaterThanOrEqual(10);
    expect(recruitments).toBeGreaterThanOrEqual(2);
    expect(exams).toBeGreaterThanOrEqual(2);
  });

  it('5. enforces unique email constraint on User', async () => {
    await expect(
      prisma.user.create({
        data: {
          email: 'superadmin@parikshahub.local',
          passwordHash: 'hash',
        },
      }),
    ).rejects.toThrow();
  });

  it('6. enforces duplicate candidate application constraint', async () => {
    const existingApp = await prisma.application.findFirstOrThrow();
    await expect(
      prisma.application.create({
        data: {
          applicationNumber: 'APP-DUP-TEST-001',
          candidateId: existingApp.candidateId,
          examId: existingApp.examId,
        },
      }),
    ).rejects.toThrow();
  });

  it('7. enforces foreign-key constraints on Application', async () => {
    await expect(
      prisma.application.create({
        data: {
          applicationNumber: 'APP-FK-TEST-001',
          candidateId: '00000000-0000-0000-0000-000000000000',
          examId: '00000000-0000-0000-0000-000000000000',
        },
      }),
    ).rejects.toThrow();
  });

  it('8. enforces payment idempotency constraint', async () => {
    const existingPayment = await prisma.payment.findFirstOrThrow();
    await expect(
      prisma.payment.create({
        data: {
          applicationId: existingPayment.applicationId,
          idempotencyKey: existingPayment.idempotencyKey,
          amount: '500.00',
        },
      }),
    ).rejects.toThrow();
  });

  it('9. rejects duplicate active seat allocation for same shift and seat', async () => {
    const existingAlloc = await prisma.candidateAllocation.findFirstOrThrow();
    const otherCandidate = await prisma.candidateProfile.findFirstOrThrow({
      where: { id: { not: existingAlloc.candidateId } },
    });

    await expect(
      prisma.candidateAllocation.create({
        data: {
          candidateId: otherCandidate.id,
          examId: existingAlloc.examId,
          shiftId: existingAlloc.shiftId,
          centreId: existingAlloc.centreId,
          roomId: existingAlloc.roomId,
          seatId: existingAlloc.seatId,
        },
      }),
    ).rejects.toThrow();
  });

  it('10. rejects duplicate answer-sheet ingestion idempotency key', async () => {
    const existingScan = await prisma.scanRecord.findFirstOrThrow();
    await expect(
      prisma.scanRecord.create({
        data: {
          batchId: existingScan.batchId,
          idempotencyKey: existingScan.idempotencyKey,
          objectKey: 'scans/dup.pdf',
        },
      }),
    ).rejects.toThrow();
  });

  it('11. rejects invalid relationships (non-existent answerKeyId)', async () => {
    await expect(
      prisma.answerKeyQuestion.create({
        data: {
          answerKeyId: '00000000-0000-0000-0000-000000000000',
          questionNumber: 99,
          correctOptions: ['A'],
        },
      }),
    ).rejects.toThrow();
  });

  it('12. prevents cascading deletion of historical records (onDelete: Restrict)', async () => {
    const exam = await prisma.exam.findFirstOrThrow();
    await expect(
      prisma.exam.delete({
        where: { id: exam.id },
      }),
    ).rejects.toThrow();
  });
});
