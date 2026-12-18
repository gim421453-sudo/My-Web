# Phase 16–19 및 나머지 Master Registry 백로그

갱신일: 2026-12-18 (Asia/Seoul)

이 문서는 17-03까지의 후보 구현과 원래 MEGA DEVELOPMENT BATCH의 요구사항을 비교한 잔여 목록이다. `제안 Task`는 실행 순서를 위한 분할이며 기존 Master Registry의 공식 ID가 아니다. Synthetic/UI 후보와 운영 연결 기능을 구분한다.

## 우선순위 기준

- **P0**: 현재 후보 기능을 안전하게 완료하기 위한 격리 검증 및 누락된 복구 경계
- **P1**: Phase 17의 mock 계약 및 Phase 18 품질·접근성 검증
- **P2**: 기능 후보 통합 검증, 종합 보고 및 잔여 Master Registry 작업
- 실제 서비스 인증, 외부 저장소, 운영 복구/apply, IAM, Rules 배포, 데이터 migration은 이 백로그에서 구현 대상으로 보지 않는다.

## Phase 16 — 백업·복구·운영 후보의 검증 공백

| 우선순위 | 잔여 작업 | 완료 조건 |
|---|---|---|
| P0 | Restore Engine 반복·재개·요청 무결성 시험 | 동일 ID 2/5회, 동일 ID의 다른 manifest, 완료 직후 재실행, 서버 확인 실패 후 재시도, 중단 후 재개를 synthetic/demo Emulator에서 검증하고 중복 생성·덮어쓰기가 없음을 확인 |
| P0 | 동시성 및 권한 변경 경합 시험 | 같은 workspace·같은 문서·서로 다른 백업, stale revision, membership/권한 철회, 일반 쓰기 경합을 재현; 보장할 수 없는 경우 fail-closed 확인 |
| P0 | 부분 실패·Rollback Rehearsal 확대 | 첫/중간/마지막 단계 실패, Emulator 중단, 잘못된 참조 및 서버 확인 실패를 구분; 변경 전 상태·영향 문서를 기록하고 이후 사용자 변경을 덮어쓰는 rollback은 차단 |
| P1 | Emulator 복구 회귀 목표 확대 | 성공·거부·동시성·멱등성·workspace 분리 시나리오를 의미 있는 케이스로 확장. 운영 로그/사용자 데이터는 사용하지 않음 |
| P1 | Backup·Restore Browser 커버리지 | Dashboard, 검색/필터/페이지, 상세, dry-run, 충돌 검토, 권한 없음, 빈/오류/부분/확인 불가 상태를 브라우저에서 확인 |
| P2 | 대용량 preview 성능 기준선 | 메모리 fixture 10/100/1,000/5,000/10,000건에서 검증·dry-run·목록 표시 시간과 메모리를 실제 측정하고 제한 또는 페이지 분할을 확인 |

현재 Storage Adapter, scheduler, retention은 memory/virtual-clock dry-run 후보이다. 파일 저장·실제 scheduler 등록·자동 삭제는 별도 요구사항과 승인 전에는 추가하지 않는다.

### 2026-12-18 완료한 복구 요청 무결성 보완

- Restore transaction은 bundle request ID를 workspace 범위 operation 문서에 payload fingerprint로 묶고, 완료 상태와 결과 문서 해시를 재검증한다. 같은 요청의 5회 재실행과 문서 순서 변경은 멱등 처리하고, 같은 ID의 다른 manifest, 사라지거나 변조된 완료 결과는 차단한다.
- 다른 bundle이 같은 기존 문서를 덮어쓰지 못하고, 서로 다른 bundle의 동시 경합도 단일 결과만 남기는지 Demo Emulator에서 확인했다.
- 최신 Emulator 회귀 11/11 PASS. 운영/외부 접근 없이 loopback `demo-myweb-restore-engine`만 사용했다.
- 남은 복구 gap: transaction 중단/Emulator 종료 후 재개, network/server-confirm 불확실성, membership·권한 변경 경합, batch 부분실패 주입 및 안전한 rollback matrix. 이들은 이 구현만으로 검증 완료라 하지 않는다.

## Phase 17 — 서비스 연동 후보 후속 작업

| 우선순위 | 제안 Task | 잔여 기능 및 완료 조건 |
|---|---|---|
| P1 | 17-04 장애 격리 및 부분 실패 행렬 | MY WEB 정상 + Record/Chat 각각 실패·timeout/auth/version mismatch를 조합하고, MY WEB 결과가 오염되지 않으며 전체/부분/실패가 정확히 구분되는지 검증 |
| P1 | 17-05 Recovery preview UX 강화 | 서비스별 선택/제외, 차단 사유, 미포함·schema 불일치·실패·review 상태를 keyboard 접근 가능한 UI에서 확인. 모든 경로에서 apply=false 및 overwrite=false 유지 |
| P2 | 17-06 연결 후보 화면 계약 완성 | 서비스 상태, 연결 가능 여부, 필요한 인증, 기능 제한, backup/restore capability를 명시하되 실제 OAuth/SSO/token 발급이나 연결 요청은 없음 |
| P2 | 17-07 버전 호환 및 통합 contract 검토 | 서비스별 manifest/schema 호환·참조 정책·부분 성공 요약을 명시적으로 검증하고 Master Registry/handoff와 일치 확인 |

17-04~07은 제안 분할이다. 현재 `MOCK_ONLY`, `NOT_CONNECTED`, `SYNTHETIC_CANDIDATE`는 실제 연결 상태가 아니다. 다른 프로젝트 저장소 접근, 외부 데이터 수집, network/auth 호출은 계속 0이어야 한다.

## Phase 18 — 품질·접근성·CI

| 우선순위 | Task | 완료 조건 |
|---|---|---|
| P1 | 18-01 합성 규모·성능 계측 | Phase 16의 고정 fixture 규모에서 시간/메모리 실측과 제한선을 문서화; 비용이 큰 자원은 생성하지 않음 |
| P1 | 18-02 백업/복구 전체 Browser 회귀 | 기존 App Next 전체 회귀와 백업·복구·운영·서비스 preview 상태를 묶어 재실행; 실패/skip/todo를 숨기지 않음 |
| P1 | 18-03 권한·workspace 경계 행렬 | 미인증/비활성/읽기전용/다른 workspace/조작된 role·scope의 UI 및 pure contract 경계를 확인 |
| P1 | 18-04 viewport·키보드 자동 검사 | 320–1920px, 표/모달/긴 문자열, 이름 있는 버튼, label, Escape/focus/읽기 순서의 자동 검증 보강 |
| P2 | 18-05 수동 접근성·기기 QA | 실제 키보드, 스크린리더, 모바일 기기, Chromium 외 브라우저 및 인쇄 결과 확인; 미실행 항목은 `MANUAL_REQUIRED` 유지 |
| P2 | 18-06 CI workflow/cost 검토 | 기존 게이트 실행 시간·비용·비밀값 경계를 조사하고 변경 제안 작성; 외부 workflow/resource 활성화는 별도 승인 전 실행하지 않음 |

원 Batch의 나머지 품질 항목은 위 완료 조건을 충족할 때까지 NOT_STARTED 또는 MANUAL_REQUIRED로 유지한다.

## Phase 19 — 후보 통합 및 마무리

1. `codex/feat-synthetic-backup-manifest`의 검증된 커밋과 보안·무결성 후보의 실제 조상/변경 파일을 비교한다.
2. 기존 통합 후보가 재사용 가능한지 확인하고, 필요하면 별도 integration candidate에서만 합친다.
3. 최종 candidate 트리에서 root tests/typecheck/build/release/manifest/predeploy, Functions/Rules candidate gates, Browser 회귀, Secret scan 및 diff check를 다시 실행한다. 다른 브랜치의 과거 결과를 현재 실행 결과로 표기하지 않는다.
4. `mega-phase-16-17-expansion-report.md`에 기능 집계, 검증 범위, 성능 실측, 발견/미해결 결함, 제한, Git refs를 기록한다.
5. 검증된 feature/integration candidate만 원격에 반영한다. main 병합/push와 운영 배포는 제외한다.

## Master Registry Phase 01–15 잔여

현재 Master Registry는 아래 Phase를 `NOT_STARTED`로 분류한다. 상호 의존성을 확인해 보안·권한 계약을 앞세우고, 운영 데이터 변경을 요구하는 세부 항목은 dry-run/candidate 경계를 유지한다.

| Phase | 추가 기능 영역 | 선행 제한 |
|---:|---|---|
| 01 | 공통 서버 권한·actor·operation 계약 | 기존 권한 중복 조사 후 공통 contract 후보 |
| 02 | Workspace lifecycle | 서버 endpoint/strict Rules와 legacy writer 전환 전 운영 write 금지 |
| 03 | Invite/Membership | 역할 부여·만료·승인 contract 및 서버 검증 선행 |
| 04 | HTTPS/Auth | demo 인증/위조 caller 경계; production export/token 별도 승인 |
| 05 | Timetable handlers | 기존 O–X 후보 및 레거시 writer 경쟁 조사; hard delete 금지 |
| 06 | Writer inventory/cutover | 앱·관리 도구·import/restore writer와 rollback 경로 조사 |
| 07 | 진단/migration tools | schema validator 및 dry-run만; 실제 데이터 apply 금지 |
| 08 | School scope | Synthetic만 가능; P1.5/위임 계약 및 승인 전 활성화 금지 |
| 09 | Rules transition | candidate snapshot만; Active Rules 변경/배포 금지 |
| 10 | Dependency security | 최신 audit·도달성·호환성 검토; 무단 dependency update 금지 |
| 11 | Account/profile/settings | 기존 read-only와 browser-only display setting 공백 조사 |
| 12 | Workspace UI | lifecycle endpoint 전 운영 write UI 연결 금지 |
| 13 | Admin/audit | 최소 권한·redaction·서버 검증 evidence 선행 |
| 14 | Search/export/print | 개인정보 scope, 안전한 export/print contract 선행 |
| 15 | Sync/offline | 기존 async isolation/idempotency 유지 및 fail-closed |

## 유지 중인 차단 항목

- 운영 Firebase/실사용자 데이터/외부 저장소/API 접근, OAuth/SSO, 복구 apply, migration은 미승인·미구현.
- `period-delete-blocked`, school scope/P1.5, IAM HOLD 및 Active Rules/Functions 변경 금지를 유지한다.
- 실기기·스크린리더·비-Chromium 브라우저·실물 인쇄 검증은 자동 테스트 PASS와 별개로 `MANUAL_REQUIRED`다.
- 별도 통합 검증이 끝나기 전 main은 건드리지 않는다.
