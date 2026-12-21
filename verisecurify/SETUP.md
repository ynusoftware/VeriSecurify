# VeriSecurify

VeriSecurify is an API-first account verification and website security project. It provides account verification, OAuth integration, request logging, a protected admin console, and an isolated demo lab.

## Current features

- Email registration and verification, plus Google/Discord OAuth
- REST endpoints returning JSON
- Structured security-event timeline (including synthetic demo events)
- Admin dashboard with user, verification, request, and security-event summaries
- Admin sessions issued as random opaque tokens, held in memory, and expiring after 30 minutes
- Demo lab for synthetic registration, verification, request-check, and rate-limit events
- Helmet security headers and bounded JSON request bodies
- Website reachability checks restricted to public HTTP/HTTPS destinations on standard ports

## Requirements

- Node.js 18 or newer
- Python 3 if retaining the existing IP log processor
- SMTP credentials for email delivery
- OAuth credentials if enabling Google or Discord login

## Quick start

```bash
cd verisecurify
npm install
```

Set a strong admin password (at least 16 characters) before starting.

PowerShell:
```powershell
$env:ADMIN_PASSWORD = "replace-with-a-long-random-secret"
npm start
```

Bash:
```bash
export ADMIN_PASSWORD="replace-with-a-long-random-secret"
npm start
```

Open:
- User portal: http://localhost:3000/
- Admin console: http://localhost:3000/admin
- Demo lab: http://localhost:3000/demo

The old default password `admin123` is no longer accepted. Admin sessions are stored in process memory; restarting the server invalidates them. Use HTTPS and an appropriate deployment proxy in production.

## Demo lab

The demo lab creates synthetic events only. Its events are stored in `data/security-events.json`, separately from registered users. It does not create real accounts or send traffic to external targets.

## Environment variables

```text
PORT=3000
NODE_ENV=production
ADMIN_PASSWORD=use-a-long-random-secret
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
```

## Important deployment notes

This repository is still under active development and is not yet certified as production-ready. Review OAuth callback configuration, email-token handling, forwarded-proxy trust, persistent storage, rate limiting, and operational monitoring before public deployment. The in-memory admin session store is intended as a simple single-process baseline, not a distributed session system.
