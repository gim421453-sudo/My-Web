import assert from "node:assert/strict";

const projectId = "demo-myweb-trusted-backend";
const host = String(process.env.FUNCTIONS_EMULATOR_HOST || "127.0.0.1:5002");
assert.match(host, /^(127\.0\.0\.1|localhost):[1-9][0-9]{0,4}$/);
const response = await fetch(`http://${host}/${projectId}/us-central1/trustedBackendHealth`);
assert.equal(response.status, 503);
assert.deepEqual(await response.json(), {
  ok: false,
  code: "trusted-backend-emulator-guard-denied",
  backendVersion: "tb01.0.0",
  securityContractVersion: "tb01",
});
console.log("Health credential guard runtime denied; response is redacted.");
