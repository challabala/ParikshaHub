import { z } from 'zod';
import { ObjectionStatus } from '@prisma/client';

export const createAnswerKeySchema = z.object({
  version: z.number().int().min(1),
  isFinal: z.boolean().default(false),
  questions: z
    .array(
      z.object({
        questionNumber: z.number().int().min(1),
        correctOptions: z.array(z.string().min(1)).min(1),
        isDropped: z.boolean().default(false),
        marks: z.number().min(0).default(1),
        negativeMarks: z.number().min(0).default(0.25),
      }),
    )
    .min(1),
});

export const createObjectionSchema = z.object({
  questionNumber: z.number().int().min(1),
  reason: z.string().trim().min(5).max(1000),
  supportingDocKey: z.string().trim().optional(),
});

export const reviewObjectionSchema = z.object({
  status: z.enum([ObjectionStatus.UNDER_REVIEW, ObjectionStatus.ACCEPTED, ObjectionStatus.REJECTED]),
  resolutionNote: z.string().trim().min(2).max(1000),
});

export const runEvaluationSchema = z.object({
  answerSheetId: z.string().uuid(),
  answerKeyId: z.string().uuid(),
  evaluationVersion: z.number().int().min(1).default(1),
  responses: z.record(z.string(), z.string().nullable()),
});

export const publishResultsSchema = z.object({
  revisionNumber: z.number().int().min(1).default(1),
  reason: z.string().trim().min(2).max(500).optional(),
  scheduledPublishAt: z.string().datetime().optional(),
});
