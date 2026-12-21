const test = require("node:test");
const assert = require("node:assert/strict");
const { verifyWebsite, getClientIp, isPublicAddress } = require("../routes/verifyRoute");

test("client IP comes from Express proxy configuration, not an untrusted header", () => {
  const req = {
    headers: { "x-forwarded-for": "203.0.113.10, 198.51.100.5" },
    ip: "198.51.100.22"
  };
  assert.equal(getClientIp(req), "198.51.100.22");
  assert.equal(getClientIp({ headers: { "x-forwarded-for": "203.0.113.10" } }), "unknown");
});

test("IPv4 classification rejects private, shared, documentation, and special-use ranges", () => {
  for (const address of [
    "0.0.0.0", "10.0.0.1", "100.64.0.1", "127.0.0.1", "169.254.1.1",
    "172.16.0.1", "192.0.0.8", "192.0.2.10", "192.88.99.1", "192.168.1.1",
    "198.18.0.1", "198.51.100.1", "203.0.113.1", "224.0.0.1", "240.0.0.1"
  ]) assert.equal(isPublicAddress(address), false, address);
  assert.equal(isPublicAddress("8.8.8.8"), true);
  assert.equal(isPublicAddress("1.1.1.1"), true);
});

test("IPv6 classification rejects local, documentation, transition, and multicast ranges", () => {
  for (const address of ["::", "::1", "fc00::1", "fe80::1", "2001:db8::1", "2002::1", "ff02::1"]) {
    assert.equal(isPublicAddress(address), false, address);
  }
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
  assert.equal(isPublicAddress("::ffff:127.0.0.1"), false);
});

test("website verification rejects local destinations and unsafe URL forms before connecting", async () => {
  for (const url of [
    "http://127.0.0.1", "http://localhost", "http://10.0.0.1",
    "http://[::1]", "http://example.com:8080", "http://example.com:443", "https://example.com:80", "file:///etc/passwd",
    "http://user:pass@example.com"
  ]) {
    const result = await verifyWebsite(url);
    assert.equal(result.verified, false, url);
  }
});
