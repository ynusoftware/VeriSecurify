const test = require("node:test");
const assert = require("node:assert/strict");
const { isPublicAddress, verifyWebsite } = require("../routes/verifyRoute");

test("public address classification rejects private and reserved IPv4 ranges", () => {
  for (const address of ["127.0.0.1", "10.0.0.1", "172.16.0.1", "192.168.1.1", "169.254.1.1", "192.0.2.10"]) {
    assert.equal(isPublicAddress(address), false, address);
  }
  assert.equal(isPublicAddress("8.8.8.8"), true);
});

test("public address classification rejects non-global IPv6 ranges", () => {
  assert.equal(isPublicAddress("::1"), false);
  assert.equal(isPublicAddress("fc00::1"), false);
  assert.equal(isPublicAddress("2001:db8::1"), false);
  assert.equal(isPublicAddress("2001:4860:4860::8888"), true);
});

test("website verification rejects local destinations and non-standard ports before connecting", async () => {
  assert.equal((await verifyWebsite("http://127.0.0.1")).verified, false);
  assert.equal((await verifyWebsite("http://localhost")).verified, false);
  assert.equal((await verifyWebsite("http://example.com:8080")).verified, false);
  assert.equal((await verifyWebsite("file:///etc/passwd")).verified, false);
});
