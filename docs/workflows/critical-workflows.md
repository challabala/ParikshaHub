# ParikshaHub Critical Workflows (Phase 7)

1. **Payment Gateway Simulator** (`/api/v1/payments/*`): Idempotent payment initiation, simulated completion/failure, duplicate webhook detection via `PaymentEvent.gatewayEventId`, and transactional outbox emission.
2. **Admit Card Regeneration & QR Verification**: `POST /api/v1/admin/admit-cards/:id/regenerate` marks previous card `SUPERSEDED` (`isActive: false`), increments version, and logs to `AuditLog`. `POST /api/v1/exam-verification/verify` validates `qrHash`, active status, and allocation.
3. **Resumable Uploads & Duplicate Scan-Batch Prevention** (`/api/v1/admin/scan-uploads/*`): Chunked upload sessions (`ResumableUpload`, `UploadChunk`), SHA-256 checksum validation, and idempotent `ScanBatch` creation.
4. **Answer-Key Immutability & Re-scoring**: Published answer keys (`isFinal: true`) cannot be edited in place; `POST /api/v1/admin/exams/:examId/re-score` triggers versioned re-scoring preserving prior evaluation history.
