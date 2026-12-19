# ParikshaHub Database Architecture

## Overview

ParikshaHub initially uses a single PostgreSQL database (`parikshahub`) managed by Prisma ORM (`prisma/schema.prisma`, `prisma.config.ts`) while enforcing **logical service data ownership** across 8 domains.

## Service Data Ownership

| Logical Service | Owned Tables |
| --- | --- |
| Identity Service | `User`, `Role`, `UserRole`, `CandidateProfile` |
| Application Service | `Recruitment`, `Exam`, `Application`, `ApplicationDocument`, `ApplicationStatusHistory` |
| Payment Service | `Payment`, `PaymentEvent` |
| Allocation Service | `State`, `District`, `ExaminationCentre`, `ExaminationRoom`, `ExamShift`, `Seat`, `CandidateAllocation` |
| Exam Service | `AdmitCard`, `Attendance`, `AnswerSheet`, `ScanBatch`, `ScanRecord` |
| Evaluation Service | `AnswerKey`, `AnswerKeyQuestion`, `AnswerKeyObjection`, `Evaluation`, `CandidateResult`, `ResultPublication` |
| Notification Service | `Notification`, `NotificationAttempt` |
| Audit Service | `AuditLog` |

## Ownership Rules & Future Separation

- Each service owns its tables and must not directly mutate another service's owned tables.
- Cross-service interactions should use documented APIs or asynchronous events (Redis/BullMQ + Transactional Outbox).
- In this scaled-down local demonstration, shared Prisma Client access is used only for initial seeding and integration testing.
- **Future Separation**: Because foreign keys are explicit and tables are grouped by domain, each service can later be split into its own PostgreSQL schema or dedicated database instance by replacing cross-domain foreign keys with eventual-consistency IDs and event-driven read models.
