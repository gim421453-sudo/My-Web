export type IntegrationServiceId = "my-web" | "record" | "chat";
export type MockMode = "success" | "fail" | "auth" | "timeout" | "version-mismatch" | "partial";
export interface MockServiceResult {
  serviceId: IntegrationServiceId;
  status: "SUCCESS" | "FAILED" | "AUTH_REQUIRED" | "UNAVAILABLE" | "VERSION_MISMATCH" | "PARTIAL" | "BLOCKED";
  code: string | null;
  schemaVersion?: number;
  documentCount?: number;
  sizeBytes?: number;
  validation?: "PASS" | "WARNING";
  references?: ReadonlyArray<never>;
}
export interface MockProvider {
  readonly serviceId: IntegrationServiceId;
  readonly isMock: true;
  readonly callCount: number;
  createBackup(request: { scope: "synthetic"; requestId: string }): Promise<MockServiceResult>;
}
export interface MockRunResult {
  status: "BLOCKED" | "SUCCESS" | "PARTIAL" | "FAILED";
  serviceResults: ReadonlyArray<MockServiceResult>;
  code: string | null;
  networkCalls: 0;
  restoreApplyAllowed?: false;
}
export function getIntegrationServiceRegistry(): {
  services: ReadonlyArray<{ id: IntegrationServiceId; name: string; status: string; mockOnly: boolean; auth: string; backupCandidate: boolean; restoreCandidate: boolean; limitation: string }>;
  statuses: ReadonlyArray<string>;
  performsNetworkCalls: false;
  performsAuthentication: false;
  readsOtherRepositories: false;
};
export function normalizeIntegrationTargetSelection(selectedServiceIds: IntegrationServiceId[]): ReadonlyArray<IntegrationServiceId> | null;
export function getIntegrationTargetPresets(): ReadonlyArray<{ id: string; label: string; serviceIds: ReadonlyArray<IntegrationServiceId> }>;
export function createMockIntegrationProvider(serviceId: IntegrationServiceId, options?: { mode?: MockMode; schemaVersion?: number; documentCount?: number; sizeBytes?: number }): MockProvider;
export function runMockIntegrationBackup(input: { selectedServiceIds: IntegrationServiceId[]; providers: Partial<Record<IntegrationServiceId, MockProvider>>; requestId: string }): Promise<MockRunResult>;
export function createCombinedSyntheticManifest(runResult: MockRunResult, options: { groupId: string; crossServiceReferences?: Array<{ fromService: IntegrationServiceId; toService: IntegrationServiceId; referenceType: string }> }): { valid: boolean; code: string | null; manifest: null | { scope: "synthetic"; groupId: string; overallStatus: string; services: ReadonlyArray<Record<string, unknown>>; crossServiceReferences: ReadonlyArray<Record<string, string>>; restoreApplyAllowed: false; collectedExternalData: false } };
export function canContinueMyWebIndependently(runResult: MockRunResult): { myWebResult: string; unaffectedByOtherServiceFailure: boolean; externalErrorPropagation: false };
