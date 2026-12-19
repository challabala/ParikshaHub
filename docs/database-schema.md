# ParikshaHub Database Schema

## Key Entities & Relationships

- **Identity**: `User` 1:1 `CandidateProfile`, `User` M:N `Role` via `UserRole`.
- **Recruitment & Application**: `Recruitment` 1:N `Exam`, `CandidateProfile` 1:N `Application`, `Exam` 1:N `Application`, `Application` 1:N `ApplicationDocument` & `ApplicationStatusHistory`.
- **Payment**: `Application` 1:N `Payment`, `Payment` 1:N `PaymentEvent`.
- **Allocation**: `State` 1:N `District` 1:N `ExaminationCentre` 1:N `ExaminationRoom` 1:N `Seat`. `CandidateAllocation` links `CandidateProfile`, `Exam`, `ExamShift`, `ExaminationCentre`, `ExaminationRoom`, and `Seat`.
- **Exam & Scanning**: `Application` 1:N `AdmitCard`, `CandidateAllocation` 1:1 `Attendance` 1:1 `AnswerSheet`, `ScanBatch` 1:N `ScanRecord`.
- **Evaluation & Results**: `Exam` 1:N `AnswerKey` 1:N `AnswerKeyQuestion` & `AnswerKeyObjection`. `AnswerSheet` 1:N `Evaluation` 1:1 `CandidateResult`. `Exam` 1:N `ResultPublication`.
- **Notifications & Audit**: `Notification` 1:N `NotificationAttempt`, `AuditLog`.

## Key Constraints & Deletion Policy

- **Non-destructive**: All business-critical foreign keys use `onDelete: Restrict` to prevent accidental cascading deletion of examination, payment, allocation, evaluation, or audit records.
- **Idempotency**: Unique constraints on `Payment.idempotencyKey`, `PaymentEvent.gatewayEventId`, `ScanRecord.idempotencyKey`, and `Notification.idempotencyKey`.
- **Business Invariants**:
  - `Application`: `@@unique([candidateId, examId])`
  - `CandidateAllocation`: `@@unique([candidateId, examId])` and `@@unique([shiftId, seatId])`
  - `AdmitCard`: `@@unique([applicationId, version])`
  - `Evaluation`: `@@unique([answerSheetId, evaluationVersion])`

## Indexing Strategy

- `User(email)`, `User(phone)`, `CandidateProfile(registrationNumber)` — fast login and candidate lookup.
- `Application(candidateId, examId)`, `Application(status)` — duplicate check and status filtering.
- `Payment(applicationId, status)`, `Payment(gatewayTransactionId)` — payment reconciliation.
- `CandidateAllocation(candidateId, examId)`, `CandidateAllocation(shiftId)`, `CandidateAllocation(centreId)` — allocation and shift roster queries.
- `AdmitCard(admitCardNumber)`, `AnswerSheet(sheetNumber)`, `ScanBatch(status)` — exam-day verification and scanning queues.
- `Evaluation(answerSheetId)`, `CandidateResult(candidateId, examId)` — scoring and result lookup.
- `Notification(status, createdAt)`, `AuditLog(entityType, entityId, createdAt)` — retry workers and audit trails.
