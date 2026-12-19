# ParikshaHub Test & Scenario Results

## Verified Automated Suites

- `npm run test:api`: 6 test files, 30 tests passed (`health`, `auth`, `services`, `events`, `workflows`, `simulators`).
- `npm run test:unit`: `tests/unit/core.test.ts` (3 tests).
- `npm run test:invariants`: `tests/invariants/invariants.test.ts` (2 tests).
- `npm run test:randomized`: `tests/randomized/allocation.randomized.test.ts` (1 test, seed `20261219`).

## Environment-Gated Suites

- `tests/integration/database.test.ts` and live end-to-end PostgreSQL/Redis worker scenario runs require Docker Desktop to be running.
