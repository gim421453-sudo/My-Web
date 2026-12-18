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

## Master Registry Phase 01–15 구현·검증 현황

2026-12-18 확인 결과, Master Registry의 `NOT_STARTED` 표기는 이미 존재하는 구현과 맞지 않아 아래 상태로 정정한다. 이는 전체 세부 task 완료 선언이 아니다. 확인한 코드와 테스트 증거를 기준으로 기능별 상태를 구분했다.

| Phase | 확인된 구현 및 검증 | 상태 / 다음 기능 | 차단 및 미검증 |
|---:|---|---|---|
| 01 Authority | VerifiedActor, AuthorizationContext, policy/operation/error/idempotency/audit modules. Functions unit/integration 통과. 무결성 candidate unit 17/17, Emulator 15/15 | `PARTIAL`; business endpoint와 공통 contract 연결, operation별 전체 권한행렬 | production export는 health만; business HTTP forged-caller 미검증 |
| 02 Workspace lifecycle | workspace operations/mode/bootstrap ingress 및 Functions unit/integration | `PARTIAL`; 상태 전이 전체 행렬과 strict ingress | Active Rules/기존 direct-write 경로 잔존, 운영 전환 금지 |
| 03 Invite/Membership | invitation/member/account/join/profile/bootstrap modules 및 Functions unit/integration | `PARTIAL`; 만료·재초대·보존정책·UI/server 전환 행렬 | email/retention 일부 미확정, direct writes 잔존 |
| 04 HTTPS/Auth | `trustedBackendHealth`만 production export, Demo Emulator 11 suite 통과 | `BLOCKED/PARTIAL`; business callable/HTTP, App Check/요청제한 candidate | business forged-caller/export 미구현; 운영 export 금지 |
| 05 Timetable | transactional row/period integrity 및 school scope candidate; unit 17/17, emulator 15/15 | `CANDIDATE/PARTIAL`; set lifecycle/copy/move handlers, legacy competition matrix | legacy 임의 ID writer를 전면 fence하지 않음; 교시 삭제 fail-closed |
| 06 Writer inventory | Legacy generic flush, auth bootstrap, V135/V136 timetable, V137/V139/V151+ records, App Next CRUD, Functions, synthetic restore static writer 경계 기록 | `PARTIAL`; runtime job-to-path tracing 및 import/admin/offline 전체 map 필요 | 전체 전환·rollback 미완료; 상세는 `docs/development/phase06-writer-inventory.md` |
| 07 진단/Migration | schema classifier, bootstrap/migration dry-run, rehearsal/journal/rollback adapter 및 Functions unit/integration | `PARTIAL`; fixture와 dry-run/rollback proof 확대 | 실제 운영 migration/apply 금지, schema 전체성 미확인 |
| 08 School scope | assignment/registry/scope candidate; unit 17/17, emulator 15/15 | `CANDIDATE/PARTIAL`; delegation/P1.5, legacy compatibility 전체 행렬 | 승인된 운영 endpoint 없음; 실제 scope 비활성 |
| 09 Rules transition | transition 67/67, strict 67/67, stored `console-current` snapshot 3/3, local 10/10, server integrity candidate 7/7 통과 | `CANDIDATE VERIFIED / ROLLOUT BLOCKED`; 실제 Active Rules 전환·배포는 별도 승인 및 writer/API cutover 후에만 가능 | Active Rules 변경/배포 금지; Emulator CLI shutdown 단계가 오류 종료(exit 2)하나 각 Rules runner 147/147 및 integrity suite 7/7은 pass |
| 10 Dependency security | 제한 overrides 및 lockfile 갱신이 기존 candidate에 있음 | `PARTIAL`; 최신 root/Functions/Rules audit 및 Node 22 호환성 확인 | 이번 감사에서 audit 미실행; 취약점 해결/0건 주장 안 함 |
| 11 Account/Profile/Settings | account/device/notification, read-only profile/security summary, 브라우저 전용 테마/글자크기 | `PARTIAL`; 언어·날짜/시간·메뉴·알림 설정과 사용자 소유 프로필 수정 부족 | Firebase profile write, MFA/원격 로그아웃 지원 미확인 |
| 12 Workspace UI | access/workspace preview, context 전환·오래된 응답 격리 일부 | `PARTIAL`; 검색/상태 목록, 승인된 lifecycle endpoint 후보 | endpoint/Rules 전 실제 생성·보관 UI 연결 금지 |
| 13 Admin/Audit | admin preview, synthetic diagnostics/error-center | `PARTIAL`; 안전한 감사 조회/필터/페이지 및 보존/권한 행렬 | server-backed source/redaction 전 실제 감사 UI 표시 금지 |
| 14 Search/Export/Print | 공지·일정·시간표 검색/필터/인쇄 일부 | `PARTIAL`; cross-feature search, scope-filtered export 및 CSV/XLSX injection matrix | 개인정보 scope/export 권한 미완료; 범용 내보내기 금지 |
| 15 Sync/Offline | create idempotency, async isolation/stale-response guards, synthetic error-center | `PARTIAL`; 공통 sync model과 장애/계정전환/토큰만료 harness | 다른 기기 복구/server idempotency 전체 경로 미보장, 장시간 offline 미검증 |

### Phase 01–15 이번 단계 검증 증거

- Root main Functions baseline: `npm test --prefix functions` 559/559; `npm run test:integration --prefix functions` Demo Emulator 11개 suite 통과. Node 22 실행기는 환경에 없어 Node 24.22.1로 실행했고 Emulator의 Node 22 요청 warning은 남았다.
- Feature candidate `serverIntegrityCandidate.test.js` 17/17 및 Emulator integration 15/15 PASS. 후보 source는 격리 디렉터리에서 컴파일했다.
- 누락된 test wiring을 반영한 격리 Functions tree: `npm test` 576/576 및 `npm run test:integrity-candidate:emulator` 15/15 PASS.
- Demo Auth/Firestore/Functions Emulator와 loopback만 사용. Active Rules 불변. 최신 npm audit, business HTTP forged-caller, 운영 데이터/배포는 이번 검증에서 제외.
- Phase 09 Rules: trusted transition 67/67, strict 67/67, stored `console-current` local snapshot 3/3, current local Rules 10/10; plus `server-integrity-candidate.rules.test.mjs` 7/7. All 154 tests passed across Demo Emulator profiles. Transition/strict test each cover role escalation, update paths, authority-source spoofing, workspace isolation, positive read/write behavior, and business compatibility. Emulator CLI emitted `An unexpected error has occurred` after tests and returned exit 2; runner results and process status remain separately reported. Full output is in `F:\dev\My-Web\tmp\phase09-trusted-rules-profiles-verified-20261218\run.log`; candidate Rules debug log SHA-256 `B97E19005F2FC4183E9A1C63D8BDB89BEBBD468018D245384307DC4F1CC655ED` remains under `F:\dev\My-Web\tmp\phase09-candidate-rules-20261218`.
- Phase 11-03 follow-up: App Next 테마(light/dark)와 글자 크기(normal/large/extra-large)를 versioned localStorage에 저장한다. 입력 allowlist, 읽기/쓰기 실패 fallback, browser root mount 적용을 추가했다. Auth/Firestore 쓰기는 0이다.
- Phase 11-03 검증: helper 4/4, root `npm test` Node suite 67/67 및 기존 검사, `npm run typecheck`, isolated Vite build PASS. Browser E2E는 Firebase CLI의 사용자 전역 설정 오류 뒤 임시 demo Emulator를 별도 기동했으나 테스트 harness가 120초 이상 무출력으로 정지해 중단했다. Browser 결과는 `NOT_VERIFIED`; 로그/임시 설정은 `F:\dev\My-Web\tmp\phase11-preferences-browser-20261218`에 보존.
- Phase 10 audit은 root/Functions/Rules 세 범위 모두 registry DNS 오류 `ENOTFOUND`로 응답 자료를 받지 못해 `NOT_VERIFIED`; lockfile이나 dependency는 바꾸지 않았다.
- 로그는 `F:\dev\My-Web\tmp\phase01-15-functions-integration-20261218` 및 `F:\dev\My-Web\tmp\phase01-15-candidate-functions-20261218`에 보존. Functions script 변경은 테스트 연결이며 이번 수정에 manifest/lockfile 변경은 없다.

## 유지 중인 차단 항목

- 운영 Firebase/실사용자 데이터/외부 저장소/API 접근, OAuth/SSO, 복구 apply, migration은 미승인·미구현.
- `period-delete-blocked`, school scope/P1.5, IAM HOLD 및 Active Rules/Functions 변경 금지를 유지한다.
- 실기기·스크린리더·비-Chromium 브라우저·실물 인쇄 검증은 자동 테스트 PASS와 별개로 `MANUAL_REQUIRED`다.
- 별도 통합 검증이 끝나기 전 main은 건드리지 않는다.
