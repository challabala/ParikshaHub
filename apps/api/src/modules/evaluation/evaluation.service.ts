import { ObjectionStatus, ResultStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../errors/AppError.js';
import { buildPaginationMeta } from '../../utils/pagination.js';

export const evaluationService = {
  async createAnswerKey(
    examId: string,
    input: {
      version: number;
      isFinal: boolean;
      questions: Array<{
        questionNumber: number;
        correctOptions: string[];
        isDropped: boolean;
        marks: number;
        negativeMarks: number;
      }>;
    },
  ) {
    const exam = await prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new NotFoundError('Examination not found');

    const finalKey = await prisma.answerKey.findFirst({
      where: { examId, isFinal: true },
      orderBy: { version: 'desc' },
    });
    if (!finalKey) {
      throw new BusinessRuleError('Cannot publish results: no final published answer key exists');
    }

    const pendingSheets = await prisma.answerSheet.count({
      where: {
        attendance: { allocation: { examId } },
        status: { in: ['PENDING', 'PROCESSING'] },
      },
    });
    if (pendingSheets > 0) {
      throw new BusinessRuleError(
        `Cannot publish results: ${pendingSheets} answer sheet(s) are still pending evaluation`,
      );
    }

    const existing = await prisma.answerKey.findUnique({
      where: { examId_version: { examId, version: input.version } },
    });
    if (existing) throw new ConflictError('Answer key version already exists for this exam');

    return prisma.$transaction(async (tx) => {
      const key = await tx.answerKey.create({
        data: {
          examId,
          version: input.version,
          isFinal: input.isFinal,
          publishedAt: input.isFinal ? new Date() : null,
        },
      });

      await tx.answerKeyQuestion.createMany({
        data: input.questions.map((q) => ({
          answerKeyId: key.id,
          questionNumber: q.questionNumber,
          correctOptions: q.correctOptions,
          isDropped: q.isDropped,
          marks: q.marks.toFixed(2),
          negativeMarks: q.negativeMarks.toFixed(2),
        })),
      });

      return tx.answerKey.findUniqueOrThrow({
        where: { id: key.id },
        include: { questions: { orderBy: { questionNumber: 'asc' } } },
      });
    });
  },

  async getAnswerKeysForExam(examId: string) {
    return prisma.answerKey.findMany({
      where: { examId },
      orderBy: { version: 'desc' },
      include: { questions: { orderBy: { questionNumber: 'asc' } } },
    });
  },

  async submitObjection(
    userId: string,
    answerKeyId: string,
    input: { questionNumber: number; reason: string; supportingDocKey?: string },
  ) {
    const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundError('Candidate profile not found');

    const key = await prisma.answerKey.findUnique({ where: { id: answerKeyId } });
    if (!key) throw new NotFoundError('Answer key not found');

    return prisma.answerKeyObjection.create({
      data: {
        answerKeyId,
        candidateId: profile.id,
        questionNumber: input.questionNumber,
        reason: input.reason,
        supportingDocKey: input.supportingDocKey,
        status: ObjectionStatus.SUBMITTED,
      },
    });
  },

  async listObjections(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.answerKeyObjection.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { candidate: { select: { registrationNumber: true, fullName: true } } },
      }),
      prisma.answerKeyObjection.count(),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async reviewObjection(id: string, status: ObjectionStatus, resolutionNote: string) {
    const obj = await prisma.answerKeyObjection.findUnique({ where: { id } });
    if (!obj) throw new NotFoundError('Objection not found');

    return prisma.answerKeyObjection.update({
      where: { id },
      data: { status, resolutionNote },
    });
  },

  async runEvaluation(input: {
    answerSheetId: string;
    answerKeyId: string;
    evaluationVersion: number;
    responses: Record<string, string | null>;
  }) {
    const sheet = await prisma.answerSheet.findUnique({
      where: { id: input.answerSheetId },
      include: { attendance: { include: { allocation: true } } },
    });
    if (!sheet) throw new NotFoundError('Answer sheet not found');

    const key = await prisma.answerKey.findUnique({
      where: { id: input.answerKeyId },
      include: { questions: true },
    });
    if (!key) throw new NotFoundError('Answer key not found');

    const existing = await prisma.evaluation.findUnique({
      where: {
        answerSheetId_evaluationVersion: {
          answerSheetId: input.answerSheetId,
          evaluationVersion: input.evaluationVersion,
        },
      },
    });
    if (existing) {
      throw new ConflictError('Evaluation already exists for this answer sheet and version');
    }

    let rawScore = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let blankCount = 0;
    let droppedCount = 0;
    const breakdown: Record<string, unknown> = {};

    for (const q of key.questions) {
      const selected = input.responses[String(q.questionNumber)] ?? null;
      const marks = Number(q.marks);
      const neg = Number(q.negativeMarks);

      if (q.isDropped) {
        droppedCount++;
        rawScore += marks;
        breakdown[`q${q.questionNumber}`] = { selected, dropped: true, score: marks };
      } else if (!selected) {
        blankCount++;
        breakdown[`q${q.questionNumber}`] = { selected: null, score: 0 };
      } else if (q.correctOptions.includes(selected)) {
        correctCount++;
        rawScore += marks;
        breakdown[`q${q.questionNumber}`] = { selected, correct: true, score: marks };
      } else {
        wrongCount++;
        rawScore -= neg;
        breakdown[`q${q.questionNumber}`] = { selected, correct: false, score: -neg };
      }
    }

    return prisma.$transaction(async (tx) => {
      const evaluation = await tx.evaluation.create({
        data: {
          answerSheetId: sheet.id,
          answerKeyId: key.id,
          evaluationVersion: input.evaluationVersion,
          rawScore: rawScore.toFixed(2),
          correctCount,
          wrongCount,
          blankCount,
          droppedCount,
          breakdown: breakdown as object,
        },
      });

      await tx.candidateResult.create({
        data: {
          candidateId: sheet.attendance.allocation.candidateId,
          examId: sheet.attendance.allocation.examId,
          evaluationId: evaluation.id,
          normalizedScore: rawScore.toFixed(2),
          status: ResultStatus.PROVISIONAL,
          revisionNumber: input.evaluationVersion,
        },
      });

      return evaluation;
    });
  },

  async listEvaluatorEvaluations(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.evaluation.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { evaluatedAt: 'desc' },
      }),
      prisma.evaluation.count(),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async getMyResults(userId: string) {
    const profile = await prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) return [];

    return prisma.candidateResult.findMany({
      where: {
        candidateId: profile.id,
        status: { in: [ResultStatus.PUBLISHED, ResultStatus.REVISED] },
      },
      include: {
        exam: { select: { code: true, title: true, examDate: true } },
        evaluation: {
          select: { rawScore: true, correctCount: true, wrongCount: true, blankCount: true },
        },
      },
    });
  },

  async adminListResults(page: number, limit: number) {
    const [items, total] = await Promise.all([
      prisma.candidateResult.findMany({
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          candidate: { select: { registrationNumber: true, fullName: true } },
          exam: { select: { code: true, title: true } },
        },
      }),
      prisma.candidateResult.count(),
    ]);
    return { items, meta: buildPaginationMeta(page, limit, total) };
  },

  async publishResults(
    adminUserId: string,
    examId: string,
    input: { revisionNumber: number; reason?: string; scheduledPublishAt?: string },
  ) {
    if (input.scheduledPublishAt && new Date(input.scheduledPublishAt) > new Date()) {
      throw new BusinessRuleError('Cannot publish results before scheduled publication time');
    }

    const exam = await prisma.exam.findUnique({ where: { id: examId } });
    if (!exam) throw new NotFoundError('Examination not found');

    const finalKey = await prisma.answerKey.findFirst({
      where: { examId, isFinal: true },
      orderBy: { version: 'desc' },
    });
    if (!finalKey) {
      throw new BusinessRuleError('Cannot publish results: no final published answer key exists');
    }

    const pendingSheets = await prisma.answerSheet.count({
      where: {
        attendance: { allocation: { examId } },
        status: { in: ['PENDING', 'PROCESSING'] },
      },
    });
    if (pendingSheets > 0) {
      throw new BusinessRuleError(
        `Cannot publish results: ${pendingSheets} answer sheet(s) are still pending evaluation`,
      );
    }

    const existingPub = await prisma.resultPublication.findUnique({
      where: { examId_revisionNumber: { examId, revisionNumber: input.revisionNumber } },
    });
    if (existingPub) {
      throw new ConflictError('Result publication already exists for this revision');
    }

    return prisma.$transaction(async (tx) => {
      const pub = await tx.resultPublication.create({
        data: {
          examId,
          revisionNumber: input.revisionNumber,
          publishedBy: adminUserId,
          reason: input.reason ?? 'Official result publication',
          isActive: true,
        },
      });

      await tx.candidateResult.updateMany({
        where: { examId, status: ResultStatus.PROVISIONAL },
        data: { status: ResultStatus.PUBLISHED },
      });

      return pub;
    });
  },

  async updateDraftAnswerKey(
    answerKeyId: string,
    questions: Array<{
      questionNumber: number;
      correctOptions: string[];
      isDropped: boolean;
      marks: number;
      negativeMarks: number;
    }>,
  ) {
    const key = await prisma.answerKey.findUnique({ where: { id: answerKeyId } });
    if (!key) throw new NotFoundError('Answer key not found');
    if (key.isFinal) {
      throw new BusinessRuleError('Published answer keys are immutable; create a new version instead');
    }

    return prisma.$transaction(async (tx) => {
      await tx.answerKeyQuestion.deleteMany({ where: { answerKeyId } });
      await tx.answerKeyQuestion.createMany({
        data: questions.map((q) => ({
          answerKeyId,
          questionNumber: q.questionNumber,
          correctOptions: q.correctOptions,
          isDropped: q.isDropped,
          marks: q.marks.toFixed(2),
          negativeMarks: q.negativeMarks.toFixed(2),
        })),
      });
      return tx.answerKey.findUniqueOrThrow({
        where: { id: answerKeyId },
        include: { questions: { orderBy: { questionNumber: 'asc' } } },
      });
    });
  },

  async publishAnswerKey(answerKeyId: string) {
    const key = await prisma.answerKey.findUnique({ where: { id: answerKeyId } });
    if (!key) throw new NotFoundError('Answer key not found');
    if (key.isFinal) {
      throw new BusinessRuleError('Answer key is already published');
    }
    return prisma.answerKey.update({
      where: { id: answerKeyId },
      data: { isFinal: true, publishedAt: new Date() },
    });
  },

  async rescoreExam(
    actorId: string,
    examId: string,
    input: { answerKeyId: string; evaluationVersion: number; reason: string },
  ) {
    const key = await prisma.answerKey.findUnique({
      where: { id: input.answerKeyId },
      include: { questions: true },
    });
    if (!key || key.examId !== examId) {
      throw new NotFoundError('Answer key not found for this examination');
    }

    const sheets = await prisma.answerSheet.findMany({
      where: { attendance: { allocation: { examId } } },
    });

    return {
      examId,
      answerKeyId: key.id,
      answerKeyVersion: key.version,
      evaluationVersion: input.evaluationVersion,
      reason: input.reason,
      triggeredBy: actorId,
      totalSheetsQueued: sheets.length,
    };
  },
};
