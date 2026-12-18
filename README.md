# OTIKON AWARD 2026

A full-stack anime database, community nomination platform, and 100% public voting awards application built with Next.js 15, TypeScript, Tailwind CSS, PostgreSQL, Prisma ORM, Argon2id authentication, and AniList GraphQL integration.

## Key Governance & Rules
- **Eligibility Window:** January 1, 2026 – December 31, 2026
- **Voting Deadline:** January 25, 2027, 11:59 PM IST (`Asia/Kolkata`)
- **Winner Selection:** 100% public voting (zero jury votes, zero administrator winner overrides)
- **Nomination Selection:** Community suggestions + administrator review and approval
- **Result Visibility:** Hidden (`RESULTS_NOT_PUBLISHED`) until voting closes and official publication is authorized

## Technology Stack
- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend:** Next.js Route Handlers (`/api/v1/...`), Node.js BullMQ Background Worker
- **Database:** PostgreSQL 15+ with Prisma ORM (`prisma/schema.prisma`)
- **Authentication:** Auth.js + DB-backed HttpOnly signed sessions, Argon2id (`argon2`), email verification, password recovery
- **Queue / Storage / Monitoring:** Redis + BullMQ (with inline fallback), S3-compatible object storage (with local disk fallback), Sentry + structured JSON logs

## Exact Local Setup Commands

1. **Install dependencies:**
   ```bash
   npm install
   # On Windows PowerShell:
   npm.cmd install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set `DATABASE_URL` and a strong `AUTH_SECRET` (32+ chars):
   ```bash
   cp .env.example .env
   ```

3. **Generate Prisma Client & run database migrations:**
   ```bash
   npm run db:generate
   npm run db:migrate
   ```

4. **Seed 2026 Edition, 56 Award Categories, Admin Account & Import Real 2026 Anime from AniList:**
   ```bash
   npm run db:seed
   ```
   > Default seeded `SUPER_ADMIN` login (change immediately in production):
   > - Username: `otikon_admin` (or `admin@otikonaward.local`)
   > - Password: `OtikonAdmin2026!` (override via `ADMIN_SEED_PASSWORD` env var before seeding)

5. **Run the web server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

6. **Optional — Run BullMQ Background Worker (when `REDIS_URL` is configured):**
   ```bash
   npm run worker
   ```

7. **Run Automated Tests:**
   ```bash
   npm test
   ```

8. **Production Build:**
   ```bash
   npm run build
   npm run start
   ```

## Additional Documentation
- [API Reference](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Database Backup & Recovery](docs/BACKUP_AND_RECOVERY.md)
- [Administrator User Guide](docs/ADMIN_GUIDE.md)
