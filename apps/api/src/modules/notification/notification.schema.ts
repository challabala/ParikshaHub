import { z } from 'zod';
import { NotificationChannel } from '@prisma/client';

export const createNotificationSchema = z.object({
  candidateId: z.string().uuid().optional(),
  channel: z.nativeEnum(NotificationChannel),
  recipient: z.string().trim().min(5).max(50),
  templateCode: z.string().trim().min(2).max(64),
  idempotencyKey: z.string().trim().min(3).max(128),
  simulateFailure: z.boolean().default(false),
});
