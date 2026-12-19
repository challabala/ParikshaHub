import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { ROLES } from '../config/rbac.js';
import { AuthorizationError, NotFoundError } from '../errors/AppError.js';
import {
  failureEngine,
  type SimulatorName,
} from '../../../../simulators/shared/failure-engine.js';

export const simulatorsRouter = Router();

const simulatorNameSchema = z.enum([
  'payment-gateway',
  'sms-vendor',
  'whatsapp-vendor',
  'scanning-hub',
  'department-endpoint',
]);

const addFailureSchema = z.object({
  mode: z.enum([
    'SERVICE_UNAVAILABLE',
    'HTTP_500',
    'TIMEOUT',
    'DELAY',
    'DUPLICATE_CALLBACK',
    'RESPONSE_LOST',
    'RATE_LIMITED',
  ]),
  delayMs: z.number().int().min(0).max(30000).optional(),
  maxActivations: z.number().int().min(1).max(100).optional(),
});

function blockInProduction(_req: Request, _res: Response, next: NextFunction): void {
  if (process.env.NODE_ENV === 'production') {
    next(new AuthorizationError('Simulator controls are disabled in production'));
    return;
  }
  next();
}

simulatorsRouter.use('/admin/simulators', authenticate, authorizeRoles(ROLES.ADMIN), blockInProduction);

simulatorsRouter.get('/admin/simulators', (_req: Request, res: Response) => {
  res.json({ success: true, data: failureEngine.listSimulators() });
});

simulatorsRouter.get('/admin/simulators/:name/health', (req: Request, res: Response, next: NextFunction) => {
  const parsed = simulatorNameSchema.safeParse(req.params.name);
  if (!parsed.success) {
    next(new NotFoundError('Simulator not found'));
    return;
  }
  const sim = failureEngine.listSimulators().find((s) => s.name === parsed.data);
  res.json({ success: true, data: sim });
});

simulatorsRouter.get('/admin/simulators/:name/history', (req: Request, res: Response, next: NextFunction) => {
  const parsed = simulatorNameSchema.safeParse(req.params.name);
  if (!parsed.success) {
    next(new NotFoundError('Simulator not found'));
    return;
  }
  res.json({ success: true, data: failureEngine.getHistory(parsed.data as SimulatorName) });
});

simulatorsRouter.post(
  '/admin/simulators/:name/failures',
  validateBody(addFailureSchema),
  (req: Request, res: Response, next: NextFunction) => {
    const parsed = simulatorNameSchema.safeParse(req.params.name);
    if (!parsed.success) {
      next(new NotFoundError('Simulator not found'));
      return;
    }
    const rule = failureEngine.addFailureRule({
      simulator: parsed.data,
      mode: req.body.mode,
      delayMs: req.body.delayMs,
      maxActivations: req.body.maxActivations,
    });
    res.status(201).json({ success: true, data: rule });
  },
);

simulatorsRouter.delete('/admin/simulators/:name/failures/:id', (req: Request, res: Response) => {
  const removed = failureEngine.removeFailureRule(String(req.params.id));
  res.json({ success: true, data: { removed } });
});

simulatorsRouter.post('/admin/simulators/reset', (_req: Request, res: Response) => {
  failureEngine.resetAll();
  res.json({ success: true, message: 'All simulator failure rules and history reset' });
});
