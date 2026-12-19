# ParikshaHub — Assessment Scenario Compliance Matrix

| # | Scenario | Relevant Modules | Implementation Status | Automated Test | Execution Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Payment timeout + duplicate/delayed callbacks | `payment` | Implemented | `apps/api/tests/workflows.test.ts` (Zod/RBAC) | Partial (DB-backed webhook flow requires Docker Postgres) |
| 2 | Deterministic, accessible centre allocation | `allocation` | Implemented | `tests/randomized/allocation.randomized.test.ts` | Passed (unit/randomized); DB transaction requires Postgres |
| 3 | Centre cancellation & selective reallocation | `allocation` | Partial (`cancelAllocation` implemented) | — | Not executed |
| 4 | Admit card bulk generation + worker recovery | `exam`, `workers` | Implemented | `apps/api/tests/events.test.ts` | Partial (live worker recovery requires Docker Redis/Postgres) |
| 5 | Photo update & priority admit card regeneration | `exam` | Implemented (`regenerateAdmitCard`) | — | Not executed against live DB |
| 6 | Concurrent admit card downloads during bulk gen | `exam` | Partial (read endpoint implemented) | — | Not executed |
| 7 | Interrupted scanning upload + duplicate batch | `scanning` | Implemented (`ResumableUpload`, `UploadChunk`) | `apps/api/tests/workflows.test.ts` | Partial (DB flow requires Postgres) |
| 8 | Unreadable sheets routed to human review | `exam`, `scanning` | Partial (status tracking) | — | Not executed |
| 9 | Objections + exactly-once refunds | `evaluation`, `payment` | Partial (objection review implemented) | — | Not executed |
| 10 | Revised answer key + re-scoring + normalization | `evaluation` | Implemented (`rescoreExam`, immutable `isFinal`) | `apps/api/tests/workflows.test.ts` | Partial |
| 11 | Scoring worker crash during re-scoring | `evaluation`, `workers` | Implemented (`withIdempotentConsumer`) | — | Requires Docker Redis/Postgres |
| 12 | Exact-time result publication + read model | `evaluation` | Implemented (`scheduledPublishAt` check) | — | Not executed |
| 13 | SMS delivery with rate limit, drops, fallback | `notification`, `simulators` | Implemented (`notificationService`, `failureEngine`) | `apps/api/tests/simulators.test.ts` | Passed (API/engine); live worker requires Redis |
| 14 | Post-publication normalization & dept recovery | `evaluation`, `simulators` | Partial | — | Not executed |
| 15 | Late/out-of-order attendance & absent sheets | `exam` | Partial (`Attendance` unique on `allocationId`) | — | Not executed |
| 16 | Corrupt sheet isolation | `scanning` | Implemented (SHA-256 checksum validation) | — | Not executed |
| 17 | Event schema evolution | `packages/shared/src/events` | Implemented (`eventVersion: 1` validation) | `tests/invariants/invariants.test.ts` | Passed |
| 18 | Rebuilding merit list from system history | `evaluation` | Partial (evaluation history preserved) | — | Not executed |
