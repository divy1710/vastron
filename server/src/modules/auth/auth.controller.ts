import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { timingSafeEqual } from 'crypto';

import { prisma } from '../../config/prisma';
import { UserRole, toIUser, toSafeUser } from '../user/user.model';
import { DEFAULT_FACTORY_MODULE_ACCESS } from '../factory/factory.model';
import { computeEffectivePermissions } from './effective-permissions';
import { ApiResponse } from '../../utils/ApiResponse';
import { ApiError } from '../../utils/ApiError';
import { signAccessToken, COOKIE_NAME, getTokenMaxAgeMs } from '../../utils/jwt';
import { env, isProduction } from '../../config/env';
import {
  loginSchema,
  bootstrapSchema,
  registerSchema,
} from './auth.schemas';

const BCRYPT_ROUNDS = 12;

const cookieOptions = () => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: (isProduction ? 'none' : 'lax') as 'none' | 'lax',
  maxAge: getTokenMaxAgeMs(),
  path: '/',
});

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts. Try again in 15 minutes.', timestamp: new Date().toISOString() },
});

export const registerRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many registration requests. Try again later.', timestamp: new Date().toISOString() },
});

export const bootstrapRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many bootstrap attempts.', timestamp: new Date().toISOString() },
});

// ─── POST /api/v1/auth/login ──────────────────────────────────────────────────
export const login = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(ApiError.badRequest('Invalid email or password'));
    }
    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    const dummyHash = '$2a$12$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.';
    const hashToCompare = user ? user.passwordHash : dummyHash;
    const passwordMatch = await bcrypt.compare(password, hashToCompare);

    if (!user || !passwordMatch || !user.isActive) {
      return next(new ApiError(401, 'Invalid email or password'));
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const factory = user.factoryId
      ? await prisma.factory.findUnique({
          where: { id: user.factoryId },
          select: { id: true, name: true, timezone: true, logo: true, moduleAccess: true, status: true, isActive: true },
        })
      : await prisma.factory.findFirst({
          select: { id: true, name: true, timezone: true, logo: true, moduleAccess: true, status: true, isActive: true },
        });

    const iUser = toIUser(user);
    const effective = computeEffectivePermissions(iUser, factory);
    const token = signAccessToken(user.id, user.role, user.factoryId);
    res.cookie(COOKIE_NAME, token, cookieOptions());

    res.status(200).json(
      new ApiResponse('Login successful', {
        token,
        user: {
          ...toSafeUser(user),
          modules: effective.effectiveModules,
          factoryModules: effective.factoryModules,
          userModulePermissions: effective.userPermissions,
          ...(factory?.name ? { factoryName: factory.name, factoryTimezone: factory.timezone || 'Asia/Kolkata' } : {}),
          ...(factory?.logo ? { factoryLogo: factory.logo } : {}),
        },
      }).toJSON(),
    );
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/v1/auth/logout ─────────────────────────────────────────────────
export const logout = (_req: Request, res: Response): void => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    path: '/',
    secure: isProduction,
    sameSite: (isProduction ? 'none' : 'lax') as 'none' | 'lax',
  });
  res.status(200).json(new ApiResponse('Logged out successfully').toJSON());
};

// ─── GET /api/v1/auth/me ──────────────────────────────────────────────────────
export const me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user!;
    const factory = user.factoryId
      ? await prisma.factory.findUnique({
          where: { id: user.factoryId },
          select: { id: true, name: true, timezone: true, logo: true, moduleAccess: true, status: true, isActive: true },
        })
      : await prisma.factory.findFirst({
          select: { id: true, name: true, timezone: true, logo: true, moduleAccess: true, status: true, isActive: true },
        });

    const effective = computeEffectivePermissions(user, factory);

    res.status(200).json(
      new ApiResponse('Profile retrieved', {
        user: {
          ...toSafeUser(user),
          modules: effective.effectiveModules,
          factoryModules: effective.factoryModules,
          userModulePermissions: effective.userPermissions,
          ...(factory?.name ? { factoryName: factory.name, factoryTimezone: factory.timezone || 'Asia/Kolkata' } : {}),
          ...(factory?.logo ? { factoryLogo: factory.logo } : {}),
        },
      }).toJSON(),
    );
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/v1/auth/me/permissions ──────────────────────────────────────────
export const permissions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = req.user!;
    const factory = user.factoryId
      ? await prisma.factory.findUnique({
          where: { id: user.factoryId },
          select: { id: true, name: true, timezone: true, logo: true, moduleAccess: true, status: true, isActive: true },
        })
      : await prisma.factory.findFirst({
          select: { id: true, name: true, timezone: true, logo: true, moduleAccess: true, status: true, isActive: true },
        });

    const effective = computeEffectivePermissions(user, factory);

    res.status(200).json(
      new ApiResponse('Permissions retrieved', {
        userId: user.id,
        role: user.role,
        factoryId: user.factoryId ?? undefined,
        factoryName: factory?.name,
        factoryModules: effective.factoryModules,
        userModulePermissions: effective.userPermissions,
        modules: effective.effectiveModules,
        canManageUsers: effective.canManageUsers,
        canManageFactory: effective.canManageFactory,
      }).toJSON(),
    );
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/v1/auth/register ───────────────────────────────────────────────
export const register = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const messages = parsed.error.issues.map((i: { message: string }) => i.message).join('; ');
      return next(ApiError.badRequest(messages));
    }
    const { name, email, password, factoryId } = parsed.data;
    const actor = req.user!;

    const newRole = UserRole.OPERATOR;
    let resolvedFactoryId = factoryId;
    if (actor.role === UserRole.FACTORY_ADMIN) {
      resolvedFactoryId = actor.factoryId ?? undefined;
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    if (existingUser) {
      return next(new ApiError(409, 'An account with this email already exists'));
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const newUser = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase().trim(),
        passwordHash,
        role: newRole,
        factoryId: resolvedFactoryId || null,
        isActive: true,
      },
    });

    res.status(201).json(
      new ApiResponse('User created successfully', {
        user: toSafeUser(newUser),
      }).toJSON(),
    );
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/v1/auth/bootstrap ─────────────────────────────────────────────
export const bootstrap = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!env.BOOTSTRAP_ENABLED) {
      return next(new ApiError(404, 'Not found'));
    }

    const providedSecret = (req.headers['x-bootstrap-secret'] as string | undefined) ?? '';
    const expectedSecret = env.BOOTSTRAP_SECRET ?? '';

    let secretMatch = false;
    if (providedSecret.length > 0 && expectedSecret.length > 0) {
      try {
        const a = Buffer.from(providedSecret.padEnd(128));
        const b = Buffer.from(expectedSecret.padEnd(128));
        secretMatch = timingSafeEqual(a, b) && providedSecret === expectedSecret;
      } catch {
        secretMatch = false;
      }
    }

    if (!secretMatch) {
      return next(new ApiError(403, 'Invalid bootstrap secret'));
    }

    const parsed = bootstrapSchema.safeParse(req.body);
    if (!parsed.success) {
      const messages = parsed.error.issues.map((i: { message: string }) => i.message).join('; ');
      return next(ApiError.badRequest(messages));
    }
    const { factoryName, factoryCode, adminName, adminEmail, adminPassword } = parsed.data;

    const existingAdmin = await prisma.user.findFirst({
      where: { role: UserRole.SUPER_ADMIN },
    });
    if (existingAdmin) {
      return next(
        new ApiError(409, 'Bootstrap has already been completed. Disable BOOTSTRAP_ENABLED.'),
      );
    }

    const normalizedEmail = adminEmail.toLowerCase().trim();
    const emailTaken = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (emailTaken) {
      return next(new ApiError(409, 'Email is already in use'));
    }

    const passwordHash = await bcrypt.hash(adminPassword, BCRYPT_ROUNDS);

    const { factory, adminUser } = await prisma.$transaction(async (tx) => {
      let fac = await tx.factory.findUnique({ where: { code: factoryCode.toUpperCase().trim() } });
      if (!fac) {
        fac = await tx.factory.create({
          data: {
            name: factoryName,
            code: factoryCode.toUpperCase().trim(),
            timezone: 'Asia/Kolkata',
            moduleAccess: DEFAULT_FACTORY_MODULE_ACCESS,
            isActive: true,
          },
        });
      }

      const admin = await tx.user.create({
        data: {
          name: adminName,
          email: normalizedEmail,
          passwordHash,
          role: UserRole.SUPER_ADMIN,
          factoryId: fac.id,
          isActive: true,
        },
      });

      return { factory: fac, adminUser: admin };
    });

    console.log(`🔐  Bootstrap complete. SUPER_ADMIN created: ${adminEmail}`);
    console.log('⚠️   Set BOOTSTRAP_ENABLED=false in server/.env immediately.');

    res.status(201).json(
      new ApiResponse('Bootstrap complete. Set BOOTSTRAP_ENABLED=false now.', {
        user: toSafeUser(adminUser),
        factory: { id: factory.id, name: factory.name, code: factory.code },
      }).toJSON(),
    );
  } catch (err) {
    next(err);
  }
};
