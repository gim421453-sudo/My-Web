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

function makeStore(db) {
  return {
    runTransaction: (handler) => runTransaction(db, (tx) => handler({
      get: async (path) => {
        const snapshot = await tx.get(doc(db, path));
        return snapshot.exists() ? snapshot.data() : null;
      },
      create: async (path, value) => tx.set(doc(db, path), value),
    })),
  };
}

async function withAdminDb(callback) {
  let result;
  await env.withSecurityRulesDisabled(async (context) => { result = await callback(context.firestore()); });
  return result;
}

before(async () => {
  if (process.env.GCLOUD_PROJECT !== projectId) throw new Error("demo restore project required");
  env = await initializeTestEnvironment({
    projectId,
    firestore: { host: parts[0], port: Number(parts[1]), rules: readFileSync("firestore.rules", "utf8") },
  });
});
after(async () => { if (env) await env.cleanup(); });
beforeEach(async () => { if (env) await env.clearFirestore(); });

function restore(documents, overrides = {}) {
  return withAdminDb((db) => applySyntheticRestore({
    serviceId: "my-web",
    scope: "synthetic",
    bundleId: "fixture-bundle-emulator-01",
    workspaceId: "fixture-workspace-a",
    schemaVersion: 1,
    documents,
    projectId,
    emulatorHost,
    store: makeStore(db),
    ...overrides,
  }));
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

test("blocks another workspace before opening a transaction", async () => {
  let transactionCalled = false;
  const wrong = fixture("fixture-record-cross", "cross");
  wrong.workspaceId = "fixture-workspace-b";
  await assert.rejects(() => restore([wrong], { store: { runTransaction: () => { transactionCalled = true; } } }), /workspace-scope-mismatch/);
  assert.equal(transactionCalled, false);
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

test("failed transaction leaves no partial records and the same backup can retry", async () => {
  const documents = [fixture("fixture-retry-a", "alpha"), fixture("fixture-retry-b", "beta")];
  let failOnce = true;
  await assert.rejects(() => withAdminDb((db) => {
    const failingStore = {
      runTransaction: (handler) => runTransaction(db, (tx) => handler({
        get: async (path) => {
          const snapshot = await tx.get(doc(db, path));
          return snapshot.exists() ? snapshot.data() : null;
        },
        create: async (path, value) => {
          tx.set(doc(db, path), value);
          if (failOnce) { failOnce = false; throw new Error("synthetic-write-failure"); }
        },
      })),
    };
    return applySyntheticRestore({
      serviceId: "my-web", scope: "synthetic", bundleId: "fixture-bundle-emulator-01",
      workspaceId: "fixture-workspace-a", schemaVersion: 1, documents, projectId, emulatorHost, store: failingStore,
    });
  }), /synthetic-write-failure/);
  const first = await read("syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-retry-a");
  const second = await read("syntheticRestoreWorkspaces/fixture-workspace-a/documents/workspace-documents--fixture-retry-b");
  assert.equal(first, null);
  assert.equal(second, null);
  const retry = await restore(documents);
  assert.equal(retry.added.length, 2);
});

test("rejects unverified checksum, schema, non-demo project, and production scope", async () => {
  const badHash = fixture("fixture-bad-hash", "x");
  badHash.contentHash = "a".repeat(64);
  await assert.rejects(() => restore([badHash]), /document-content-checksum-mismatch/);
  const badSchema = fixture("fixture-bad-schema", "x");
  badSchema.schemaVersion = 2;
  await assert.rejects(() => restore([badSchema]), /schema-mismatch/);
  await assert.rejects(() => restore([fixture("fixture-no-project", "x")], { projectId: "production-id" }), /demo-project-required/);
  await assert.rejects(() => restore([fixture("fixture-production", "x")], { scope: "production" }), /scope-not-synthetic/);
  await assert.rejects(() => restore([fixture("fixture-nonloopback", "x")], { emulatorHost: "example.invalid:8086" }), /loopback-emulator-required/);
  await assert.rejects(() => restore([fixture("fixture-wrong-service", "x")], { serviceId: "other-app" }), /service-id-unsupported/);
  const sensitive = fixture("fixture-sensitive", "x");
  sensitive.data.sessionToken = "fixture-only";
  sensitive.contentHash = hashData(sensitive.data);
  await assert.rejects(() => restore([sensitive]), /sensitive-field-detected/);
  const extra = { ...fixture("fixture-extra", "x"), ignoredSecret: true };
  await assert.rejects(() => restore([extra]), /document-shape-invalid/);
});
