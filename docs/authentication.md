# ParikshaHub Authentication

## Endpoints (`/api/v1/auth`)

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/register` | Public | Candidate registration (always assigns `CANDIDATE`) |
| POST | `/login` | Public (rate-limited) | Login, returns access token + sets HttpOnly refresh cookie |
| POST | `/refresh` | Cookie | Rotates refresh token, detects reuse, returns new access token |
| POST | `/logout` | Cookie | Idempotent logout, revokes current refresh token |
| POST | `/logout-all` | Bearer | Revokes all refresh tokens for current user |
| GET | `/me` | Bearer | Returns safe current user profile and roles |
| POST | `/change-password` | Bearer | Updates password hash and revokes all refresh sessions |

## Password & Token Strategy

- **Passwords**: Hashed with `bcryptjs` (`BCRYPT_ROUNDS`, default `10`). Never stored or returned in plaintext.
- **Access Tokens**: Short-lived JWTs (`JWT_ACCESS_EXPIRES_IN=15m`) signed with `JWT_ACCESS_SECRET`, including `sub`, `roles`, `jti`, `iss`, and `aud`. Held in memory on the frontend.
- **Refresh Tokens**: 48-byte cryptographically random opaque tokens, SHA-256 hashed in `RefreshToken.tokenHash`, delivered in an `HttpOnly`, `SameSite=lax` cookie scoped to `/api/v1/auth`.
- **Rotation & Reuse Detection**: Every `/refresh` revokes the old token and issues a new one in the same `familyId`. Reusing a revoked token revokes the entire token family.
- **Password Reset**: Documented as future work (not implemented in Phase 4).
