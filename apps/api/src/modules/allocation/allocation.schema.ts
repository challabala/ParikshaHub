import { z } from 'zod';

export const allocateExamParamsSchema = z.object({
  examId: z.string().uuid(),
});

export const cancelAllocationSchema = z.object({
  reason: z.string().trim().min(3).max(500).optional(),
  reallocate: z.boolean().default(true),
});

export type AllocateExamParams = z.infer<typeof allocateExamParamsSchema>;
export type CancelAllocationInput = z.infer<typeof cancelAllocationSchema>;
