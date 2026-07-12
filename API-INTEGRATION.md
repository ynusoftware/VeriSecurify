# VeriSecurify API Integration Guide

Complete guide for integrating VeriSecurify verification into any website or application.

## Quick Start

### 1. Browser Integration (HTML/JavaScript)

```html
<script src="https://yourdomain.com/VeriSecurifyClient.js"></script>

<script>
  const verisecurify = new VeriSecurifyClient({
    baseUrl: 'https://yourdomain.com'
  });

  // Register user
  async function registerUser() {
    const result = await verisecurify.registerUser(
      'user@example.com',
      'John Doe',
      '+1234567890'
    );
    console.log('Verification token:', result.verificationToken);
  }

  // Verify email
  async function verifyUser(token) {
    const result = await verisecurify.verifyEmail(token);
    if (result.ok) {
      console.log('User verified!', result.email);
    }
  }
</script>
```

### 2. Node.js Integration

```bash
npm install verisecurify-client
```

```javascript
const VeriSecurifyClient = require('verisecurify-client');

const verisecurify = new VeriSecurifyClient({
  baseUrl: 'https://yourdomain.com'
});

async function registerUser() {
  const result = await verisecurify.registerUser(
    'user@example.com',
    'John Doe',
    '+1234567890'
  );
  console.log('User registered:', result.userId);
  console.log('Verification token:', result.verificationToken);
}
```

### 3. Direct REST API

```bash
# Register User
curl -X POST https://yourdomain.com/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "name": "John Doe",
    "phone": "+1234567890"
  }'

# Response
{
  "ok": true,
  "userId": "abc123",
  "verificationToken": "token_here",
  "verificationLink": "https://yourdomain.com/?token=token_here"
}
```

## API Reference

### Public Endpoints

#### Register User
```
POST /auth/register
Content-Type: application/json

Body:
{
  "email": "user@example.com",    // required
  "name": "John Doe",              // required
  "phone": "+1234567890"           // optional
}

Response:
{
  "ok": true,
  "userId": "abc123",
  "verificationToken": "token_xyz",
  "verificationLink": "https://yourdomain.com/?token=token_xyz",
  "message": "Registration successful",
  "emailStatus": "sent"
}
```

#### Verify Email
```
GET /auth/verify/{token}

Response:
{
  "ok": true,
  "userId": "abc123",
  "email": "user@example.com",
  "name": "John Doe",
  "verified": true,
  "message": "Email verification successful"
}
```

#### Get User Details
```
GET /auth/user/{userId}

Response:
{
  "ok": true,
  "user": {
    "id": "abc123",
    "email": "user@example.com",
    "name": "John Doe",
    "phone": "+1234567890",
    "verified": true,
    "createdAt": "2026-07-12T10:00:00Z",
    "source": "email"
  }
}
```

#### List Verified Users
```
GET /auth/users

Response:
{
  "ok": true,
  "verified": [
    {
      "id": "user1",
      "email": "verified@example.com",
      "name": "John Doe"
    },
    {
      "id": "user2",
      "email": "verified2@example.com",
      "name": "Jane Smith"
    }
  ]
}
```

#### Verify Website
```
GET /verify?url=https://example.com

Response:
{
  "ok": true,
  "clientIp": "203.0.113.42",
  "verified": true,
  "statusCode": 200,
  "message": "Website verification logged"
}
```

### Admin Endpoints (Authentication Required)

#### Admin Login
```
POST /admin/login
Content-Type: application/json

Body:
{
  "password": "admin-password"
}

Response:
{
  "ok": true,
  "message": "Logged in successfully"
}
```

#### Get Dashboard Statistics
```
GET /admin/dashboard
Authorization: Bearer admin-password

Response:
{
  "ok": true,
  "stats": {
    "totalUsers": 42,
    "verifiedUsers": 38,
    "totalLogins": 150,
    "uniqueIps": 25,
    "users": [...],
    "recentLogins": [...]
  }
}
```

#### Get All Users
```
GET /admin/users
Authorization: Bearer admin-password

Response:
{
  "ok": true,
  "users": [
    {
      "id": "abc123",
      "email": "user@example.com",
      "name": "John Doe",
      "phone": "+1234567890",
      "verified": true,
      "createdAt": "2026-07-12T10:00:00Z",
      "source": "email"
    }
  ]
}
```

#### Get IP Logs
```
GET /admin/logs
Authorization: Bearer admin-password

Response:
{
  "ok": true,
  "logs": [
    {
      "ip": "203.0.113.42",
      "timestamp": "2026-07-12T10:00:00Z"
    }
  ]
}
```

## Integration Examples

### Example 1: Simple Registration Form

```html
<form id="regForm">
  <input type="email" id="email" placeholder="Email" required>
  <input type="text" id="name" placeholder="Full Name" required>
  <input type="tel" id="phone" placeholder="Phone (optional)">
  <button type="submit">Register</button>
</form>

<div id="token" style="display:none;">
  <p>Check your email or use token:</p>
  <input type="text" id="tokenInput" readonly>
  <button onclick="verifyWithToken()">Verify Email</button>
</div>

<script src="VeriSecurifyClient.js"></script>
<script>
  const verisecurify = new VeriSecurifyClient({
    baseUrl: 'https://yourdomain.com'
  });

  document.getElementById('regForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const result = await verisecurify.registerUser(
      document.getElementById('email').value,
      document.getElementById('name').value,
      document.getElementById('phone').value
    );
    
    if (result.ok) {
      document.getElementById('token').style.display = 'block';
      document.getElementById('tokenInput').value = result.verificationToken;
      document.getElementById('regForm').style.display = 'none';
    }
  });

  async function verifyWithToken() {
    const token = document.getElementById('tokenInput').value;
    const result = await verisecurify.verifyEmail(token);
    if (result.ok) {
      alert('Email verified successfully!');
    }
  }
</script>
```

### Example 2: React Component

```jsx
import { useState } from 'react';

export function VerificationForm() {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({});
  const [token, setToken] = useState('');
  const verisecurify = new VeriSecurifyClient({
    baseUrl: process.env.REACT_APP_VERISECURIFY_URL
  });

  const handleRegister = async (e) => {
    e.preventDefault();
    const result = await verisecurify.registerUser(
      formData.email,
      formData.name,
      formData.phone
    );
    if (result.ok) {
      setToken(result.verificationToken);
      setStep(2);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const result = await verisecurify.verifyEmail(token);
    if (result.ok) {
      setStep(3);
    }
  };

  return (
    <div>
      {step === 1 && (
        <form onSubmit={handleRegister}>
          <input
            type="email"
            placeholder="Email"
            onChange={(e) => setFormData({...formData, email: e.target.value})}
          />
          <input
            type="text"
            placeholder="Name"
            onChange={(e) => setFormData({...formData, name: e.target.value})}
          />
          <button type="submit">Register</button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={handleVerify}>
          <input
            type="text"
            placeholder="Verification Token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <button type="submit">Verify</button>
        </form>
      )}

      {step === 3 && <p>✓ Verification complete!</p>}
    </div>
  );
}
```

### Example 3: Backend Integration (Node.js)

```javascript
const express = require('express');
const VeriSecurifyClient = require('verisecurify-client');

const app = express();
const verisecurify = new VeriSecurifyClient({
  baseUrl: process.env.VERISECURIFY_URL
});

app.post('/register', async (req, res) => {
  const { email, name, phone } = req.body;
  
  const result = await verisecurify.registerUser(email, name, phone);
  
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }

  res.json({
    message: 'User registered',
    userId: result.userId,
    verificationToken: result.verificationToken
  });
});

app.get('/verify/:token', async (req, res) => {
  const result = await verisecurify.verifyEmail(req.params.token);
  
  if (!result.ok) {
    return res.status(400).json({ error: 'Invalid token' });
  }

  res.json({ message: 'Email verified', user: result });
});

app.get('/users/verified', async (req, res) => {
  const result = await verisecurify.getVerifiedUsers();
  res.json(result);
});
```

## Error Handling

```javascript
async function handleErrors() {
  try {
    const result = await verisecurify.registerUser('email', 'name');
    if (!result.ok) {
      console.error('Error:', result.error);
      // Handle errors:
      // - "Email already registered"
      // - "Invalid email format"
      // - "Missing required field"
    }
  } catch (error) {
    console.error('Network error:', error.message);
  }
}
```

## Rate Limiting

Current limits:
- `/auth/register`: 5 requests per IP per minute
- `/auth/verify`: 10 requests per IP per minute
- `/admin/login`: 3 requests per IP per minute

## Authentication

### Admin Token Storage

```javascript
// Store token after login
localStorage.setItem('verisecurify_token', password);

// Use in subsequent requests
const token = localStorage.getItem('verisecurify_token');
const stats = await verisecurify.getDashboardStats(token);
```

## CORS Configuration

If integrating from different domain:

```javascript
// Your server needs to allow CORS
app.use(cors({
  origin: 'https://yourdomain.com',
  credentials: true
}));
```

## Webhooks (Optional)

For real-time notifications:

```javascript
// Configure webhook URL
POST /admin/webhooks/register
{
  "url": "https://yourapp.com/webhooks/verisecurify",
  "events": ["user.registered", "user.verified"]
}

// Receive events at your endpoint
POST https://yourapp.com/webhooks/verisecurify
{
  "event": "user.verified",
  "userId": "abc123",
  "email": "user@example.com",
  "timestamp": "2026-07-12T10:00:00Z"
}
```

## Environment Variables

For your integration:

```bash
VERISECURIFY_BASE_URL=https://yourdomain.com
VERISECURIFY_ADMIN_TOKEN=your-admin-password
VERISECURIFY_TIMEOUT=5000
```

## Support & Troubleshooting

**Q: CORS errors?**
- Ensure CORS headers are enabled on VeriSecurify server
- Check allowed origins in configuration

**Q: Token expired?**
- Tokens are valid for 24 hours
- Re-register to get new token

**Q: IP showing as ::1 or 127.0.0.1?**
- Check X-Forwarded-For header is set by reverse proxy
- Ensure proxy trust is configured

## Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Configure strong `ADMIN_PASSWORD`
- [ ] Enable HTTPS/SSL
- [ ] Set up SMTP for emails
- [ ] Configure allowed CORS origins
- [ ] Set up monitoring/alerts
- [ ] Configure rate limiting
- [ ] Set up database backups
- [ ] Document custom integrations
- [ ] Test admin dashboard access
