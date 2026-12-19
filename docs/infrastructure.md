# ParikshaHub Infrastructure Documentation

## 1. Infrastructure Architecture

ParikshaHub uses Docker Compose to orchestrate a local development environment with isolated internal networking, persistent named volumes, and health-checked service dependencies.

```
[Browser] ---> [frontend :5173]
[Browser] ---> [api :4000] ---> [postgres :5432]
                            ---> [redis :6379]
                            ---> [minio :9000]
[minio-init] ---> [minio :9000] (one-time bucket initialization)
```

## 2. Docker Compose Services

| Service | Image | Purpose |
| --- | --- | --- |
| `postgres` | `postgres:16-alpine` | Primary relational database (`parikshahub`) |
| `redis` | `redis:7-alpine` | Queue/cache backend with AOF persistence |
| `minio` | `minio/minio:RELEASE.2024-12-18T13-15-44Z` | S3-compatible object storage |
| `minio-init` | `minio/mc:RELEASE.2024-11-21T17-21-54Z` | Idempotent bucket initialization (`parikshahub`) |
| `api` | `apps/api/Dockerfile` (`development`) | Express TypeScript API server |
| `frontend` | `apps/frontend/Dockerfile` (`development`) | React + Vite dev server with HMR |

## 3. Network Configuration

All services join the dedicated bridge network `parikshahub-network`. Containers communicate using Docker service DNS names (`postgres`, `redis`, `minio`, `api`, `frontend`) rather than `localhost` or container IP addresses.

## 4. Port Mappings

| Service | Container Port | Host Port | Purpose |
| --- | --- | --- | --- |
| `frontend` | `5173` | `5173` | Vite development server |
| `api` | `4000` | `4000` | Express API server |
| `postgres` | `5432` | `5432` | PostgreSQL (local dev access) |
| `minio` | `9000` | `9000` | MinIO S3 API |
| `minio` | `9001` | `9001` | MinIO Web Console |

Redis (`6379`) is kept internal to `parikshahub-network` and is not exposed to the host.

## 5. Environment Variables

See `.env.example` for all supported variables. Key differences between host and container access:

- **Container-to-container**: `DATABASE_URL` uses `postgres:5432`, `REDIS_URL` uses `redis:6379`, and `MINIO_ENDPOINT` uses `minio`.
- **Host-to-container (browser)**: `VITE_API_URL` uses `http://localhost:4000`.

## 6. Named Volumes

- `parikshahub_postgres_data`: PostgreSQL data directory (`/var/lib/postgresql/data`)
- `parikshahub_redis_data`: Redis AOF persistence directory (`/data`)
- `parikshahub_minio_data`: MinIO object storage directory (`/data`)

## 7. Health Checks

- **postgres**: `pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}`
- **redis**: `redis-cli ping`
- **minio**: `curl -f http://localhost:9000/minio/health/live`
- **api**: `GET http://localhost:4000/api/health`
- **frontend**: `GET http://localhost:5173`

`api` waits for `postgres`, `redis`, `minio` (`service_healthy`) and `minio-init` (`service_completed_successfully`). `frontend` waits for `api` (`service_healthy`).

## 8. Startup Instructions

Start all services (build + detached):
```bash
docker compose up --build -d
```

Start without rebuilding:
```bash
docker compose up -d
```

Rebuild a single service:
```bash
docker compose up --build -d api
```

View logs and status:
```bash
docker compose logs -f
docker compose ps
```

## 9. Shutdown Instructions

Stop containers while preserving all persistent volumes:
```bash
docker compose down
```

## 10. Data Persistence

Named volumes persist across `docker compose down`, `docker compose restart`, and container recreation.

## 11. Troubleshooting

- **Docker daemon not running**: Start Docker Desktop before running `docker compose` commands.
- **Port conflicts**: Override `API_PORT`, `FRONTEND_PORT`, `POSTGRES_PORT`, `MINIO_PORT`, or `MINIO_CONSOLE_PORT` in `.env`.
- **Verify infrastructure**: Run `sh scripts/verify-infrastructure`.

## 12. Destructive Commands

> **Warning**: The following command permanently deletes all database, Redis, and MinIO data:
```bash
docker compose down -v
```

## 13. Local Development vs Production Differences

- Local development uses `target: development` in `apps/api/Dockerfile` and `apps/frontend/Dockerfile` with bind-mounted source directories for hot reload.
- Production targets (`target: production`) omit devDependencies, compile TypeScript to `dist/`, and serve the frontend via `nginx:1.27.3-alpine`.
