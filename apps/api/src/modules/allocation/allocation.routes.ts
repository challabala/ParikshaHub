import { Router, type Request, type Response, type NextFunction } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import { ROLES } from '../../config/rbac.js';
import { paginationQuerySchema, type PaginationQuery } from '../../utils/pagination.js';
import { allocationService } from './allocation.service.js';
import { cancelAllocationSchema, cancelCentreSchema } from './allocation.schema.js';

export const allocationRouter = Router();

allocationRouter.get(
  '/centres',
  authenticate,
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await allocationService.listCentres(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

allocationRouter.get(
  '/centres/:id',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await allocationService.getCentreById(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

allocationRouter.get(
  '/exams/:examId/available-centres',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await allocationService.getAvailableCentresForExam(String(req.params.examId));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

allocationRouter.post(
  '/admin/exams/:examId/allocate',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await allocationService.allocateExam(String(req.params.examId));
      res.json({ success: true, message: 'Allocation completed', data });
    } catch (err) {
      next(err);
    }
  },
);

allocationRouter.get(
  '/allocations/my',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await allocationService.getMyAllocations(req.user!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

allocationRouter.get(
  '/allocations/:id',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await allocationService.getAllocationById(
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

allocationRouter.get(
  '/admin/allocations',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await allocationService.adminListAllocations(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

allocationRouter.post(
  '/admin/allocations/:id/cancel',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(cancelAllocationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await allocationService.cancelAllocation(
        String(req.params.id),
        req.body.reason,
      );
      res.json({ success: true, message: 'Allocation cancelled', data });
    } catch (err) {
      next(err);
    }
  },
);

allocationRouter.post(
  '/admin/allocations/:id/reallocate',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await allocationService.reallocateAllocation(
        String(req.params.id),
        req.body?.reason,
      );
      res.json({ success: true, message: 'Allocation reallocated', data });
    } catch (err) {
      next(err);
    }
  },
);

allocationRouter.post(
  '/admin/centres/:centreId/cancel',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(cancelCentreSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await allocationService.cancelCentre(
        String(req.params.centreId),
        req.body.examId,
        req.body.reason,
      );
      res.json({
        success: true,
        message: 'Centre cancellation and reallocation complete',
        data,
      });
    } catch (err) {
      next(err);
    }
  },
);
