import { randomUUID } from 'node:crypto';
import { ProcessingStatus, UploadSessionStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../errors/AppError.js';
import { outboxService } from '../../infrastructure/outbox/outbox.service.js';
import { createEventEnvelope, EVENT_TYPES } from '../../../../../packages/shared/src/events/index.js';

export const scanningService = {
  async createUploadSession(
    adminUserId: string,
    input: { examId: string; centreId: string; fileName: string; totalChunks: number; expectedSha256: string },
  ) {
    return prisma.resumableUpload.create({
      data: {
        examId: input.examId,
        centreId: input.centreId,
        fileName: input.fileName,
        totalChunks: input.totalChunks,
        expectedSha256: input.expectedSha256,
        status: UploadSessionStatus.IN_PROGRESS,
        createdBy: adminUserId,
      },
    });
  },

  async uploadChunk(uploadId: string, chunkNumber: number, sizeBytes: number, checksum: string) {
    const session = await prisma.resumableUpload.findUnique({ where: { id: uploadId } });
    if (!session) throw new NotFoundError('Upload session not found');
    if (session.status !== UploadSessionStatus.IN_PROGRESS) {
      throw new BusinessRuleError(`Cannot upload chunk to ${session.status} session`);
    }
    if (chunkNumber < 1 || chunkNumber > session.totalChunks) {
      throw new BusinessRuleError('Invalid chunkNumber');
    }

    return prisma.uploadChunk.upsert({
      where: { uploadId_chunkNumber: { uploadId, chunkNumber } },
      update: {},
      create: { uploadId, chunkNumber, sizeBytes, checksum },
    });
  },

  async getUploadProgress(uploadId: string) {
    const session = await prisma.resumableUpload.findUnique({
      where: { id: uploadId },
      include: { chunks: { orderBy: { chunkNumber: 'asc' } } },
    });
    if (!session) throw new NotFoundError('Upload session not found');
    return {
      ...session,
      uploadedChunks: session.chunks.length,
      progressPercent: Math.round((session.chunks.length / session.totalChunks) * 100),
    };
  },

  async completeUpload(uploadId: string, actualSha256: string) {
    const session = await prisma.resumableUpload.findUnique({
      where: { id: uploadId },
      include: { chunks: true },
    });
    if (!session) throw new NotFoundError('Upload session not found');
    if (session.status === UploadSessionStatus.CANCELLED) {
      throw new BusinessRuleError('Cannot complete a cancelled upload');
    }
    if (session.chunks.length < session.totalChunks) {
      throw new BusinessRuleError('Cannot complete upload: missing chunks');
    }
    if (actualSha256 !== session.expectedSha256) {
      throw new BusinessRuleError('Checksum mismatch: uploaded file is corrupted');
    }

    const batchCode = `BATCH-${session.expectedSha256.slice(0, 12).toUpperCase()}`;
    const existingBatch = await prisma.scanBatch.findUnique({ where: { batchCode } });
    if (existingBatch) {
      if (session.status === UploadSessionStatus.COMPLETED) {
        return { idempotent: true, batch: existingBatch };
      }
      throw new ConflictError('Duplicate scan batch detected for this file checksum');
    }

    return prisma.$transaction(async (tx) => {
      await tx.resumableUpload.update({
        where: { id: uploadId },
        data: { status: UploadSessionStatus.COMPLETED, completedAt: new Date() },
      });

      const batch = await tx.scanBatch.create({
        data: {
          batchCode,
          examId: session.examId,
          centreId: session.centreId,
          status: ProcessingStatus.PENDING,
          totalSheets: session.totalChunks,
          processedSheets: 0,
        },
      });

      await outboxService.createInTransaction(
        tx,
        createEventEnvelope({
          eventType: EVENT_TYPES.SCAN_BATCH_CREATED,
          producer: 'scanning-service',
          correlationId: randomUUID(),
          aggregateType: 'ScanBatch',
          aggregateId: batch.id,
          payload: { batchId: batch.id, batchCode: batch.batchCode, examId: batch.examId },
        }),
      );

      return { idempotent: false, batch };
    });
  },

  async cancelUpload(uploadId: string) {
    const session = await prisma.resumableUpload.findUnique({ where: { id: uploadId } });
    if (!session) throw new NotFoundError('Upload session not found');
    if (session.status === UploadSessionStatus.COMPLETED) {
      throw new BusinessRuleError('Cannot cancel a completed upload');
    }
    return prisma.resumableUpload.update({
      where: { id: uploadId },
      data: { status: UploadSessionStatus.CANCELLED },
    });
  },
};
