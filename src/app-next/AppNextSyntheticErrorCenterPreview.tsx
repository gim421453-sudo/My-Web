import { useMemo, useState } from "react";

type IncidentStatus = "NEW" | "NEEDS_REVIEW" | "ANALYZING" | "RECOVERING" | "RESOLVED" | "RECURRED" | "CLOSED";
type ErrorKind = "AUTH" | "AUTHORIZATION" | "WORKSPACE_SCOPE" | "NETWORK" | "FIRESTORE" | "FUNCTIONS" | "SYNC" | "BACKUP_VALIDATION" | "RESTORE" | "REFERENTIAL_INTEGRITY" | "SERVICE_CONNECTION";
type SafeError = {
  kind: ErrorKind;
  code: string;
  occurredAt: string;
  feature: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  status: IncidentStatus;
  retryable: boolean;
  userAction: string;
  adminReview: boolean;
  scopeKey: string;
};

const INITIAL_ERRORS: SafeError[] = [
  { kind: "BACKUP_VALIDATION", code: "backup-checksum-metadata-mismatch", occurredAt: "2026-12-17T08:20:00Z", feature: "Backup", severity: "MEDIUM", status: "NEEDS_REVIEW", retryable: true, userAction: "fixture metadata를 다시 확인합니다.", adminReview: true, scopeKey: "fixture-scope-a" },
  { kind: "BACKUP_VALIDATION", code: "backup-checksum-metadata-mismatch", occurredAt: "2026-12-17T08:18:00Z", feature: "Backup", severity: "MEDIUM", status: "NEEDS_REVIEW", retryable: true, userAction: "fixture metadata를 다시 확인합니다.", adminReview: true, scopeKey: "fixture-scope-a" },
  { kind: "BACKUP_VALIDATION", code: "backup-checksum-metadata-mismatch", occurredAt: "2026-12-17T08:17:00Z", feature: "Backup", severity: "MEDIUM", status: "NEW", retryable: true, userAction: "별도 synthetic scope 확인이 필요합니다.", adminReview: true, scopeKey: "fixture-scope-b" },
  { kind: "WORKSPACE_SCOPE", code: "workspace-context-not-synthetic", occurredAt: "2026-12-16T13:10:00Z", feature: "Restore dry-run", severity: "HIGH", status: "ANALYZING", retryable: false, userAction: "합성 workspace fixture인지 확인합니다.", adminReview: true, scopeKey: "fixture-scope-c" },
  { kind: "NETWORK", code: "preview-provider-not-connected", occurredAt: "2026-12-15T09:00:00Z", feature: "Operations preview", severity: "LOW", status: "CLOSED", retryable: false, userAction: "실제 service 연결은 수행하지 않습니다.", adminReview: false, scopeKey: "fixture-scope-d" },
  { kind: "REFERENTIAL_INTEGRITY", code: "reference-unresolved", occurredAt: "2026-12-14T05:45:00Z", feature: "Backup validation", severity: "HIGH", status: "RECURRED", retryable: true, userAction: "manifest 참조 metadata를 검토합니다.", adminReview: true, scopeKey: "fixture-scope-e" },
  { kind: "FUNCTIONS", code: "function-status-unverified", occurredAt: "2026-12-13T07:30:00Z", feature: "Service health", severity: "LOW", status: "NEW", retryable: false, userAction: "실제 endpoint를 호출하지 않습니다.", adminReview: false, scopeKey: "fixture-scope-f" },
];

const STATUS_OPTIONS: IncidentStatus[] = ["NEW", "NEEDS_REVIEW", "ANALYZING", "RECOVERING", "RESOLVED", "RECURRED", "CLOSED"];
const ERROR_KINDS: ErrorKind[] = ["AUTH", "AUTHORIZATION", "WORKSPACE_SCOPE", "NETWORK", "FIRESTORE", "FUNCTIONS", "SYNC", "BACKUP_VALIDATION", "RESTORE", "REFERENTIAL_INTEGRITY", "SERVICE_CONNECTION"];

function downloadReport(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function groupKey(item: SafeError): string {
  return `${item.scopeKey}:${item.kind}:${item.feature}:${item.code}`;
}

export function AppNextSyntheticErrorCenterPreview() {
  const [errors, setErrors] = useState(INITIAL_ERRORS);
  const [kindFilter, setKindFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedGroup, setSelectedGroup] = useState("");

  const groups = useMemo(() => {
    const map = new Map<string, SafeError[]>();
    for (const item of errors) {
      const key = groupKey(item);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return [...map.entries()].map(([key, events]) => ({
      key,
      kind: events[0].kind,
      code: events[0].code,
      feature: events[0].feature,
      severity: events.reduce((highest, item) => item.severity === "HIGH" || (item.severity === "MEDIUM" && highest === "LOW") ? item.severity : highest, "LOW" as SafeError["severity"]),
      status: events[0].status,
      count: events.length,
      firstAt: events.map((item) => item.occurredAt).sort()[0],
      lastAt: events.map((item) => item.occurredAt).sort()[events.length - 1] ?? "",
      retryable: events.every((item) => item.retryable),
      userAction: events[0].userAction,
      adminReview: events.some((item) => item.adminReview),
      events,
    })).sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  }, [errors]);

  const filtered = groups.filter((group) => (kindFilter === "ALL" || group.kind === kindFilter)
    && (statusFilter === "ALL" || group.status === statusFilter));
  const selected = groups.find((group) => group.key === selectedGroup) ?? filtered[0] ?? null;
  const report = selected ? {
    title: `Synthetic incident candidate: ${selected.code}`,
    occurredAt: selected.firstAt,
    affectedFeature: selected.feature,
    incidentType: selected.kind,
    confirmedError: selected.code,
    recentChange: "NOT_VERIFIED",
    reproduction: "fixture-only sample; production reproduction not performed",
    recoveryStatus: selected.status,
    relatedCheck: "scripts/test-synthetic-operations-preview.mjs and backup verifier tests",
    recommendedReview: selected.userAction,
    unknowns: "원인과 운영 영향 범위는 확인되지 않았습니다.",
  } : null;

  function transitionStatus(key: string, status: IncidentStatus) {
    setErrors((current) => current.map((item) => groupKey(item) === key ? { ...item, status } : item));
  }

  const reportMarkdown = report ? [
    `# ${report.title}`, `- 발생 시간: ${report.occurredAt}`, `- 영향 기능: ${report.affectedFeature}`,
    `- 유형 / 오류: ${report.incidentType} / ${report.confirmedError}`, `- 최근 변경: ${report.recentChange}`,
    `- 재현: ${report.reproduction}`, `- 복구 상태: ${report.recoveryStatus}`, `- 관련 검사: ${report.relatedCheck}`,
    `- 권장 확인: ${report.recommendedReview}`, `- 미확인: ${report.unknowns}`,
  ].join("\n") : "# Synthetic incident candidate\n현재 필터에 맞는 항목이 없습니다.";

  return (
    <section className="app-next-panel backup-preview" aria-labelledby="synthetic-error-title">
      <div className="app-next-section-head"><div><h2 id="synthetic-error-title">Synthetic error center</h2><p>합성 오류 fixture만 조회하며 운영 오류나 감사 이벤트를 수집하지 않습니다.</p></div><span className="app-next-badge app-next-warning">SYNTHETIC · LOCAL ONLY</span></div>
      <div className="backup-preview-stats"><div><span>오류 유형</span><strong>{ERROR_KINDS.length}</strong></div><div><span>합성 이벤트</span><strong>{errors.length}</strong></div><div><span>오류 그룹</span><strong>{groups.length}</strong></div><div><span>외부 전송</span><strong>없음</strong></div></div>
      <div className="backup-preview-toolbar"><label>오류 유형<select value={kindFilter} onChange={(event) => setKindFilter(event.target.value)}><option value="ALL">전체 유형</option>{ERROR_KINDS.map((kind) => <option key={kind}>{kind}</option>)}</select></label><label>상태<select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="ALL">전체 상태</option>{STATUS_OPTIONS.map((status) => <option key={status}>{status}</option>)}</select></label></div>
      <div className="backup-preview-table-wrap"><table className="backup-preview-table"><thead><tr><th>오류 코드</th><th>유형 / 기능</th><th>심각도</th><th>상태</th><th>발생 수</th><th>최초 / 최근</th><th>재시도</th><th>확인</th></tr></thead><tbody>{filtered.map((group) => <tr key={group.key}><td>{group.code}</td><td>{group.kind} · {group.feature}</td><td>{group.severity}</td><td>{group.status}</td><td>{group.count}</td><td>{group.firstAt}<br />{group.lastAt}</td><td>{group.retryable ? "가능" : "불가"}</td><td><button type="button" className="secondary" onClick={() => setSelectedGroup(group.key)}>상세</button></td></tr>)}{filtered.length === 0 && <tr><td colSpan={8}>조건에 맞는 합성 오류가 없습니다.</td></tr>}</tbody></table></div>

      {selected && <div className="backup-preview-detail"><h3>오류 그룹 상세</h3><dl className="app-next-device-summary"><dt>오류 코드 / 기능</dt><dd>{selected.code} · {selected.feature}</dd><dt>안전한 상관 그룹</dt><dd>같은 합성 scope·기능·유형에서만 묶음 · {selected.count}회</dd><dt>사용자 조치</dt><dd>{selected.userAction}</dd><dt>관리자 확인</dt><dd>{selected.adminReview ? "필요" : "불필요"}</dd><dt>민감 원문</dt><dd>token, request body, 개인정보는 저장·표시하지 않음</dd></dl>
        <div className="backup-preview-toolbar"><label>합성 상태 전환<select value={selected.status} onChange={(event) => transitionStatus(selected.key, event.target.value as IncidentStatus)}>{STATUS_OPTIONS.map((status) => <option key={status}>{status}</option>)}</select></label><span>이 변경은 현재 화면의 fixture 상태에만 적용됩니다.</span></div>
      </div>}

      <div className="backup-preview-actions"><button type="button" className="secondary" onClick={() => downloadReport("synthetic-incident.md", reportMarkdown, "text/markdown;charset=utf-8")}>Markdown 보고서</button><button type="button" className="secondary" onClick={() => downloadReport("synthetic-incident.json", JSON.stringify(report ?? { items: [] }, null, 2), "application/json")}>JSON 보고서</button><button type="button" className="secondary" onClick={() => window.print()}>인쇄</button></div>
      <p className="app-next-message">장애 원인과 최근 변경은 확인되지 않은 경우 NOT_VERIFIED로 표시합니다. 이 후보 보고서는 이메일·외부 AI·운영 티켓으로 전송되지 않습니다.</p>
    </section>
  );
}
