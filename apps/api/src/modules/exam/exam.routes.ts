import { Router, type Request, type Response, type NextFunction } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import { ROLES } from '../../config/rbac.js';
import { paginationQuerySchema, type PaginationQuery } from '../../utils/pagination.js';
import { recordAttendanceSchema, createScanBatchSchema } from './exam.schema.js';
import { examService } from './exam.service.js';

export const examRouter = Router();

examRouter.get(
  '/exams',
  authenticate,
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await examService.listExams(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.get(
  '/exams/:id',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await examService.getExamById(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.get(
  '/exams/:id/my-details',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await examService.getCandidateExamDetails(req.user!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.get(
  '/admit-cards/my',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await examService.getMyAdmitCards(req.user!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.get(
  '/admit-cards/:id',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await examService.getAdmitCardById(
        req.user!.id,
        req.user!.roles,
        String(req.params.id),
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.post(
  '/admin/exams/:examId/admit-cards/generate',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await examService.generateAdmitCards(String(req.params.examId));
      res.json({ success: true, message: 'Admit cards generated', data });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.post(
  '/admin/attendance',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(recordAttendanceSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await examService.recordAttendance(
        req.user!.id,
        req.body.allocationId,
        req.body.status,
      );
      res.status(201).json({ success: true, message: 'Attendance recorded', data });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.get(
  '/admin/attendance',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await examService.listAttendance(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.post(
  '/admin/scan-batches',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(createScanBatchSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await examService.registerScanBatch(req.body);
      res.status(201).json({ success: true, message: 'Scan batch registered', data });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.get(
  '/admin/scan-batches/:id',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await examService.getScanBatchById(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.post(
  '/admin/admit-cards/:id/regenerate',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : 'Priority regeneration';
      const data = await examService.regenerateAdmitCard(req.user!.id, String(req.params.id), reason);
      res.json({ success: true, message: 'Admit card regenerated', data });
    } catch (err) {
      next(err);
    }
  },
);

examRouter.post(
  '/exam-verification/verify',
  authenticate,
  authorizeRoles(ROLES.ADMIN, ROLES.EVALUATOR, ROLES.DEPARTMENT),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const qrHash = typeof req.body?.qrHash === 'string' ? req.body.qrHash : '';
      const data = await examService.verifyQrCredential(qrHash);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);
