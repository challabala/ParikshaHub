# ParikshaHub Testing Strategy

## Test Categories

- **API & RBAC Tests** (`npm run test:api`): Supertest + Vitest tests for health, auth, RBAC, Zod validation, event routing, workflows, and simulators.
- **Unit Tests** (`npm run test:unit`): Isolated tests for RBAC permissions, pagination metadata, and auth utilities.
- **Invariant Tests** (`npm run test:invariants`): Verifies bounded failure activations and strict event envelope versioning.
- **Randomized Tests** (`npm run test:randomized`): Seeded (`20261219`) property-style tests for deterministic capacity-aware allocation.
- **Database Integration Tests** (`tests/integration/database.test.ts`): Requires a running PostgreSQL instance via Docker Compose.
