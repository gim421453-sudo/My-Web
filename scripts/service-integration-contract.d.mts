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
export function getIntegrationCapabilityMatrix(): {
  services: ReadonlyArray<{ serviceId: IntegrationServiceId; backup: string; restore: string; auth: string; persistence: string; limitation: string }>;
  networkCalls: false;
  credentialsRequested: false;
  restoreApplyAllowed: false;
};
export function normalizeIntegrationTargetSelection(selectedServiceIds: IntegrationServiceId[]): ReadonlyArray<IntegrationServiceId> | null;
export function getIntegrationTargetPresets(): ReadonlyArray<{ id: string; label: string; serviceIds: ReadonlyArray<IntegrationServiceId> }>;
export function createMockIntegrationProvider(serviceId: IntegrationServiceId, options?: { mode?: MockMode; schemaVersion?: number; documentCount?: number; sizeBytes?: number }): MockProvider;
export function runMockIntegrationBackup(input: { selectedServiceIds: IntegrationServiceId[]; providers: Partial<Record<IntegrationServiceId, MockProvider>>; requestId: string }): Promise<MockRunResult>;
export interface CombinedSyntheticManifest {
  scope: "synthetic";
  groupId: string;
  overallStatus: "SUCCESS" | "PARTIAL" | "FAILED";
  services: ReadonlyArray<{ serviceId: IntegrationServiceId; backupId: string; status: MockServiceResult["status"]; schemaVersion: number | null; validation: string; documentCount: number; fileSizeBytes: number; restoreRange: string }>;
  crossServiceReferences: ReadonlyArray<{ fromService: IntegrationServiceId; toService: IntegrationServiceId; referenceType: string }>;
  restoreApplyAllowed: false;
  collectedExternalData: false;
}
export function createCombinedSyntheticManifest(runResult: MockRunResult, options: { groupId: string; crossServiceReferences?: Array<{ fromService: IntegrationServiceId; toService: IntegrationServiceId; referenceType: string }> }): { valid: boolean; code: string | null; manifest: CombinedSyntheticManifest | null };
export function validateCombinedSyntheticManifest(input: unknown): { valid: boolean; code: string | null; manifest: CombinedSyntheticManifest | null };
export type PartialRecoveryServiceStatus = "READY_FOR_REVIEW" | "BLOCKED";
export interface PartialRecoveryPlan {
  scope: "synthetic";
  groupId: string;
  status: "READY_FOR_REVIEW" | "PARTIAL" | "BLOCKED";
  requestedServiceIds: ReadonlyArray<IntegrationServiceId>;
  servicePlans: ReadonlyArray<{ serviceId: IntegrationServiceId; status: PartialRecoveryServiceStatus; reason: string; sourceStatus: string; schemaVersion: number | null; documentCount: number; fileSizeBytes: number }>;
  excludedServiceIds: ReadonlyArray<IntegrationServiceId>;
  existingDataPolicy: "PRESERVE";
  overwriteAllowed: false;
  approvalRequired: true;
  approvalStatus: "REQUIRED";
  applyAllowed: false;
  externalDataCollected: false;
}
export function createPartialRecoveryPreview(manifest: unknown, input: { requestedServiceIds: IntegrationServiceId[] }): { valid: boolean; status: "READY_FOR_REVIEW" | "PARTIAL" | "BLOCKED"; code: string | null; plan: PartialRecoveryPlan | null; applyAllowed: false };
export function canContinueMyWebIndependently(runResult: MockRunResult): { myWebResult: string; unaffectedByOtherServiceFailure: boolean; externalErrorPropagation: false };
