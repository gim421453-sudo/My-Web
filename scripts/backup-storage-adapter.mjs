import { createHash } from "node:crypto";
import { Buffer } from "node:buffer";

const OBJECT_NAME = /^fixture\/[A-Za-z0-9][A-Za-z0-9._-]{0,79}\.json$/;
const SHA256 = /^[a-f0-9]{64}$/;

function bytesOf(value) {
  if (typeof value === "string") return new Uint8Array(Buffer.from(value, "utf8"));
  if (value instanceof Uint8Array) return new Uint8Array(value);
  return null;
}

function digest(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function validObjectName(name) {
  return typeof name === "string" && OBJECT_NAME.test(name);
}

/** A process-memory-only adapter for synthetic fixtures; it never accesses disk or browser storage. */
export function createMemoryBackupStorageAdapter({ id = "memory-fixture", maxObjectBytes = 1024 * 1024, failOn = [] } = {}) {
  if (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,60}$/.test(id)) throw new TypeError("adapter-id-invalid");
  if (!Number.isSafeInteger(maxObjectBytes) || maxObjectBytes < 0) throw new TypeError("object-size-limit-invalid");
  const failures = new Set(failOn);
  const objects = new Map();
  const failed = (method) => failures.has(method);

  return Object.freeze({
    id,
    scope: "synthetic-memory-only",
    async list(prefix = "fixture/") {
      if (failed("list")) return Object.freeze({ ok: false, code: "adapter-list-failed", items: Object.freeze([]) });
      if (typeof prefix !== "string" || !prefix.startsWith("fixture/")) return Object.freeze({ ok: false, code: "fixture-prefix-required", items: Object.freeze([]) });
      const items = [...objects.entries()].filter(([name]) => name.startsWith(prefix)).map(([name, bytes]) => Object.freeze({ objectName: name, sizeBytes: bytes.length, sha256: digest(bytes) }));
      return Object.freeze({ ok: true, code: null, items: Object.freeze(items) });
    },
    async getMetadata(objectName) {
      if (!validObjectName(objectName)) return Object.freeze({ ok: false, code: "fixture-object-name-invalid", metadata: null });
      if (failed("getMetadata")) return Object.freeze({ ok: false, code: "adapter-metadata-failed", metadata: null });
      const bytes = objects.get(objectName);
      return Object.freeze({ ok: Boolean(bytes), code: bytes ? null : "object-not-found", metadata: bytes ? Object.freeze({ objectName, sizeBytes: bytes.length, sha256: digest(bytes) }) : null });
    },
    async read(objectName) {
      if (!validObjectName(objectName)) return Object.freeze({ ok: false, code: "fixture-object-name-invalid", bytes: null });
      if (failed("read")) return Object.freeze({ ok: false, code: "adapter-read-failed", bytes: null });
      const bytes = objects.get(objectName);
      return Object.freeze({ ok: Boolean(bytes), code: bytes ? null : "object-not-found", bytes: bytes ? new Uint8Array(bytes) : null });
    },
    async write(objectName, value) {
      if (!validObjectName(objectName)) return Object.freeze({ ok: false, code: "fixture-object-name-invalid", created: false, idempotent: false });
      if (failed("write")) return Object.freeze({ ok: false, code: "adapter-write-failed", created: false, idempotent: false });
      const bytes = bytesOf(value);
      if (!bytes) return Object.freeze({ ok: false, code: "object-content-invalid", created: false, idempotent: false });
      if (bytes.length > maxObjectBytes) return Object.freeze({ ok: false, code: "object-size-limit-exceeded", created: false, idempotent: false });
      const existing = objects.get(objectName);
      if (existing) {
        const same = existing.length === bytes.length && existing.every((byte, index) => byte === bytes[index]);
        return Object.freeze({ ok: same, code: same ? null : "object-conflict-protected", created: false, idempotent: same });
      }
      objects.set(objectName, bytes);
      return Object.freeze({ ok: true, code: null, created: true, idempotent: false });
    },
    async verify(objectName, expectedSha256) {
      if (!validObjectName(objectName) || typeof expectedSha256 !== "string" || !SHA256.test(expectedSha256)) return Object.freeze({ ok: false, code: "verification-input-invalid", verified: false });
      if (failed("verify")) return Object.freeze({ ok: false, code: "adapter-verify-failed", verified: false });
      const bytes = objects.get(objectName);
      if (!bytes) return Object.freeze({ ok: false, code: "object-not-found", verified: false });
      const verified = digest(bytes) === expectedSha256;
      return Object.freeze({ ok: verified, code: verified ? null : "checksum-mismatch", verified });
    },
    async exists(objectName) {
      if (!validObjectName(objectName)) return Object.freeze({ ok: false, code: "fixture-object-name-invalid", exists: false });
      if (failed("exists")) return Object.freeze({ ok: false, code: "adapter-exists-failed", exists: false });
      return Object.freeze({ ok: true, code: null, exists: objects.has(objectName) });
    },
    async delete(objectName) {
      if (!validObjectName(objectName)) return Object.freeze({ ok: false, code: "fixture-object-name-invalid", deleted: false });
      if (failed("delete")) return Object.freeze({ ok: false, code: "adapter-delete-failed", deleted: false });
      return Object.freeze({ ok: true, code: null, deleted: objects.delete(objectName) });
    },
  });
}

/** Write a synthetic fixture to each adapter and report partial outcomes honestly. */
export async function writeSyntheticBackupToStores(adapters, objectName, content) {
  if (!Array.isArray(adapters) || adapters.length < 1 || adapters.length > 5 || adapters.some((adapter) => adapter?.scope !== "synthetic-memory-only")) {
    return Object.freeze({ status: "BLOCKED", replicated: false, stores: Object.freeze([]), code: "synthetic-adapters-required" });
  }
  const results = await Promise.all(adapters.map(async (adapter) => {
    try {
      const result = await adapter.write(objectName, content);
      return Object.freeze({ store: adapter.id, ok: result.ok, code: result.code });
    } catch {
      return Object.freeze({ store: adapter.id, ok: false, code: "adapter-operation-failed" });
    }
  }));
  const successCount = results.filter((result) => result.ok).length;
  const replicated = successCount === results.length;
  return Object.freeze({
    status: replicated ? "COMPLETE_SYNTHETIC" : successCount > 0 ? "PARTIAL_SYNTHETIC" : "FAILED_SYNTHETIC",
    replicated,
    stores: Object.freeze(results),
    code: replicated ? null : successCount > 0 ? "partial-store-write" : "all-store-writes-failed",
  });
}

/** Facts about the in-memory adapter; remote provider details deliberately remain unverified. */
export function getBackupStorageCapabilityMatrix() {
  const local = Object.freeze({
    provider: "process-memory Local/Mock",
    status: "SYNTHETIC_ONLY",
    maxObjectBytes: "configured per adapter",
    list: "supported",
    checksum: "SHA-256 in memory",
    versioning: "not supported",
    delete: "fixture objects only",
    objectNames: "fixture/<safe-id>.json",
    connectionErrors: "simulated",
    retry: "caller-controlled retry with idempotent create-if-absent",
    partialUpload: "not applicable; memory write is atomic in this adapter",
    permissions: "process-local only",
  });
  const remoteProviders = ["Google Drive", "Cloudflare R2", "Backblaze B2", "Google Cloud Storage"].map((provider) => Object.freeze({
    provider,
    status: "NOT_VERIFIED",
    maxObjectBytes: "NOT_VERIFIED",
    list: "NOT_VERIFIED",
    checksum: "NOT_VERIFIED",
    versioning: "NOT_VERIFIED",
    delete: "NOT_VERIFIED",
    objectNames: "NOT_VERIFIED",
    connectionErrors: "NOT_VERIFIED",
    retry: "NOT_VERIFIED",
    partialUpload: "NOT_VERIFIED",
    permissions: "NOT_VERIFIED",
  }));
  return Object.freeze([local, ...remoteProviders]);
}
