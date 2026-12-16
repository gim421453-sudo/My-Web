import assert from "node:assert/strict";
import { test } from "node:test";
import { createRestoreDryRun } from "./backup-restore-dry-run.mjs";

const hash = (letter) => letter.repeat(64);
const base = () => ({
  serviceId: "my-web",
  scope: "synthetic",
  bundleId: "fixture-bundle-restore-01",
  workspaceId: "fixture-workspace-restore",
  expectedSchemaVersion: 1,
  backupDocuments: [
    { targetId: "workspace-documents", documentId: "fixture-add", workspaceId: "fixture-workspace-restore", schemaVersion: 1, contentHash: hash("a"), fieldNames: ["name"] },
    { targetId: "workspace-documents", documentId: "fixture-modify", workspaceId: "fixture-workspace-restore", schemaVersion: 1, contentHash: hash("b") },
    { targetId: "workspace-documents", documentId: "fixture-same", workspaceId: "fixture-workspace-restore", schemaVersion: 1, contentHash: hash("c") },
  ],
  currentDocuments: [
    { targetId: "workspace-documents", documentId: "fixture-modify", workspaceId: "fixture-workspace-restore", schemaVersion: 1, contentHash: hash("d") },
    { targetId: "workspace-documents", documentId: "fixture-same", workspaceId: "fixture-workspace-restore", schemaVersion: 1, contentHash: hash("c") },
  ],
});

test("dry-run classifies additions, modifications and unchanged data without applying", () => {
  const result = createRestoreDryRun(base());
  assert.equal(result.eligibleForReview, true);
  assert.deepEqual(result.expectedAdds.map((item) => item.documentId), ["fixture-add"]);
  assert.deepEqual(result.expectedModifications.map((item) => item.documentId), ["fixture-modify"]);
  assert.deepEqual(result.unchanged.map((item) => item.documentId), ["fixture-same"]);
  assert.deepEqual(result.conflicts, []);
  assert.equal(result.applyAllowed, false);
  assert.equal(result.userApprovalRequired, true);
  assert.equal(result.overwriteAllowed, false);
  assert.match(result.rollbackPlan, /No data was changed/);
  assert.equal(result.sourceFilesRead, false);
  assert.equal(result.documentContentRead, false);
  assert.equal(result.dataWritten, false);
});

test("protects existing records in another workspace as conflicts", () => {
  const input = base();
  input.currentDocuments[0].workspaceId = "fixture-workspace-other";
  const result = createRestoreDryRun(input);
  assert.equal(result.eligibleForReview, true);
  assert.ok(result.conflicts.some((item) => item.documentId === "fixture-modify"));
  assert.equal(result.expectedModifications.some((item) => item.documentId === "fixture-modify"), false);
  assert.equal(result.expectedAdds.some((item) => item.documentId === "fixture-modify"), false);
  assert.equal(result.overwriteAllowed, false);
});

test("blocks schema mismatch and malformed service/workspace scope", () => {
  const schema = base();
  schema.backupDocuments[0].schemaVersion = 2;
  assert.ok(createRestoreDryRun(schema).errors.includes("backup-schema-mismatch"));
  const context = base();
  context.serviceId = "other-service";
  context.workspaceId = "live-workspace";
  const result = createRestoreDryRun(context);
  assert.ok(result.errors.includes("service-id-unsupported"));
  assert.ok(result.errors.includes("workspace-id-not-synthetic"));
  assert.deepEqual(result.expectedAdds, []);
});

test("rejects duplicates, sensitive fields, and unregistered targets", () => {
  const duplicate = base();
  duplicate.backupDocuments.push({ ...duplicate.backupDocuments[0] });
  assert.ok(createRestoreDryRun(duplicate).errors.includes("backup-document-duplicate"));
  const sensitive = base();
  sensitive.backupDocuments[0].fieldNames = ["sessionToken"];
  assert.ok(createRestoreDryRun(sensitive).errors.includes("sensitive-field-detected"));
  const sensitiveCurrent = base();
  sensitiveCurrent.currentDocuments[0].fieldNames = ["passwordHash"];
  assert.ok(createRestoreDryRun(sensitiveCurrent).errors.includes("sensitive-field-detected"));
  const unknown = base();
  unknown.backupDocuments[0].targetId = "unregistered-target";
  assert.ok(createRestoreDryRun(unknown).errors.includes("backup-document-invalid-or-out-of-scope"));
});