# VeriSecurify

VeriSecurify is an API-first account verification and website security project with an authenticated security operations console.

## Features

- Email registration and verification, plus Google and Discord OAuth (only verified provider email addresses are accepted)
- Verification tokens are hashed at rest, single-use, and expire after 24 hours
- Verification email resend flow with generic responses to reduce account enumeration
- Registration and resend-request throttling
- Admin console with account summaries, hourly event telemetry, service health, and active session counts
- Searchable and filterable security event explorer with pagination
- CSV export of filtered audit events, with spreadsheet-formula injection protection
- Bounded admin session storage, 30-minute sliding expiry, login throttling, and audit events
- Structured event storage with an allowlist of event types and severities
- Website reachability checks restricted to public HTTP/HTTPS destinations, standard ports, and DNS results classified by ipaddr.js
- Security headers and bounded JSON request bodies
- Isolated demo lab that generates synthetic events only

## Requirements

- Node.js 18 or newer
- SMTP credentials for production email delivery
- OAuth credentials only if enabling Google or Discord login

## Quick start

```bash
cd verisecurify
npm ci
```

Set an admin password of at least 16 characters before starting.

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

## Admin API

All endpoints below except login require an active bearer session.

| Endpoint | Purpose |
| --- | --- |
| `POST /admin/login` | Create an admin session |
| `POST /admin/logout` | Revoke the current session |
| `GET /admin/dashboard` | Account totals, 24-hour telemetry, severity totals, and hourly buckets |
| `GET /admin/events` | Paginated events; supports `page`, `limit`, `severity`, `type`, and `search` |
| `GET /admin/events/export` | Export the currently filtered event set as CSV |
| `GET /admin/users` | Paginated account directory; supports `page`, `limit`, `status`, `risk`, and `search` |
| `POST /admin/users/:id/mark-malicious` | Quarantine an account and revoke verification access |
| `POST /admin/users/:id/clear-malicious` | Clear a malicious flag after review |
| `DELETE /admin/users/:id` | Permanently remove an account and its stored profile |
| `GET /admin/health` | Runtime and event-storage health |

Admin responses are marked `Cache-Control: no-store`. The dashboard automatically refreshes every 15 seconds. CSV export includes up to the latest 5,000 stored events and neutralizes spreadsheet formula prefixes. Account risk scores are heuristic indicators; shared networks can produce false positives, so the checker never automatically deletes or permanently marks accounts. Admin quarantine disables the account; permanent deletion is a separate explicit action.

## Authentication API

- `POST /auth/register` creates an email account and sends a verification email.
- `POST /auth/resend-verification` rotates and resends a pending verification token. The response is intentionally generic whether or not an account exists.
- `GET /auth/verify/:token` consumes a valid token once.

In development, the registration response may include a development token and an Ethereal preview URL. In production, verification tokens are not returned by the API. Production email delivery requires SMTP configuration; the Ethereal test transport is development-only.

## Environment variables

```text
PORT=3000
NODE_ENV=production
ADMIN_PASSWORD=use-a-long-random-secret
APP_URL=https://your-domain.example
TRUST_PROXY_HOPS=0
ABUSE_IP_HASH_SECRET=use-a-separate-long-random-secret
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
MAIL_FROM=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
DISCORD_CALLBACK_URL=
```

Only set `TRUST_PROXY_HOPS` behind a known reverse proxy, using the exact number of trusted proxy hops. It defaults to `0`. Use HTTPS in production. Set `ABUSE_IP_HASH_SECRET` to a separate random secret to protect the keyed IP hashes used for abuse correlation; changing it resets the ability to correlate older signals.

## Tests

```bash
npm test
```

The suite covers public-address classification, blocked local website targets, admin authentication, dashboard APIs, health reporting, event filtering, CSV export, and session revocation.

## Storage and deployment notes

The abuse checker uses privacy-preserving keyed IP hashes rather than storing raw IP addresses in its signal history. Its JSON signal store and the current JSON account stores are intended for a small single-process deployment. They are not a substitute for a transactional database or shared storage in a multi-instance deployment. Admin sessions and rate-limit counters are in memory and reset on restart. Before exposing this publicly, use a database with concurrency controls, a shared session/rate-limit store, backups, monitoring, and an independently reviewed deployment configuration. This project is not a security certification.
