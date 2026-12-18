# Database Backup & Recovery Guide

## 1. Automated Application Snapshot Backup
Authenticated administrators can trigger a JSON snapshot backup from **Admin → Audit Logs & Backup** (`POST /api/v1/admin/backup`).
- When `S3_BUCKET` and S3 credentials are configured, backups upload directly to S3 (`backups/otikon-backup-<timestamp>.json`).
- Otherwise, backups save to `storage/backups/`.

## 2. Full PostgreSQL Dump (`pg_dump`)
Run scheduled daily backups of PostgreSQL:
```bash
pg_dump "$DATABASE_URL" --format=custom --no-owner --file="otikon-2026-$(date +%F).dump"
```

## 3. Restore from `pg_dump`
```bash
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" otikon-2026-YYYY-MM-DD.dump
```

## 4. Verification
After restoring, run:
```bash
npm run db:generate
npm test
```
