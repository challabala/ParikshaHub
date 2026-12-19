import { Router, type Request, type Response, type NextFunction } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import { ROLES } from '../../config/rbac.js';
import { paginationQuerySchema, type PaginationQuery } from '../../utils/pagination.js';
import { createNotificationSchema } from './notification.schema.js';
import { notificationService } from './notification.service.js';

export const notificationRouter = Router();

notificationRouter.get(
  '/notifications/my',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await notificationService.listMyNotifications(req.user!.id, page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

notificationRouter.get(
  '/admin/notifications',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await notificationService.adminListNotifications(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

notificationRouter.post(
  '/admin/notifications',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(createNotificationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await notificationService.createAndSendNotification(req.body);
      res.status(201).json({ success: true, message: 'Notification processed (simulated)', data });
    } catch (err) {
      next(err);
    }
  },
);

notificationRouter.post(
  '/admin/notifications/:id/retry',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await notificationService.retryNotification(String(req.params.id));
      res.json({ success: true, message: 'Notification retried (simulated)', data });
    } catch (err) {
      next(err);
    }
  },
);

notificationRouter.get(
  '/admin/notifications/:id',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await notificationService.getNotificationById(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);
