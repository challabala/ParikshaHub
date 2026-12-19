import { z } from 'zod';

export const initiatePaymentSchema = z.object({
  applicationId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(3).max(128),
});

export const webhookSimulatorSchema = z.object({
  gatewayOrderId: z.string().min(1),
  gatewayTransactionId: z.string().min(1),
  gatewayEventId: z.string().min(1),
  status: z.enum(['SUCCESSFUL', 'FAILED']),
  amount: z.number().positive().optional(),
});
