# ParikshaHub Event Catalogue

## Envelope (`packages/shared/src/events/event.envelope.ts`)
Every event includes `eventId`, `eventType`, `eventVersion` (`1`), `occurredAt`, `producer`, `correlationId`, `causationId`, `aggregateType`, `aggregateId`, and `payload`.

## Queues & Producers
- `application-events`: `application.created`, `application.submitted`, `application.status_changed`
- `allocation-events`: `allocation.requested`, `allocation.completed`, `allocation.failed`
- `exam-events`: `admit_card.generation_requested`, `admit_card.generated`, `attendance.recorded`, `scan_batch.created`, `scan_batch.processed`
- `evaluation-events`: `evaluation.requested`, `evaluation.completed`, `results.published`
- `notification-events`: `notification.requested`, `notification.sent`, `notification.failed`
- `dead-letter-events`: Exhausted jobs recorded in `DeadLetterEvent` for `ADMIN` inspection and replay.
