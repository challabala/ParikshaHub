import { z } from 'zod';
import { ApplicationStatus } from '@prisma/client';

export const createApplicationSchema = z.object({
  examId: z.string().uuid(),
  preferredDistrict1Id: z.string().uuid().optional(),
  preferredDistrict2Id: z.string().uuid().optional(),
});

export const updateApplicationSchema = z.object({
  preferredDistrict1Id: z.string().uuid().optional(),
  preferredDistrict2Id: z.string().uuid().optional(),
});

export const adminUpdateApplicationStatusSchema = z.object({
  status: z.nativeEnum(ApplicationStatus),
  reason: z.string().trim().min(2).max(500).optional(),
});
