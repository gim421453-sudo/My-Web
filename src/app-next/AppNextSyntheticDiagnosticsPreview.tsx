import { Fragment, useState } from "react";

type WorkflowState = "DETECTED" | "REQUESTED" | "ANALYZED" | "PROPOSED" | "TEST_PLAN_READY" | "APPROVAL_PENDING" | "APPROVED_SIMULATED" | "REJECTED_SIMULATED" | "APPLY_NOT_CONNECTED" | "ROLLBACK_NOT_PERFORMED" | "CLOSED";

const STEPS: { state: WorkflowState; label: string }[] = [
  { state: "DETECTED", label: "오류 감지" },
  { state: "REQUESTED", label: "진단 요청" },
  { state: "ANALYZED", label: "분석 결과 수신" },
  { state: "PROPOSED", label: "수정 제안" },
  { state: "TEST_PLAN_READY", label: "테스트 계획" },
  { state: "APPROVAL_PENDING", label: "승인 대기" },
  { state: "APPROVED_SIMULATED", label: "승인 기록(합성)" },
  { state: "APPLY_NOT_CONNECTED", label: "적용 결과 확인: 미연결" },
  { state: "ROLLBACK_NOT_PERFORMED", label: "롤백 검토: 미수행" },
  { state: "CLOSED", label: "종료" },
];

const SAFE_REQUEST = Object.freeze({
  errorType: "BACKUP_VALIDATION",
  relatedFeature: "Synthetic backup preview",
  safeLogSummary: "backup-checksum-metadata-mismatch",
  recentChangeSummary: "NOT_VERIFIED",
  reproductionConditions: "합성 manifest metadata fixture에서 확인됨",
  impactScope: "synthetic fixture only",
  verificationState: "METADATA_ONLY; FILE_BYTES_NOT_READ",
  requiredAction: "metadata source and schema assumptions review",
});

const MOCK_RESULT = Object.freeze({
  hypothesis: "전달된 checksum metadata와 manifest metadata가 다를 수 있습니다. 검증된 원인으로 확정되지 않았습니다.",
  checks: ["fixture 입력과 manifest metadata를 다시 대조", "파일 바이트 검증 여부를 별도 확인", "범위/schema 가정 검토"],
  proposal: "검증된 metadata가 아니면 NOT_VERIFIED로 유지하고 운영 적용 전 계약을 재검토합니다.",
  tests: ["정상 metadata fixture", "checksum metadata mismatch fixture", "파일 내용 read가 없는지 확인", "다른 synthetic scope 격리 확인"],
  risk: "MEDIUM",
  approvalRequired: true,
});

export function AppNextSyntheticDiagnosticsPreview() {
  const [state, setState] = useState<WorkflowState>("DETECTED");
  const [decision, setDecision] = useState<"NONE" | "APPROVED" | "REJECTED">("NONE");
  const stepIndex = STEPS.findIndex((step) => step.state === state);

  function advance() {
    if (state === "DETECTED") setState("REQUESTED");
    else if (state === "REQUESTED") setState("ANALYZED");
    else if (state === "ANALYZED") setState("PROPOSED");
    else if (state === "PROPOSED") setState("TEST_PLAN_READY");
    else if (state === "TEST_PLAN_READY") setState("APPROVAL_PENDING");
    else if (state === "APPROVED_SIMULATED") setState("APPLY_NOT_CONNECTED");
    else if (state === "REJECTED_SIMULATED") setState("CLOSED");
    else if (state === "APPLY_NOT_CONNECTED") setState("ROLLBACK_NOT_PERFORMED");
    else if (state === "ROLLBACK_NOT_PERFORMED") setState("CLOSED");
  }

  function decide(value: "APPROVED" | "REJECTED") {
    setDecision(value);
    setState(value === "APPROVED" ? "APPROVED_SIMULATED" : "REJECTED_SIMULATED");
  }

  return (
    <section className="app-next-panel backup-preview" aria-labelledby="synthetic-diagnostics-title">
      <div className="app-next-section-head"><div><h2 id="synthetic-diagnostics-title">Synthetic diagnostics preview</h2><p>안전한 합성 DTO와 로컬 Mock 분석 결과입니다. 외부 AI endpoint는 호출하지 않습니다.</p></div><span className="app-next-badge app-next-warning">MOCK · NO AUTO APPLY</span></div>
      <div className="backup-preview-plan"><strong>진단 요청 DTO</strong><dl className="app-next-device-summary">{Object.entries(SAFE_REQUEST).map(([key, value]) => <Fragment key={key}><dt>{key}</dt><dd>{value}</dd></Fragment>)}</dl><p>비밀값, 인증 token, UID, 원본 요청/문서 내용은 DTO에 포함되지 않습니다.</p></div>
      <div className="backup-preview-plan"><strong>Mock 진단 결과 · 검증 원인 아님</strong><p><b>가설:</b> {MOCK_RESULT.hypothesis}</p><p><b>추가 확인:</b> {MOCK_RESULT.checks.join(" · ")}</p><p><b>수정 제안:</b> {MOCK_RESULT.proposal}</p><p><b>테스트 계획:</b> {MOCK_RESULT.tests.join(" · ")}</p><p><b>위험도 / 승인:</b> {MOCK_RESULT.risk} · {MOCK_RESULT.approvalRequired ? "승인 필요" : "승인 불필요"}</p></div>
      <div className="backup-preview-plan"><strong>승인 workflow</strong><ol>{STEPS.map((step, index) => <li key={step.state} aria-current={index === stepIndex ? "step" : undefined}>{step.label}{index < stepIndex ? " · 완료(화면 시뮬레이션)" : index === stepIndex ? " · 현재" : ""}</li>)}</ol><p>현재 상태: {state} · 결정: {decision} · 실제 수정/배포: 없음</p><div className="backup-preview-actions"><button type="button" className="secondary" onClick={() => advance()} disabled={state === "APPROVAL_PENDING" || state === "CLOSED"}>다음 단계 예시</button><button type="button" className="secondary" onClick={() => decide("APPROVED")} disabled={state !== "APPROVAL_PENDING"}>승인 예시</button><button type="button" className="secondary" onClick={() => decide("REJECTED")} disabled={state !== "APPROVAL_PENDING"}>거절 예시</button><button type="button" className="secondary" onClick={() => { setState("DETECTED"); setDecision("NONE"); }}>초기화</button></div></div>
      <p className="app-next-message">승인은 합성 workflow 기록만 바꿉니다. 승인되지 않은 수정은 자동 적용되지 않으며, 승인 후에도 적용 결과는 NOT_CONNECTED, 롤백은 NOT_PERFORMED로 남습니다.</p>
    </section>
  );
}
