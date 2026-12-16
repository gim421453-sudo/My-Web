import { getBackupTarget, isManifestTargetAllowed } from "./backup-target-registry.mjs";

const ROOT_KEYS = new Set(["version", "serviceId", "scope", "bundleId", "createdAt", "entries"]);
const ENTRY_KEYS = new Set(["path", "targetId", "category", "documentCount", "sizeBytes", "sha256"]);

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?Z$/;
const FORBIDDEN_PATH = /(?:^|\/)(?:\.\.?|\.env(?:\.|$)|firestore\.debug\.log|[^/]*\.(?:log|pem|key))|(?:token|password|secret|credential|private.?key|@)/i;

function plainRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOnlyKeys(value, allowed) {
  return Object.keys(value).every((key) => allowed.has(key));
}

function validRelativePath(value) {
  return typeof value === "string"
    && value.length <= 240
    && !value.startsWith("/")
    && !value.includes("\\")
    && !value.includes(":")
    && !/[\u0000-\u001f]/.test(value)
    && !FORBIDDEN_PATH.test(value)
    && value.split("/").every((part) => part.length > 0 && part !== "." && part !== "..");
}

export function validateBackupManifest(value) {
  const errors = [];
  if (!plainRecord(value) || !hasOnlyKeys(value, ROOT_KEYS)) {
    return Object.freeze({ ok: false, errors: Object.freeze(["manifest-shape-invalid"]), entryCount: 0, totalBytes: 0 });
  }
  if (value.version !== 1) errors.push("manifest-version-unsupported");
  if (value.serviceId !== "my-web") errors.push("service-id-unsupported");
  if (value.scope !== "synthetic") errors.push("scope-not-synthetic");
  if (typeof value.bundleId !== "string" || !SAFE_ID.test(value.bundleId)) errors.push("bundle-id-invalid");
  if (typeof value.createdAt !== "string" || !ISO_DATE.test(value.createdAt) || Number.isNaN(Date.parse(value.createdAt))) errors.push("created-at-invalid");
  if (!Array.isArray(value.entries) || value.entries.length > 1000) {
    errors.push("entries-invalid");
    return Object.freeze({ ok: false, errors: Object.freeze(errors), entryCount: 0, totalBytes: 0 });
  }

  const paths = new Set();
  let totalBytes = 0;
  for (const entry of value.entries) {
    if (!plainRecord(entry) || !hasOnlyKeys(entry, ENTRY_KEYS)) {
      errors.push("entry-shape-invalid");
      continue;
    }
    if (!validRelativePath(entry.path)) errors.push("entry-path-invalid");
    else if (paths.has(entry.path)) errors.push("entry-path-duplicate");
    else paths.add(entry.path);
    const target = getBackupTarget(entry.targetId);
    if (!target || !isManifestTargetAllowed(entry.targetId)) errors.push("entry-target-unsupported");
    else {
      if (target.category !== entry.category) errors.push("entry-category-unsupported");
      if (typeof entry.path === "string" && !entry.path.startsWith(`bundle/${entry.targetId}/`)) errors.push("entry-target-mismatch");
    }
    if (!Number.isSafeInteger(entry.documentCount) || entry.documentCount < 0) errors.push("entry-document-count-invalid");
    if (!Number.isSafeInteger(entry.sizeBytes) || entry.sizeBytes < 0) errors.push("entry-size-invalid");
    else {
      totalBytes += entry.sizeBytes;
      if (!Number.isSafeInteger(totalBytes)) errors.push("total-size-overflow");
    }
    if (typeof entry.sha256 !== "string" || !SHA256.test(entry.sha256)) errors.push("entry-checksum-format-invalid");
  }
  return Object.freeze({
    ok: errors.length === 0,
    errors: Object.freeze([...new Set(errors)]),
    entryCount: paths.size,
    totalBytes,
  });
}

export function createBackupRestoreDryRun(value) {
  const validation = validateBackupManifest(value);
  return Object.freeze({
    acceptedForReview: validation.ok,
    manifestVersion: validation.ok ? value.version : null,
    serviceId: validation.ok ? value.serviceId : null,
    entryCount: validation.entryCount,
    totalBytes: validation.totalBytes,
    errors: validation.errors,
    operations: Object.freeze([]),
    applyAllowed: false,
    requiresManualApproval: true,
    checksumContentVerified: false,
    sourceFilesRead: false,
    dataWritten: false,
  });
}
