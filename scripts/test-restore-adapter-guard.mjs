import assert from "node:assert/strict";
import { test } from "node:test";
import { applySyntheticRestore } from "./backup-restore-engine.mjs";

test("caller supplied emulator claims cannot invoke a transaction", async () => {
  let called = false;
  await assert.rejects(() => applySyntheticRestore({ projectId: "demo-myweb-restore-engine", emulatorHost: "127.0.0.1:8086", scope: "synthetic", store: { runTransaction() { called = true; } } }), /restore-adapter-untrusted/);
  assert.equal(called, false);
});