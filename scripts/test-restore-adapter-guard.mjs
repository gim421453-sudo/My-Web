import assert from "node:assert/strict";
import { test } from "node:test";
import { assertSyntheticEmulatorEnvironment } from "./backup-restore-emulator-adapter.mjs";

test("restore adapter rejects non-demo and non-loopback environments", () => {
  assert.throws(() => assertSyntheticEmulatorEnvironment({ GCLOUD_PROJECT: "production", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8086" }), /demo-project-required/);
  assert.throws(() => assertSyntheticEmulatorEnvironment({ GCLOUD_PROJECT: "demo-myweb-restore-engine", FIRESTORE_EMULATOR_HOST: "example.invalid:8086" }), /loopback-emulator-required/);
  assert.deepEqual(assertSyntheticEmulatorEnvironment({ GCLOUD_PROJECT: "demo-myweb-restore-engine", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8086" }), {
    projectId: "demo-myweb-restore-engine",
    address: "127.0.0.1:8086",
  });
});