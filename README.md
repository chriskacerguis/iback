# iBack — IMAP Email Backup

A web-based Node.js application to back up IMAP email accounts to local storage or Amazon S3 with versioned snapshots, scheduled runs, and failure alerts.

## Features

- **Multiple IMAP accounts** — Add and manage any number of email accounts
- **Storage providers** — Back up to local filesystem or S3-compatible storage (AWS S3, MinIO, Backblaze B2)
- **Versioned backups** — Each run creates a uniquely versioned snapshot you can restore from
- **Scheduled backups** — Cron-based scheduling for automatic periodic backups
- **Retention policies** — Automatically clean up old backup versions
- **Failure alerts** — Email notifications via SMTP when backups fail
- **Manual backups** — Trigger one-off backups from the web UI
- **Connection testing** — Verify IMAP and storage connections from the dashboard

## Quick Start

```bash
npm install
npm run css:build
npm start
```

Open [http://localhost:3000](http://localhost:3000).

## Development

```bash
# Run with auto-reload
npm run dev

# Watch and rebuild CSS
npm run css:watch
```

## Configuration

Environment variables:

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | HTTP server port |
| `DB_PATH` | `./data/iback.db` | SQLite database path |
| `SESSION_SECRET` | `change-me-in-production` | Express session secret |

## Architecture

```
src/
├── index.js              # Express app entry point
├── config.js             # Configuration
├── db/
│   └── index.js          # SQLite schema & connection
├── models/
│   ├── account.js        # IMAP account CRUD
│   ├── alert.js          # Alert settings
│   ├── backupRun.js      # Backup run tracking
│   ├── schedule.js       # Backup schedules
│   └── storage.js        # Storage location CRUD
├── routes/
│   ├── accounts.js       # /accounts routes
│   ├── alerts.js         # /alerts routes
│   ├── backups.js        # /backups routes
│   ├── dashboard.js      # / dashboard
│   ├── schedules.js      # /schedules routes
│   └── storage.js        # /storage routes
├── services/
│   ├── alert.js          # Email alert sender
│   ├── backup.js         # IMAP backup engine
│   ├── scheduler.js      # Cron scheduler
│   └── storage/
│       ├── index.js      # Storage factory
│       ├── local.js      # Local filesystem provider
│       └── s3.js         # S3 provider
├── views/                # EJS templates with Tailwind
└── public/css/           # Tailwind CSS
```

## Backup Structure

Each backup version stores:

```
{username}/{version_id}/
├── _metadata/
│   ├── folders.json      # Mailbox structure
│   └── run.json          # Run statistics
├── INBOX/
│   ├── 1.eml             # Raw email (by UID)
│   ├── 1.meta.json       # Message metadata (flags, envelope)
│   ├── 2.eml
│   └── ...
├── Sent/
│   └── ...
└── ...
```

## License

MIT
