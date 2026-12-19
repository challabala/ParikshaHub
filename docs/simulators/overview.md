# ParikshaHub Simulators & Failure Injection

## Simulators

- `payment-gateway`
- `sms-vendor`
- `whatsapp-vendor`
- `scanning-hub`
- `department-endpoint`

## Failure Injection Engine (`simulators/shared/failure-engine.ts`)

Supports `SERVICE_UNAVAILABLE`, `HTTP_500`, `TIMEOUT`, `DELAY`, `DUPLICATE_CALLBACK`, `RESPONSE_LOST`, and `RATE_LIMITED`.

## Admin APIs (`/api/v1/admin/simulators`)

- `GET /api/v1/admin/simulators`
- `GET /api/v1/admin/simulators/:name/health`
- `GET /api/v1/admin/simulators/:name/history`
- `POST /api/v1/admin/simulators/:name/failures`
- `DELETE /api/v1/admin/simulators/:name/failures/:id`
- `POST /api/v1/admin/simulators/reset`

All simulator endpoints require `ADMIN` role and are disabled when `NODE_ENV=production`.
