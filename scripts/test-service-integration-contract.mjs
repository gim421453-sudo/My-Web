import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  canContinueMyWebIndependently,
  createCombinedSyntheticManifest,
  createMockIntegrationProvider,
  getIntegrationTargetPresets,
  getIntegrationServiceRegistry,
  normalizeIntegrationTargetSelection,
  runMockIntegrationBackup,
} from "./service-integration-contract.mjs";

const serviceUi = readFileSync(new URL("../src/app-next/AppNextSyntheticServiceIntegrationPreview.tsx", import.meta.url), "utf8");
const adminUi = readFileSync(new URL("../src/app-next/AppNextAdminAccessPreview.tsx", import.meta.url), "utf8");

const requestId = "fixture-run-contract-1";
const provider = (serviceId, mode = "success", extra = {}) => createMockIntegrationProvider(serviceId, { mode, ...extra });

test("registry contains MY WEB, Record and Chat without claiming unverified connections", () => {
  const registry = getIntegrationServiceRegistry();
  assert.deepEqual(registry.services.map((item) => item.id), ["my-web", "record", "chat"]);
  assert.equal(registry.services.find((item) => item.id === "my-web").status, "UNKNOWN");
  assert.ok(registry.services.filter((item) => item.id !== "my-web").every((item) => item.status === "DISCONNECTED"));
  assert.equal(registry.performsNetworkCalls, false);
  assert.equal(registry.performsAuthentication, false);
  assert.equal(registry.readsOtherRepositories, false);
});

test("selection supports MY WEB only and each Record/Chat combination", async () => {
  for (const selectedServiceIds of [["my-web"], ["my-web", "record"], ["my-web", "chat"], ["my-web", "record", "chat"]]) {
    const providers = Object.fromEntries(selectedServiceIds.map((id) => [id, provider(id)]));
    const result = await runMockIntegrationBackup({ selectedServiceIds, providers, requestId });
    assert.equal(result.status, "SUCCESS");
    assert.deepEqual(result.serviceResults.map((item) => item.serviceId), selectedServiceIds);
    assert.equal(result.networkCalls, 0);
  }
  assert.deepEqual(normalizeIntegrationTargetSelection(["chat", "my-web"]), ["my-web", "chat"]);
  assert.deepEqual(getIntegrationTargetPresets().map(({ serviceIds }) => [...serviceIds]), [["my-web"], ["my-web", "record"], ["my-web", "chat"], ["my-web", "record", "chat"]]);
});

test("unselected services are not called", async () => {
  const web = provider("my-web");
  const record = provider("record");
  const result = await runMockIntegrationBackup({ selectedServiceIds: ["my-web"], providers: { "my-web": web, record }, requestId });
  assert.equal(result.status, "SUCCESS");
  assert.equal(web.callCount, 1);
  assert.equal(record.callCount, 0);
});

test("MY WEB success plus Record failure is partial and does not contaminate MY WEB result", async () => {
  const result = await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "record"], providers: { "my-web": provider("my-web"), record: provider("record", "fail") }, requestId });
  assert.equal(result.status, "PARTIAL");
  assert.equal(result.serviceResults.find((item) => item.serviceId === "my-web").status, "SUCCESS");
  assert.equal(result.serviceResults.find((item) => item.serviceId === "record").status, "FAILED");
  assert.deepEqual(canContinueMyWebIndependently(result), { myWebResult: "SUCCESS", unaffectedByOtherServiceFailure: true, externalErrorPropagation: false });
});

test("Record-only and Chat-only target configurations are blocked before any provider call", async () => {
  for (const selectedServiceIds of [["record"], ["chat"], ["record", "chat"], []]) {
    const providers = Object.fromEntries(["my-web", "record", "chat"].map((id) => [id, provider(id)]));
    const result = await runMockIntegrationBackup({ selectedServiceIds, providers, requestId });
    assert.equal(result.status, "BLOCKED");
    assert.ok(Object.values(providers).every((item) => item.callCount === 0));
  }
});

test("authentication, timeout, and multiple service failures are classified accurately", async () => {
  const auth = await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "record"], providers: { "my-web": provider("my-web"), record: provider("record", "auth") }, requestId });
  assert.equal(auth.serviceResults[1].status, "AUTH_REQUIRED");
  const timeout = await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "chat"], providers: { "my-web": provider("my-web"), chat: provider("chat", "timeout") }, requestId });
  assert.equal(timeout.serviceResults[1].status, "UNAVAILABLE");
  const failed = await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "record", "chat"], providers: { "my-web": provider("my-web", "fail"), record: provider("record", "fail"), chat: provider("chat", "auth") }, requestId });
  assert.equal(failed.status, "FAILED");
});

test("partial service success is not reported as complete and is not recoverable", async () => {
  const partial = await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "chat"], providers: { "my-web": provider("my-web"), chat: provider("chat", "partial") }, requestId });
  assert.equal(partial.status, "PARTIAL");
  const manifest = createCombinedSyntheticManifest(partial, { groupId: "fixture-group-partial" });
  assert.equal(manifest.manifest.overallStatus, "PARTIAL");
  assert.equal(manifest.manifest.services[1].restoreRange, "UNAVAILABLE");
  assert.equal(manifest.manifest.restoreApplyAllowed, false);
});

test("service version mismatch blocks restore scope and is visible in combined manifest", async () => {
  const result = await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "record"], providers: { "my-web": provider("my-web"), record: provider("record", "version-mismatch", { schemaVersion: 9 }) }, requestId });
  assert.equal(result.status, "PARTIAL");
  assert.equal(result.serviceResults.find((item) => item.serviceId === "record").status, "VERSION_MISMATCH");
  const manifest = createCombinedSyntheticManifest(result, { groupId: "fixture-group-version" });
  assert.equal(manifest.manifest.services.find((item) => item.serviceId === "record").restoreRange, "UNAVAILABLE");
});

test("combined manifest binds service IDs, schema, validation, counts, sizes, references and partial state", async () => {
  const result = await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "record"], providers: { "my-web": provider("my-web"), record: provider("record") }, requestId });
  const manifest = createCombinedSyntheticManifest(result, {
    groupId: "fixture-group-valid",
    crossServiceReferences: [{ fromService: "my-web", toService: "record", referenceType: "fixture-link", secret: "must-not-copy" }],
  });
  assert.equal(manifest.valid, true);
  assert.equal(manifest.manifest.scope, "synthetic");
  assert.equal(manifest.manifest.services[1].schemaVersion, 1);
  assert.equal(manifest.manifest.services[1].documentCount, 3);
  assert.equal(manifest.manifest.services[1].fileSizeBytes, 1024);
  assert.equal(manifest.manifest.crossServiceReferences.length, 1);
  assert.deepEqual(manifest.manifest.crossServiceReferences[0], { fromService: "my-web", toService: "record", referenceType: "fixture-link" });
  assert.equal(manifest.manifest.collectedExternalData, false);
  assert.equal(createCombinedSyntheticManifest(result, { groupId: "fixture-group-bad", crossServiceReferences: [{ fromService: "chat", toService: "record", referenceType: "not-selected" }] }).valid, false);
  assert.equal(createCombinedSyntheticManifest({ status: "SUCCESS", serviceResults: [{ serviceId: "unknown", status: "SUCCESS" }] }, { groupId: "fixture-group-forged" }).valid, false);
});

test("invalid selection and non-mock providers are blocked before provider invocation", async () => {
  const record = provider("record");
  assert.equal((await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "record", "record"], providers: { "my-web": provider("my-web"), record }, requestId })).status, "BLOCKED");
  assert.equal((await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "record"], providers: { "my-web": provider("my-web"), record: { serviceId: "record", createBackup: async () => ({ status: "SUCCESS" }) } }, requestId })).status, "BLOCKED");
  assert.equal(record.callCount, 0);
  assert.equal((await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "record"], providers: { "my-web": provider("my-web"), record }, requestId: "live-run" })).status, "BLOCKED");
});

test("all mock outcomes preserve zero network calls and disable restore apply", async () => {
  for (const mode of ["success", "fail", "auth", "timeout", "version-mismatch", "partial"]) {
    const result = await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "chat"], providers: { "my-web": provider("my-web"), chat: provider("chat", mode) }, requestId });
    assert.equal(result.networkCalls, 0);
    assert.equal(result.restoreApplyAllowed, false);
  }
});

test("service integration UI stays protected and makes mock-only state explicit", () => {
  assert.match(adminUi, /<AppNextSyntheticServiceIntegrationPreview\s*\/>/);
  assert.match(serviceUi, /MOCK ONLY · NO AUTH/);
  assert.match(serviceUi, /실제 연결이나 실제 백업 성공을 뜻하지 않습니다/);
  assert.match(serviceUi, /합성 백업 대상 preset/);
  assert.match(serviceUi, /disabled=\{service.id === "my-web"\}/);
  assert.doesNotMatch(serviceUi, /firebase\/firestore|firebase\/functions|@firebase|fetch\(|localStorage|sessionStorage|accessToken/);
});

test("provider results and combined manifest reject mismatched service, invalid metadata and inconsistent totals", async () => {
  const validWeb = provider("my-web");
  const invalidRecord = { serviceId: "record", isMock: true, callCount: 0, async createBackup() { return { serviceId: "chat", status: "SUCCESS", code: null, schemaVersion: 1, documentCount: -1, sizeBytes: 10, validation: "PASS" }; } };
  const result = await runMockIntegrationBackup({ selectedServiceIds: ["my-web", "record"], providers: { "my-web": validWeb, record: invalidRecord }, requestId });
  assert.equal(result.status, "PARTIAL");
  assert.equal(result.serviceResults[1].status, "UNAVAILABLE");
  assert.equal(result.serviceResults[1].code, "mock-provider-result-invalid");
  assert.equal(createCombinedSyntheticManifest({ ...result, status: "SUCCESS" }, { groupId: "fixture-group-inconsistent" }).valid, false);
  assert.equal(createCombinedSyntheticManifest({ status: "SUCCESS", serviceResults: [{ serviceId: "record", status: "SUCCESS", schemaVersion: 1, documentCount: 1, sizeBytes: 1, validation: "PASS" }] }, { groupId: "fixture-group-no-web" }).valid, false);
});
