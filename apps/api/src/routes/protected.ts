import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ROLES, PERMISSIONS } from '../config/rbac.js';
import { authenticate, authorizeRoles, authorizePermissions } from '../middleware/auth.js';

export const protectedRouter = Router();

// Candidate: own profile
protectedRouter.get(
  '/candidate/profile',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  async (req: Request, res: Response) => {
    const profile = await prisma.candidateProfile.findUnique({
      where: { userId: req.user!.id },
      select: {
        id: true,
        registrationNumber: true,
        fullName: true,
        category: true,
        isPwD: true,
        city: true,
        state: true,
      },
    });

    if (!profile) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Candidate profile not found' },
      });
      return;
    }

    res.json({ success: true, data: { profile } });
  },
);

// Candidate: own applications
protectedRouter.get(
  '/candidate/applications',
  authenticate,
  authorizeRoles(ROLES.CANDIDATE),
  async (req: Request, res: Response) => {
    const profile = await prisma.candidateProfile.findUnique({
      where: { userId: req.user!.id },
      select: { id: true },
    });

    if (!profile) {
      res.json({ success: true, data: { applications: [] } });
      return;
    }

    const applications = await prisma.application.findMany({
      where: { candidateId: profile.id },
      select: {
        id: true,
        applicationNumber: true,
        status: true,
        submittedAt: true,
        exam: { select: { code: true, title: true, examDate: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: { applications } });
  },
);

// Admin: list users
protectedRouter.get(
  '/admin/users',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  authorizePermissions(PERMISSIONS.ADMIN_USERS_READ),
  async (_req: Request, res: Response) => {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        phone: true,
        isActive: true,
        createdAt: true,
        roles: { select: { role: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json({
      success: true,
      data: {
        users: users.map((u) => ({
          id: u.id,
          email: u.email,
          phone: u.phone,
          isActive: u.isActive,
          createdAt: u.createdAt,
          roles: u.roles.map((r) => r.role.name),
        })),
      },
    });
  },
);

// Admin: assign role to user
const assignRoleSchema = z.object({
  roleName: z.enum([ROLES.CANDIDATE, ROLES.ADMIN, ROLES.EVALUATOR, ROLES.DEPARTMENT]),
});

protectedRouter.post(
  '/admin/users/:id/roles',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  authorizePermissions(PERMISSIONS.ADMIN_ROLES_ASSIGN),
  async (req: Request, res: Response) => {
    const targetUserId = String(req.params.id);
    if (!z.string().uuid().safeParse(targetUserId).success) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid user ID' },
      });
      return;
    }

    if (targetUserId === req.user!.id) {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Users cannot modify their own roles' },
      });
      return;
    }

    const parsed = assignRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid role name' },
      });
      return;
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true },
    });
    if (!targetUser) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Target user not found' },
      });
      return;
    }

    const role = await prisma.role.findUnique({
      where: { name: parsed.data.roleName },
    });
    if (!role) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Role not found in database' },
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.userRole.upsert({
        where: { userId_roleId: { userId: targetUserId, roleId: role.id } },
        update: {},
        create: { userId: targetUserId, roleId: role.id },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          actorRole: ROLES.ADMIN,
          action: 'ASSIGN_ROLE',
          entityType: 'UserRole',
          entityId: targetUserId,
          afterState: { roleName: role.name },
        },
      });
    });

    res.json({
      success: true,
      data: { message: `Role ${role.name} assigned to user ${targetUser.email}` },
    });
  },
);

// Evaluator: list exams
protectedRouter.get(
  '/evaluator/exams',
  authenticate,
  authorizeRoles(ROLES.EVALUATOR),
  async (_req: Request, res: Response) => {
    const exams = await prisma.exam.findMany({
      select: { id: true, code: true, title: true, examDate: true, status: true },
      orderBy: { examDate: 'desc' },
      take: 20,
    });
    res.json({ success: true, data: { exams } });
  },
);

// Department: list exams
protectedRouter.get(
  '/department/exams',
  authenticate,
  authorizeRoles(ROLES.DEPARTMENT),
  async (_req: Request, res: Response) => {
    const exams = await prisma.exam.findMany({
      select: { id: true, code: true, title: true, examDate: true, status: true },
      orderBy: { examDate: 'desc' },
      take: 20,
    });
    res.json({ success: true, data: { exams } });
  },
);
