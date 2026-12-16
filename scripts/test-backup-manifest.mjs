import assert from "node:assert/strict";
import { test } from "node:test";
import { createBackupRestoreDryRun, validateBackupManifest } from "./backup-manifest-validator.mjs";
import { getBackupTargetRegistry } from "./backup-target-registry.mjs";

const validManifest = () => ({
  version: 1,
  serviceId: "my-web",
  scope: "synthetic",
  bundleId: "fixture-bundle-001",
  createdAt: "2026-12-16T00:00:00Z",
  entries: [
    { path: "bundle/firestore-rules/firestore.rules", targetId: "firestore-rules", category: "rules", documentCount: 0, sizeBytes: 42, sha256: "a".repeat(64) },
    { path: "bundle/workspace-documents/workspaces.json", targetId: "workspace-documents", category: "firestore-export", documentCount: 2, sizeBytes: 100, sha256: "b".repeat(64) },
  ],
});

test("accepts a synthetic manifest with relative metadata paths", () => {
  const result = validateBackupManifest(validManifest());
  assert.equal(result.ok, true);
  assert.equal(result.entryCount, 2);
  assert.equal(result.totalBytes, 142);
});

test("rejects unknown root and entry fields instead of accepting embedded data", () => {
  const manifest = validManifest();
  manifest.token = "synthetic-secret-marker";
  assert.equal(validateBackupManifest(manifest).errors.includes("manifest-shape-invalid"), true);
  const entry = validManifest();
  entry.entries[0].payload = { sample: true };
  assert.equal(validateBackupManifest(entry).errors.includes("entry-shape-invalid"), true);
});

test("rejects unsupported version, malformed time, category and checksum", () => {
  const manifest = validManifest();
  manifest.version = 2;
  manifest.createdAt = "yesterday";
  manifest.entries[0].category = "unknown";
  manifest.entries[0].sha256 = "not-a-checksum";
  const errors = validateBackupManifest(manifest).errors;
  assert.ok(errors.includes("manifest-version-unsupported"));
  assert.ok(errors.includes("created-at-invalid"));
  assert.ok(errors.includes("entry-category-unsupported"));
  assert.ok(errors.includes("entry-checksum-format-invalid"));
});

test("rejects absolute, traversal, secret-bearing, log and duplicate paths", () => {
  const manifest = validManifest();
  manifest.entries.push(
    { path: "../outside.json", targetId: "workspace-documents", category: "firestore-export", documentCount: 1, sizeBytes: 1, sha256: "c".repeat(64) },
    { path: "bundle/auth-user-metadata/token.json", targetId: "auth-user-metadata", category: "auth-metadata", documentCount: 1, sizeBytes: 1, sha256: "d".repeat(64) },
    { path: "bundle/release-manifest/run.log", targetId: "release-manifest", category: "release-manifest", documentCount: 0, sizeBytes: 1, sha256: "e".repeat(64) },
    { path: manifest.entries[0].path, targetId: "firestore-rules", category: "rules", documentCount: 0, sizeBytes: 1, sha256: "f".repeat(64) },
  );
  const errors = validateBackupManifest(manifest).errors;
  assert.ok(errors.includes("entry-path-invalid"));
  assert.ok(errors.includes("entry-path-duplicate"));
});

test("dry-run produces a review summary and never emits apply operations", () => {
  const result = createBackupRestoreDryRun(validManifest());
  assert.equal(result.acceptedForReview, true);
  assert.deepEqual(result.operations, []);
  assert.equal(result.applyAllowed, false);
  assert.equal(result.requiresManualApproval, true);
  assert.equal(result.checksumContentVerified, false);
  assert.equal(result.sourceFilesRead, false);
  assert.equal(result.dataWritten, false);
});

test("registry lists reviewed data classes but does not authorize production access", () => {
  const registry = getBackupTargetRegistry();
  assert.equal(registry.serviceId, "my-web");
  assert.equal(registry.performsReads, false);
  assert.equal(registry.performsWrites, false);
  assert.equal(registry.authorizesProductionBackup, false);
  assert.ok(registry.exclusions.includes("auth-tokens"));
  assert.ok(registry.targets.some((target) => target.status === "hold-schema-verification"));
});

test("manifest requires My Web synthetic scope and a registered target path", () => {
  const manifest = validManifest();
  manifest.scope = "production";
  manifest.entries[0].targetId = "workspace-timetable-sets-periods";
  const errors = validateBackupManifest(manifest).errors;
  assert.ok(errors.includes("scope-not-synthetic"));
  assert.ok(errors.includes("entry-target-unsupported"));
});

test("invalid synthetic input is never accepted for restore review", () => {
  const result = createBackupRestoreDryRun({ version: 1, entries: [] });
  assert.equal(result.acceptedForReview, false);
  assert.equal(result.applyAllowed, false);
});
