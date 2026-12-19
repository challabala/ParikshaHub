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

## Local Development (Docker)

Start the complete application (PostgreSQL, Redis, MinIO, API, and Frontend):

```bash
cp .env.example .env
docker compose up --build -d
```

Useful commands:

- `docker compose ps` — check service status
- `docker compose logs -f` — follow logs
- `docker compose down` — stop containers (preserves data)
- `sh scripts/verify-infrastructure` — verify all services, health checks, DNS, and volumes

See [docs/infrastructure.md](docs/infrastructure.md) for full infrastructure details.

## Database (PostgreSQL + Prisma)

- `npm run db:generate` — generate Prisma Client
- `npm run db:migrate:dev` — create and apply migrations locally
- `npm run db:deploy` — apply committed migrations
- `npm run db:seed` — seed idempotent demo data
- `npm run db:studio` — open Prisma Studio

See [docs/database-architecture.md](docs/database-architecture.md), [docs/database-schema.md](docs/database-schema.md), and [docs/database-seeding.md](docs/database-seeding.md) for details.

---

For more information, please see the `docs/` directory.
