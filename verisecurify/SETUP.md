# VeriSecurify

A production-grade, bulletproof IP verification and logging system designed to run safely inside containerized environments. Features end-to-end verification workflows, OAuth integration, and real-time admin dashboard.

## Features

✅ **Multi-Step Verification Flow**
- User registration with email, name, and phone
- Email verification with token system
- Fallback token display for testing
- OAuth support (Google, Discord)

✅ **Security**
- No comments in code (clean, production-ready)
- Input sanitization (XSS, log injection prevention)
- Log Forging/Log Injection elimination
- Helmet security headers (XSS, Clickjacking, MIME-sniffing, HSTS)
- X-Forwarded-For header support for proxy environments
- Command injection prevention (execFile instead of shell)

✅ **IP Logging & Tracking**
- Logs user IP addresses with timestamps
- Separated security boundaries (config, middleware, services, routes, utils)
- Real-time log viewer in admin dashboard
- IP geolocation data display

✅ **Admin Dashboard**
- Real-time verification statistics
- User management interface
- IP log viewer
- Dashboard authentication (password protected)
- Auto-refresh every 5 seconds

✅ **API-First Architecture**
- RESTful endpoints for all operations
- JSON responses
- Comprehensive error handling
- Ready for integration with other platforms

## Project Structure

```
verisecurify/
├── config/serverConfig.js
├── middleware/
│   ├── proxyHandler.js
│   └── securityHeaders.js
├── services/
│   ├── loggerService.js
│   ├── userStore.js
│   └── emailService.js
├── routes/
│   ├── authRoute.js
│   ├── verifyRoute.js
│   └── adminRoute.js
├── utils/logProcessor.py
├── public/
│   ├── index.html
│   ├── admin.html
│   ├── style.css
│   ├── admin-style.css
│   ├── app.js
│   ├── admin.js
│   └── logo.svg
├── data/users.json
├── ip-log.txt
├── package.json
├── server.js
└── SETUP.md
```

## Quick Start

```bash
cd verisecurify
npm install
npm start
```

Access:
- **User Portal:** http://localhost:3000/
- **Admin Dashboard:** http://localhost:3000/admin (password: admin123)

## API Endpoints

**Register:** `POST /auth/register`
```json
{"email": "user@example.com", "name": "John Doe", "phone": "+1234567890"}
```

**Verify:** `GET /auth/verify/{token}`

**Users:** `GET /auth/users`

**Admin Stats:** `GET /admin/dashboard` (with Bearer auth)

## Environment Variables

```bash
PORT=3000
NODE_ENV=production
ADMIN_PASSWORD=your-password

# Optional SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-password
```

## Security Features

- Zero comments (production-grade)
- Input sanitization (prevents log injection)
- Helmet security headers
- X-Forwarded-For support
- Safe command execution (no shell injection)
- Universal error handling (no stack traces leaked)

## IP Logging

Logs are stored in `ip-log.txt`:
```
IP|Timestamp
178.130.188.196|2026-07-12T14:43:17.058Z
```

Access via admin dashboard for real-time viewing.

## Docker Deployment

```bash
docker build -t verisecurify .
docker run -d -p 3000:3000 -e ADMIN_PASSWORD=secure verisecurify
```

See SETUP.md for comprehensive deployment guide.
