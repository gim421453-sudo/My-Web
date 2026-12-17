import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { createMemoryBackupStorageAdapter, getBackupStorageCapabilityMatrix, writeSyntheticBackupToStores } from "./backup-storage-adapter.mjs";

const name = "fixture/backup-a.json";
const content = "{\"scope\":\"synthetic\"}";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

test("memory adapter implements list, metadata, read, write, verify, exists and delete without files", async () => {
  const adapter = createMemoryBackupStorageAdapter();
  assert.equal(adapter.scope, "synthetic-memory-only");
  assert.deepEqual(await adapter.exists(name), { ok: true, code: null, exists: false });
  assert.equal((await adapter.write(name, content)).created, true);
  assert.deepEqual(await adapter.verify(name, sha256(content)), { ok: true, code: null, verified: true });
  assert.equal((await adapter.getMetadata(name)).metadata.sizeBytes, Buffer.byteLength(content));
  const read = await adapter.read(name);
  assert.equal(Buffer.from(read.bytes).toString("utf8"), content);
  read.bytes[0] = 0;
  assert.equal(Buffer.from((await adapter.read(name)).bytes).toString("utf8"), content);
  assert.equal((await adapter.list()).items.length, 1);
  assert.equal((await adapter.delete(name)).deleted, true);
  assert.equal((await adapter.exists(name)).exists, false);
});

test("adapter blocks traversal, wrong scope, oversize data, and conflicting overwrite", async () => {
  const adapter = createMemoryBackupStorageAdapter({ maxObjectBytes: 8 });
  assert.equal((await adapter.write("fixture/../outside.json", "x")).code, "fixture-object-name-invalid");
  assert.equal((await adapter.list("users/")).code, "fixture-prefix-required");
  assert.equal((await adapter.write(name, "123456789")).code, "object-size-limit-exceeded");
  assert.equal((await adapter.write(name, "a")).created, true);
  assert.equal((await adapter.write(name, "a")).idempotent, true);
  assert.equal((await adapter.write(name, "b")).code, "object-conflict-protected");
  assert.equal((await adapter.verify(name, "a".repeat(64))).code, "checksum-mismatch");
});

test("adapter test doubles can simulate operation failures without changing production state", async () => {
  const adapter = createMemoryBackupStorageAdapter({ id: "mock-failure", failOn: ["write", "list", "delete"] });
  assert.equal((await adapter.write(name, content)).code, "adapter-write-failed");
  assert.equal((await adapter.list()).code, "adapter-list-failed");
  assert.equal((await adapter.delete(name)).code, "adapter-delete-failed");
});

test("multi-store result marks all success, primary failure, secondary failure, and partial success correctly", async () => {
  const allSuccess = await writeSyntheticBackupToStores([createMemoryBackupStorageAdapter({ id: "primary" }), createMemoryBackupStorageAdapter({ id: "secondary" })], name, content);
  assert.equal(allSuccess.status, "COMPLETE_SYNTHETIC");
  assert.equal(allSuccess.replicated, true);

  const primaryFails = await writeSyntheticBackupToStores([createMemoryBackupStorageAdapter({ id: "primary-fail", failOn: ["write"] }), createMemoryBackupStorageAdapter({ id: "secondary-ok" })], name, content);
  assert.equal(primaryFails.status, "PARTIAL_SYNTHETIC");
  assert.equal(primaryFails.replicated, false);

  const secondaryFails = await writeSyntheticBackupToStores([createMemoryBackupStorageAdapter({ id: "primary-ok" }), createMemoryBackupStorageAdapter({ id: "secondary-fail", failOn: ["write"] })], name, content);
  assert.equal(secondaryFails.status, "PARTIAL_SYNTHETIC");

  const allFail = await writeSyntheticBackupToStores([createMemoryBackupStorageAdapter({ id: "primary-fail-2", failOn: ["write"] }), createMemoryBackupStorageAdapter({ id: "secondary-fail-2", failOn: ["write"] })], name, content);
  assert.equal(allFail.status, "FAILED_SYNTHETIC");
  assert.equal((await writeSyntheticBackupToStores([], name, content)).status, "BLOCKED");
});

test("adapter and replication helper reject real or unscoped providers", async () => {
  const realLike = { scope: "production", id: "remote", write: async () => ({ ok: true }) };
  const result = await writeSyntheticBackupToStores([realLike], name, content);
  assert.equal(result.status, "BLOCKED");
});

test("external provider capabilities stay unverified and partial store recovery is rechecked per store", async () => {
  const matrix = getBackupStorageCapabilityMatrix();
  assert.equal(matrix[0].status, "SYNTHETIC_ONLY");
  assert.ok(matrix.slice(1).every((provider) => provider.status === "NOT_VERIFIED" && provider.checksum === "NOT_VERIFIED"));
  const primary = createMemoryBackupStorageAdapter({ id: "recovery-primary" });
  const secondaryDown = createMemoryBackupStorageAdapter({ id: "recovery-secondary-down", failOn: ["write"] });
  const partial = await writeSyntheticBackupToStores([primary, secondaryDown], name, content);
  assert.equal(partial.status, "PARTIAL_SYNTHETIC");
  const recoveredSecondary = createMemoryBackupStorageAdapter({ id: "recovery-secondary" });
  const retry = await writeSyntheticBackupToStores([primary, recoveredSecondary], name, content);
  assert.equal(retry.status, "COMPLETE_SYNTHETIC");
  assert.ok((await Promise.all([primary, recoveredSecondary].map(async (adapter) => {
    const metadata = await adapter.getMetadata(name);
    return adapter.verify(name, metadata.metadata.sha256);
  }))).every((result) => result.verified));
});
