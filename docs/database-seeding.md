# ParikshaHub Database Seeding & Migrations

## Migration Commands

- Generate Prisma Client: `npm run db:generate`
- Create & apply a development migration: `npm run db:migrate:dev`
- Apply committed migrations (CI/production): `npm run db:deploy`
- Inspect database in browser: `npm run db:studio`

> **Warning (Destructive)**: `npm run db:reset` drops and recreates the database, erasing all data. Use only in local development.

## Seeding

Run the idempotent seed script:

```bash
npm run db:seed
```

Running `npm run db:seed` multiple times will not create duplicate records.

## Demo Credentials (Local Development Only)

All seeded demo accounts use the password **`Demo@12345`**:

| Role | Email |
| --- | --- |
| Super Admin | `superadmin@parikshahub.local` |
| Recruitment Admin | `recruitment@parikshahub.local` |
| Examination Admin | `exam@parikshahub.local` |
| Evaluation Admin | `evaluation@parikshahub.local` |
| Candidates (10) | `candidate01@parikshahub.local` .. `candidate10@parikshahub.local` |
