import { getBackupTarget, isManifestTargetAllowed } from "./backup-target-registry.mjs";

const FIXTURE_ID = /^fixture-[A-Za-z0-9][A-Za-z0-9._-]{0,74}$/;
const WORKSPACE_ID = /^fixture-workspace-[A-Za-z0-9_-]{1,60}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const SENSITIVE_FIELD = /(?:token|password|secret|credential|private.?key|invite.?code|api.?key|authorization|session)/i;
const RECORD_KEYS = new Set(["targetId", "documentId", "workspaceId", "schemaVersion", "contentHash", "fieldNames"]);

function isRecord(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null));
}

function recordKey(record) {
  return `${record.targetId}:${record.documentId}`;
}

function validRecord(record, expectedWorkspaceId) {
  if (!isRecord(record) || Object.keys(record).some((key) => !RECORD_KEYS.has(key))) return false;
  const target = getBackupTarget(record.targetId);
  return Boolean(target && isManifestTargetAllowed(record.targetId)
    && target.category === "firestore-export"
    && (target.sourceKind === "firestore-subcollection" || target.id === "workspace-documents")
    && typeof record.documentId === "string" && FIXTURE_ID.test(record.documentId)
    && record.workspaceId === expectedWorkspaceId
    && Number.isSafeInteger(record.schemaVersion) && record.schemaVersion > 0
    && typeof record.contentHash === "string" && SHA256.test(record.contentHash)
    && (record.fieldNames === undefined || Array.isArray(record.fieldNames)));
}

function frozenRecords(records) {
  return Object.freeze(records.map((record) => Object.freeze(record)));
}

/** Create a metadata-only restore plan. It never reads/writes files or databases. */
export function createRestoreDryRun({
  serviceId,
  scope,
  bundleId,
  workspaceId,
  expectedSchemaVersion,
  backupDocuments,
  currentDocuments,
} = {}) {
  const errors = [];
  const expectedAdds = [];
  const expectedModifications = [];
  const conflicts = [];
  const unchanged = [];
  if (serviceId !== "my-web") errors.push("service-id-unsupported");
  if (scope !== "synthetic") errors.push("scope-not-synthetic");
  if (typeof bundleId !== "string" || !/^fixture-bundle-[A-Za-z0-9_-]{1,60}$/.test(bundleId)) errors.push("bundle-id-not-synthetic");
  if (typeof workspaceId !== "string" || !WORKSPACE_ID.test(workspaceId)) errors.push("workspace-id-not-synthetic");
  if (!Number.isSafeInteger(expectedSchemaVersion) || expectedSchemaVersion < 1) errors.push("expected-schema-version-invalid");
  if (!Array.isArray(backupDocuments) || backupDocuments.length > 10000) errors.push("backup-documents-invalid");
  if (!Array.isArray(currentDocuments) || currentDocuments.length > 10000) errors.push("current-documents-invalid");
  if (errors.length > 0) return Object.freeze({
    eligibleForReview: false,
    errors: Object.freeze(errors),
    expectedAdds: Object.freeze([]),
    expectedModifications: Object.freeze([]),
    conflicts: Object.freeze([]),
    unchanged: Object.freeze([]),
    applyAllowed: false,
    userApprovalRequired: true,
    overwriteAllowed: false,
    rollbackPlan: "No data was changed; discard this dry-run report.",
    sourceFilesRead: false,
    documentContentRead: false,
    dataWritten: false,
  });

  const backupByKey = new Map();
  for (const record of backupDocuments) {
    if (!validRecord(record, workspaceId)) {
      errors.push("backup-document-invalid-or-out-of-scope");
      continue;
    }
    if (record.schemaVersion !== expectedSchemaVersion) errors.push("backup-schema-mismatch");
    const key = recordKey(record);
    if (backupByKey.has(key)) errors.push("backup-document-duplicate");
    else backupByKey.set(key, record);
    if (record.fieldNames?.some((field) => typeof field !== "string")) errors.push("field-names-invalid");
    if (record.fieldNames?.some((field) => typeof field === "string" && SENSITIVE_FIELD.test(field))) errors.push("sensitive-field-detected");
  }

  const currentByKey = new Map();
  const blockedKeys = new Set();
  for (const record of currentDocuments) {
    if (!validRecord(record, workspaceId)) {
      if (isRecord(record) && typeof record.targetId === "string" && typeof record.documentId === "string") {
        conflicts.push(Object.freeze({ targetId: record.targetId, documentId: record.documentId, reason: "workspace-or-record-mismatch" }));
        blockedKeys.add(recordKey(record));
      } else errors.push("current-document-invalid");
      continue;
    }
    if (record.fieldNames?.some((field) => typeof field !== "string")) errors.push("field-names-invalid");
    if (record.fieldNames?.some((field) => typeof field === "string" && SENSITIVE_FIELD.test(field))) errors.push("sensitive-field-detected");
    const key = recordKey(record);
    if (currentByKey.has(key)) errors.push("current-document-duplicate");
    else currentByKey.set(key, record);
  }

  if (errors.length === 0) {
    for (const [key, backup] of backupByKey) {
      if (blockedKeys.has(key)) continue;
      const current = currentByKey.get(key);
      const summary = Object.freeze({ targetId: backup.targetId, documentId: backup.documentId });
      if (!current) expectedAdds.push(summary);
      else if (current.schemaVersion !== expectedSchemaVersion) conflicts.push(Object.freeze({ ...summary, reason: "current-schema-mismatch" }));
      else if (current.contentHash === backup.contentHash) unchanged.push(summary);
      else expectedModifications.push(summary);
    }
  }

  return Object.freeze({
    eligibleForReview: errors.length === 0,
    errors: Object.freeze([...new Set(errors)]),
    expectedAdds: frozenRecords(expectedAdds),
    expectedModifications: frozenRecords(expectedModifications),
    conflicts: frozenRecords(conflicts),
    unchanged: frozenRecords(unchanged),
    applyAllowed: false,
    userApprovalRequired: true,
    overwriteAllowed: false,
    rollbackPlan: "No data was changed; discard this dry-run report.",
    sourceFilesRead: false,
    documentContentRead: false,
    dataWritten: false,
  });
}