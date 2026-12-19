# ParikshaHub Security Notes (Phase 4)

## Implemented Controls

- **Mass Assignment / Privilege Escalation**: Public `/register` ignores any role field and always assigns `CANDIDATE`. `/admin/users/:id/roles` blocks self-role modification (`403`) and logs every change to `AuditLog`.
- **User Enumeration**: `/login` returns generic `Invalid email or password` for unknown emails, wrong passwords, or disabled accounts.
- **Brute-Force Protection**: `/login` is rate-limited (`20` requests / 15 minutes).
- **Cookie & CORS**: Refresh cookies are `HttpOnly`, `SameSite=lax` (configurable), scoped to `/api/v1/auth`. CORS restricts origins to `CORS_ALLOWED_ORIGINS` with `credentials: true`.

## Known Limitations

- PostgreSQL-backed end-to-end auth integration tests (registration, login, refresh rotation) require a running PostgreSQL instance (Docker Desktop).
- Password reset via email/OTP is deferred to a future phase.
