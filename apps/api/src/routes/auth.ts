import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { getEnvConfig } from '../config/env.js';
import { ROLES } from '../config/rbac.js';
import { authenticate, loginRateLimiter } from '../middleware/auth.js';
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  generateOpaqueRefreshToken,
  hashRefreshToken,
  parseDurationMs,
} from '../utils/auth.js';

export const authRouter = Router();

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
    email: z.string().trim().email('Invalid email address'),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[1-9]\d{9,14}$/, 'Invalid phone number (10-15 digits, optional +)'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
      .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'Password must contain at least one number')
      .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character'),
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match',
    path: ['confirmNewPassword'],
  });

function setRefreshCookie(res: Response, rawToken: string): void {
  const { COOKIE_NAME, COOKIE_SECURE, COOKIE_SAME_SITE, REFRESH_TOKEN_EXPIRES_IN } = getEnvConfig();
  res.cookie(COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: COOKIE_SAME_SITE,
    path: '/api/v1/auth',
    maxAge: parseDurationMs(REFRESH_TOKEN_EXPIRES_IN),
  });
}

function clearRefreshCookie(res: Response): void {
  const { COOKIE_NAME, COOKIE_SECURE, COOKIE_SAME_SITE } = getEnvConfig();
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: COOKIE_SECURE,
    sameSite: COOKIE_SAME_SITE,
    path: '/api/v1/auth',
  });
}

// POST /api/v1/auth/register
authRouter.post('/register', async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid registration data',
        details: parsed.error.flatten().fieldErrors,
      },
    });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const phone = parsed.data.phone;
  const fullName = parsed.data.fullName;

  const existingUser = await prisma.user.findFirst({
    where: { OR: [{ email }, { phone }] },
    select: { email: true, phone: true },
  });

  if (existingUser) {
    res.status(409).json({
      success: false,
      error: {
        code: 'CONFLICT',
        message:
          existingUser.email === email
            ? 'An account with this email already exists'
            : 'An account with this phone number already exists',
      },
    });
    return;
  }

  const passwordHash = await hashPassword(parsed.data.password);

  const created = await prisma.$transaction(async (tx) => {
    const candidateRole = await tx.role.upsert({
      where: { name: ROLES.CANDIDATE },
      update: {},
      create: { name: ROLES.CANDIDATE, description: 'Examination candidate' },
    });

    const user = await tx.user.create({
      data: {
        email,
        phone,
        passwordHash,
        isActive: true,
      },
    });

    await tx.userRole.create({
      data: {
        userId: user.id,
        roleId: candidateRole.id,
      },
    });

    const regNo = `PH${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const profile = await tx.candidateProfile.create({
      data: {
        userId: user.id,
        registrationNumber: regNo,
        fullName,
        dateOfBirth: new Date('2000-01-01T00:00:00.000Z'),
        gender: 'UNSPECIFIED',
        category: 'GENERAL',
        address: 'Pending',
        city: 'Pending',
        state: 'Pending',
        pincode: '000000',
      },
    });

    return { user, profile };
  });

  res.status(201).json({
    success: true,
    data: {
      user: {
        id: created.user.id,
        email: created.user.email,
        phone: created.user.phone,
        roles: [ROLES.CANDIDATE],
        fullName: created.profile.fullName,
        registrationNumber: created.profile.registrationNumber,
      },
    },
  });
});

// POST /api/v1/auth/login
authRouter.post('/login', loginRateLimiter, async (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid login payload',
        details: parsed.error.flatten().fieldErrors,
      },
    });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      roles: { include: { role: true } },
      candidateProfile: { select: { fullName: true, registrationNumber: true } },
    },
  });

  if (!user || !user.isActive) {
    res.status(401).json({
      success: false,
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    return;
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    res.status(401).json({
      success: false,
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
    });
    return;
  }

  const roles = user.roles.map((ur) => ur.role.name);
  const accessToken = signAccessToken(user.id, roles);

  const rawRefreshToken = generateOpaqueRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const { REFRESH_TOKEN_EXPIRES_IN } = getEnvConfig();
  const expiresAt = new Date(Date.now() + parseDurationMs(REFRESH_TOKEN_EXPIRES_IN));

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      familyId: randomUUID(),
      expiresAt,
    },
  });

  setRefreshCookie(res, rawRefreshToken);

  res.json({
    success: true,
    data: {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        roles,
        fullName: user.candidateProfile?.fullName ?? user.email,
        registrationNumber: user.candidateProfile?.registrationNumber ?? null,
      },
    },
  });
});

// POST /api/v1/auth/refresh
authRouter.post('/refresh', async (req: Request, res: Response) => {
  const { COOKIE_NAME, REFRESH_TOKEN_EXPIRES_IN } = getEnvConfig();
  const rawToken = req.cookies?.[COOKIE_NAME] as string | undefined;

  if (!rawToken) {
    res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Refresh token missing' },
    });
    return;
  }

  const tokenHash = hashRefreshToken(rawToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          roles: { include: { role: true } },
          candidateProfile: { select: { fullName: true, registrationNumber: true } },
        },
      },
    },
  });

  if (!existing) {
    clearRefreshCookie(res);
    res.status(401).json({
      success: false,
      error: { code: 'INVALID_REFRESH_TOKEN', message: 'Invalid refresh token' },
    });
    return;
  }

  // Reuse detection: if token was already revoked, revoke entire family
  if (existing.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    clearRefreshCookie(res);
    res.status(401).json({
      success: false,
      error: { code: 'TOKEN_REUSE_DETECTED', message: 'Session revoked due to token reuse' },
    });
    return;
  }

  if (existing.expiresAt < new Date() || !existing.user.isActive) {
    clearRefreshCookie(res);
    res.status(401).json({
      success: false,
      error: { code: 'REFRESH_TOKEN_EXPIRED', message: 'Refresh token expired' },
    });
    return;
  }

  const newRawToken = generateOpaqueRefreshToken();
  const newTokenHash = hashRefreshToken(newRawToken);
  const newExpiresAt = new Date(Date.now() + parseDurationMs(REFRESH_TOKEN_EXPIRES_IN));

  await prisma.$transaction(async (tx) => {
    const newRecord = await tx.refreshToken.create({
      data: {
        userId: existing.userId,
        tokenHash: newTokenHash,
        familyId: existing.familyId,
        expiresAt: newExpiresAt,
      },
    });
    await tx.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), replacedById: newRecord.id },
    });
  });

  const roles = existing.user.roles.map((ur) => ur.role.name);
  const accessToken = signAccessToken(existing.userId, roles);
  setRefreshCookie(res, newRawToken);

  res.json({
    success: true,
    data: {
      accessToken,
      user: {
        id: existing.user.id,
        email: existing.user.email,
        phone: existing.user.phone,
        roles,
        fullName: existing.user.candidateProfile?.fullName ?? existing.user.email,
        registrationNumber: existing.user.candidateProfile?.registrationNumber ?? null,
      },
    },
  });
});

// POST /api/v1/auth/logout (idempotent)
authRouter.post('/logout', async (req: Request, res: Response) => {
  const { COOKIE_NAME } = getEnvConfig();
  const rawToken = req.cookies?.[COOKIE_NAME] as string | undefined;

  if (rawToken) {
    const tokenHash = hashRefreshToken(rawToken);
    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  clearRefreshCookie(res);
  res.json({ success: true, data: { message: 'Logged out successfully' } });
});

// POST /api/v1/auth/logout-all
authRouter.post('/logout-all', authenticate, async (req: Request, res: Response) => {
  await prisma.refreshToken.updateMany({
    where: { userId: req.user!.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  clearRefreshCookie(res);
  res.json({ success: true, data: { message: 'Logged out from all devices' } });
});

// GET /api/v1/auth/me
authRouter.get('/me', authenticate, async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      email: true,
      phone: true,
      isActive: true,
      createdAt: true,
      roles: { select: { role: { select: { name: true } } } },
      candidateProfile: {
        select: {
          id: true,
          fullName: true,
          registrationNumber: true,
          city: true,
          state: true,
        },
      },
    },
  });

  if (!user) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'User not found' },
    });
    return;
  }

  res.json({
    success: true,
    data: {
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        roles: user.roles.map((r) => r.role.name),
        fullName: user.candidateProfile?.fullName ?? user.email,
        registrationNumber: user.candidateProfile?.registrationNumber ?? null,
        candidateProfile: user.candidateProfile,
      },
    },
  });
});

// POST /api/v1/auth/change-password
authRouter.post('/change-password', authenticate, async (req: Request, res: Response) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid password change payload',
        details: parsed.error.flatten().fieldErrors,
      },
    });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: { id: true, passwordHash: true },
  });

  if (!user) {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'User not found' },
    });
    return;
  }

  const valid = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
  if (!valid) {
    res.status(401).json({
      success: false,
      error: { code: 'INVALID_CREDENTIALS', message: 'Current password is incorrect' },
    });
    return;
  }

  const newHash = await hashPassword(parsed.data.newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  clearRefreshCookie(res);
  res.json({
    success: true,
    data: { message: 'Password changed successfully. Please log in again.' },
  });
});
