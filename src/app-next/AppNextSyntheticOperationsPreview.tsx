import { useMemo, useState } from "react";

type Connection = "UNKNOWN" | "NOT_CONNECTED" | "CONNECTED" | "DEGRADED" | "BLOCKED";
type OperationalMode = "NORMAL" | "DEGRADED" | "READ_ONLY" | "ESSENTIAL_ONLY" | "MAINTENANCE" | "LOCKDOWN";
type FeatureStatus = "AVAILABLE" | "DEGRADED" | "DISABLED" | "MAINTENANCE" | "BLOCKED" | "UNKNOWN";

const SERVICES: { name: string; state: Connection; detail: string }[] = [
  { name: "System", state: "UNKNOWN", detail: "실제 상태 공급자 미연결" },
  { name: "Authentication", state: "NOT_CONNECTED", detail: "연결 상태 확인 안 함" },
  { name: "Firestore", state: "NOT_CONNECTED", detail: "실제 데이터베이스 확인 안 함" },
  { name: "Functions", state: "NOT_CONNECTED", detail: "실제 endpoint 확인 안 함" },
  { name: "Data sync", state: "UNKNOWN", detail: "동기화 health 확인 안 함" },
  { name: "Backup", state: "DEGRADED", detail: "fixture manifest metadata warning" },
  { name: "Restore", state: "BLOCKED", detail: "미리보기 전용, 실행 경로 없음" },
  { name: "External services", state: "NOT_CONNECTED", detail: "외부 감시/서비스 연동 없음" },
];

const FEATURES: { name: string; state: FeatureStatus; note: string }[] = [
  { name: "공지", state: "AVAILABLE", note: "기능 상태 예시; server 권한과 별개" },
  { name: "일정", state: "AVAILABLE", note: "기능 상태 예시; server 권한과 별개" },
  { name: "시간표", state: "DEGRADED", note: "교시 삭제 fail-closed" },
  { name: "계정", state: "UNKNOWN", note: "현재 health 미연결" },
  { name: "Workspace", state: "BLOCKED", note: "lifecycle 권한 계약 미완료" },
  { name: "백업", state: "DEGRADED", note: "합성 metadata preview only" },
];

const MODES: OperationalMode[] = ["NORMAL", "DEGRADED", "READ_ONLY", "ESSENTIAL_ONLY", "MAINTENANCE", "LOCKDOWN"];
const MODE_COPY: Record<OperationalMode, string> = {
  NORMAL: "일반 운영 후보. 모든 쓰기는 기존 사용자 권한과 서버 정책이 별도로 허용해야 합니다.",
  DEGRADED: "성능 저하 후보. 쓰기 권한은 기존 정책을 넘지 않으며 장애가 확인되지 않으면 UNKNOWN을 유지합니다.",
  READ_ONLY: "읽기 전용 후보. 읽기도 기존 데이터 권한이 허용해야 합니다.",
  ESSENTIAL_ONLY: "필수 기능만 노출하는 후보. 권한 정책을 우회하지 않습니다.",
  MAINTENANCE: "정비 안내 후보. 서버에서 강제하거나 운영 모드를 바꾸지 않습니다.",
  LOCKDOWN: "접근 제한 후보. 기존 인증/권한을 완화하지 않으며 서버 측 정책이 필요합니다.",
};

function statusText(state: string): string {
  return state.replace(/_/g, " ");
}

export function AppNextSyntheticOperationsPreview() {
  const [scenario, setScenario] = useState("unverified");
  const [candidateMode, setCandidateMode] = useState<OperationalMode | "NONE">("NONE");
  const [featureFilter, setFeatureFilter] = useState("ALL");
  const [featureSort, setFeatureSort] = useState("name");

  const snapshot = useMemo(() => SERVICES.map((service) => {
    if (scenario === "synthetic-healthy") {
      return { ...service, state: service.name === "Backup" ? "CONNECTED" as Connection : service.name === "Restore" ? "BLOCKED" as Connection : "CONNECTED" as Connection, detail: "fixture 시나리오 예시; 실제 연결 확인 아님" };
    }
    if (scenario === "synthetic-degraded" && ["Firestore", "Data sync", "Backup"].includes(service.name)) {
      return { ...service, state: "DEGRADED" as Connection, detail: "fixture 장애 예시; 원인 확정 아님" };
    }
    return service;
  }), [scenario]);

  const features = useMemo(() => FEATURES
    .filter((feature) => featureFilter === "ALL" || feature.state === featureFilter)
    .sort((a, b) => featureSort === "state" ? a.state.localeCompare(b.state) || a.name.localeCompare(b.name) : a.name.localeCompare(b.name)), [featureFilter, featureSort]);

  return (
    <section className="app-next-panel backup-preview" aria-labelledby="synthetic-ops-title">
      <div className="app-next-section-head">
        <div><h2 id="synthetic-ops-title">Synthetic operations dashboard</h2><p>실제 운영 health를 조회하지 않습니다. 상태는 미연결 또는 합성 시나리오입니다.</p></div>
        <span className="app-next-badge app-next-warning">SYNTHETIC · NO LIVE CHECK</span>
      </div>

      <div className="backup-preview-toolbar" role="group" aria-label="합성 상태 시나리오">
        <label>시나리오<select value={scenario} onChange={(event) => setScenario(event.target.value)}><option value="unverified">미확인 상태</option><option value="synthetic-healthy">합성 정상 예시</option><option value="synthetic-degraded">합성 저하 예시</option></select></label>
        <label>운영 모드 후보<select value={candidateMode} onChange={(event) => setCandidateMode(event.target.value as OperationalMode | "NONE")}><option value="NONE">실제 모드 미확인</option>{MODES.map((mode) => <option key={mode} value={mode}>{mode}</option>)}</select></label>
      </div>

      <div className="backup-preview-stats" aria-label="현재 운영 상태 예시">
        <div><span>현재 시스템 상태</span><strong>UNKNOWN</strong></div>
        <div><span>실제 운영 모드</span><strong>NOT CONNECTED</strong></div>
        <div><span>마지막 정상 확인</span><strong>UNKNOWN</strong></div>
        <div><span>최근 오류 예시</span><strong>metadata-warning</strong></div>
      </div>

      <h3>서비스 상태</h3>
      <div className="backup-preview-table-wrap"><table className="backup-preview-table"><thead><tr><th>영역</th><th>상태</th><th>확인 결과</th></tr></thead><tbody>{snapshot.map((service) => <tr key={service.name}><td>{service.name}</td><td><span className={`backup-integrity backup-integrity-${service.state.toLowerCase()}`}>{statusText(service.state)}</span></td><td>{service.detail}</td></tr>)}</tbody></table></div>

      <div className="backup-preview-plan"><strong>운영 모드 정책 미리보기</strong><p>{candidateMode === "NONE" ? "운영 모드는 확인되지 않았습니다." : `${candidateMode}: ${MODE_COPY[candidateMode]}`}</p><p>candidate mode는 화면 설명에만 적용됩니다. 서버 상태 판정은 실패 시 UNKNOWN이며 인증·Rules 권한을 올리거나 쓰기를 허용하지 않습니다.</p><p>조회: 기존 권한이 허용할 때만 · 쓰기: 기존 서버 정책 필요 · 관리자/백업/복구: 별도 정책 유지</p></div>

      <h3>기능 상태 Registry</h3>
      <div className="backup-preview-toolbar"><label>상태 필터<select value={featureFilter} onChange={(event) => setFeatureFilter(event.target.value)}><option value="ALL">전체 상태</option>{["AVAILABLE", "DEGRADED", "DISABLED", "MAINTENANCE", "BLOCKED", "UNKNOWN"].map((value) => <option key={value}>{value}</option>)}</select></label><label>정렬<select value={featureSort} onChange={(event) => setFeatureSort(event.target.value)}><option value="name">이름</option><option value="state">상태</option></select></label></div>
      <div className="backup-preview-table-wrap"><table className="backup-preview-table"><thead><tr><th>기능</th><th>Registry 상태</th><th>정책 설명</th></tr></thead><tbody>{features.map((feature) => <tr key={feature.name}><td>{feature.name}</td><td>{feature.state}</td><td>{feature.note}</td></tr>)}{features.length === 0 && <tr><td colSpan={3}>조건에 맞는 fixture가 없습니다.</td></tr>}</tbody></table></div>
      <p className="app-next-message">기능 상태 Registry는 표시용 메타데이터입니다. 접근 통제와 서버 권한 검증을 대체하지 않습니다. 실제 운영 모드 변경 및 상태 provider 연결은 없습니다.</p>
    </section>
  );
}
