import { Router, type Request, type Response, type NextFunction } from 'express';
import { authenticate, authorizeRoles } from '../../middleware/auth.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import { ROLES } from '../../config/rbac.js';
import { paginationQuerySchema, type PaginationQuery } from '../../utils/pagination.js';
import {
  createAnswerKeySchema,
  createObjectionSchema,
  reviewObjectionSchema,
  runEvaluationSchema,
  publishResultsSchema,
} from './evaluation.schema.js';
import { evaluationService } from './evaluation.service.js';

export const evaluationRouter = Router();

evaluationRouter.post(
  '/admin/exams/:examId/answer-keys',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(createAnswerKeySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await evaluationService.createAnswerKey(String(req.params.examId), req.body);
      res.status(201).json({ success: true, message: 'Answer key created', data });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.get(
  '/exams/:examId/answer-keys',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await evaluationService.getAnswerKeysForExam(String(req.params.examId));
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.post(
  '/answer-keys/:id/objections',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  validateBody(createObjectionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await evaluationService.submitObjection(
        req.user!.id,
        String(req.params.id),
        req.body,
      );
      res.status(201).json({ success: true, message: 'Objection submitted', data });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.get(
  '/admin/answer-key-objections',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await evaluationService.listObjections(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.patch(
  '/admin/answer-key-objections/:id',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(reviewObjectionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await evaluationService.reviewObjection(
        String(req.params.id),
        req.body.status,
        req.body.resolutionNote,
      );
      res.json({ success: true, message: 'Objection reviewed', data });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.post(
  '/admin/evaluations/run',
  authenticate,
  authorizeRoles(ROLES.EVALUATOR),
  validateBody(runEvaluationSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await evaluationService.runEvaluation(req.body);
      res.status(201).json({ success: true, message: 'Evaluation completed', data });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.get(
  '/evaluator/evaluations',
  authenticate,
  authorizeRoles(ROLES.EVALUATOR),
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await evaluationService.listEvaluatorEvaluations(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.get(
  '/results/my',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await evaluationService.getMyResults(req.user!.id);
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.get(
  '/admin/results',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateQuery(paginationQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page, limit } = req.query as unknown as PaginationQuery;
      const result = await evaluationService.adminListResults(page, limit);
      res.json({ success: true, data: result.items, meta: result.meta });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.post(
  '/admin/exams/:examId/results/publish',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  validateBody(publishResultsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await evaluationService.publishResults(
        req.user!.id,
        String(req.params.examId),
        req.body,
      );
      res.status(201).json({ success: true, message: 'Results published', data });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.patch(
  '/admin/answer-keys/:id',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await evaluationService.updateDraftAnswerKey(
        String(req.params.id),
        req.body.questions ?? [],
      );
      res.json({ success: true, message: 'Draft answer key updated', data });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.post(
  '/admin/answer-keys/:id/publish',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await evaluationService.publishAnswerKey(String(req.params.id));
      res.json({ success: true, message: 'Answer key published', data });
    } catch (err) {
      next(err);
    }
  },
);

evaluationRouter.post(
  '/admin/exams/:examId/re-score',
  authenticate,
  authorizeRoles(ROLES.ADMIN, ROLES.EVALUATOR),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await evaluationService.rescoreExam(req.user!.id, String(req.params.examId), {
        answerKeyId: String(req.body.answerKeyId ?? ''),
        evaluationVersion: Number(req.body.evaluationVersion ?? 2),
        reason: String(req.body.reason ?? 'Re-scoring triggered'),
      });
      res.json({ success: true, message: 'Re-scoring initiated', data });
    } catch (err) {
      next(err);
    }
  },
);
