import { Router, type Request, type Response, type NextFunction } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import { ROLES } from '../../config/rbac.js';
import { paginationQuerySchema, type PaginationQuery } from '../../utils/pagination.js';
import {
  createApplicationSchema,
  updateApplicationSchema,
  adminUpdateApplicationStatusSchema,
} from './application.schema.js';
import { applicationService } from './application.service.js';

export const applicationRouter = Router();

applicationRouter.get(
  '/recruitments',
  authenticate,
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await applicationService.listRecruitments(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

applicationRouter.get(
  '/recruitments/:id',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await applicationService.getRecruitmentById(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

applicationRouter.post(
  '/applications',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  validateBody(createApplicationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await applicationService.createApplication(req.user!.id, req.body);
      res.status(201).json({ success: true, message: 'Application created', data });
    } catch (err) {
      next(err);
    }
  },
);

applicationRouter.get(
  '/applications/my',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await applicationService.listMyApplications(req.user!.id, page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

applicationRouter.get(
  '/applications/:id',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await applicationService.getApplicationById(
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

applicationRouter.patch(
  '/applications/:id',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  validateBody(updateApplicationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await applicationService.updateDraftApplication(
        req.user!.id,
        String(req.params.id),
        req.body,
      );
      res.json({ success: true, message: 'Application updated', data });
    } catch (err) {
      next(err);
    }
  },
);

applicationRouter.post(
  '/applications/:id/submit',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await applicationService.submitApplication(
        req.user!.id,
        String(req.params.id),
      );
      res.json({ success: true, message: 'Application submitted successfully', data });
    } catch (err) {
      next(err);
    }
  },
);

applicationRouter.get(
  '/admin/applications',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await applicationService.adminListApplications(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

applicationRouter.patch(
  '/admin/applications/:id/status',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(adminUpdateApplicationStatusSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await applicationService.adminUpdateStatus(
        req.user!.id,
        String(req.params.id),
        req.body.status,
        req.body.reason,
      );
      res.json({ success: true, message: 'Application status updated', data });
    } catch (err) {
      next(err);
    }
  },
);
