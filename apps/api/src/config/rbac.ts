export const ROLES = {
  CANDIDATE: 'CANDIDATE',
  ADMIN: 'ADMIN',
  EVALUATOR: 'EVALUATOR',
  DEPARTMENT: 'DEPARTMENT',
} as const;

export type AppRole = (typeof ROLES)[keyof typeof ROLES];

export const PERMISSIONS = {
  CANDIDATE_READ_OWN: 'candidate:read:own',
  ADMIN_USERS_READ: 'admin:users:read',
  ADMIN_ROLES_ASSIGN: 'admin:roles:assign',
  EVALUATOR_EXAMS_READ: 'evaluator:exams:read',
  DEPARTMENT_EXAMS_READ: 'department:exams:read',
} as const;

export type AppPermission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ROLE_PERMISSIONS: Record<AppRole, readonly AppPermission[]> = {
  [ROLES.CANDIDATE]: [PERMISSIONS.CANDIDATE_READ_OWN],
  [ROLES.ADMIN]: [PERMISSIONS.ADMIN_USERS_READ, PERMISSIONS.ADMIN_ROLES_ASSIGN],
  [ROLES.EVALUATOR]: [PERMISSIONS.EVALUATOR_EXAMS_READ],
  [ROLES.DEPARTMENT]: [PERMISSIONS.DEPARTMENT_EXAMS_READ],
};

export function getPermissionsForRoles(roles: string[]): AppPermission[] {
  const perms = new Set<AppPermission>();
  for (const role of roles) {
    const rolePerms = ROLE_PERMISSIONS[role as AppRole];
    if (rolePerms) {
      for (const p of rolePerms) perms.add(p);
    }
  }
  return Array.from(perms);
}
