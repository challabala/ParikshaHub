# ParikshaHub

ParikshaHub is a government recruitment examination management platform designed for managing the complete examination lifecycle.

## Project Overview

The platform handles the entire examination workflow:

- Candidate registration and application submission.
- Examination fee processing.
- Examination centre and shift allocation.
- Admit card generation with QR verification.
- Batch answer sheet scanning and ingestion.
- Answer evaluation and scoring based on versioned keys.
- Objection processing and result publication.
- Multi-channel candidate notifications.

The project emphasizes a reliable, fault-tolerant, event-driven architecture that ensures data consistency and correctness under concurrency, retries, and service failures.

## Architecture Overview

ParikshaHub follows a modular service-oriented architecture. Each service owns its data and communicates through documented APIs or asynchronous events.

### Core Services

1.  **Application Service**: Candidate registration, application, and payment.
2.  **Allocation Service**: Centre, shift, and seat management.
3.  **Exam Service**: Admit card generation and scanning.
4.  **Evaluation Service**: Scoring, normalisation, and results.
5.  **Notification Service**: SMS and WhatsApp notifications.

Communication relies on Redis/BullMQ with the Transactional Outbox Pattern to ensure idempotency and effectively-once business outcomes.

## Technology Stack

- **Frontend**: React, Vite, TypeScript, Tailwind CSS
- **Backend**: Node.js, Express.js, TypeScript, Zod
- **Database**: PostgreSQL, Prisma ORM
- **Queue/Cache**: Redis, BullMQ
- **Object Storage**: MinIO (S3-compatible)
- **Testing**: Vitest, Supertest, k6
- **Infrastructure**: Docker, Docker Compose

---

For more information, please see the `docs/` directory.
