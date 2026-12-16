import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyBackupBundle } from "./backup-bundle-verifier.mjs";

const manifest = () => ({
  version: 1,
  serviceId: "my-web",
  scope: "synthetic",
  bundleId: "fixture-bundle-002",
  createdAt: "2026-12-16T00:00:00Z",
  entries: [
    { path: "bundle/workspace-documents/workspaces.json", targetId: "workspace-documents", category: "firestore-export", documentCount: 2, sizeBytes: 100, sha256: "a".repeat(64) },
    { path: "bundle/firestore-rules/firestore.rules", targetId: "firestore-rules", category: "rules", documentCount: 0, sizeBytes: 42, sha256: "b".repeat(64) },
  ],
});

const observed = () => [
  { path: "bundle/workspace-documents/workspaces.json", workspaceId: "fixture-workspace-a", documentIds: ["fixture-doc-a", "fixture-doc-b"], sizeBytes: 100, sha256: "a".repeat(64), fieldNames: ["name", "createdAt"], references: [{ targetId: "workspace-documents", documentId: "fixture-doc-b" }] },
  { path: "bundle/firestore-rules/firestore.rules", sizeBytes: 42, sha256: "b".repeat(64) },
];

test("verifies synthetic file metadata and workspace references without I/O", () => {
  const result = verifyBackupBundle(manifest(), observed(), { workspaceId: "fixture-workspace-a" });
  assert.equal(result.verified, true);
  assert.equal(result.fileCount, 2);
  assert.equal(result.documentCount, 2);
  assert.equal(result.sourceFilesRead, false);
  assert.equal(result.documentContentRead, false);
  assert.equal(result.dataWritten, false);
});

test("detects missing files, size damage, checksum mismatch and unsupported versions", () => {
  const files = observed();
  files.pop();
  files[0].sizeBytes = 99;
  files[0].sha256 = "c".repeat(64);
  const result = verifyBackupBundle(manifest(), files, { workspaceId: "fixture-workspace-a" });
  assert.ok(result.errors.includes("bundle-file-missing"));
  assert.ok(result.errors.includes("bundle-size-mismatch"));
  assert.ok(result.errors.includes("bundle-checksum-mismatch"));
  const unsupported = manifest();
  unsupported.version = 99;
  assert.ok(verifyBackupBundle(unsupported, observed(), { workspaceId: "fixture-workspace-a" }).errors.includes("manifest:manifest-version-unsupported"));
});

test("rejects cross-workspace bundles and wrong service/scope", () => {
  const files = observed();
  files[0].workspaceId = "fixture-workspace-other";
  assert.ok(verifyBackupBundle(manifest(), files, { workspaceId: "fixture-workspace-a" }).errors.includes("workspace-scope-mismatch"));
  const wrongService = manifest();
  wrongService.serviceId = "other-app";
  assert.ok(verifyBackupBundle(wrongService, observed(), { workspaceId: "fixture-workspace-a" }).errors.includes("manifest:service-id-unsupported"));
});

test("rejects duplicate documents, unresolved references and sensitive field names", () => {
  const files = observed();
  files[0].documentIds = ["fixture-doc-a", "fixture-doc-a"];
  files[0].references = [{ targetId: "workspace-documents", documentId: "fixture-missing" }];
  files[0].fieldNames = ["displayName", "accessToken"];
  const result = verifyBackupBundle(manifest(), files, { workspaceId: "fixture-workspace-a" });
  assert.ok(result.errors.includes("document-duplicate"));
  assert.ok(result.errors.includes("reference-unresolved"));
  assert.ok(result.errors.includes("sensitive-field-detected"));
});

test("rejects duplicate and unlisted observed files", () => {
  const files = observed();
  files.push({ ...files[0] });
  files.push({ path: "bundle/unlisted/extra.json", sizeBytes: 1, sha256: "d".repeat(64) });
  const result = verifyBackupBundle(manifest(), files, { workspaceId: "fixture-workspace-a" });
  assert.ok(result.errors.includes("observed-file-duplicate"));
  assert.ok(result.errors.includes("observed-file-unexpected"));
});
test("rejects non-fixture document identifiers in synthetic workspace exports", () => {
  const files = observed();
  files[0].documentIds = ["live-workspace-doc", "fixture-doc-b"];
  const result = verifyBackupBundle(manifest(), files, { workspaceId: "fixture-workspace-a" });
  assert.ok(result.errors.includes("document-id-invalid"));
});