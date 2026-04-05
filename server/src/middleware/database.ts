import type { NextFunction, Request, Response } from 'express';
import { getDatabaseHealth } from '../config/db';

export function requireDatabase(req: Request, res: Response, next: NextFunction) {
  const dbHealth = getDatabaseHealth();

  if (dbHealth.connected) {
    return next();
  }

  return res.status(503).json({
    error: 'Database unavailable',
    db: dbHealth,
  });
}
