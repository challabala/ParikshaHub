import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { getEnvConfig } from './config/env.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { protectedRouter } from './routes/protected.js';
import { applicationRouter } from './modules/application/application.routes.js';
import { allocationRouter } from './modules/allocation/allocation.routes.js';
import { examRouter } from './modules/exam/exam.routes.js';
import { evaluationRouter } from './modules/evaluation/evaluation.routes.js';
import { notificationRouter } from './modules/notification/notification.routes.js';
import { eventsRouter } from './routes/events.routes.js';
import { paymentRouter } from './modules/payment/payment.routes.js';
import { scanningRouter } from './modules/scanning/scanning.routes.js';
import { simulatorsRouter } from './routes/simulators.routes.js';

export function createApp(): express.Express {
  const app = express();
  const env = getEnvConfig();
  const allowedOrigins = env.CORS_ALLOWED_ORIGINS.split(',').map((o) => o.trim());

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      },
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());
  app.use(requestLogger);

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'parikshahub-api',
    });
  });

  // Auth & RBAC routes
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', protectedRouter);

  // Core service routes
  app.use('/api/v1', applicationRouter);
  app.use('/api/v1', allocationRouter);
  app.use('/api/v1', examRouter);
  app.use('/api/v1', evaluationRouter);
  app.use('/api/v1', notificationRouter);
  app.use('/api/v1', eventsRouter);
  app.use('/api/v1', paymentRouter);
  app.use('/api/v1', scanningRouter);
  app.use('/api/v1', simulatorsRouter);

  // 404 handler
  app.use(notFoundHandler);

  // Error handler
  app.use(errorHandler);

  return app;
}
