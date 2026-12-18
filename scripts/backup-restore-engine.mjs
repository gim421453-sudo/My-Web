import { createHash } from "node:crypto";
import { getBackupTarget, isManifestTargetAllowed } from "./backup-target-registry.mjs";
import { withSyntheticRestoreTransaction } from "./backup-restore-emulator-adapter.mjs";

const SAFE_ID = /^fixture-[A-Za-z0-9][A-Za-z0-9._-]{0,74}$/;
const SAFE_WORKSPACE = /^fixture-workspace-[A-Za-z0-9_-]{1,60}$/;
const SAFE_BUNDLE = /^fixture-bundle-[A-Za-z0-9_-]{1,60}$/;
const SENSITIVE_KEY = /(?:token|password|secret|credential|private.?key|invite.?code|api.?key|authorization|session)/i;
const DOCUMENT_KEYS = new Set(["targetId", "documentId", "workspaceId", "schemaVersion", "contentHash", "data"]);

function canonical(value, seen = new WeakSet()) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) {
    if (seen.has(value)) throw new Error("synthetic-data-invalid");
    seen.add(value);
    const result = "[" + value.map((item) => canonical(item, seen)).join(",") + "]";
    seen.delete(value);
    return result;
  }
  if (!value || typeof value !== "object" || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)) throw new Error("synthetic-data-invalid");
  if (seen.has(value)) throw new Error("synthetic-data-invalid");
  seen.add(value);
  const keys = Object.keys(value).sort();
  if (keys.some((key) => SENSITIVE_KEY.test(key))) throw new Error("sensitive-field-detected");
  const result = "{" + keys.map((key) => JSON.stringify(key) + ":" + canonical(value[key], seen)).join(",") + "}";
  seen.delete(value);
  return result;
}

const hash = (data) => createHash("sha256").update(canonical(data), "utf8").digest("hex");

function existingMatches(existing, item) {
  try {
    return existing?.workspaceId === item.workspaceId
      && existing.schemaVersion === item.schemaVersion
      && existing.contentHash === item.contentHash
      && hash(existing.data) === item.contentHash;
  } catch {
    return false;
  }
}

function validate(input) {
  const { serviceId, scope, bundleId, workspaceId, schemaVersion, documents } = input;
  if (serviceId !== "my-web") throw new Error("service-id-unsupported");
  if (scope !== "synthetic") throw new Error("scope-not-synthetic");
  if (typeof bundleId !== "string" || !SAFE_BUNDLE.test(bundleId)) throw new Error("bundle-id-not-synthetic");
  if (typeof workspaceId !== "string" || !SAFE_WORKSPACE.test(workspaceId)) throw new Error("workspace-id-not-synthetic");
  if (!Number.isSafeInteger(schemaVersion) || schemaVersion < 1) throw new Error("schema-version-invalid");
  if (!Array.isArray(documents) || documents.length < 1 || documents.length > 400) throw new Error("documents-invalid");

  const seen = new Set();
  return documents.map((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("document-invalid");
    if (Object.keys(item).some((key) => !DOCUMENT_KEYS.has(key))) throw new Error("document-shape-invalid");
    const target = getBackupTarget(item.targetId);
    if (!target || !isManifestTargetAllowed(item.targetId) || target.category !== "firestore-export"
      || (target.sourceKind !== "firestore-subcollection" && target.id !== "workspace-documents")) throw new Error("restore-target-unsupported");
    if (typeof item.documentId !== "string" || !SAFE_ID.test(item.documentId)) throw new Error("document-id-not-synthetic");
    if (item.workspaceId !== workspaceId) throw new Error("workspace-scope-mismatch");
    if (item.schemaVersion !== schemaVersion) throw new Error("schema-mismatch");
    if (!item.data || typeof item.data !== "object" || Array.isArray(item.data)) throw new Error("document-data-invalid");
    const data = JSON.parse(canonical(item.data));
    if (data.workspaceId !== workspaceId) throw new Error("document-data-workspace-mismatch");
    const contentHash = hash(data);
    if (item.contentHash !== contentHash) throw new Error("document-content-checksum-mismatch");
    const key = item.targetId + ":" + item.documentId;
    if (seen.has(key)) throw new Error("document-duplicate");
    seen.add(key);
    return { targetId: item.targetId, documentId: item.documentId, workspaceId, schemaVersion, contentHash, data };
  });
}

const path = (workspaceId, targetId, documentId) =>
  "syntheticRestoreWorkspaces/" + workspaceId + "/documents/" + targetId + "--" + documentId;

export async function applySyntheticRestore(input) {
  const documents = validate(input ?? {});
  const { bundleId, workspaceId } = input;
  const orderedDocuments = [...documents].sort((left, right) => {
    const leftKey = `${left.targetId}:${left.documentId}`;
    const rightKey = `${right.targetId}:${right.documentId}`;
    return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
  });
  const requestHash = hash({ serviceId: input.serviceId, scope: input.scope, workspaceId, schemaVersion: input.schemaVersion, documents: orderedDocuments });
  return withSyntheticRestoreTransaction(async (transaction) => {
    const added = [];
    const unchanged = [];
    const conflicts = [];
    const writes = [];
    const operationKey = `syntheticRestoreWorkspaces/${workspaceId}/operations/${bundleId}`;
    const priorOperation = await transaction.get(operationKey);
    if (priorOperation) {
      if (priorOperation.requestHash !== requestHash || priorOperation.status !== "COMPLETED") {
        return Object.freeze({ status: "conflict", added: Object.freeze([]), unchanged: Object.freeze([]), conflicts: Object.freeze([{ reason: "request-id-payload-mismatch" }]), dataWritten: false, operationRecordWritten: false });
      }
      for (const item of orderedDocuments) {
        const key = path(workspaceId, item.targetId, item.documentId);
        const existing = await transaction.get(key);
        if (!existingMatches(existing, item) || existing.backupId !== bundleId) {
          return Object.freeze({ status: "conflict", added: Object.freeze([]), unchanged: Object.freeze([]), conflicts: Object.freeze([{ targetId: item.targetId, documentId: item.documentId, reason: "completed-operation-result-mismatch" }]), dataWritten: false, operationRecordWritten: false });
        }
        unchanged.push({ targetId: item.targetId, documentId: item.documentId });
      }
      return Object.freeze({ status: "restored", added: Object.freeze([]), unchanged: Object.freeze(unchanged), conflicts: Object.freeze([]), dataWritten: false, operationRecordWritten: false });
    }
    for (const item of orderedDocuments) {
      const key = path(workspaceId, item.targetId, item.documentId);
      const existing = await transaction.get(key);
      if (existing === null) writes.push({ key, item });
      else if (existing.workspaceId !== workspaceId) conflicts.push({ targetId: item.targetId, documentId: item.documentId, reason: "workspace-scope-mismatch" });
      else if (existingMatches(existing, item)) unchanged.push({ targetId: item.targetId, documentId: item.documentId });
      else conflicts.push({ targetId: item.targetId, documentId: item.documentId, reason: "existing-data-protected" });
    }
    if (conflicts.length) return Object.freeze({ status: "conflict", added: Object.freeze([]), unchanged: Object.freeze(unchanged), conflicts: Object.freeze(conflicts), dataWritten: false });
    for (const { key, item } of writes) {
      await transaction.create(key, { workspaceId, targetId: item.targetId, documentId: item.documentId, schemaVersion: item.schemaVersion, backupId: bundleId, contentHash: item.contentHash, data: item.data });
      added.push({ targetId: item.targetId, documentId: item.documentId });
    }
    await transaction.create(operationKey, { workspaceId, bundleId, requestHash, schemaVersion: input.schemaVersion, documentCount: orderedDocuments.length, status: "COMPLETED" });
    return Object.freeze({ status: "restored", added: Object.freeze(added), unchanged: Object.freeze(unchanged), conflicts: Object.freeze([]), dataWritten: added.length > 0, operationRecordWritten: true });
  });
}
