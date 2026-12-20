import { z } from 'zod';
import { AllocationStatus } from '@prisma/client';

export const allocationStatusSchema = z.nativeEnum(AllocationStatus);

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const createAllocationSchema = z.object({
  candidateId: z.string().uuid(),
  examId: z.string().uuid(),
  shiftId: z.string().uuid(),
  centreId: z.string().uuid(),
  roomId: z.string().uuid(),
  seatId: z.string().uuid(),
});

export const runAllocationSchema = z.object({
  examId: z.string().uuid(),
});

export const cancelAllocationSchema = z.object({
  reason: z.string().trim().min(5).max(500),
});

export const cancelCentreSchema = z.object({
  reason: z.string().trim().min(5).max(500),
  examId: z.string().uuid().optional(), // If provided, only cancels for this exam
});

export const updateDistrictPreferencesSchema = z.object({
  preferences: z.array(z.string().uuid()).min(1).max(3),
});

export const updateCentreCapacitySchema = z.object({
  isActive: z.boolean().optional(),
});

export const updateRoomCapacitySchema = z.object({
  capacity: z.number().int().positive().optional(),
  isAccessible: z.boolean().optional(),
});

export const reallocationRequestSchema = z.object({
  examId: z.string().uuid(),
  candidateIds: z.array(z.string().uuid()).optional(), // If omitted, reallocates all affected
  reason: z.string().trim().min(5).max(500),
});

export type CreateAllocationInput = z.infer<typeof createAllocationSchema>;
export type RunAllocationInput = z.infer<typeof runAllocationSchema>;
export type CancelAllocationInput = z.infer<typeof cancelAllocationSchema>;
export type CancelCentreInput = z.infer<typeof cancelCentreSchema>;
export type UpdateDistrictPreferencesInput = z.infer<typeof updateDistrictPreferencesSchema>;
export type ReallocationRequestInput = z.infer<typeof reallocationRequestSchema>;
