import { Router, type Request, type Response, type NextFunction } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import { ROLES } from '../../config/rbac.js';
import { paginationQuerySchema, type PaginationQuery } from '../../utils/pagination.js';
import { initiatePaymentSchema, webhookSimulatorSchema } from './payment.schema.js';
import { paymentService } from './payment.service.js';

export const paymentRouter = Router();

paymentRouter.post(
  '/payments/initiate',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  validateBody(initiatePaymentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await paymentService.initiatePayment(
        req.user!.id,
        req.body.applicationId,
        req.body.idempotencyKey,
      );
      res.status(201).json({ success: true, message: 'Payment initiated (simulator)', data });
    } catch (err) {
      next(err);
    }
  },
);

paymentRouter.get(
  '/payments/my',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await paymentService.getMyPayments(req.user!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

paymentRouter.get(
  '/payments/:id',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await paymentService.getPaymentById(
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

paymentRouter.post(
  '/payments/simulator/:id/complete',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await paymentService.simulateComplete(String(req.params.id));
      res.json({ success: true, message: 'Simulated payment completed', data });
    } catch (err) {
      next(err);
    }
  },
);

paymentRouter.post(
  '/payments/simulator/:id/fail',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await paymentService.simulateFail(String(req.params.id));
      res.json({ success: true, message: 'Simulated payment failed', data });
    } catch (err) {
      next(err);
    }
  },
);

paymentRouter.post(
  '/payments/webhooks/simulator',
  validateBody(webhookSimulatorSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await paymentService.processWebhook(req.body);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

paymentRouter.get(
  '/admin/payments',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await paymentService.adminListPayments(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);
