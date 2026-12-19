# ParikshaHub API Reference (v1)

All endpoints are prefixed with `/api/v1` and require `Authorization: Bearer <accessToken>` unless noted.

## Application Service
- `GET /recruitments` — List recruitments (paginated)
- `GET /recruitments/:id` — Recruitment details
- `POST /applications` (`CANDIDATE`) — Create draft application
- `GET /applications/my` (`CANDIDATE`) — List own applications
- `GET /applications/:id` (Owner or `ADMIN`) — Application details
- `PATCH /applications/:id` (Owner) — Update draft application
- `POST /applications/:id/submit` (Owner) — Submit application
- `GET /admin/applications` (`ADMIN`) — List all applications
- `PATCH /admin/applications/:id/status` (`ADMIN`) — Update application status

## Allocation Service
- `GET /centres` — List active centres
- `GET /centres/:id` — Centre details
- `GET /exams/:examId/available-centres` (`ADMIN`) — Available centres
- `POST /admin/exams/:examId/allocate` (`ADMIN`) — Run deterministic allocation
- `GET /allocations/my` (`CANDIDATE`) — Own allocations
- `GET /allocations/:id` (Owner or `ADMIN`) — Allocation details
- `GET /admin/allocations` (`ADMIN`) — List allocations
- `POST /admin/allocations/:id/cancel` (`ADMIN`) — Cancel allocation

## Exam Service
- `GET /exams` — List exams
- `GET /exams/:id` — Exam details
- `GET /exams/:id/my-details` (`CANDIDATE`) — Own exam allocation details
- `GET /admit-cards/my` (`CANDIDATE`) — Own admit cards
- `GET /admit-cards/:id` (Owner or `ADMIN`) — Admit card details
- `POST /admin/exams/:examId/admit-cards/generate` (`ADMIN`) — Generate admit cards
- `POST /admin/attendance` (`ADMIN`) — Record attendance
- `GET /admin/attendance` (`ADMIN`) — List attendance
- `POST /admin/scan-batches` (`ADMIN`) — Register scan batch
- `GET /admin/scan-batches/:id` (`ADMIN`) — Scan batch status

## Evaluation Service
- `POST /admin/exams/:examId/answer-keys` (`ADMIN`) — Create answer key version
- `GET /exams/:examId/answer-keys` — Retrieve answer keys
- `POST /answer-keys/:id/objections` (`CANDIDATE`) — Submit objection
- `GET /admin/answer-key-objections` (`ADMIN`) — List objections
- `PATCH /admin/answer-key-objections/:id` (`ADMIN`) — Review objection
- `POST /admin/evaluations/run` (`EVALUATOR`) — Run deterministic evaluation
- `GET /evaluator/evaluations` (`EVALUATOR`) — List evaluations
- `GET /results/my` (`CANDIDATE`) — Own published results
- `GET /admin/results` (`ADMIN`) — List all results
- `POST /admin/exams/:examId/results/publish` (`ADMIN`) — Publish results

## Notification Service
- `GET /notifications/my` (`CANDIDATE`) — Own notification history
- `GET /admin/notifications` (`ADMIN`) — List notifications
- `POST /admin/notifications` (`ADMIN`) — Create & send (simulated)
- `POST /admin/notifications/:id/retry` (`ADMIN`) — Retry failed notification
- `GET /admin/notifications/:id` (`ADMIN`) — Notification details
