# OTIKON AWARD 2026 — API Reference (`/api/v1`)

All endpoints return JSON. Protected endpoints require a valid signed `otikon_session` HttpOnly cookie, and state-changing requests enforce CSRF origin validation.

## Authentication
- `POST /api/v1/auth/register` — Register user (`username`, `email`, `password`, `confirmPassword`, `termsAccepted`). Hashes password with Argon2id and creates email verification token.
- `POST /api/v1/auth/login` — Authenticate (`identifier`, `password`). Blocks unverified, suspended, or locked accounts.
- `POST /api/v1/auth/logout` — Revokes active DB session and clears cookie.
- `POST /api/v1/auth/verify-email` — Verifies token (`{ token }`) or resends email (`{ resend: true, email }`).
- `POST /api/v1/auth/forgot-password` — Issues 1-hour password reset token.
- `POST /api/v1/auth/reset-password` — Updates Argon2id hash and revokes all active sessions.
- `POST /api/v1/auth/change-password` — Authenticated password change.
- `GET /api/v1/auth/session` — Current session summary.
- `GET / PATCH / DELETE /api/v1/auth/profile` — Profile settings and permanent account deletion.

## Anime, Characters, Music, Studios & Voice Actors
- `GET /api/v1/anime?q=&season=&format=&eligibility=&year=&sort=&page=&limit=`
- `GET /api/v1/anime/:id` (accepts UUID or AniList ID)
- `GET /api/v1/anime/:id/characters`
- `GET /api/v1/anime/:id/staff`
- `GET /api/v1/anime/:id/episodes`
- `GET /api/v1/anime/:id/music`
- `GET /api/v1/anime/:id/relations`
- `GET /api/v1/characters?q=&category=&page=&limit=`
- `GET /api/v1/characters/:id`
- `GET /api/v1/characters/:id/voice-actors`
- `GET /api/v1/music?q=&trackType=&page=&limit=`
- `GET /api/v1/music/:id`
- `GET /api/v1/studios?q=&page=&limit=`
- `GET /api/v1/studios/:id`
- `GET /api/v1/voice-actors?q=&language=&page=&limit=`
- `GET /api/v1/voice-actors/:id`

## Awards & Results
- `GET /api/v1/awards/2026` — Edition metadata and voting window status (never exposes live vote totals).
- `GET /api/v1/awards/2026/categories` — Active award categories.
- `GET /api/v1/awards/2026/categories/:id` — Category details + approved nominees.
- `GET /api/v1/awards/2026/nominations` — Approved ballot nominations.
- `GET /api/v1/awards/2026/results` — Returns `RESULTS_NOT_PUBLISHED` before publication; returns verified snapshot winners and percentages after official publication.

## Community Suggestions & Public Voting
- `POST /api/v1/suggestions` — Verified users suggest a nominee (`categoryId`, `nomineeId`, `explanation`).
- `GET /api/v1/suggestions/mine` — Current user's suggestion statuses.
- `DELETE /api/v1/suggestions/:id` — Withdraw a pending suggestion.
- `GET /api/v1/votes/eligibility` — Checks auth, email verification, and IST deadline.
- `GET /api/v1/votes/my-votes` — Current user's active votes.
- `POST /api/v1/votes` — Cast or update vote (`categoryId`, `nominationId`) in DB transaction with `VoteAuditLog`.
- `PATCH /api/v1/votes/:id` — Change active vote before deadline.
- `DELETE /api/v1/votes/:id` — Remove vote before deadline.

## Privacy Analytics & Public Statistics
- `POST /api/v1/analytics/events` — Records privacy-hashed page/entity views (honors `DNT: 1`, stores zero raw IP addresses).
- `GET /api/v1/statistics` — Safe aggregate database and participation totals.

## Protected Administrator Endpoints (`ADMIN` / `SUPER_ADMIN` required)
- `GET /api/v1/admin/dashboard`
- `GET /api/v1/admin/analytics/{overview,visitors,registrations,votes,pages,export}`
- `GET / PATCH /api/v1/admin/users`
- `GET / PATCH /api/v1/admin/anime`
- `POST /api/v1/admin/eligibility`
- `GET / POST / PATCH /api/v1/admin/entities`
- `POST /api/v1/admin/import` & `GET /api/v1/admin/import/jobs`
- `GET /api/v1/admin/suggestions`, `POST /api/v1/admin/suggestions/:id/{approve,reject}`
- `GET / POST /api/v1/admin/nominations`, `DELETE /api/v1/admin/nominations/:id`
- `POST /api/v1/admin/voting/{open,close}` & `GET / POST /api/v1/admin/voting/config`
- `GET / POST /api/v1/admin/results/calculate` & `POST /api/v1/admin/results/publish`
- `GET /api/v1/admin/audit-logs`
- `POST /api/v1/admin/backup`
