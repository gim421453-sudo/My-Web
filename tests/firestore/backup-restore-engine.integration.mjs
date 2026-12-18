import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, after, beforeEach, test } from "node:test";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, updateDoc } from "firebase/firestore";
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

function fixture(documentId, title, workspaceId = "fixture-workspace-a") {
  const data = { workspaceId, title, enabled: true };
  return { targetId: "workspace-documents", documentId, workspaceId, schemaVersion: 1, contentHash: hashData(data), data };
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

test("creates synthetic records and same bundle replay is idempotent across five attempts", async () => {
  const documents = [fixture("fixture-record-a", "alpha"), fixture("fixture-record-b", "beta")];
  const first = await restore(documents);
  assert.equal(first.status, "restored");
  assert.equal(first.added.length, 2);
  assert.equal(first.dataWritten, true);
  assert.equal(first.operationRecordWritten, true);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const replay = await restore(attempt % 2 === 0 ? documents : [...documents].reverse());
    assert.equal(replay.status, "restored");
    assert.deepEqual(replay.added, []);
    assert.equal(replay.unchanged.length, 2);
    assert.equal(replay.dataWritten, false);
    assert.equal(replay.operationRecordWritten, false);
  }
  const snapshot = await read("syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-record-a");
  assert.equal(snapshot.data.title, "alpha");
  const operation = await read("syntheticRestoreWorkspaces/fixture-workspace-a/operations/fixture-bundle-emulator-01");
  assert.equal(operation.status, "COMPLETED");
  assert.equal(operation.documentCount, 2);
  assert.equal(JSON.stringify(operation).includes("alpha"), false);
});

test("blocks another workspace before opening an Emulator transaction", async () => {
  const wrong = fixture("fixture-record-cross", "cross");
  wrong.workspaceId = "fixture-workspace-b";
  await assert.rejects(() => restore([wrong]), /workspace-scope-mismatch/);
});
test("preserves existing data on conflict and never overwrites", async () => {
  await restore([fixture("fixture-protected", "original")]);
  const attempted = await restore([fixture("fixture-protected", "replacement")], { bundleId: "fixture-bundle-replacement" });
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
  const results = await Promise.all(Array.from({ length: 5 }, () => restore(documents)));
  assert.equal(results.reduce((count, result) => count + result.added.length, 0), 1);
  assert.equal(results.reduce((count, result) => count + result.unchanged.length, 0), 4);
});

test("concurrent different bundles cannot overwrite the same document", async () => {
  const first = fixture("fixture-competing-bundle", "first");
  const second = fixture("fixture-competing-bundle", "second");
  const results = await Promise.all([
    restore([first], { bundleId: "fixture-bundle-competition-a" }),
    restore([second], { bundleId: "fixture-bundle-competition-b" }),
  ]);
  assert.equal(results.filter((result) => result.status === "restored").length, 1);
  assert.equal(results.filter((result) => result.status === "conflict").length, 1);
  assert.ok(["first", "second"].includes((await read("syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-competing-bundle")).data.title));
});

test("bundle request IDs are isolated by synthetic workspace", async () => {
  const first = await restore([fixture("fixture-bundle-scope-a", "workspace-a")]);
  const second = await restore([fixture("fixture-bundle-scope-b", "workspace-b", "fixture-workspace-b")], { workspaceId: "fixture-workspace-b" });
  assert.equal(first.status, "restored");
  assert.equal(second.status, "restored");
  assert.equal((await read("syntheticRestoreWorkspaces/fixture-workspace-a/operations/fixture-bundle-emulator-01")).status, "COMPLETED");
  assert.equal((await read("syntheticRestoreWorkspaces/fixture-workspace-b/operations/fixture-bundle-emulator-01")).status, "COMPLETED");
});

test("same bundle request ID with a different manifest is rejected without writes", async () => {
  await restore([fixture("fixture-request-original", "original")]);
  const conflicting = await restore([fixture("fixture-request-injected", "injected")]);
  assert.equal(conflicting.status, "conflict");
  assert.equal(conflicting.conflicts[0].reason, "request-id-payload-mismatch");
  assert.equal(conflicting.dataWritten, false);
  assert.equal(await read("syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-request-injected"), null);
});

test("completed request refuses to recreate a missing result document", async () => {
  const item = fixture("fixture-completed-result-missing", "completed");
  await restore([item]);
  await withAdminDb(async (db) => deleteDoc(doc(db, "syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-completed-result-missing")));
  const replay = await restore([item]);
  assert.equal(replay.status, "conflict");
  assert.equal(replay.conflicts[0].reason, "completed-operation-result-mismatch");
  assert.equal(await read("syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-completed-result-missing"), null);
});

test("completed request detects stored data that no longer matches its checksum", async () => {
  const item = fixture("fixture-completed-result-damaged", "original");
  await restore([item]);
  await withAdminDb(async (db) => updateDoc(doc(db, "syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-completed-result-damaged"), { "data.title": "tampered" }));
  const replay = await restore([item]);
  assert.equal(replay.status, "conflict");
  assert.equal(replay.conflicts[0].reason, "completed-operation-result-mismatch");
  assert.equal((await read("syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-completed-result-damaged")).data.title, "tampered");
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
