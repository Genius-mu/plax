import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../db/prisma.js';
import { AppError } from '../http.js';
import { Role, UserSession } from '../types/index.js';

declare global {
  namespace Express {
    interface Request {
      user?: UserSession;
    }
  }
}

/**
 * The token only says who someone is. Role and access are read from the database on
 * every request, so changing a role or removing access takes effect immediately.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw new AppError(401, 'UNAUTHORIZED', 'Sign in to continue.');

    let userId: string;
    try {
      userId = (jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }) as { userId: string }).userId;
    } catch {
      throw new AppError(401, 'INVALID_TOKEN', 'Your session has expired. Sign in again.');
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role === 'DISABLED') {
      throw new AppError(401, 'UNAUTHORIZED', 'This account no longer has access.');
    }
    req.user = {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role as Role,
      organizationId: user.organizationId,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowed: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !allowed.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Your role does not allow this.'));
    }
    next();
  };
}
