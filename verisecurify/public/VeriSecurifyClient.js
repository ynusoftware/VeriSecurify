/**
 * VeriSecurify API Client - JavaScript/Node.js SDK
 * Simplifies integration of VeriSecurify verification into any application
 */

class VeriSecurifyClient {
  constructor(options = {}) {
    this.baseUrl = options.baseUrl || 'http://localhost:3000';
    this.timeout = options.timeout || 5000;
  }

  async request(method, endpoint, data = null) {
    const url = `${this.baseUrl}${endpoint}`;
    const options = {
      method,
      headers: { 'Content-Type': 'application/json' },
      timeout: this.timeout
    };

    if (data) {
      options.body = JSON.stringify(data);
    }

    const response = await fetch(url, options);
    return response.json();
  }

  async registerUser(email, name, phone = '') {
    return this.request('POST', '/auth/register', {
      email,
      name,
      phone
    });
  }

  async verifyEmail(token) {
    return this.request('GET', `/auth/verify/${token}`);
  }

  async getVerifiedUsers() {
    return this.request('GET', '/auth/users');
  }

  async getUserById(userId) {
    return this.request('GET', `/auth/user/${userId}`);
  }

  async verifyWebsite(targetUrl) {
    return this.request('GET', `/verify?url=${encodeURIComponent(targetUrl)}`);
  }

  async adminLogin(password) {
    return this.request('POST', '/admin/login', { password });
  }

  async getDashboardStats(token) {
    const response = await fetch(`${this.baseUrl}/admin/dashboard`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.json();
  }

  async getAdminUsers(token) {
    const response = await fetch(`${this.baseUrl}/admin/users`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.json();
  }

  async getIpLogs(token) {
    const response = await fetch(`${this.baseUrl}/admin/logs`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    return response.json();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = VeriSecurifyClient;
}
