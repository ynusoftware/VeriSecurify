const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("http");
const { verifyWebsite, getClientIp } = require("../routes/verifyRoute");

test("getClientIp prefers forwarded headers", () => {
  const req = {
    headers: { "x-forwarded-for": "203.0.113.10, 198.51.100.5" },
    ip: "127.0.0.1"
  };
  assert.equal(getClientIp(req), "203.0.113.10");
});

test("verifyWebsite returns success for a reachable local server", async () => {
  const server = http.createServer((req, res) => {
    res.statusCode = 200;
    res.end("ok");
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const result = await verifyWebsite(`http://127.0.0.1:${address.port}`);
  assert.equal(result.verified, true);
  assert.equal(result.statusCode, 200);
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});
