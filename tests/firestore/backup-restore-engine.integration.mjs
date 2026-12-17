import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, after, beforeEach, test } from "node:test";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, runTransaction } from "firebase/firestore";
import { createHash } from "node:crypto";
import { applySyntheticRestore } from "../../scripts/backup-restore-engine.mjs";

const projectId = "demo-myweb-restore-engine";
const emulatorHost = String(process.env.FIRESTORE_EMULATOR_HOST || "");
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(emulatorHost)) throw new Error("loopback emulator required");
const parts = emulatorHost.split(":");
let env;

function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
}

function hashData(data) {
  return createHash("sha256").update(canonical(data), "utf8").digest("hex");
}

function fixture(documentId, title) {
  const data = { workspaceId: "fixture-workspace-a", title, enabled: true };
  return { targetId: "workspace-documents", documentId, workspaceId: "fixture-workspace-a", schemaVersion: 1, contentHash: hashData(data), data };
}

async function withAdminDb(callback) {
  let result;
  await env.withSecurityRulesDisabled(async (context) => { result = await callback(context.firestore()); });
  return result;
}

before(async () => {
  if (process.env.GCLOUD_PROJECT !== projectId) throw new Error("demo restore project required");
  env = await initializeTestEnvironment({ projectId, firestore: { host: parts[0], port: Number(parts[1]), rules: readFileSync("firestore.rules", "utf8") } });
});
after(async () => { if (env) await env.cleanup(); });
beforeEach(async () => { if (env) await env.clearFirestore(); });

function restore(documents, overrides = {}) {
  return applySyntheticRestore({ serviceId: "my-web", scope: "synthetic", bundleId: "fixture-bundle-emulator-01", workspaceId: "fixture-workspace-a", schemaVersion: 1, documents, ...overrides });
}
function read(path) {
  return withAdminDb(async (db) => {
    const snapshot = await getDoc(doc(db, path));
    return snapshot.exists() ? snapshot.data() : null;
  });
}

test("creates synthetic records in isolated Firestore and repeat is idempotent", async () => {
  const documents = [fixture("fixture-record-a", "alpha"), fixture("fixture-record-b", "beta")];
  const first = await restore(documents);
  assert.equal(first.status, "restored");
  assert.equal(first.added.length, 2);
  assert.equal(first.dataWritten, true);
  const second = await restore(documents);
  assert.equal(second.status, "restored");
  assert.deepEqual(second.added, []);
  assert.equal(second.unchanged.length, 2);
  assert.equal(second.dataWritten, false);
  const snapshot = await read("syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-record-a");
  assert.equal(snapshot.data.title, "alpha");
});

test("blocks another workspace before opening an Emulator transaction", async () => {
  const wrong = fixture("fixture-record-cross", "cross");
  wrong.workspaceId = "fixture-workspace-b";
  await assert.rejects(() => restore([wrong]), /workspace-scope-mismatch/);
});
test("preserves existing data on conflict and never overwrites", async () => {
  await restore([fixture("fixture-protected", "original")]);
  const attempted = await restore([fixture("fixture-protected", "replacement")]);
  assert.equal(attempted.status, "conflict");
  assert.equal(attempted.dataWritten, false);
  assert.equal(attempted.conflicts[0].reason, "existing-data-protected");
  const snapshot = await read("syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-protected");
  assert.equal(snapshot.data.title, "original");
});

test("preflight failure writes no earlier valid record and permits retry", async () => {
  const first = fixture("fixture-preflight-a", "alpha");
  const invalid = fixture("fixture-preflight-b", "beta");
  invalid.schemaVersion = 2;
  await assert.rejects(() => restore([first, invalid]), /schema-mismatch/);
  assert.equal(await read("syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-preflight-a"), null);
  const retry = await restore([first]);
  assert.equal(retry.added.length, 1);
});

test("concurrent identical restore requests create one copy", async () => {
  const documents = [fixture("fixture-concurrent", "same")];
  const results = await Promise.all([restore(documents), restore(documents), restore(documents)]);
  assert.equal(results.reduce((count, result) => count + result.added.length, 0), 1);
  assert.equal(results.reduce((count, result) => count + result.unchanged.length, 0), 2);
});
test("rejects unverified checksum, schema, non-demo project, and production scope", async () => {
  const badHash = fixture("fixture-bad-hash", "x");
  badHash.contentHash = "a".repeat(64);
  await assert.rejects(() => restore([badHash]), /document-content-checksum-mismatch/);
  const badSchema = fixture("fixture-bad-schema", "x");
  badSchema.schemaVersion = 2;
  await assert.rejects(() => restore([badSchema]), /schema-mismatch/);

  await assert.rejects(() => restore([fixture("fixture-production", "x")], { scope: "production" }), /scope-not-synthetic/);

  await assert.rejects(() => restore([fixture("fixture-wrong-service", "x")], { serviceId: "other-app" }), /service-id-unsupported/);
  const sensitive = fixture("fixture-sensitive", "x");
  sensitive.data.sessionToken = "fixture-only";
  sensitive.contentHash = hashData(sensitive.data);
  await assert.rejects(() => restore([sensitive]), /sensitive-field-detected/);
  const extra = { ...fixture("fixture-extra", "x"), ignoredSecret: true };
  await assert.rejects(() => restore([extra]), /document-shape-invalid/);
});
