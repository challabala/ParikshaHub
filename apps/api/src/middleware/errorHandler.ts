import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/AppError.js';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    code: 'NOT_FOUND',
    message: 'Endpoint not found',
  });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const correlationId = req.headers['x-correlation-id'] || req.headers['x-request-id'];

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.details ? { errors: err.details } : {}),
      ...(correlationId ? { correlationId } : {}),
    });
    return;
  }

  // Handle Prisma known errors safely without leaking internals
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const prismaCode = (err as { code?: string }).code;
    if (prismaCode === 'P2002') {
      res.status(409).json({
        success: false,
        code: 'CONFLICT',
        message: 'A record with this unique value already exists',
        ...(correlationId ? { correlationId } : {}),
      });
      return;
    }
    if (prismaCode === 'P2025') {
      res.status(404).json({
        success: false,
        code: 'NOT_FOUND',
        message: 'Referenced record not found',
        ...(correlationId ? { correlationId } : {}),
      });
      return;
    }
  }

  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred',
    ...(correlationId ? { correlationId } : {}),
  });
}
