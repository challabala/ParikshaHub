import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { ROLES } from '../../config/rbac.js';
import { scanningService } from './scanning.service.js';

export const scanningRouter = Router();

const createUploadSchema = z.object({
  examId: z.string().uuid(),
  centreId: z.string().uuid(),
  fileName: z.string().trim().min(1).max(200),
  totalChunks: z.number().int().min(1).max(1000),
  expectedSha256: z.string().trim().min(16).max(128),
});

const chunkSchema = z.object({
  sizeBytes: z.number().int().min(1),
  checksum: z.string().trim().min(8).max(128),
});

const completeUploadSchema = z.object({
  actualSha256: z.string().trim().min(16).max(128),
});

scanningRouter.post(
  '/admin/scan-uploads',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(createUploadSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await scanningService.createUploadSession(req.user!.id, req.body);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

scanningRouter.put(
  '/admin/scan-uploads/:uploadId/chunks/:chunkNumber',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(chunkSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await scanningService.uploadChunk(
        String(req.params.uploadId),
        Number(req.params.chunkNumber),
        req.body.sizeBytes,
        req.body.checksum,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

scanningRouter.get(
  '/admin/scan-uploads/:uploadId',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await scanningService.getUploadProgress(String(req.params.uploadId));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

scanningRouter.post(
  '/admin/scan-uploads/:uploadId/complete',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(completeUploadSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await scanningService.completeUpload(
        String(req.params.uploadId),
        req.body.actualSha256,
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

scanningRouter.post(
  '/admin/scan-uploads/:uploadId/cancel',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await scanningService.cancelUpload(String(req.params.uploadId));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);
