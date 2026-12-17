const SERVICE_DEFINITIONS = Object.freeze([
  Object.freeze({ id: "my-web", name: "MY WEB", status: "UNKNOWN", mockOnly: true, auth: "NOT_REQUESTED", backupCandidate: true, restoreCandidate: true, limitation: "현재 앱의 live health를 확인하지 않음" }),
  Object.freeze({ id: "record", name: "Record", status: "DISCONNECTED", mockOnly: true, auth: "NOT_CONNECTED", backupCandidate: false, restoreCandidate: false, limitation: "서비스 연결·데이터 계약 미확인" }),
  Object.freeze({ id: "chat", name: "Chat", status: "DISCONNECTED", mockOnly: true, auth: "NOT_CONNECTED", backupCandidate: false, restoreCandidate: false, limitation: "서비스 연결·데이터 계약 미확인" }),
]);
const SERVICE_IDS = new Set(SERVICE_DEFINITIONS.map((service) => service.id));
const FIXTURE_RUN_ID = /^fixture-run-[A-Za-z0-9_-]{1,60}$/;
const MODES = new Set(["success", "fail", "auth", "timeout", "version-mismatch", "partial"]);
const RESULT_STATUSES = new Set(["SUCCESS", "FAILED", "AUTH_REQUIRED", "UNAVAILABLE", "VERSION_MISMATCH", "PARTIAL"]);
const CURRENT_MY_WEB_SCHEMA_VERSION = 1;
const CAPABILITY_MATRIX = Object.freeze([
  Object.freeze({ serviceId: "my-web", backup: "SYNTHETIC_CANDIDATE", restore: "SYNTHETIC_DRY_RUN", auth: "NOT_REQUESTED", persistence: "FIXTURE_ONLY", limitation: "실제 서비스/데이터 연결 및 적용 복구 없음" }),
  Object.freeze({ serviceId: "record", backup: "MOCK_ONLY", restore: "NOT_CONNECTED", auth: "NOT_CONNECTED", persistence: "FIXTURE_ONLY", limitation: "API·schema·권한 계약 미확정" }),
  Object.freeze({ serviceId: "chat", backup: "MOCK_ONLY", restore: "NOT_CONNECTED", auth: "NOT_CONNECTED", persistence: "FIXTURE_ONLY", limitation: "API·schema·권한 계약 미확정" }),
]);

function aggregateStatus(results) {
  if (results.every((result) => result.status === "SUCCESS")) return "SUCCESS";
  if (results.some((result) => result.status === "SUCCESS" || result.status === "PARTIAL")) return "PARTIAL";
  return "FAILED";
}

function normalizeProviderResult(result, expectedServiceId) {
  if (!result || typeof result !== "object" || Array.isArray(result) || result.serviceId !== expectedServiceId || !RESULT_STATUSES.has(result.status)) return null;
  const code = result.code ?? null;
  if (code !== null && (typeof code !== "string" || !/^[a-z0-9-]{1,80}$/.test(code))) return null;
  if (result.status === "SUCCESS" || result.status === "PARTIAL") {
    const expectedValidation = result.status === "SUCCESS" ? "PASS" : "WARNING";
    if (!Number.isSafeInteger(result.schemaVersion) || result.schemaVersion < 1
      || !Number.isSafeInteger(result.documentCount) || result.documentCount < 0
      || !Number.isSafeInteger(result.sizeBytes) || result.sizeBytes < 0
      || result.validation !== expectedValidation) return null;
    return Object.freeze({ serviceId: expectedServiceId, status: result.status, code, schemaVersion: result.schemaVersion,
      documentCount: result.documentCount, sizeBytes: result.sizeBytes, validation: expectedValidation, references: Object.freeze([]) });
  }
  if (result.status === "VERSION_MISMATCH" && (!Number.isSafeInteger(result.schemaVersion) || result.schemaVersion < 1)) return null;
  return Object.freeze({ serviceId: expectedServiceId, status: result.status, code,
    ...(result.status === "VERSION_MISMATCH" ? { schemaVersion: result.schemaVersion } : {}) });
}

export function getIntegrationServiceRegistry() {
  return Object.freeze({
    services: SERVICE_DEFINITIONS,
    statuses: Object.freeze(["CONNECTED", "DISCONNECTED", "UNAVAILABLE", "DEGRADED", "AUTH_REQUIRED", "UNKNOWN"]),
    performsNetworkCalls: false,
    performsAuthentication: false,
    readsOtherRepositories: false,
  });
}

export function getIntegrationCapabilityMatrix() {
  return Object.freeze({
    services: CAPABILITY_MATRIX,
    networkCalls: false,
    credentialsRequested: false,
    restoreApplyAllowed: false,
  });
}

/** Only the four documented MY WEB rooted target combinations are valid. */
export function normalizeIntegrationTargetSelection(selectedServiceIds) {
  if (!Array.isArray(selectedServiceIds) || selectedServiceIds.length < 1 || selectedServiceIds.length > SERVICE_DEFINITIONS.length
    || new Set(selectedServiceIds).size !== selectedServiceIds.length || selectedServiceIds.some((id) => !SERVICE_IDS.has(id))
    || !selectedServiceIds.includes("my-web")) return null;
  const selected = new Set(selectedServiceIds);
  return Object.freeze(SERVICE_DEFINITIONS.filter((service) => selected.has(service.id)).map((service) => service.id));
}

export function getIntegrationTargetPresets() {
  return Object.freeze([
    Object.freeze({ id: "my-web", label: "MY WEB", serviceIds: Object.freeze(["my-web"]) }),
    Object.freeze({ id: "my-web-record", label: "MY WEB + Record", serviceIds: Object.freeze(["my-web", "record"]) }),
    Object.freeze({ id: "my-web-chat", label: "MY WEB + Chat", serviceIds: Object.freeze(["my-web", "chat"]) }),
    Object.freeze({ id: "all", label: "MY WEB + Record + Chat", serviceIds: Object.freeze(["my-web", "record", "chat"]) }),
  ]);
}

/** A deterministic provider for synthetic tests only. It has no network or token support. */
export function createMockIntegrationProvider(serviceId, { mode = "success", schemaVersion = 1, documentCount = 3, sizeBytes = 1024 } = {}) {
  if (!SERVICE_IDS.has(serviceId) || !MODES.has(mode) || !Number.isSafeInteger(schemaVersion) || schemaVersion < 1
    || !Number.isSafeInteger(documentCount) || documentCount < 0 || !Number.isSafeInteger(sizeBytes) || sizeBytes < 0) {
    throw new TypeError("mock-provider-config-invalid");
  }
  let calls = 0;
  return Object.freeze({
    serviceId,
    isMock: true,
    get callCount() { return calls; },
    async createBackup(request) {
      calls += 1;
      if (!request || request.scope !== "synthetic" || !FIXTURE_RUN_ID.test(request.requestId ?? "")) return Object.freeze({ serviceId, status: "BLOCKED", code: "synthetic-request-required" });
      if (mode === "fail") return Object.freeze({ serviceId, status: "FAILED", code: "mock-service-failure" });
      if (mode === "auth") return Object.freeze({ serviceId, status: "AUTH_REQUIRED", code: "mock-auth-required" });
      if (mode === "timeout") return Object.freeze({ serviceId, status: "UNAVAILABLE", code: "mock-timeout" });
      if (mode === "version-mismatch") return Object.freeze({ serviceId, status: "VERSION_MISMATCH", code: "mock-schema-mismatch", schemaVersion });
      if (mode === "partial") return Object.freeze({ serviceId, status: "PARTIAL", code: "mock-partial-result", schemaVersion, documentCount, sizeBytes, validation: "WARNING", references: Object.freeze([]) });
      return Object.freeze({ serviceId, status: "SUCCESS", code: null, schemaVersion, documentCount, sizeBytes, validation: "PASS", references: Object.freeze([]) });
    },
  });
}

export async function runMockIntegrationBackup({ selectedServiceIds, providers, requestId } = {}) {
  const normalizedSelection = normalizeIntegrationTargetSelection(selectedServiceIds);
  if (!normalizedSelection || !FIXTURE_RUN_ID.test(requestId ?? "")) {
    return Object.freeze({ status: "BLOCKED", serviceResults: Object.freeze([]), code: "synthetic-selection-invalid", networkCalls: 0 });
  }
  const selectedProviders = normalizedSelection.map((id) => providers?.[id]);
  if (selectedProviders.some((provider, index) => !provider || provider.isMock !== true || provider.serviceId !== normalizedSelection[index] || typeof provider.createBackup !== "function")) {
    return Object.freeze({ status: "BLOCKED", serviceResults: Object.freeze([]), code: "mock-provider-required", networkCalls: 0 });
  }
  const serviceResults = await Promise.all(selectedProviders.map(async (provider) => {
    try {
      const result = normalizeProviderResult(await provider.createBackup({ scope: "synthetic", requestId }), provider.serviceId);
      return result ?? Object.freeze({ serviceId: provider.serviceId, status: "UNAVAILABLE", code: "mock-provider-result-invalid" });
    } catch {
      return Object.freeze({ serviceId: provider.serviceId, status: "UNAVAILABLE", code: "mock-provider-error" });
    }
  }));
  const status = aggregateStatus(serviceResults);
  return Object.freeze({
    status,
    serviceResults: Object.freeze(serviceResults),
    code: status === "SUCCESS" ? null : status === "PARTIAL" ? "service-backup-partial" : "service-backup-failed",
    networkCalls: 0,
    restoreApplyAllowed: false,
  });
}

export function createCombinedSyntheticManifest(runResult, { groupId, crossServiceReferences = [] } = {}) {
  if (!runResult || !["SUCCESS", "PARTIAL", "FAILED"].includes(runResult.status)
    || !Array.isArray(runResult.serviceResults) || runResult.serviceResults.length < 1 || runResult.serviceResults.length > SERVICE_DEFINITIONS.length
    || !/^fixture-group-[A-Za-z0-9_-]{1,60}$/.test(groupId ?? "")) {
    return Object.freeze({ valid: false, code: "combined-manifest-input-invalid", manifest: null });
  }
  const normalizedSelection = normalizeIntegrationTargetSelection(runResult.serviceResults.map((result) => result?.serviceId));
  const normalizedResults = normalizedSelection?.map((serviceId) => normalizeProviderResult(runResult.serviceResults.find((result) => result?.serviceId === serviceId), serviceId));
  if (!normalizedResults || normalizedResults.some((result) => !result) || aggregateStatus(normalizedResults) !== runResult.status) {
    return Object.freeze({ valid: false, code: "combined-manifest-service-result-invalid", manifest: null });
  }
  const serviceEntries = normalizedResults.map((result) => Object.freeze({
    serviceId: result.serviceId,
    backupId: `fixture-${result.serviceId}-backup`,
    status: result.status,
    schemaVersion: Number.isSafeInteger(result.schemaVersion) ? result.schemaVersion : null,
    validation: result.validation ?? result.status,
    documentCount: Number.isSafeInteger(result.documentCount) ? result.documentCount : 0,
    fileSizeBytes: Number.isSafeInteger(result.sizeBytes) ? result.sizeBytes : 0,
    restoreRange: result.serviceId === "my-web" && result.status === "SUCCESS" && result.validation === "PASS"
      && result.schemaVersion === CURRENT_MY_WEB_SCHEMA_VERSION ? "SYNTHETIC_REVIEW_ONLY" : "UNAVAILABLE",
  }));
  const selectedIds = new Set(normalizedSelection);
  const validReferences = Array.isArray(crossServiceReferences) && crossServiceReferences.length <= 100
    && crossServiceReferences.every((reference) => reference && selectedIds.has(reference.fromService) && selectedIds.has(reference.toService)
      && reference.fromService !== reference.toService && typeof reference.referenceType === "string" && /^[a-z][a-z0-9-]{0,39}$/.test(reference.referenceType));
  if (!validReferences) return Object.freeze({ valid: false, code: "cross-service-reference-invalid", manifest: null });
  const safeReferences = crossServiceReferences.map(({ fromService, toService, referenceType }) => Object.freeze({ fromService, toService, referenceType }));
  const manifest = Object.freeze({
    scope: "synthetic",
    groupId,
    overallStatus: runResult.status,
    services: Object.freeze(serviceEntries),
    crossServiceReferences: Object.freeze(safeReferences),
    restoreApplyAllowed: false,
    collectedExternalData: false,
  });
  const verified = validateCombinedSyntheticManifest(manifest);
  return verified.valid ? Object.freeze({ valid: true, code: null, manifest: verified.manifest }) : verified;
}

export function validateCombinedSyntheticManifest(input) {
  const invalid = (code) => Object.freeze({ valid: false, code, manifest: null });
  if (!input || typeof input !== "object" || Array.isArray(input)
    || input.scope !== "synthetic" || !/^fixture-group-[A-Za-z0-9_-]{1,60}$/.test(input.groupId ?? "")
    || !["SUCCESS", "PARTIAL", "FAILED"].includes(input.overallStatus)
    || input.restoreApplyAllowed !== false || input.collectedExternalData !== false
    || !Array.isArray(input.services) || input.services.length < 1 || input.services.length > SERVICE_DEFINITIONS.length
    || !Array.isArray(input.crossServiceReferences) || input.crossServiceReferences.length > 100) return invalid("combined-manifest-input-invalid");
  const ids = input.services.map((entry) => entry?.serviceId);
  const normalizedIds = normalizeIntegrationTargetSelection(ids);
  if (!normalizedIds || normalizedIds.some((id, index) => id !== ids[index])) return invalid("combined-manifest-service-selection-invalid");

  const allowedEntryKeys = new Set(["serviceId", "backupId", "status", "schemaVersion", "validation", "documentCount", "fileSizeBytes", "restoreRange"]);
  const results = [];
  const safeEntries = [];
  for (const entry of input.services) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)
      || Object.keys(entry).some((key) => !allowedEntryKeys.has(key))
      || entry.backupId !== `fixture-${entry.serviceId}-backup`
      || !RESULT_STATUSES.has(entry.status)
      || !(entry.schemaVersion === null || (Number.isSafeInteger(entry.schemaVersion) && entry.schemaVersion >= 1))
      || !Number.isSafeInteger(entry.documentCount) || entry.documentCount < 0
      || !Number.isSafeInteger(entry.fileSizeBytes) || entry.fileSizeBytes < 0) return invalid("combined-manifest-service-entry-invalid");
    const raw = {
      serviceId: entry.serviceId,
      status: entry.status,
      code: null,
      ...(entry.schemaVersion === null ? {} : { schemaVersion: entry.schemaVersion }),
      ...(entry.status === "SUCCESS" || entry.status === "PARTIAL" ? {
        documentCount: entry.documentCount,
        sizeBytes: entry.fileSizeBytes,
        validation: entry.validation,
      } : {}),
    };
    const normalized = normalizeProviderResult(raw, entry.serviceId);
    if (!normalized) return invalid("combined-manifest-service-result-invalid");
    const expectedValidation = normalized.validation ?? normalized.status;
    const expectedRestoreRange = entry.serviceId === "my-web" && normalized.status === "SUCCESS"
      && normalized.validation === "PASS" && normalized.schemaVersion === CURRENT_MY_WEB_SCHEMA_VERSION
      ? "SYNTHETIC_REVIEW_ONLY" : "UNAVAILABLE";
    if (entry.validation !== expectedValidation || entry.restoreRange !== expectedRestoreRange) return invalid("combined-manifest-capability-mismatch");
    results.push(normalized);
    safeEntries.push(Object.freeze({
      serviceId: entry.serviceId,
      backupId: entry.backupId,
      status: normalized.status,
      schemaVersion: Number.isSafeInteger(normalized.schemaVersion) ? normalized.schemaVersion : null,
      validation: expectedValidation,
      documentCount: Number.isSafeInteger(normalized.documentCount) ? normalized.documentCount : 0,
      fileSizeBytes: Number.isSafeInteger(normalized.sizeBytes) ? normalized.sizeBytes : 0,
      restoreRange: expectedRestoreRange,
    }));
  }
  if (aggregateStatus(results) !== input.overallStatus) return invalid("combined-manifest-status-mismatch");
  const selected = new Set(normalizedIds);
  const safeReferences = [];
  for (const reference of input.crossServiceReferences) {
    if (!reference || typeof reference !== "object" || Array.isArray(reference)
      || Object.keys(reference).some((key) => !["fromService", "toService", "referenceType"].includes(key))
      || !selected.has(reference.fromService) || !selected.has(reference.toService)
      || reference.fromService === reference.toService
      || typeof reference.referenceType !== "string" || !/^[a-z][a-z0-9-]{0,39}$/.test(reference.referenceType)) return invalid("cross-service-reference-invalid");
    safeReferences.push(Object.freeze({ fromService: reference.fromService, toService: reference.toService, referenceType: reference.referenceType }));
  }
  const manifest = Object.freeze({
    scope: "synthetic",
    groupId: input.groupId,
    overallStatus: input.overallStatus,
    services: Object.freeze(safeEntries),
    crossServiceReferences: Object.freeze(safeReferences),
    restoreApplyAllowed: false,
    collectedExternalData: false,
  });
  return Object.freeze({ valid: true, code: null, manifest });
}

export function createPartialRecoveryPreview(manifestInput, { requestedServiceIds } = {}) {
  const validated = validateCombinedSyntheticManifest(manifestInput);
  const invalid = (code) => Object.freeze({ valid: false, status: "BLOCKED", code, plan: null, applyAllowed: false });
  if (!validated.valid) return invalid(validated.code);
  if (!Array.isArray(requestedServiceIds) || requestedServiceIds.length < 1 || requestedServiceIds.length > SERVICE_DEFINITIONS.length
    || new Set(requestedServiceIds).size !== requestedServiceIds.length
    || requestedServiceIds.some((id) => !SERVICE_IDS.has(id))) return invalid("recovery-selection-invalid");

  const manifest = validated.manifest;
  const requestedSet = new Set(requestedServiceIds);
  const normalizedRequestedServiceIds = SERVICE_DEFINITIONS.filter((service) => requestedSet.has(service.id)).map((service) => service.id);
  const entriesByService = new Map(manifest.services.map((entry) => [entry.serviceId, entry]));
  const servicePlans = normalizedRequestedServiceIds.map((serviceId) => {
    const source = entriesByService.get(serviceId);
    let status = "BLOCKED";
    let reason = "restore-capability-not-connected";
    if (!source) reason = "service-not-in-manifest";
    else if (serviceId === "my-web" && source.status !== "SUCCESS") reason = `backup-${source.status.toLowerCase()}`;
    else if (serviceId === "my-web" && source.schemaVersion !== CURRENT_MY_WEB_SCHEMA_VERSION) reason = "schema-version-not-supported";
    else if (serviceId === "my-web" && source.validation !== "PASS") reason = "backup-validation-not-passed";
    else if (serviceId === "my-web" && source.restoreRange !== "SYNTHETIC_REVIEW_ONLY") reason = "restore-range-unavailable";
    else if (serviceId === "my-web") {
      status = "READY_FOR_REVIEW";
      reason = "synthetic-review-only";
    }
    return Object.freeze({
      serviceId,
      status,
      reason,
      sourceStatus: source?.status ?? "NOT_IN_MANIFEST",
      schemaVersion: source?.schemaVersion ?? null,
      documentCount: source?.documentCount ?? 0,
      fileSizeBytes: source?.fileSizeBytes ?? 0,
    });
  });
  const readyCount = servicePlans.filter((item) => item.status === "READY_FOR_REVIEW").length;
  const planStatus = readyCount === servicePlans.length ? "READY_FOR_REVIEW" : readyCount > 0 ? "PARTIAL" : "BLOCKED";
  const plan = Object.freeze({
    scope: "synthetic",
    groupId: manifest.groupId,
    status: planStatus,
    requestedServiceIds: Object.freeze(normalizedRequestedServiceIds),
    servicePlans: Object.freeze(servicePlans),
    excludedServiceIds: Object.freeze(manifest.services.map((entry) => entry.serviceId).filter((id) => !requestedSet.has(id))),
    existingDataPolicy: "PRESERVE",
    overwriteAllowed: false,
    approvalRequired: true,
    approvalStatus: "REQUIRED",
    applyAllowed: false,
    externalDataCollected: false,
  });
  return Object.freeze({ valid: true, status: planStatus, code: planStatus === "READY_FOR_REVIEW" ? null : "partial-recovery-review-required", plan, applyAllowed: false });
}

export function canContinueMyWebIndependently(runResult) {
  const myWeb = runResult?.serviceResults?.find((result) => result.serviceId === "my-web");
  return Object.freeze({
    myWebResult: myWeb?.status ?? "NOT_SELECTED",
    unaffectedByOtherServiceFailure: myWeb?.status === "SUCCESS",
    externalErrorPropagation: false,
  });
}
