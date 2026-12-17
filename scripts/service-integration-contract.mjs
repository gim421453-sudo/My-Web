const SERVICE_DEFINITIONS = Object.freeze([
  Object.freeze({ id: "my-web", name: "MY WEB", status: "UNKNOWN", mockOnly: true, auth: "NOT_REQUESTED", backupCandidate: true, restoreCandidate: true, limitation: "현재 앱의 live health를 확인하지 않음" }),
  Object.freeze({ id: "record", name: "Record", status: "DISCONNECTED", mockOnly: true, auth: "NOT_CONNECTED", backupCandidate: false, restoreCandidate: false, limitation: "서비스 연결·데이터 계약 미확인" }),
  Object.freeze({ id: "chat", name: "Chat", status: "DISCONNECTED", mockOnly: true, auth: "NOT_CONNECTED", backupCandidate: false, restoreCandidate: false, limitation: "서비스 연결·데이터 계약 미확인" }),
]);
const SERVICE_IDS = new Set(SERVICE_DEFINITIONS.map((service) => service.id));
const FIXTURE_RUN_ID = /^fixture-run-[A-Za-z0-9_-]{1,60}$/;
const MODES = new Set(["success", "fail", "auth", "timeout", "version-mismatch", "partial"]);

export function getIntegrationServiceRegistry() {
  return Object.freeze({
    services: SERVICE_DEFINITIONS,
    statuses: Object.freeze(["CONNECTED", "DISCONNECTED", "UNAVAILABLE", "DEGRADED", "AUTH_REQUIRED", "UNKNOWN"]),
    performsNetworkCalls: false,
    performsAuthentication: false,
    readsOtherRepositories: false,
  });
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
  if (!Array.isArray(selectedServiceIds) || selectedServiceIds.length < 1 || selectedServiceIds.length > 3
    || new Set(selectedServiceIds).size !== selectedServiceIds.length
    || selectedServiceIds.some((id) => !SERVICE_IDS.has(id))
    || !FIXTURE_RUN_ID.test(requestId ?? "")) {
    return Object.freeze({ status: "BLOCKED", serviceResults: Object.freeze([]), code: "synthetic-selection-invalid", networkCalls: 0 });
  }
  const selectedProviders = selectedServiceIds.map((id) => providers?.[id]);
  if (selectedProviders.some((provider, index) => !provider || provider.isMock !== true || provider.serviceId !== selectedServiceIds[index])) {
    return Object.freeze({ status: "BLOCKED", serviceResults: Object.freeze([]), code: "mock-provider-required", networkCalls: 0 });
  }
  const serviceResults = await Promise.all(selectedProviders.map(async (provider) => {
    try {
      return await provider.createBackup({ scope: "synthetic", requestId });
    } catch {
      return Object.freeze({ serviceId: provider.serviceId, status: "UNAVAILABLE", code: "mock-provider-error" });
    }
  }));
  const successCount = serviceResults.filter((result) => result.status === "SUCCESS").length;
  const partialCount = serviceResults.filter((result) => result.status === "PARTIAL").length;
  const fullSuccess = successCount === serviceResults.length;
  return Object.freeze({
    status: fullSuccess ? "SUCCESS" : successCount > 0 || partialCount > 0 ? "PARTIAL" : "FAILED",
    serviceResults: Object.freeze(serviceResults),
    code: fullSuccess ? null : successCount > 0 || partialCount > 0 ? "service-backup-partial" : "service-backup-failed",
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
  const resultIds = runResult.serviceResults.map((result) => result?.serviceId);
  const resultStatuses = new Set(["SUCCESS", "FAILED", "AUTH_REQUIRED", "UNAVAILABLE", "VERSION_MISMATCH", "PARTIAL"]);
  if (resultIds.some((id) => !SERVICE_IDS.has(id)) || new Set(resultIds).size !== resultIds.length
    || runResult.serviceResults.some((result) => !resultStatuses.has(result?.status))) {
    return Object.freeze({ valid: false, code: "combined-manifest-service-result-invalid", manifest: null });
  }
  const serviceEntries = runResult.serviceResults.map((result) => Object.freeze({
    serviceId: result.serviceId,
    backupId: `fixture-${result.serviceId}-backup`,
    schemaVersion: Number.isSafeInteger(result.schemaVersion) ? result.schemaVersion : null,
    validation: result.validation ?? result.status,
    documentCount: Number.isSafeInteger(result.documentCount) ? result.documentCount : 0,
    fileSizeBytes: Number.isSafeInteger(result.sizeBytes) ? result.sizeBytes : 0,
    restoreRange: result.status === "SUCCESS" && result.validation === "PASS" ? "SYNTHETIC_REVIEW_ONLY" : "UNAVAILABLE",
  }));
  const selectedIds = new Set(runResult.serviceResults.map((result) => result.serviceId));
  const validReferences = Array.isArray(crossServiceReferences) && crossServiceReferences.length <= 100
    && crossServiceReferences.every((reference) => reference && selectedIds.has(reference.fromService) && selectedIds.has(reference.toService)
      && reference.fromService !== reference.toService && typeof reference.referenceType === "string" && /^[a-z][a-z0-9-]{0,39}$/.test(reference.referenceType));
  if (!validReferences) return Object.freeze({ valid: false, code: "cross-service-reference-invalid", manifest: null });
  const manifest = Object.freeze({
    scope: "synthetic",
    groupId,
    overallStatus: runResult.status,
    services: Object.freeze(serviceEntries),
    crossServiceReferences: Object.freeze(crossServiceReferences.map((reference) => Object.freeze({ ...reference }))),
    restoreApplyAllowed: false,
    collectedExternalData: false,
  });
  return Object.freeze({ valid: true, code: null, manifest });
}

export function canContinueMyWebIndependently(runResult) {
  const myWeb = runResult?.serviceResults?.find((result) => result.serviceId === "my-web");
  return Object.freeze({
    myWebResult: myWeb?.status ?? "NOT_SELECTED",
    unaffectedByOtherServiceFailure: myWeb?.status === "SUCCESS",
    externalErrorPropagation: false,
  });
}
