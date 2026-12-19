# AGENTS.md — ParikshaHub Engineering Guidelines

## 1. Project Overview

You are working on **ParikshaHub**, a government recruitment examination management platform for managing the complete examination lifecycle.

The platform includes:

- Candidate registration and applications.
- Examination fee payments.
- Examination centre allocation.
- Admit card generation.
- Answer sheet scanning and ingestion.
- Answer evaluation and scoring.
- Answer key objections.
- Result publication.
- Candidate notifications.
- Department selection updates.

The goal is to build a reliable, fault-tolerant, event-driven platform that maintains data correctness under concurrency, retries, worker failures and service outages.

This is an engineering assessment. Correctness, architecture, testing and reliability are more important than visual complexity.

---

## 2. Technology Stack

### Frontend
- React
- Vite
- TypeScript
- Tailwind CSS

### Backend
- Node.js
- Express.js
- TypeScript
- Zod

### Database
- PostgreSQL
- Prisma ORM
- Prisma Migrations

### Queue and Cache
- Redis
- BullMQ

### Object Storage
- MinIO (S3-compatible)

### Testing
- Vitest
- Supertest
- Integration tests
- End-to-end scenario tests
- k6 load testing

### Infrastructure
- Docker
- Docker Compose

Do not introduce additional technologies without explaining their necessity and obtaining approval from the project owner.

---

# 3. Architecture Principles

Follow a modular service-oriented architecture.

## 3.1 Service Boundaries

The initial services are:

1. Application Service
   - Candidate registration.
   - Application submission.
   - Payment processing.

2. Allocation Service
   - District preferences.
   - Centre allocation.
   - Shift allocation.
   - Seat capacity management.
   - Accessibility requirements.

3. Exam Service
   - Admit card generation.
   - QR verification.
   - Scanning batch ingestion.
   - Answer sheet management.

4. Evaluation Service
   - Answer key management.
   - Objection processing.
   - Answer sheet evaluation.
   - Marks calculation.
   - Normalisation.
   - Result publication.

5. Notification Service
   - SMS notifications.
   - WhatsApp notifications.
   - Delivery tracking.
   - Retry management.

Services may initially be deployed as separate containers or modular applications, but their data ownership must remain explicit.

## 3.2 Database Ownership

- Each service owns its data.
- A service must never directly query another service's database or tables.
- Services communicate through documented APIs or asynchronous events.
- Use database transactions for critical business operations.
- Use migrations for every database schema change.
- Add appropriate indexes and constraints.
- Never rely exclusively on frontend validation.

A shared PostgreSQL instance is acceptable for local development, provided service ownership is enforced through separate schemas or equivalent isolation.

## 3.3 Event-Driven Communication

Use Redis and BullMQ for asynchronous background processing.

Implement the Transactional Outbox Pattern.

Every event must contain:

- eventId
- eventType
- eventVersion
- timestamp
- correlationId
- aggregateId
- payload

Example event:

{
  "eventId": "uuid",
  "eventType": "PaymentConfirmed",
  "eventVersion": 1,
  "timestamp": "ISO-8601",
  "correlationId": "uuid",
  "aggregateId": "application-id",
  "payload": {}
}

Consumers must support:

- Duplicate messages.
- Delayed messages.
- Out-of-order messages.
- Retry attempts.
- Worker crashes.
- Event version compatibility.

Never assume that an event will be delivered exactly once.

Use idempotent processing to achieve effectively-once business outcomes.

## 3.4 Queue Management

Implement:

- Independent queues for different workflows.
- Exponential backoff.
- Configurable retry limits.
- Dead-letter handling.
- Job priority.
- Job status tracking.
- Worker concurrency configuration.
- Graceful shutdown.
- Safe worker restart and recovery.

Urgent jobs, such as individual admit card regeneration, must not wait behind bulk jobs.

Use separate queues or priority classes where appropriate.

---

# 4. Business Invariants

These rules are mandatory.

## Payments
- An applicant must never be charged twice.
- Duplicate payment callbacks must not create duplicate transactions.
- Delayed callbacks must be handled safely.
- Gateway status queries must be reconciled with callbacks.
- Payment operations must be auditable.

## Centre Allocation
- No centre and shift may exceed its capacity.
- Every candidate must have exactly one active allocation.
- Accessibility requirements must be satisfied.
- Allocation must follow district preference and application submission time.
- Identical input data must produce identical allocation results.
- Allocation must be concurrency-safe.

## Admit Cards
- Every eligible candidate receives one valid admit card.
- Bulk generation must be resumable.
- Worker crashes must not produce missing or duplicate cards.
- Individual regeneration must have priority over bulk generation.
- Replaced cards must become invalid.
- QR verification must check the current card version and validity.

## Answer Sheet Processing
- Every uploaded sheet must be traceable.
- Duplicate batches must not create duplicate sheets.
- Partial uploads must support safe resumption.
- Corrupt images must be isolated.
- Manual review must be supported.
- Attendance must be validated before scoring.

## Evaluation
- Correct answer: +1.
- Wrong answer: -0.25.
- Blank answer: 0.
- Dropped question: +1 for everyone.
- Multiple correct answers: accept any valid answer.
- Answer keys must be versioned.
- Normalisation must be versioned.
- Every score must retain its calculation history.

## Result Publication
- Results must never be published before the configured publication time.
- All required sheets must be scored against the final key before publication.
- Results must be served from a reliable read model.
- Published results must never change silently.
- Corrections must create numbered revisions with reasons.
- Previous result revisions must remain auditable.

## Notifications
- No candidate should receive duplicate notifications on the same channel.
- Failed notifications must be retried.
- Delivery failures must be detected.
- Alternative channels must be supported.
- Notification status must be auditable.

## Security
- Never expose another candidate's personal details.
- Protect photographs and answer sheets.
- Enforce role-based access control.
- Validate every request.
- Never expose secrets or sensitive information in logs.

---

# 5. Coding Standards

## TypeScript
- Enable strict mode.
- Avoid unnecessary use of any.
- Define interfaces and types for important entities.
- Use explicit return types for important functions.
- Keep shared types in appropriate packages.

## Backend
- Follow controller, service and repository separation where useful.
- Keep business logic outside route handlers.
- Validate requests using Zod.
- Use centralized error handling.
- Use consistent HTTP status codes.
- Implement pagination for large datasets.
- Add request IDs and correlation IDs.
- Use structured logging.

## Frontend
- Use reusable components.
- Keep API communication separate from UI components.
- Implement loading states.
- Implement error states.
- Implement empty states.
- Protect authenticated routes.
- Implement role-based navigation.
- Avoid unnecessary complexity.

## Database
- Use meaningful table and column names.
- Add unique constraints for idempotency.
- Add indexes for frequently queried fields.
- Use appropriate transaction isolation.
- Avoid N+1 queries.
- Preserve historical records where auditability is required.

## General
- Write readable, maintainable code.
- Avoid duplicated business logic.
- Avoid unnecessary abstractions.
- Never hardcode credentials.
- Use environment variables.
- Document complex logic.
- Prefer small, focused changes.

---

# 6. Repository Structure

Follow this structure unless an existing, justified structure is already present.

parikshahub/
├── apps/
│   └── frontend/
├── services/
│   ├── application-service/
│   ├── allocation-service/
│   ├── exam-service/
│   ├── evaluation-service/
│   └── notification-service/
├── workers/
│   ├── allocation-worker/
│   ├── admit-card-worker/
│   ├── scanning-worker/
│   ├── scoring-worker/
│   └── notification-worker/
├── simulators/
│   ├── payment-gateway/
│   ├── scanning-hub/
│   ├── sms-vendor/
│   ├── whatsapp-vendor/
│   └── department-endpoint/
├── packages/
│   └── shared/
├── prisma/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── scenarios/
│   └── load/
├── docs/
│   ├── solution.md
│   ├── openapi.yaml
│   ├── events.md
│   └── operations.md
├── scripts/
├── docker-compose.yml
├── AGENTS.md
├── README.md
└── .env.example

Do not create empty folders or unnecessary services merely to match this structure.

---

# 7. Testing Requirements

Every important business rule must have automated tests.

Required minimum scenarios:

1. Payment gateway timeout and duplicate callbacks.
2. Deterministic centre allocation.
3. Centre cancellation and reallocation, if implemented.
4. Admit card worker crash and recovery.
5. Individual admit card regeneration priority.
6. Duplicate and resumable scanning uploads.
7. Manual review of unreadable sheets.
8. Answer key revision and re-scoring.
9. Objection refunds, if implemented.
10. Duplicate event processing.

Test:
- Normal execution.
- Invalid input.
- Duplicate requests.
- Concurrent requests.
- Worker failure.
- Service failure.
- Database transaction rollback.
- Retry and recovery.

Use randomized tests for important invariants, particularly allocation and idempotency.

Never remove a failing test just to make the test suite pass.

---

# 8. Documentation Requirements

Maintain the following documents.

## README.md
Include:
- Project overview.
- Architecture overview.
- Technology stack.
- Prerequisites.
- One-command setup.
- Docker instructions.
- Demo credentials.
- Test commands.
- Scenario runner commands.
- Worker scaling instructions.
- Known limitations.

## docs/solution.md
Include:
- Derived requirements.
- Assumptions.
- Conflicting requirements and resolutions.
- Architecture diagram.
- Service boundaries.
- Database decisions.
- Event-driven design.
- Key engineering decisions.
- Scenario completion status.
- Known bugs.
- AI usage and verification.

## docs/openapi.yaml
Document all implemented public APIs.

## docs/events.md
Document:
- Event names.
- Event versions.
- Payload schemas.
- Producers.
- Consumers.
- Queue names.
- Retry policies.
- Dead-letter handling.

## docs/operations.md
Include:
- Local infrastructure.
- Worker scaling.
- Monitoring.
- Queue management.
- Load-test measurements.
- Failure recovery.
- Performance limitations.
- Estimated production infrastructure costs, clearly marked as estimates.

Never fabricate performance numbers or claim unimplemented functionality.

---

# 9. AI Agent Workflow

These instructions apply to Antigravity, Claude Code and Codex.

Before modifying any files:

1. Inspect the existing repository.
2. Read this AGENTS.md file.
3. Understand the existing architecture.
4. Identify the task and its dependencies.
5. Prepare a concise implementation plan.
6. List the files you intend to create or modify.
7. Check for existing functionality before implementing it again.

During implementation:

1. Make small, focused changes.
2. Preserve working functionality.
3. Follow established conventions.
4. Avoid unnecessary rewrites.
5. Avoid modifying unrelated files.
6. Add or update tests.
7. Run relevant tests.
8. Review the Git diff.
9. Report any remaining limitations.

After implementation:

1. Summarize what was implemented.
2. List modified and created files.
3. Report commands executed.
4. Report actual test results.
5. Identify incomplete work.
6. Commit and push the completed logical change according to Section 10.

Never claim successful execution without actually running the relevant command.

---

# 10. Git and GitHub Automation

## Remote Repository

The official GitHub repository is:

https://github.com/challabala/ParikshaHub.git

The Git remote name must be origin.

Initial setup:

First inspect existing Git configuration.

Run:

git status
git remote -v
git branch --show-current

If the origin remote does not exist, add it:

git remote add origin https://github.com/challabala/ParikshaHub.git

If origin already exists, do not add it again.

If it points to a different URL, report the mismatch and use:

git remote set-url origin https://github.com/challabala/ParikshaHub.git

Never overwrite unrelated remote configurations without checking them.

## Automatic Commit and Push Policy

IMPORTANT: Git synchronization is part of every completed development task.

After every completed logical change:

1. Run relevant tests.
2. Verify the tests actually pass.
3. Run TypeScript type checking.
4. Run the production build when applicable.
5. Inspect the Git diff.
6. Check for accidentally included secrets.
7. Stage only relevant project files.
8. Create a meaningful commit.
9. Push the commit to GitHub.

Example:

git add <relevant-files>
git commit -m "feat: implement payment idempotency"
git push origin HEAD

Use meaningful commit message prefixes:

- feat: New functionality.
- fix: Bug fixes.
- test: Automated tests.
- docs: Documentation.
- refactor: Code restructuring.
- chore: Configuration and tooling.
- infra: Docker and infrastructure.

Examples:

feat: implement candidate registration
feat: add deterministic centre allocation
feat: implement transactional outbox
feat: add admit card generation worker
fix: prevent duplicate payment callbacks
test: add scanning recovery scenarios
docs: document event contracts

## Push Frequency

Push after every completed and tested logical task or phase.

Do not push:
- Broken code.
- Incomplete intermediate changes.
- Changes with known failing critical tests.
- Unrelated temporary files.
- Secrets or local environment files.

Do not wait until the end of the entire project to push all changes.

## Git Safety Rules

- Never use git push --force.
- Never use git reset --hard without explicit approval.
- Never overwrite another contributor's work.
- Never amend or rewrite published commits without explicit approval.
- Never commit .env, credentials, tokens or private keys.
- Never commit node_modules, build artifacts or unnecessary generated files.
- Check .gitignore before committing.
- Never silently discard uncommitted user changes.
- If a push fails, report the exact error and investigate safely.
- If authentication is required, ask the project owner to configure GitHub authentication. Never request passwords or tokens in chat.

Before pushing, inspect the current branch and remote tracking configuration.

If working on a feature branch, push that branch instead of automatically pushing to main.

## Completion Report

After each logical task, provide:

TASK:
What was implemented.

FILES:
Files created or modified.

TESTS:
Actual commands executed and results.

GIT:
Commit hash and message.

PUSH:
Whether the push succeeded, and the branch used.

REMAINING:
Known issues or incomplete work.

If GitHub access is unavailable, do not claim that changes were pushed. Clearly report that the commit exists locally but the push failed.

---

# 11. Agent Collaboration Rules

Multiple AI agents may work on this repository.

Follow these rules:

1. Do not modify the same files concurrently.
2. Assign clear ownership of tasks.
3. Read the latest repository changes before starting.
4. Never assume another agent's implementation is complete.
5. Inspect existing interfaces before integrating.
6. Communicate API and event contract changes.
7. Do not overwrite another agent's commits.
8. Run tests after integration.
9. Resolve merge conflicts carefully.
10. Never push unreviewed changes to the main branch.

Suggested responsibilities:

Antigravity:
- Project coordination.
- Frontend development.
- Browser verification.
- Application integration.

Claude Code:
- Backend architecture.
- Database.
- APIs.
- Event-driven services.
- Background workers.

Codex:
- Independent code review.
- Automated testing.
- Failure scenario testing.
- Race condition analysis.
- Performance and correctness review.

These are task assignments, not restrictions on what an agent can do.

---

# 12. Final Engineering Principles

Always prioritize in this order:

1. Business correctness.
2. Data consistency.
3. Reliability under failures.
4. Security.
5. Automated testing.
6. Architecture quality.
7. Performance.
8. User interface quality.

Build a working, honest and demonstrable system.

Do not implement features merely to increase the feature count.

Do not hide limitations.

Do not fabricate test results, load-test numbers or deployment status.

Every important engineering decision must be explainable by the project owner.

**Final rule: Inspect first. Plan second. Implement third. Test fourth. Review fifth. Commit and push sixth.**
