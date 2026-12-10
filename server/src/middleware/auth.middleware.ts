import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { verifyAccessToken, COOKIE_NAME, JwtPayload } from '../utils/jwt';
import { IUser, UserRole, toIUser } from '../modules/user/user.model';

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
      tokenPayload?: JwtPayload;
    }
  }
}

export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const cookieToken: string | undefined =
      (req.cookies as Record<string, string | undefined>)[COOKIE_NAME];
    const authHeader = req.headers.authorization;
    const headerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined;
    const queryToken =
      typeof req.query['token'] === 'string' && req.query['token'].trim()
        ? req.query['token'].trim()
        : undefined;
    const token = cookieToken || headerToken || queryToken;

    if (!token) {
      return next(new ApiError(401, 'Authentication required'));
    }

    let payload: JwtPayload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return next(new ApiError(401, 'Invalid or expired token'));
    }

    // Load user fresh from DB with factory active status in a single query
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        factory: {
          select: { isActive: true, status: true, name: true },
        },
      },
    });

    if (!user) {
      return next(new ApiError(401, 'User account not found'));
    }

    if (!user.isActive) {
      return next(new ApiError(401, 'Account is deactivated'));
    }

    if (user.role !== UserRole.SUPER_ADMIN && user.factoryId) {
      if (!user.factory || user.factory.isActive === false || user.factory.status === 'INACTIVE') {
        return next(
          ApiError.forbidden(
            'Your factory has been deactivated. Please contact the platform administrator.',
          ),
        );
      }
    }

    req.user = toIUser(user);
    req.tokenPayload = payload;
    next();
  } catch (err) {
    next(err);
  }
};

export const authorize =
  (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'Insufficient permissions'));
    }
    next();
  };

export const requireSameFactory = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const user = req.user;
  if (!user) return next(new ApiError(401, 'Authentication required'));

  if (user.role === UserRole.SUPER_ADMIN) return next();

  const targetFactoryId =
    (req.params['factoryId'] as string | undefined) ||
    (req.body as Record<string, unknown>)['factoryId'];

  if (
    targetFactoryId &&
    user.factoryId?.toString() !== targetFactoryId.toString()
  ) {
    return next(new ApiError(403, 'Access restricted to your own factory'));
  }

  next();
};
