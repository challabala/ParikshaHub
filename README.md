# ParikshaHub

Government recruitment examination management platform for managing the complete examination lifecycle.

## Overview

ParikshaHub is designed to be a reliable, fault-tolerant, event-driven platform for handling candidate registration, examination fee payments, centre allocation, admit card generation, answer sheet scanning, evaluation, and result publication.

## Architecture

The project follows a modular service-oriented architecture with asynchronous event-driven communication using Redis and BullMQ.

### Services
- **Application Service**: Handles candidate registration and payment.
- **Allocation Service**: Manages centre and shift allocation.
- **Exam Service**: Manages admit cards and scanning ingestion.
- **Evaluation Service**: Handles answer key objections and scoring.
- **Notification Service**: Manages SMS and WhatsApp notifications.

## Tech Stack
- **Frontend**: React, Vite, TypeScript, Tailwind CSS
- **Backend**: Node.js, Express, TypeScript, Zod
- **Database**: PostgreSQL, Prisma ORM
- **Queue/Cache**: Redis, BullMQ
- **Object Storage**: MinIO
- **Testing**: Vitest, Supertest, k6

## Getting Started

### Prerequisites
- Node.js (v18+)
- Docker and Docker Compose
- PostgreSQL (if running locally without Docker)
- Redis (if running locally without Docker)

### Setup
1. Clone the repository
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env` and configure
4. Start infrastructure: `docker-compose up -d`
5. Run migrations: `npx prisma migrate dev`

## Development Guidelines

Please refer to [AGENTS.md](./AGENTS.md) for detailed engineering guidelines, coding standards, and architectural principles.

## License

MIT
