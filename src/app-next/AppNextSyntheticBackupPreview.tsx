import { useMemo, useState } from "react";

type Integrity = "PASS" | "WARNING" | "FAILED" | "NOT_VERIFIED" | "UNSUPPORTED";
type SyntheticBackup = {
  id: string;
  createdAt: string;
  service: string;
  workspace: string;
  status: Integrity;
  sizeBytes: number;
  collections: { label: string; count: number; schema: string }[];
  errors: string[];
  limitations: string[];
  plan: { adds: number; changes: number; conflicts: number; unchanged: number };
};

const BACKUPS: SyntheticBackup[] = [
  { id: "fixture-bundle-001", createdAt: "2026-12-17T08:20:00Z", service: "my-web", workspace: "Fixture workspace A", status: "PASS", sizeBytes: 18432, collections: [{ label: "Workspace records", count: 4, schema: "v1" }, { label: "Membership metadata", count: 7, schema: "v1" }, { label: "Notice metadata", count: 3, schema: "v1" }], errors: [], limitations: ["체크섬은 형식과 전달된 metadata만 비교했습니다. 파일 내용은 읽지 않았습니다."], plan: { adds: 2, changes: 0, conflicts: 0, unchanged: 12 } },
  { id: "fixture-bundle-002", createdAt: "2026-12-16T11:05:00Z", service: "my-web", workspace: "Fixture workspace A", status: "WARNING", sizeBytes: 29184, collections: [{ label: "Workspace records", count: 5, schema: "v1" }, { label: "Schedule metadata", count: 8, schema: "v1" }], errors: ["보존 기간은 검토되지 않았습니다."], limitations: ["승인 보관소에 저장되지 않은 미리보기 데이터입니다.", "시간표 set/period schema와 audit log는 지원하지 않습니다."], plan: { adds: 1, changes: 1, conflicts: 1, unchanged: 10 } },
  { id: "fixture-bundle-003", createdAt: "2026-12-14T05:45:00Z", service: "my-web-admin-preview", workspace: "Fixture workspace B", status: "FAILED", sizeBytes: 9216, collections: [{ label: "Workspace records", count: 2, schema: "v1" }, { label: "Notice metadata", count: 1, schema: "v2" }], errors: ["스키마 버전이 예상과 다릅니다.", "전달된 checksum metadata가 manifest와 일치하지 않습니다."], limitations: ["실제 파일 checksum 바이트 검증은 수행하지 않았습니다."], plan: { adds: 0, changes: 0, conflicts: 2, unchanged: 0 } },
  { id: "fixture-bundle-004", createdAt: "2026-12-12T09:10:00Z", service: "my-web", workspace: "Fixture workspace B", status: "NOT_VERIFIED", sizeBytes: 12288, collections: [{ label: "Settings metadata", count: 3, schema: "v1" }], errors: [], limitations: ["관찰 metadata가 없어 무결성을 확인할 수 없습니다."], plan: { adds: 0, changes: 0, conflicts: 0, unchanged: 0 } },
  { id: "fixture-bundle-005", createdAt: "2026-12-10T13:30:00Z", service: "my-web", workspace: "Fixture workspace A", status: "UNSUPPORTED", sizeBytes: 16384, collections: [{ label: "Timetable set/period metadata", count: 6, schema: "unknown" }], errors: ["등록되지 않은 schema 대상입니다."], limitations: ["schema 검증 전까지 복구 계획에서 제외합니다."], plan: { adds: 0, changes: 0, conflicts: 0, unchanged: 0 } },
  { id: "fixture-bundle-006", createdAt: "2026-12-08T02:00:00Z", service: "my-web-admin-preview", workspace: "Fixture workspace B", status: "WARNING", sizeBytes: 20480, collections: [{ label: "Workspace records", count: 6, schema: "v1" }, { label: "Schedule metadata", count: 4, schema: "v1" }], errors: [], limitations: ["내보내기는 합성 집계만 포함합니다."], plan: { adds: 0, changes: 0, conflicts: 0, unchanged: 10 } },
  { id: "fixture-bundle-007", createdAt: "2026-12-05T18:15:00Z", service: "my-web", workspace: "Fixture workspace A", status: "PASS", sizeBytes: 8192, collections: [{ label: "Workspace records", count: 2, schema: "v1" }], errors: [], limitations: ["fixture metadata 전용 결과입니다."], plan: { adds: 0, changes: 0, conflicts: 0, unchanged: 2 } },
];

const HISTORY = [
  { at: "2026-12-17T08:21:00Z", action: "metadata verification", result: "PASS", bundle: "fixture-bundle-001", error: "-", retried: "아니요" },
  { at: "2026-12-16T11:07:00Z", action: "restore dry-run", result: "WARNING", bundle: "fixture-bundle-002", error: "retention-review-pending", retried: "아니요" },
  { at: "2026-12-14T05:47:00Z", action: "metadata verification", result: "FAILED", bundle: "fixture-bundle-003", error: "schema-checksum-metadata-mismatch", retried: "예" },
  { at: "2026-12-12T09:11:00Z", action: "metadata verification", result: "NOT_VERIFIED", bundle: "fixture-bundle-004", error: "observed-metadata-missing", retried: "아니요" },
  { at: "2026-12-10T13:31:00Z", action: "restore dry-run", result: "UNSUPPORTED", bundle: "fixture-bundle-005", error: "schema-unsupported", retried: "아니요" },
  { at: "2026-12-05T18:16:00Z", action: "metadata verification", result: "PASS", bundle: "fixture-bundle-007", error: "-", retried: "아니요" },
];

const STATUS_LABELS: Record<Integrity, string> = {
  PASS: "PASS", WARNING: "WARNING", FAILED: "FAILED", NOT_VERIFIED: "NOT VERIFIED", UNSUPPORTED: "UNSUPPORTED",
};

function formatBytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function safeCsvCell(value: string | number): string {
  const text = String(value);
  const protectedText = /^[\s\u0000-\u001f]*[=+@\-]/.test(text) ? `'${text}` : text;
  return `"${protectedText.replace(/"/g, '""')}"`;
}

function downloadFile(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function AppNextSyntheticBackupPreview() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const [dateOrder, setDateOrder] = useState("newest");
  const [sizeOrder, setSizeOrder] = useState("none");
  const [service, setService] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState(BACKUPS[0]?.id ?? "");
  const [showHistory, setShowHistory] = useState(true);
  const [historyStatus, setHistoryStatus] = useState("ALL");
  const [historyAction, setHistoryAction] = useState("ALL");
  const [historyFrom, setHistoryFrom] = useState("");
  const [historyTo, setHistoryTo] = useState("");
  const [previewState, setPreviewState] = useState<"data" | "empty" | "error">("data");
  const pageSize = 5;

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return [...BACKUPS]
      .filter((item) => status === "ALL" || item.status === status)
      .filter((item) => service === "ALL" || item.service === service)
      .filter((item) => !fromDate || item.createdAt.slice(0, 10) >= fromDate)
      .filter((item) => !toDate || item.createdAt.slice(0, 10) <= toDate)
      .filter((item) => !normalized || `${item.service} ${item.status} ${item.id}`.toLowerCase().includes(normalized))
      .sort((a, b) => sizeOrder !== "none"
        ? (sizeOrder === "largest" ? b.sizeBytes - a.sizeBytes : a.sizeBytes - b.sizeBytes)
        : dateOrder === "newest" ? b.createdAt.localeCompare(a.createdAt) : a.createdAt.localeCompare(b.createdAt));
  }, [dateOrder, fromDate, query, service, sizeOrder, status, toDate]);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const displayedPages = previewState === "data" ? pages : 1;
  const visible = (previewState === "data" ? filtered : []).slice(page * pageSize, (page + 1) * pageSize);
  const displayedCount = previewState === "data" ? filtered.length : 0;
  const selected = BACKUPS.find((item) => item.id === selectedId) ?? null;
  const totals = useMemo(() => ({
    count: BACKUPS.length,
    verified: BACKUPS.filter((item) => item.status === "PASS").length,
    errors: BACKUPS.filter((item) => item.status === "FAILED").length,
    pending: BACKUPS.filter((item) => item.status === "NOT_VERIFIED").length,
    restorable: BACKUPS.filter((item) => item.status === "PASS" || item.status === "WARNING").length,
    blocked: BACKUPS.filter((item) => item.status === "FAILED" || item.status === "UNSUPPORTED").length,
    size: BACKUPS.reduce((sum, item) => sum + item.sizeBytes, 0),
  }), []);

  const exportRows = filtered.map(({ createdAt, service, status: integrity, sizeBytes, collections, plan }) => ({
    createdAt, service, integrity, sizeBytes, collectionCount: collections.length,
    records: collections.reduce((sum, collection) => sum + collection.count, 0), ...plan,
  }));
  const historyRows = useMemo(() => HISTORY
    .filter((item) => historyStatus === "ALL" || item.result === historyStatus)
    .filter((item) => historyAction === "ALL" || item.action === historyAction)
    .filter((item) => !historyFrom || item.at.slice(0, 10) >= historyFrom)
    .filter((item) => !historyTo || item.at.slice(0, 10) <= historyTo)
    .sort((a, b) => b.at.localeCompare(a.at)), [historyAction, historyFrom, historyStatus, historyTo]);

  function resetFilters() {
    setQuery("");
    setStatus("ALL");
    setDateOrder("newest");
    setSizeOrder("none");
    setService("ALL");
    setFromDate("");
    setToDate("");
    setPage(0);
  }

  return (
    <section className="app-next-panel backup-preview" aria-labelledby="synthetic-backup-title">
      <div className="app-next-section-head">
        <div>
          <h2 id="synthetic-backup-title">Synthetic backup preview</h2>
          <p>합성 fixture만 표시합니다. Firebase, Storage, 파일 시스템을 읽거나 변경하지 않습니다.</p>
        </div>
        <span className="app-next-badge app-next-warning">SYNTHETIC · READ ONLY</span>
      </div>

      <div className="backup-preview-stats" aria-label="합성 백업 요약">
        <div><span>전체 백업</span><strong>{totals.count}</strong></div>
        <div><span>검증 성공</span><strong>{totals.verified}</strong></div>
        <div><span>검증 실패</span><strong>{totals.errors}</strong></div>
        <div><span>검증 대기</span><strong>{totals.pending}</strong></div>
        <div><span>복구 검토 가능</span><strong>{totals.restorable}</strong></div>
        <div><span>복구 차단</span><strong>{totals.blocked}</strong></div>
        <div><span>전체 크기</span><strong>{formatBytes(totals.size)}</strong></div>
        <div><span>최근 백업</span><strong>2026-12-17</strong></div>
      </div>
      <p className="app-next-message">최근 백업: 2026-12-17 · 최근 검증: 2026-12-17 PASS · 최근 복구 시험: 2026-12-16 WARNING · 최근 오류: 2026-12-14 schema/checksum metadata 확인 실패. 기록은 고정된 합성 예시입니다.</p>

      <div className="backup-preview-actions" role="group" aria-label="목록 상태 미리보기">
        <button type="button" className={previewState === "data" ? "" : "secondary"} onClick={() => setPreviewState("data")}>데이터 예시</button>
        <button type="button" className={previewState === "empty" ? "" : "secondary"} onClick={() => setPreviewState("empty")}>빈 상태 예시</button>
        <button type="button" className={previewState === "error" ? "" : "secondary"} onClick={() => setPreviewState("error")}>조회 오류 예시</button>
      </div>
      {previewState === "error" && <p className="backup-preview-state backup-preview-state-error" role="status">합성 조회 오류 예시입니다. 실제 서비스 요청은 수행되지 않았습니다.</p>}
      {previewState === "empty" && <p className="backup-preview-state" role="status">표시할 합성 백업이 없습니다. 실제 서비스 조회는 수행되지 않았습니다.</p>}

      <div className="backup-preview-toolbar" role="group" aria-label="합성 백업 검색과 필터">
        <label>검색
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="서비스 또는 상태" />
        </label>
        <label>상태
          <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}>
            <option value="ALL">전체 상태</option>
            {Object.keys(STATUS_LABELS).map((value) => <option key={value} value={value}>{STATUS_LABELS[value as Integrity]}</option>)}
          </select>
        </label>
        <label>서비스
          <select value={service} onChange={(event) => { setService(event.target.value); setPage(0); }}><option value="ALL">전체 서비스</option><option value="my-web">my-web</option><option value="my-web-admin-preview">my-web-admin-preview</option></select>
        </label>
        <label>시작 날짜<input type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setPage(0); }} /></label>
        <label>종료 날짜<input type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setPage(0); }} /></label>
        <label>날짜 정렬
          <select value={dateOrder} onChange={(event) => { setDateOrder(event.target.value); setPage(0); }}>
            <option value="newest">최신순</option><option value="oldest">오래된 순</option>
          </select>
        </label>
        <label>크기 정렬<select value={sizeOrder} onChange={(event) => { setSizeOrder(event.target.value); setPage(0); }}><option value="none">크기 정렬 안 함</option><option value="largest">큰 순</option><option value="smallest">작은 순</option></select></label>
        <button type="button" className="secondary" onClick={resetFilters}>초기화</button>
      </div>

      <div className="backup-preview-table-wrap">
        <table className="backup-preview-table">
          <thead><tr><th>이름</th><th>생성 시각</th><th>서비스 / Scope</th><th>Schema</th><th>문서 / 파일</th><th>무결성 / 복구 검토</th><th>크기</th><th>상세</th></tr></thead>
          <tbody>
            {visible.map((item) => <tr key={item.id}>
              <td>Synthetic backup {BACKUPS.indexOf(item) + 1}</td><td>{new Date(item.createdAt).toLocaleString()}</td><td>{item.service} · {item.workspace}</td>
              <td>{item.collections.map((collection) => collection.schema).filter((value, index, all) => all.indexOf(value) === index).join(", ")}</td>
              <td>{item.collections.reduce((sum, collection) => sum + collection.count, 0)} / {item.collections.length}</td>
              <td><span className={`backup-integrity backup-integrity-${item.status.toLowerCase()}`}>{STATUS_LABELS[item.status]}</span><br />{item.status === "PASS" || item.status === "WARNING" ? "검토 가능" : "검토 차단"}</td>
              <td>{formatBytes(item.sizeBytes)}</td>
              <td><button type="button" className="secondary" aria-label="합성 백업 상세 보기" onClick={() => setSelectedId(item.id)}>보기</button></td>
            </tr>)}
            {visible.length === 0 && previewState === "data" && <tr><td colSpan={8}>검색 조건에 맞는 합성 항목이 없습니다.</td></tr>}
            {visible.length === 0 && previewState !== "data" && <tr><td colSpan={8}>현재 선택한 상태 예시에는 표시할 항목이 없습니다.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="backup-preview-pagination"><span>{displayedCount}개 중 {displayedCount ? page * pageSize + 1 : 0}–{Math.min((page + 1) * pageSize, displayedCount)}개</span><button className="secondary" type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>이전</button><span>{page + 1} / {displayedPages}</span><button className="secondary" type="button" disabled={page + 1 >= displayedPages} onClick={() => setPage(page + 1)}>다음</button></div>

      {selected && previewState === "data" && <div className="backup-preview-detail" aria-live="polite">
        <div className="app-next-section-head"><div><h3>선택 항목 상세</h3><p>식별자와 저장 경로는 숨깁니다. 컬렉션별 집계만 표시합니다.</p></div><span className={`backup-integrity backup-integrity-${selected.status.toLowerCase()}`}>{STATUS_LABELS[selected.status]}</span></div>
        <dl className="app-next-device-summary">
          <dt>서비스 / Workspace / 생성 시각</dt><dd>{selected.service} · {selected.workspace} · {new Date(selected.createdAt).toLocaleString()}</dd>
          <dt>컬렉션 / 문서</dt><dd>{selected.collections.length} / {selected.collections.reduce((sum, item) => sum + item.count, 0)}</dd>
          <dt>크기 / checksum</dt><dd>{formatBytes(selected.sizeBytes)} · 전달 metadata만 형식 검사</dd>
          <dt>변경 영향</dt><dd>신규 {selected.plan.adds} · 변경 예상 {selected.plan.changes} · 충돌 {selected.plan.conflicts} · 동일 {selected.plan.unchanged}</dd>
        </dl>
        <div className="backup-preview-table-wrap"><table className="backup-preview-table"><thead><tr><th>파일 metadata 범주</th><th>문서 수</th><th>Schema</th><th>추정 크기</th><th>checksum metadata</th></tr></thead><tbody>{selected.collections.map((item, index) => <tr key={item.label}><td>{item.label}</td><td>{item.count}</td><td>{item.schema}</td><td>{formatBytes(Math.ceil(selected.sizeBytes / selected.collections.length))}</td><td>{selected.status === "FAILED" ? "불일치" : selected.status === "NOT_VERIFIED" ? "미확인" : selected.status === "UNSUPPORTED" ? "미지원" : "형식 비교만 수행"}</td></tr>)}</tbody></table></div>
        <h4>오류와 제한</h4>
        <ul>{[...selected.errors, ...selected.limitations].map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
        <div className="backup-preview-plan"><strong>읽기 전용 복구 계획</strong><p>신규 {selected.plan.adds}, 변경 예상 {selected.plan.changes}, 충돌 {selected.plan.conflicts}, 동일 {selected.plan.unchanged}</p><p>기존 데이터 보호: 활성 · 덮어쓰기: 차단 · 실행: 사용할 수 없음</p></div>
      </div>}

      <div className="backup-preview-actions">
        <button type="button" className="secondary" onClick={() => downloadFile("synthetic-backup-preview.json", "application/json", JSON.stringify({ scope: "synthetic", exportedAt: new Date().toISOString(), items: exportRows }, null, 2))}>JSON 내보내기</button>
        <button type="button" className="secondary" onClick={() => {
          const rows = [Object.keys(exportRows[0] ?? {}).join(","), ...exportRows.map((row) => Object.values(row).map(safeCsvCell).join(","))];
          downloadFile("synthetic-backup-preview.csv", "text/csv;charset=utf-8", `\uFEFF${rows.join("\r\n")}`);
        }}>CSV 내보내기</button>
        <button type="button" className="secondary" onClick={() => window.print()}>인쇄</button>
        <button type="button" className="secondary" onClick={() => setShowHistory((value) => !value)}>{showHistory ? "이력 숨기기" : "이력 보기"}</button>
      </div>
      {showHistory && previewState === "data" && <div className="backup-preview-history"><h3>합성 처리 이력</h3><div className="backup-preview-toolbar"><label>작업 상태<select value={historyStatus} onChange={(event) => setHistoryStatus(event.target.value)}><option value="ALL">전체</option>{Object.keys(STATUS_LABELS).map((value) => <option key={value}>{value}</option>)}</select></label><label>작업 유형<select value={historyAction} onChange={(event) => setHistoryAction(event.target.value)}><option value="ALL">전체</option><option value="metadata verification">무결성 확인</option><option value="restore dry-run">복구 미리보기</option></select></label><label>시작 날짜<input type="date" value={historyFrom} onChange={(event) => setHistoryFrom(event.target.value)} /></label><label>종료 날짜<input type="date" value={historyTo} onChange={(event) => setHistoryTo(event.target.value)} /></label></div><div className="backup-preview-table-wrap"><table className="backup-preview-table"><thead><tr><th>시작 / 종료</th><th>작업</th><th>범위</th><th>결과</th><th>오류 코드</th><th>재시도</th><th>실행 환경 / 참조</th><th>상세</th></tr></thead><tbody>{historyRows.map((item, index) => <tr key={`${item.at}-${index}`}><td>{new Date(item.at).toLocaleString()}<br />종료: 같은 시각(합성 예시)</td><td>{item.action}</td><td>합성 fixture</td><td>{item.result}</td><td>{item.error}</td><td>{item.retried}</td><td>Preview · fixture reference {String.fromCharCode(65 + index)}</td><td><button type="button" className="secondary" onClick={() => setSelectedId(item.bundle)}>보기</button></td></tr>)}{historyRows.length === 0 && <tr><td colSpan={8}>조건에 맞는 합성 이력이 없습니다.</td></tr>}</tbody></table></div></div>}
      <p className="app-next-message">무결성 상태는 PASS / WARNING / FAILED / NOT VERIFIED / UNSUPPORTED로 구분합니다. 본 화면의 checksum 상태는 실제 파일 바이트 검증을 뜻하지 않습니다. 복구 계획은 미리보기이며 데이터 쓰기 기능은 없습니다.</p>
    </section>
  );
}
