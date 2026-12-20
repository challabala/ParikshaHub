# ParikshaHub Operations Guide

## Local Infrastructure
Start PostgreSQL, Redis, MinIO, API, and Frontend:
```bash
docker compose up --build -d
```

## Worker Scaling & Monitoring
- Start workers: `npm run dev:workers`
- Health endpoint: `GET /api/v1/health/workers`
- Admin queue diagnostics: `GET /api/v1/admin/queues`
- Dead-letter replay: `POST /api/v1/admin/events/dead-letter/:id/replay`

## Production Cost Estimates (Hypothetical)
- Managed PostgreSQL + Read Replicas, Redis Cluster, S3/CloudFront for 9 lakh admit cards, and autoscaled worker nodes are estimated at ~\$1,200–\$2,500/month during peak exam windows (not benchmarked in production).
