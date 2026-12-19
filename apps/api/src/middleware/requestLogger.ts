import { Request, Response, NextFunction } from 'express';

export function requestLogger(req: Request, _res: Response, next: NextFunction): void {
  const start = Date.now();
  const requestId = crypto.randomUUID();

  req.headers['x-request-id'] = requestId;

  console.log(`📥 ${req.method} ${req.path} [${requestId}]`);

  const originalSend = _res.send;
  _res.send = function (body?: unknown): Response {
    const duration = Date.now() - start;
    console.log(`📤 ${req.method} ${req.path} [${requestId}] ${_res.statusCode} ${duration}ms`);
    return originalSend.call(this, body);
  };

  next();
}
