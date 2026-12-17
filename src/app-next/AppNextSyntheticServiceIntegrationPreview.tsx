import { useState } from "react";
import {
  canContinueMyWebIndependently,
  createCombinedSyntheticManifest,
  createMockIntegrationProvider,
  getIntegrationTargetPresets,
  getIntegrationServiceRegistry,
  runMockIntegrationBackup,
  type IntegrationServiceId,
  type MockMode,
  type MockRunResult,
} from "../../scripts/service-integration-contract.mjs";

const REGISTRY = getIntegrationServiceRegistry();
const TARGET_PRESETS = getIntegrationTargetPresets();
const MODES: MockMode[] = ["success", "fail", "auth", "timeout", "version-mismatch", "partial"];

export function AppNextSyntheticServiceIntegrationPreview() {
  const [selected, setSelected] = useState<IntegrationServiceId[]>(["my-web"]);
  const [modes, setModes] = useState<Record<IntegrationServiceId, MockMode>>({ "my-web": "success", record: "success", chat: "success" });
  const [result, setResult] = useState<MockRunResult | null>(null);
  const [manifest, setManifest] = useState<ReturnType<typeof createCombinedSyntheticManifest>["manifest"]>(null);
  const [busy, setBusy] = useState(false);

  function toggleService(serviceId: IntegrationServiceId) {
    if (serviceId === "my-web") return;
    setSelected((current) => current.includes(serviceId) ? current.filter((value) => value !== serviceId) : [...current, serviceId]);
    setResult(null);
    setManifest(null);
  }

  function selectPreset(serviceIds: readonly IntegrationServiceId[]) {
    setSelected([...serviceIds]);
    setResult(null);
    setManifest(null);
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
    } finally {
      setBusy(false);
    }
  }

  const independent = result ? canContinueMyWebIndependently(result) : null;

  return (
    <section className="app-next-panel backup-preview" aria-labelledby="synthetic-services-title">
      <div className="app-next-section-head"><div><h2 id="synthetic-services-title">Synthetic service integration preview</h2><p>MY WEB·Record·Chat용 mock 계약입니다. 다른 프로젝트 저장소와 실제 service endpoint를 열지 않습니다.</p></div><span className="app-next-badge app-next-warning">MOCK ONLY · NO AUTH</span></div>
      <div className="backup-preview-table-wrap"><table className="backup-preview-table"><thead><tr><th>서비스</th><th>현재 상태</th><th>연결 / 인증</th><th>백업 / 복구</th><th>제한</th></tr></thead><tbody>{REGISTRY.services.map((service) => <tr key={service.id}><td>{service.name}</td><td>{service.status}</td><td>연결하지 않음 · 인증 요청 없음</td><td>{service.backupCandidate ? "MY WEB synthetic" : "Mock test only"} / 운영 복구 미지원</td><td>{service.limitation}</td></tr>)}</tbody></table></div>

      <fieldset className="backup-preview-plan"><legend>합성 백업 대상과 provider 결과</legend><p>MY WEB을 기준 대상으로 고정하고 Record와 Chat은 선택한 경우에만 Mock provider를 실행합니다.</p><div className="backup-preview-toolbar" role="group" aria-label="합성 백업 대상 preset">{TARGET_PRESETS.map((preset) => <button type="button" key={preset.id} aria-pressed={preset.serviceIds.length === selected.length && preset.serviceIds.every((id) => selected.includes(id))} onClick={() => selectPreset(preset.serviceIds)}>{preset.label}</button>)}</div><div className="backup-preview-toolbar">{REGISTRY.services.map((service) => <label className="backup-preview-check" key={service.id}><input type="checkbox" checked={selected.includes(service.id as IntegrationServiceId)} disabled={service.id === "my-web"} onChange={() => toggleService(service.id as IntegrationServiceId)} />{service.name}{service.id === "my-web" ? " · 필수" : ""}</label>)}</div>
        <div className="backup-preview-toolbar">{REGISTRY.services.filter((service) => selected.includes(service.id as IntegrationServiceId)).map((service) => <label key={service.id}>{service.name} mock 결과<select value={modes[service.id as IntegrationServiceId]} onChange={(event) => setModes((current) => ({ ...current, [service.id]: event.target.value as MockMode }))}>{MODES.map((mode) => <option key={mode}>{mode}</option>)}</select></label>)}</div>
        <button type="button" onClick={() => void runPreview()} disabled={busy || selected.length === 0}>{busy ? "검증 중…" : "Mock 실행 미리보기"}</button>
      </fieldset>

      {result && <div className="backup-preview-detail" role="status"><h3>통합 실행 결과 · {result.status}</h3><p>요청은 합성 provider에만 전달 · network calls: {result.networkCalls} · restore apply: {result.restoreApplyAllowed ? "가능" : "차단"}</p><div className="backup-preview-table-wrap"><table className="backup-preview-table"><thead><tr><th>서비스</th><th>Mock 결과</th><th>schema</th><th>문서 / 크기</th><th>검증</th><th>복구 범위</th></tr></thead><tbody>{result.serviceResults.map((item) => <tr key={item.serviceId}><td>{item.serviceId}</td><td>{item.status}{item.code ? ` · ${item.code}` : ""}</td><td>{item.schemaVersion ?? "UNKNOWN"}</td><td>{item.documentCount ?? 0} / {item.sizeBytes ?? 0} bytes</td><td>{item.validation ?? "NOT_VERIFIED"}</td><td>{item.status === "SUCCESS" && item.validation === "PASS" ? "synthetic review only" : "UNAVAILABLE"}</td></tr>)}</tbody></table></div>
        {manifest && <p>합성 group manifest: {manifest.overallStatus} · {manifest.services.length} service entries · external data collected: {manifest.collectedExternalData ? "예" : "아니요"}</p>}
        {independent && <p>MY WEB 분리 상태: {independent.myWebResult} · 다른 서비스 장애 전파: 없음</p>}
      </div>}
      <p className="app-next-message">현재 registry 상태는 CONNECTED가 아닙니다. UI의 mock success는 실제 연결이나 실제 백업 성공을 뜻하지 않습니다. SSO/OAuth/token 발급·계정 병합·외부 복구는 없습니다.</p>
    </section>
  );
}
