# OTIKON AWARD 2026 — Deployment Guide

## Prerequisites
- Node.js 20.9+
- PostgreSQL 15+
- Redis 7+ (optional, required only if running out-of-process BullMQ workers)
- S3-compatible bucket (optional, for remote backup storage)
- SMTP credentials (optional, for live verification/password-reset email delivery)

## Environment Checklist
Set all production secrets in your hosting environment (never commit `.env`):
- `DATABASE_URL` — Managed PostgreSQL TLS connection string
- `AUTH_SECRET` — Cryptographically random string (at least 32 characters)
- `SITE_URL` & `NEXTAUTH_URL` — Canonical HTTPS URL (e.g. `https://awards.example.com`)
- `ANALYTICS_SALT` — Random secret rotated/kept on server for privacy analytics hashing
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
- `MAL_CLIENT_ID` (optional, for official MAL v2 opening/ending theme synchronization)
- `SENTRY_DSN` (optional, for error monitoring)

## Build & Release Steps
```bash
npm ci
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
npm run build
npm run start
```

If running background import workers separately:
```bash
npm run worker
```
