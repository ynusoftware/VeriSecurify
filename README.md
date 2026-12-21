# VeriSecurify

VeriSecurify is an account-verification and website-security service with an admin security operations console.

## What it includes

- Email verification and Google/Discord OAuth
- Verification token hashing, expiry, and single-use enforcement
- Website reachability checks with private/reserved IP destination blocking
- Structured security event history
- Admin dashboard with account metrics, hourly activity, and service health
- Searchable audit-event explorer and CSV export
- Synthetic demo lab at `/demo`
- Abuse-risk scoring from privacy-preserving IP hashes and account activity signals
- Admin quarantine, restore, and permanent account removal controls

## Run locally

See [verisecurify/SETUP.md](verisecurify/SETUP.md) for setup, environment variables, API endpoints, and deployment limitations.

```bash
cd verisecurify
npm ci
npm test
```

Set `ADMIN_PASSWORD` to a random value of at least 16 characters before running `npm start`.

- User portal: `http://localhost:3000/`
- Admin console: `http://localhost:3000/admin`
- Demo lab: `http://localhost:3000/demo`

VeriSecurify is under active development. Its JSON file storage and in-memory sessions/rate limits are single-process foundations, not production-grade distributed infrastructure.
