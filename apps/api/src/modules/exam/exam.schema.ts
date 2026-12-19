import { z } from 'zod';
import { AttendanceStatus } from '@prisma/client';

export const recordAttendanceSchema = z.object({
  allocationId: z.string().uuid(),
  status: z.nativeEnum(AttendanceStatus),
});

export const createScanBatchSchema = z.object({
  batchCode: z.string().trim().min(3).max(64),
  examId: z.string().uuid(),
  centreId: z.string().uuid(),
  totalSheets: z.number().int().min(1).max(10000),
});
