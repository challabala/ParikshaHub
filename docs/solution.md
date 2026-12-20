# ParikshaHub — Solution Document

## 1. Derived Requirements & Stakeholder Conflicts
- **Board Chairman vs. Subject Experts**: Results must go live at the exact announced minute and never change silently; resolved via `scheduledPublishAt` barrier, `ResultPublication` snapshots, and numbered revisions.
- **Controller of Examinations**: Deterministic, capacity-safe, accessibility-aware allocation (`CandidateAllocation` unique constraints on `(candidateId, examId)` and `(shiftId, seatId)`).
- **Finance**: Idempotent fee collection (`Payment.idempotencyKey`, `PaymentEvent.gatewayEventId`) so duplicate callbacks never double-charge.
- **Scanning Agency**: Resumable chunked uploads (`ResumableUpload`, `UploadChunk`) with SHA-256 checksum validation and duplicate batch prevention.

## 2. Architecture & Service Boundaries
ParikshaHub is implemented as a **modular monolith** (`apps/api/src/modules/`) backed by PostgreSQL (Prisma ORM), Redis + BullMQ, and MinIO, with an independent worker runner (`workers/src/index.ts`) and failure-injection simulator engine (`simulators/shared/failure-engine.ts`).

## 3. Event-Driven Design
- **Transactional Outbox**: Business writes and `OutboxEvent` inserts share a single Prisma `$transaction`.
- **Publisher**: Claims `PENDING` events using `FOR UPDATE SKIP LOCKED` and enqueues them to BullMQ.
- **Idempotent Consumers**: `withIdempotentConsumer` deduplicates via `ProcessedEvent(consumerName, eventId)`.

## 4. Known Limitations & AI Verification
- Live PostgreSQL/Redis integration tests require Docker Desktop to be running.
- All automated tests (`npm run test:all`: 36/36), `npm run typecheck`, and `npm run build` were verified after implementation.
