import { describe, it, expect } from 'vitest';
import { getPermissionsForRoles, ROLES, PERMISSIONS } from '../../apps/api/src/config/rbac.js';
import { buildPaginationMeta } from '../../apps/api/src/utils/pagination.js';
import { parseDurationMs } from '../../apps/api/src/utils/auth.js';

describe('Unit Tests — RBAC, Pagination, and Auth Utils', () => {
  it('maps roles to expected permissions', () => {
    expect(getPermissionsForRoles([ROLES.CANDIDATE])).toEqual([PERMISSIONS.CANDIDATE_READ_OWN]);
    expect(getPermissionsForRoles([ROLES.ADMIN])).toContain(PERMISSIONS.ADMIN_ROLES_ASSIGN);
    expect(getPermissionsForRoles(['UNKNOWN_ROLE'])).toEqual([]);
  });

  it('computes pagination metadata accurately', () => {
    expect(buildPaginationMeta(1, 20, 100)).toEqual({
      page: 1,
      limit: 20,
      total: 100,
      totalPages: 5,
    });
    expect(buildPaginationMeta(1, 20, 0)).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
    });
  });

  it('parses duration strings to milliseconds', () => {
    expect(parseDurationMs('15m')).toBe(15 * 60 * 1000);
    expect(parseDurationMs('7d')).toBe(7 * 24 * 60 * 60 * 1000);
    expect(parseDurationMs('invalid')).toBe(7 * 24 * 60 * 60 * 1000);
  });
});
