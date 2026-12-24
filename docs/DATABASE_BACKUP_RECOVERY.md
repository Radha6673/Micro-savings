# MicroSave Database Backup & Recovery Guide

This runbook documents how MicroSave backs up MongoDB data, verifies snapshot integrity, automates daily backups, and executes safe disaster recovery.

---

## 1. Built-in Lossless Backup & Restore CLI (Works Everywhere)

MicroSave includes Node.js CLI scripts (`server/src/services/backupService.js`) using **MongoDB Extended JSON (`EJSON`) + gzip** so `ObjectId`, `Date`, `Decimal128`, and nested fields are preserved without requiring OS-level `mongodump` binaries.

### Create a Backup

```powershell
cd server
npm run db:backup
```

Optional flags & environment variables:
- `--out <dir>` or `BACKUP_DIR`: custom target directory (defaults to `server/backups/`)
- `--keep <count>` or `BACKUP_RETENTION_COUNT`: number of latest snapshots to retain (default: `14`)

Example with custom output and 30-day retention:

```powershell
node src/scripts/backupDb.js --out D:\MicroSaveBackups --keep 30
```

Each backup creates a timestamped folder containing:
- `backup.ejson.gz`: gzip-compressed EJSON dump of all collections
- `manifest.json`: collection counts, byte size, timestamp, and **SHA-256 checksum**

> **Security rule:** `backups/` and `server/backups/` are ignored in `.gitignore`. Never commit database dumps (they contain user PII). Store off-site copies in encrypted storage (S3 with SSE-KMS, GCS, or Cloudflare R2).

---

### Verify & Restore a Backup

#### Step 1: Verify Snapshot Integrity (Read-Only)
Validates `manifest.json`, SHA-256 checksum, and EJSON structure without connecting to or altering MongoDB:

```powershell
cd server
npm run db:restore -- --from .\backups\2026-12-24T09-30-00-000Z --verify-only
```

#### Step 2: Non-Destructive Restore (Upsert Missing / Changed Docs)
Restores documents by `_id` (`replaceOne(..., { upsert: true })`) without deleting newer documents:

```powershell
npm run db:restore -- --from .\backups\2026-12-24T09-30-00-000Z
```

#### Step 3: Full Clean Point-in-Time Restore (Wipes Target Collections First)
Requires **both** `--drop` and `--confirm` (or `CONFIRM_RESTORE=true`) to prevent accidental data loss:

```powershell
npm run db:restore -- --from .\backups\2026-12-24T09-30-00-000Z --drop --confirm
```

---

## 2. Automated Daily Schedule Options

### Option A: Render Cron Job (Recommended with Render Backend)
Create a Render Cron Job pointing to the `server` directory:
- **Schedule:** `30 20 * * *` (20:30 UTC = 02:00 AM IST daily)
- **Command:** `npm run db:backup`
- **Env Vars:** `MONGODB_URI`, `BACKUP_DIR=/var/data/backups` (attach a Render Persistent Disk or upload the generated `.ejson.gz` + `manifest.json` to encrypted S3/R2).

### Option B: Windows Task Scheduler (Local / Staging Server)
Run daily at 2:00 AM:
- **Program:** `cmd.exe`
- **Arguments:** `/c cd /d r:\Micro-savings\server && npm run db:backup`

---

## 3. MongoDB Atlas Cloud Snapshots & `mongodump`

If your database grows above 500 MB or runs on MongoDB Atlas Dedicated (`M10+`):
1. Enable **Cloud Backup (Continuous / Daily Snapshots)** in MongoDB Atlas with **Point-in-Time Recovery (PITR)** enabled.
2. Or use official MongoDB Database Tools directly:

```bash
# Backup
mongodump --uri="$MONGODB_URI" --archive="./backups/microsave-$(date +%F).archive.gz" --gzip

# Restore (destructive)
mongorestore --uri="$MONGODB_URI" --archive="./backups/microsave-YYYY-MM-DD.archive.gz" --gzip --drop
```

---

## 4. Recovery Drill Checklist (Run Quarterly)

1. Pick the latest snapshot and run `--verify-only` to confirm SHA-256 passes.
2. Restore into a **staging** `MONGODB_URI` (never test against production first).
3. Verify record counts match `manifest.json` and spot-check `User`, `Goal`, `Transaction`, and `SiteConfig`.
4. Confirm recovery time meets target **RTO < 30 minutes** and daily snapshot schedule meets **RPO <= 24 hours**.
