# YSecure Integration Examples

Copy-paste ready code snippets for common frameworks and languages.

---

## JavaScript/HTML

### Minimal Example
```html
<!DOCTYPE html>
<html>
<head>
  <script src="https://yourdomain.com/YSecureClient.js"></script>
</head>
<body>
  <form id="reg">
    <input type="email" id="email" required>
    <input type="text" id="name" required>
    <button type="submit">Register</button>
  </form>

  <script>
    const ysecure = new YSecureClient({ baseUrl: 'https://yourdomain.com' });
    
    document.getElementById('reg').onsubmit = async (e) => {
      e.preventDefault();
      const r = await ysecure.registerUser(
        document.getElementById('email').value,
        document.getElementById('name').value
      );
      if (r.ok) alert('Token: ' + r.verificationToken);
    };
  </script>
</body>
</html>
```

---

## React

```jsx
import { useState } from 'react';

export function VerifyForm() {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [token, setToken] = useState('');
  const [status, setStatus] = useState('form');

  const ysecure = new YSecureClient({
    baseUrl: process.env.REACT_APP_YSECURE_URL || 'http://localhost:3000'
  });

  const register = async (e) => {
    e.preventDefault();
    const r = await ysecure.registerUser(email, name);
    if (r.ok) {
      setToken(r.verificationToken);
      setStatus('verify');
    } else {
      alert('Error: ' + r.error);
    }
  };

  const verify = async () => {
    const r = await ysecure.verifyEmail(token);
    if (r.ok) {
      setStatus('success');
    } else {
      alert('Invalid token');
    }
  };

  return (
    <div>
      {status === 'form' && (
        <form onSubmit={register}>
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" required />
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" required />
          <button type="submit">Register</button>
        </form>
      )}
      
      {status === 'verify' && (
        <div>
          <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Verification token" />
          <button onClick={verify}>Verify</button>
        </div>
      )}
      
      {status === 'success' && <p>✓ Verified!</p>}
    </div>
  );
}
```

---

## Vue 3

```vue
<template>
  <div>
    <form v-if="step === 1" @submit.prevent="register">
      <input v-model="email" type="email" placeholder="Email" required />
      <input v-model="name" placeholder="Name" required />
      <button type="submit">Register</button>
    </form>

    <div v-if="step === 2">
      <input v-model="token" placeholder="Verification token" />
      <button @click="verify">Verify Email</button>
    </div>

    <p v-if="step === 3">✓ Verification complete!</p>
  </div>
</template>

<script setup>
import { ref } from 'vue';

const email = ref('');
const name = ref('');
const token = ref('');
const step = ref(1);

const ysecure = new YSecureClient({
  baseUrl: import.meta.env.VITE_YSECURE_URL || 'http://localhost:3000'
});

async function register() {
  const r = await ysecure.registerUser(email.value, name.value);
  if (r.ok) {
    token.value = r.verificationToken;
    step.value = 2;
  }
}

async function verify() {
  const r = await ysecure.verifyEmail(token.value);
  if (r.ok) {
    step.value = 3;
  }
}
</script>
```

---

## Node.js / Express

```javascript
const express = require('express');
const YSecureClient = require('ysecure-client');

const app = express();
const ysecure = new YSecureClient({
  baseUrl: process.env.YSECURE_BASE_URL || 'http://localhost:3000'
});

app.use(express.json());

// Register route
app.post('/api/register', async (req, res) => {
  const { email, name, phone } = req.body;
  
  try {
    const result = await ysecure.registerUser(email, name, phone);
    res.json(result);
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// Verify route
app.get('/api/verify/:token', async (req, res) => {
  try {
    const result = await ysecure.verifyEmail(req.params.token);
    if (result.ok) {
      // Store user in your database
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// Get verified users
app.get('/api/users/verified', async (req, res) => {
  const result = await ysecure.getVerifiedUsers();
  res.json(result);
});

app.listen(3001);
```

---

## Python

```python
import requests
import json

class YSecure:
    def __init__(self, base_url='http://localhost:3000', timeout=5):
        self.base_url = base_url
        self.timeout = timeout

    def register(self, email, name, phone=''):
        url = f'{self.base_url}/auth/register'
        data = {'email': email, 'name': name, 'phone': phone}
        return requests.post(url, json=data, timeout=self.timeout).json()

    def verify(self, token):
        url = f'{self.base_url}/auth/verify/{token}'
        return requests.get(url, timeout=self.timeout).json()

    def get_verified_users(self):
        url = f'{self.base_url}/auth/users'
        return requests.get(url, timeout=self.timeout).json()

    def verify_website(self, target_url):
        url = f'{self.base_url}/verify?url={target_url}'
        return requests.get(url, timeout=self.timeout).json()

# Usage
vs = YSecure()
result = ysecure.register('user@example.com', 'John Doe', '+1234567890')
print(result['verificationToken'])

verify_result = ysecure.verify(result['verificationToken'])
print(verify_result)
```

---

## Django

```python
# views.py
from django.shortcuts import render
from django.http import JsonResponse
import requests
import os

YSECURE_BASE_URL = os.getenv('YSECURE_BASE_URL', 'http://localhost:3000')

def register_user(request):
    if request.method == 'POST':
        data = request.POST
        response = requests.post(
            f'{YSECURE_BASE_URL}/auth/register',
            json={
                'email': data.get('email'),
                'name': data.get('name'),
                'phone': data.get('phone', '')
            }
        )
        return JsonResponse(response.json())

def verify_email(request, token):
    response = requests.get(f'{YSECURE_BASE_URL}/auth/verify/{token}')
    if response.json().get('ok'):
        # Save verified user to your database
        pass
    return JsonResponse(response.json())

# urls.py
from django.urls import path
from . import views

urlpatterns = [
    path('api/register/', views.register_user, name='register'),
    path('api/verify/<str:token>/', views.verify_email, name='verify'),
]
```

---

## PHP

```php
<?php
class YSecure {
    private $baseUrl;
    
    public function __construct($baseUrl = 'http://localhost:3000') {
        $this->baseUrl = $baseUrl;
    }
    
    public function register($email, $name, $phone = '') {
        $url = $this->baseUrl . '/auth/register';
        $data = [
            'email' => $email,
            'name' => $name,
            'phone' => $phone
        ];
        return $this->request('POST', $url, $data);
    }
    
    public function verify($token) {
        $url = $this->baseUrl . '/auth/verify/' . $token;
        return $this->request('GET', $url);
    }
    
    public function getVerifiedUsers() {
        $url = $this->baseUrl . '/auth/users';
        return $this->request('GET', $url);
    }
    
    private function request($method, $url, $data = null) {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
        
        if ($method === 'POST' && $data) {
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($data));
        }
        
        $response = curl_exec($ch);
        curl_close($ch);
        
        return json_decode($response, true);
    }
}

// Usage
$vs = new YSecure();
$result = $vs->register('user@example.com', 'John Doe');
echo $result['verificationToken'];
?>
```

---

## C# / .NET

```csharp
using System;
using System.Net.Http;
using Newtonsoft.Json;

public class YSecureClient
{
    private readonly HttpClient _httpClient;
    private readonly string _baseUrl;

    public YSecureClient(string baseUrl = "http://localhost:3000")
    {
        _baseUrl = baseUrl;
        _httpClient = new HttpClient();
    }

    public async Task<dynamic> Register(string email, string name, string phone = "")
    {
        var url = $"{_baseUrl}/auth/register";
        var data = new { email, name, phone };
        var content = new StringContent(JsonConvert.SerializeObject(data), 
            System.Text.Encoding.UTF8, "application/json");
        
        var response = await _httpClient.PostAsync(url, content);
        var json = await response.Content.ReadAsStringAsync();
        return JsonConvert.DeserializeObject(json);
    }

    public async Task<dynamic> Verify(string token)
    {
        var url = $"{_baseUrl}/auth/verify/{token}";
        var response = await _httpClient.GetAsync(url);
        var json = await response.Content.ReadAsStringAsync();
        return JsonConvert.DeserializeObject(json);
    }
}

// Usage
var vs = new YSecureClient();
var result = await ysecure.Register("user@example.com", "John Doe");
Console.WriteLine(result.verificationToken);
```

---

## Go

```go
package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
)

type YSecureClient struct {
	BaseURL string
	Client  *http.Client
}

type RegisterRequest struct {
	Email string `json:"email"`
	Name  string `json:"name"`
	Phone string `json:"phone,omitempty"`
}

func (v *YSecureClient) Register(email, name, phone string) (map[string]interface{}, error) {
	req := RegisterRequest{email, name, phone}
	body, _ := json.Marshal(req)
	
	resp, err := v.Client.Post(
		v.BaseURL+"/auth/register",
		"application/json",
		bytes.NewBuffer(body),
	)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var result map[string]interface{}
	json.NewDecoder(resp.Body).Decode(&result)
	return result, nil
}

// Usage
func main() {
	vs := &YSecureClient{
		BaseURL: "http://localhost:3000",
		Client:  &http.Client{},
	}
	result, _ := ysecure.Register("user@example.com", "John Doe", "")
	println(result["verificationToken"].(string))
}
```

---

## cURL

```bash
# Register
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email":"user@example.com",
    "name":"John Doe",
    "phone":"+1234567890"
  }'

# Verify
curl -X GET "http://localhost:3000/auth/verify/YOUR_TOKEN_HERE"

# Get verified users
curl -X GET http://localhost:3000/auth/users

# Admin dashboard
curl -X GET http://localhost:3000/admin/dashboard \
  -H "Authorization: Bearer YOUR_ADMIN_PASSWORD"
```

---

## Postman Collection

Import this into Postman:

```json
{
  "info": {
    "name": "YSecure",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Register User",
      "request": {
        "method": "POST",
        "url": {
          "raw": "{{baseUrl}}/auth/register",
          "host": ["{{baseUrl}}"]
        },
        "body": {
          "mode": "raw",
          "raw": "{\"email\":\"user@example.com\",\"name\":\"John Doe\",\"phone\":\"+1234567890\"}"
        }
      }
    },
    {
      "name": "Verify Email",
      "request": {
        "method": "GET",
        "url": "{{baseUrl}}/auth/verify/{{token}}"
      }
    }
  ],
  "variable": [
    {
      "key": "baseUrl",
      "value": "http://localhost:3000"
    },
    {
      "key": "token",
      "value": ""
    }
  ]
}
```

---

## Debugging

Enable debug logging:

```javascript
// JavaScript
const ysecure = new YSecureClient({
  baseUrl: 'http://localhost:3000',
  debug: true
});
```

```python
# Python
import logging
logging.basicConfig(level=logging.DEBUG)
```

## Common Issues

**CORS Error?**
```javascript
// Use proxy if needed
const ysecure = new YSecureClient({
  baseUrl: 'http://localhost:3001/api/ysecure'
  // Your proxy should forward to http://localhost:3000
});
```

**Timeout?**
```javascript
const ysecure = new YSecureClient({
  baseUrl: 'http://localhost:3000',
  timeout: 10000  // 10 seconds
});
```

**Token Invalid?**
- Tokens expire after 24 hours
- Re-register to get a new token
- Check token wasn't modified
