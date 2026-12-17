import { useState } from "react";
import {
  canContinueMyWebIndependently,
  createPartialRecoveryPreview,
  createCombinedSyntheticManifest,
  createMockIntegrationProvider,
  getIntegrationCapabilityMatrix,
  getIntegrationTargetPresets,
  getIntegrationServiceRegistry,
  runMockIntegrationBackup,
  type IntegrationServiceId,
  type MockMode,
  type MockRunResult,
} from "../../scripts/service-integration-contract.mjs";

const REGISTRY = getIntegrationServiceRegistry();
const CAPABILITIES = getIntegrationCapabilityMatrix();
const TARGET_PRESETS = getIntegrationTargetPresets();
const MODES: MockMode[] = ["success", "fail", "auth", "timeout", "version-mismatch", "partial"];

export function AppNextSyntheticServiceIntegrationPreview() {
  const [selected, setSelected] = useState<IntegrationServiceId[]>(["my-web"]);
  const [modes, setModes] = useState<Record<IntegrationServiceId, MockMode>>({ "my-web": "success", record: "success", chat: "success" });
  const [result, setResult] = useState<MockRunResult | null>(null);
  const [manifest, setManifest] = useState<ReturnType<typeof createCombinedSyntheticManifest>["manifest"]>(null);
  const [recoverySelected, setRecoverySelected] = useState<IntegrationServiceId[]>(["my-web"]);
  const [recoveryPreview, setRecoveryPreview] = useState<ReturnType<typeof createPartialRecoveryPreview> | null>(null);
  const [busy, setBusy] = useState(false);

  function toggleService(serviceId: IntegrationServiceId) {
    if (serviceId === "my-web") return;
    setSelected((current) => current.includes(serviceId) ? current.filter((value) => value !== serviceId) : [...current, serviceId]);
    setResult(null);
    setManifest(null);
    setRecoverySelected(["my-web"]);
    setRecoveryPreview(null);
  }

  function selectPreset(serviceIds: readonly IntegrationServiceId[]) {
    setSelected([...serviceIds]);
    setResult(null);
    setManifest(null);
    setRecoverySelected(["my-web"]);
    setRecoveryPreview(null);
  }

  async function runPreview() {
    if (selected.length === 0 || busy) return;
    setBusy(true);
    try {
      const providers = Object.fromEntries(selected.map((serviceId) => [serviceId, createMockIntegrationProvider(serviceId, { mode: modes[serviceId] })])) as Partial<Record<IntegrationServiceId, ReturnType<typeof createMockIntegrationProvider>>>;
      const requestId = `fixture-run-${Date.now()}`;
      const next = await runMockIntegrationBackup({ selectedServiceIds: selected, providers, requestId });
      setResult(next);
      const combined = createCombinedSyntheticManifest(next, { groupId: `fixture-group-${Date.now()}` });
      setManifest(combined.manifest);
      setRecoverySelected(["my-web"]);
      setRecoveryPreview(null);
    } finally {
      setBusy(false);
    }
  }

  function runRecoveryPreview() {
    if (!manifest || recoverySelected.length === 0) return;
    setRecoveryPreview(createPartialRecoveryPreview(manifest, { requestedServiceIds: recoverySelected }));
  }

  function toggleRecoveryService(serviceId: IntegrationServiceId) {
    setRecoverySelected((current) => current.includes(serviceId) ? current.filter((id) => id !== serviceId) : [...current, serviceId]);
    setRecoveryPreview(null);
  }

  const independent = result ? canContinueMyWebIndependently(result) : null;

  return (
    <section className="app-next-panel backup-preview" aria-labelledby="synthetic-services-title">
      <div className="app-next-section-head"><div><h2 id="synthetic-services-title">Synthetic service integration preview</h2><p>MY WEB·Record·Chat용 mock 계약입니다. 다른 프로젝트 저장소와 실제 service endpoint를 열지 않습니다.</p></div><span className="app-next-badge app-next-warning">MOCK ONLY · NO AUTH</span></div>
      <h3>Mock capability matrix</h3><div className="backup-preview-table-wrap"><table className="backup-preview-table"><thead><tr><th>서비스</th><th>현재 연결</th><th>백업 범위</th><th>복구 범위</th><th>인증 / 저장</th><th>제한</th></tr></thead><tbody>{CAPABILITIES.services.map((capability) => { const service = REGISTRY.services.find((item) => item.id === capability.serviceId); return <tr key={capability.serviceId}><td>{service?.name ?? capability.serviceId}</td><td>{service?.status ?? "UNKNOWN"}</td><td>{capability.backup}</td><td>{capability.restore}</td><td>{capability.auth} / {capability.persistence}</td><td>{capability.limitation}</td></tr>; })}</tbody></table></div>

      <fieldset className="backup-preview-plan"><legend>합성 백업 대상과 provider 결과</legend><p>MY WEB을 기준 대상으로 고정하고 Record와 Chat은 선택한 경우에만 Mock provider를 실행합니다.</p><div className="backup-preview-toolbar" role="group" aria-label="합성 백업 대상 preset">{TARGET_PRESETS.map((preset) => <button type="button" key={preset.id} aria-pressed={preset.serviceIds.length === selected.length && preset.serviceIds.every((id) => selected.includes(id))} onClick={() => selectPreset(preset.serviceIds)}>{preset.label}</button>)}</div><div className="backup-preview-toolbar">{REGISTRY.services.map((service) => <label className="backup-preview-check" key={service.id}><input type="checkbox" checked={selected.includes(service.id as IntegrationServiceId)} disabled={service.id === "my-web"} onChange={() => toggleService(service.id as IntegrationServiceId)} />{service.name}{service.id === "my-web" ? " · 필수" : ""}</label>)}</div>
        <div className="backup-preview-toolbar">{REGISTRY.services.filter((service) => selected.includes(service.id as IntegrationServiceId)).map((service) => <label key={service.id}>{service.name} mock 결과<select value={modes[service.id as IntegrationServiceId]} onChange={(event) => setModes((current) => ({ ...current, [service.id]: event.target.value as MockMode }))}>{MODES.map((mode) => <option key={mode}>{mode}</option>)}</select></label>)}</div>
        <button type="button" onClick={() => void runPreview()} disabled={busy || selected.length === 0}>{busy ? "검증 중…" : "Mock 실행 미리보기"}</button>
      </fieldset>

      {result && <div className="backup-preview-detail" role="status"><h3>통합 실행 결과 · {result.status}</h3><p>요청은 합성 provider에만 전달 · network calls: {result.networkCalls} · restore apply: {result.restoreApplyAllowed ? "가능" : "차단"}</p><div className="backup-preview-table-wrap"><table className="backup-preview-table"><thead><tr><th>서비스</th><th>Mock 결과</th><th>schema</th><th>문서 / 크기</th><th>검증</th><th>복구 범위</th></tr></thead><tbody>{result.serviceResults.map((item) => <tr key={item.serviceId}><td>{item.serviceId}</td><td>{item.status}{item.code ? ` · ${item.code}` : ""}</td><td>{item.schemaVersion ?? "UNKNOWN"}</td><td>{item.documentCount ?? 0} / {item.sizeBytes ?? 0} bytes</td><td>{item.validation ?? "NOT_VERIFIED"}</td><td>{manifest?.services.find((entry) => entry.serviceId === item.serviceId)?.restoreRange ?? "UNAVAILABLE"}</td></tr>)}</tbody></table></div>
        {manifest && <p>합성 group manifest: {manifest.overallStatus} · {manifest.services.length} service entries · external data collected: {manifest.collectedExternalData ? "예" : "아니요"}</p>}
        {manifest && <fieldset className="backup-preview-plan"><legend>서비스별 부분 복구 검토 미리보기</legend><p>실제 복구를 수행하지 않습니다. MY WEB 합성 schema만 검토 대상으로 계산하고 Record/Chat 및 미검증 범위는 차단합니다.</p><div className="backup-preview-toolbar">{manifest.services.map((entry) => <label className="backup-preview-check" key={entry.serviceId}><input type="checkbox" checked={recoverySelected.includes(entry.serviceId)} onChange={() => toggleRecoveryService(entry.serviceId)} />{entry.serviceId} · {entry.restoreRange}</label>)}</div><button type="button" onClick={runRecoveryPreview} disabled={recoverySelected.length === 0}>부분 복구 미리보기</button>{recoveryPreview && <div className="backup-preview-detail" data-testid="partial-recovery-preview"><h4>검토 결과 · {recoveryPreview.status}</h4><p>apply: {recoveryPreview.applyAllowed ? "허용" : "차단"} · 기존 데이터: {recoveryPreview.plan?.existingDataPolicy ?? "검토 차단"} · 승인: {recoveryPreview.plan?.approvalStatus ?? "필요"}</p>{recoveryPreview.plan && <div className="backup-preview-table-wrap"><table className="backup-preview-table"><thead><tr><th>서비스</th><th>계획 상태</th><th>차단 사유 / 검토 범위</th><th>Schema</th></tr></thead><tbody>{recoveryPreview.plan.servicePlans.map((entry) => <tr key={entry.serviceId}><td>{entry.serviceId}</td><td>{entry.status}</td><td>{entry.reason}</td><td>{entry.schemaVersion ?? "UNKNOWN"}</td></tr>)}</tbody></table></div>}</div>}</fieldset>}
        {independent && <p>MY WEB 분리 상태: {independent.myWebResult} · 다른 서비스 장애 전파: 없음</p>}
      </div>}
      <p className="app-next-message">현재 registry 상태는 CONNECTED가 아닙니다. UI의 mock success는 실제 연결이나 실제 백업 성공을 뜻하지 않습니다. SSO/OAuth/token 발급·계정 병합·외부 복구는 없습니다.</p>
    </section>
  );
}
