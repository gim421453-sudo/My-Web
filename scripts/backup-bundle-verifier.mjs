import { getBackupTarget } from "./backup-target-registry.mjs";
import { validateBackupManifest } from "./backup-manifest-validator.mjs";

const SAFE_ID = /^fixture-[A-Za-z0-9][A-Za-z0-9._-]{0,74}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const SENSITIVE_FIELD = /(?:token|password|secret|credential|private.?key|invite.?code|api.?key|authorization|session)/i;
const OBSERVED_KEYS = new Set(["path", "sizeBytes", "sha256", "workspaceId", "documentIds", "references", "fieldNames"]);

function isRecord(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null));
}

function verifyResult(errors, fileCount = 0, documentCount = 0) {
  const uniqueErrors = Object.freeze([...new Set(errors)]);
  return Object.freeze({
    verified: uniqueErrors.length === 0,
    errors: uniqueErrors,
    fileCount,
    documentCount,
    sourceFilesRead: false,
    documentContentRead: false,
    dataWritten: false,
  });
}

/**
 * Compare a synthetic manifest with caller-supplied metadata only.
 * This function never reads files or verifies checksum bytes itself.
 */
export function verifyBackupBundle(manifest, observedFiles, { workspaceId = null } = {}) {
  const manifestCheck = validateBackupManifest(manifest);
  if (!manifestCheck.ok) return verifyResult(manifestCheck.errors.map((error) => `manifest:${error}`));
  if (!Array.isArray(observedFiles) || observedFiles.length > 1000) return verifyResult(["observed-files-invalid"]);

  const expectedByPath = new Map(manifest.entries.map((entry) => [entry.path, entry]));
  const observedByPath = new Map();
  const errors = [];
  const documents = new Set();
  const references = [];
  let documentCount = 0;
  let hasWorkspaceExport = false;

  for (const observed of observedFiles) {
    if (!isRecord(observed) || Object.keys(observed).some((key) => !OBSERVED_KEYS.has(key))) {
      errors.push("observed-file-shape-invalid");
      continue;
    }
    if (typeof observed.path !== "string" || observedByPath.has(observed.path)) {
      errors.push(typeof observed.path === "string" ? "observed-file-duplicate" : "observed-file-path-invalid");
      continue;
    }
    observedByPath.set(observed.path, observed);
    const expected = expectedByPath.get(observed.path);
    if (!expected) {
      errors.push("observed-file-unexpected");
      continue;
    }
    const target = getBackupTarget(expected.targetId);
    if (target?.category === "firestore-export") {
      const workspaceScoped = target.sourceKind === "firestore-subcollection" || target.id === "workspace-documents";
      if (workspaceScoped) hasWorkspaceExport = true;
      if (workspaceScoped && (typeof workspaceId !== "string" || !/^fixture-workspace-[A-Za-z0-9_-]{1,60}$/.test(workspaceId))) {
        errors.push("workspace-context-not-synthetic");
      }
      if (workspaceScoped && observed.workspaceId !== workspaceId) errors.push("workspace-scope-mismatch");
      if (!Array.isArray(observed.documentIds) || observed.documentIds.length !== expected.documentCount) {
        errors.push("document-count-mismatch");
      } else {
        const localIds = new Set();
        for (const documentId of observed.documentIds) {
          if (typeof documentId !== "string" || !SAFE_ID.test(documentId)) {
            errors.push("document-id-invalid");
            continue;
          }
          const key = `${expected.targetId}:${documentId}`;
          if (localIds.has(documentId) || documents.has(key)) errors.push("document-duplicate");
          localIds.add(documentId);
          documents.add(key);
          documentCount += 1;
        }
      }
      if (observed.references !== undefined) {
        if (!Array.isArray(observed.references)) errors.push("references-invalid");
        else references.push(...observed.references);
      }
      if (observed.fieldNames !== undefined) {
        if (!Array.isArray(observed.fieldNames) || observed.fieldNames.some((field) => typeof field !== "string")) errors.push("field-names-invalid");
        else if (observed.fieldNames.some((field) => SENSITIVE_FIELD.test(field))) errors.push("sensitive-field-detected");
      }
    }
    if (!Number.isSafeInteger(observed.sizeBytes) || observed.sizeBytes < 0) errors.push("observed-size-invalid");
    else if (observed.sizeBytes !== expected.sizeBytes) errors.push("bundle-size-mismatch");
    if (typeof observed.sha256 !== "string" || !SHA256.test(observed.sha256)) errors.push("observed-checksum-invalid");
    else if (observed.sha256 !== expected.sha256) errors.push("bundle-checksum-mismatch");
  }

  for (const path of expectedByPath.keys()) {
    if (!observedByPath.has(path)) errors.push("bundle-file-missing");
  }
  for (const reference of references) {
    if (!isRecord(reference) || Object.keys(reference).some((key) => !["targetId", "documentId"].includes(key))) {
      errors.push("reference-invalid");
      continue;
    }
    const target = getBackupTarget(reference.targetId);
    if (!target || typeof reference.documentId !== "string" || !documents.has(`${reference.targetId}:${reference.documentId}`)) {
      errors.push("reference-unresolved");
    }
  }
  if (hasWorkspaceExport && typeof workspaceId !== "string") errors.push("workspace-context-required");
  return verifyResult(errors, observedByPath.size, documentCount);
}