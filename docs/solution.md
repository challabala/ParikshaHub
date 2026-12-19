# Solution Overview

## Derived Requirements

ParikshaHub is built to handle the end-to-end lifecycle of government recruitment examinations, ensuring data integrity, fault tolerance, and scalability.

## Assumptions

- High data consistency is prioritized over eventual consistency for core business invariants.
- Idempotency is implemented at every level.
- Background workers handle heavy processing tasks.

## Service Boundaries

- Application Service
- Allocation Service
- Exam Service
- Evaluation Service
- Notification Service

## Database Decisions

- PostgreSQL is the primary database.
- Each service maintains its own data schema.
- Prisma ORM is used for type-safe database interactions and migrations.

## Event-Driven Design

- Asynchronous communication via Redis/BullMQ.
- Transactional Outbox Pattern ensures reliability.
- All events include correlation IDs and aggregate IDs for traceability.

## Key Engineering Decisions

- Idempotent processing of payments and centre allocation.
- Versioned answer keys and normalisation logic.
- Robust retries with exponential backoff.

## AI Usage and Verification

All implementations are verified through Vitest, Supertest, and k6 load testing as per requirements.
