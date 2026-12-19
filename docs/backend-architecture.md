# ParikshaHub Backend Architecture (Modular Monolith)

## Modules (`apps/api/src/modules/`)

1. **Application Service** (`application/`): Recruitments, candidate applications, draft updates, submission, status history.
2. **Allocation Service** (`allocation/`): Examination centres, deterministic capacity-aware seat/shift allocation, cancellation.
3. **Exam Service** (`exam/`): Examinations, admit card generation, attendance recording, scan batch registration.
4. **Evaluation Service** (`evaluation/`): Versioned answer keys, objections, deterministic scoring, result publication.
5. **Notification Service** (`notification/`): Simulated SMS & WhatsApp adapters, bounded retries (`MAX_RETRY_ATTEMPTS = 3`), idempotency keys.

## Cross-Cutting Layers

- **Errors**: `apps/api/src/errors/AppError.ts` + `apps/api/src/middleware/errorHandler.ts`
- **Validation**: `apps/api/src/middleware/validate.ts` (Zod)
- **Pagination**: `apps/api/src/utils/pagination.ts`
- **Auth & RBAC**: `apps/api/src/middleware/auth.ts`
