# ParikshaHub Event-Driven Architecture

## Overview

ParikshaHub uses the **Transactional Outbox Pattern** with PostgreSQL, Redis, and BullMQ to guarantee at-least-once event delivery with idempotent consumer processing.

## Queues (`packages/shared/src/events/event.constants.ts`)

- `application-events`
- `allocation-events`
- `exam-events`
- `evaluation-events`
- `notification-events`
- `dead-letter-events`

## Transactional Outbox & Idempotency

1. Business state changes and `OutboxEvent` inserts happen inside the same Prisma `$transaction`.
2. `OutboxPublisher` (`apps/api/src/infrastructure/outbox/outbox.publisher.ts`) claims `PENDING` rows using `FOR UPDATE SKIP LOCKED`, enqueues them to BullMQ, and marks them `PUBLISHED`.
3. Workers (`workers/src/index.ts`) wrap processing in `withIdempotentConsumer` (`ProcessedEvent` unique on `(consumerName, eventId)`).
4. Exhausted jobs are recorded in `DeadLetterEvent` and can be inspected/replayed by `ADMIN` via `/api/v1/admin/events/dead-letter`.
