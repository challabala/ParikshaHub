# ParikshaHub Authorization & RBAC

## Roles

1. `CANDIDATE` — View own profile and own applications.
2. `ADMIN` — View users, assign permitted roles (excluding self-modification).
3. `EVALUATOR` — View assigned examinations.
4. `DEPARTMENT` — View authorized examination information.

## Protected Endpoints

| Endpoint | Required Role |
| --- | --- |
| `GET /api/v1/candidate/profile` | `CANDIDATE` |
| `GET /api/v1/candidate/applications` | `CANDIDATE` |
| `GET /api/v1/admin/users` | `ADMIN` |
| `POST /api/v1/admin/users/:id/roles` | `ADMIN` |
| `GET /api/v1/evaluator/exams` | `EVALUATOR` |
| `GET /api/v1/department/exams` | `DEPARTMENT` |

## Frontend Routes

- `/login`, `/register`, `/unauthorized`
- `/candidate/*` (`CANDIDATE`)
- `/admin/*` (`ADMIN`)
- `/evaluator/*` (`EVALUATOR`)
- `/department/*` (`DEPARTMENT`)
