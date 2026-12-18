# MEGA DEVELOPMENT BATCH 01 — Master Task Registry

갱신일: 2026-12-18 (Asia/Seoul)

## 기준과 원칙

- 시작 기준은 origin `codex/integrate-security-integrity-dependencies` SHA `637e763f24d03f31cf1ab33a2ddf057d79145356`이다. 최신 `origin/main` 및 시작 로컬 main은 `2146dceb5f67d5a9352e0965643933d7f7bf3a1d`였다.
- 작업 branch `codex/mega-development-batch-01`; worktree `C:\Users\alswn\.codex\worktrees\mega-development-batch-01\My-Web`.
- main 통합/push와 production deploy 금지. 운영 Firebase/IAM/credential, 실제 데이터/intake/migration, 외부 서비스 송신, 실교시 삭제 금지. Active Rules/운영 Functions 변경 HOLD.
- O–X 후보 구현을 반복하지 않는다. O-3 direct-write finding을 보안 blocker로 유지한다. `period-delete-blocked`, P1.5, IAM HOLD를 유지한다.
- 문서 계획과 실제 코드 구현 상태를 분리한다. 집중검사 후 기능군 회귀를 수행한다.

## Phase Registry

| Phase | 작업 수 | 상태 | 구현/검증/Blocker | 다음 Task |
|---|---:|---|---|---|
| 00 관리·인수 | 5 | COMPLETE | Git refs/worktree 확인, registry·handoff·AGENTS 갱신. 코드 테스트 비대상. | 01-02 / 11-03 |
| 01 공통 Authority | 6 | PARTIAL | 공통 actor/authz/operation/idempotency/audit modules와 테스트 존재; business endpoint 적용·전체 권한 matrix 미완료. | 01 endpoint contract |
| 02 Workspace lifecycle | 7 | PARTIAL | workspace operations/mode/bootstrap와 통합 테스트 존재; Active Rules/direct-write 전환 미완료. | 02 state matrix |
| 03 Invite/Membership | 8 | PARTIAL | invite/member/account/join/profile modules와 통합 테스트 존재; retention 정책·UI/server cutover 미완료. | 03 policy matrix |
| 04 HTTPS/auth | 6 | BLOCKED/PARTIAL | production export는 trustedBackendHealth만; business HTTP forged caller/App Check 경로 미구현. | 04 ingress candidate |
| 05 Timetable handlers | 10 | CANDIDATE/PARTIAL | transactional row/period/school scope 후보 unit 17/17, Emulator 15/15; handler 전 범위/legacy fence 미완료, delete block 유지. | 05 handler matrix |
| 06 Writer inventory/cutover | 7 | PARTIAL | Legacy generic flush/auth bootstrap/timetable/academic records, App Next CRUD, Functions, synthetic restore static entrypoints cataloged; runtime import/admin/offline map and rollback plan missing. | 06 runtime trace |
| 07 진단/migration tools | 7 | PARTIAL | classifier/dry-run/rehearsal/rollback modules와 Functions suite 존재; fixture/schema completeness 미검증, apply 금지. | 07 coverage |
| 08 School scope | 8 | CANDIDATE/PARTIAL | assignment/registry/scope candidate 17/17 및 Emulator 15/15; P1.5/위임계약 전 운영 활성화 금지. | 08 contract |
| 09 Rules transition | 8 | CANDIDATE VERIFIED / ROLLOUT BLOCKED | transition 67/67, strict 67/67, stored console-current snapshot 3/3, local 10/10, server-integrity 7/7. 154/154 candidate tests pass. Firebase CLI shutdown exit 2 is recorded separately. Active Rules 불변. | 09 rollout gates |
| 10 Dependency security | 8 | NOT_VERIFIED | 기존 candidate overrides/lock 갱신은 확인; root/Functions/Rules 최신 audit이 registry DNS ENOTFOUND로 자료 없음, Node22 검증도 미실행. | 10 audit |
| 11 Account/profile/settings | 6 | PARTIAL | account/device/notification/profile summary read-only; local theme/font-size 후보 구현, profile edit와 locale/date/menu/notification prefs 부족. | 11-02 / 11-03 remainder |
| 12 Workspace UI | 9 | PARTIAL | access preview/context async isolation 존재; 목록 UX와 lifecycle endpoint 연결 미완료. | 12-01 list |
| 13 Admin/audit | 7 | PARTIAL | admin/synthetic diagnostics previews 존재; server-backed audit query/retention matrix 미완료. | 13 audit list |
| 14 Search/export/print | 10 | PARTIAL | 공지·일정·시간표 검색/필터/인쇄 일부; cross-feature search·scope export 미완료. | 14 search |
| 15 Sync/offline | 7 | PARTIAL | client idempotency/async isolation 및 synthetic error-center; 공통 상태 model/장애 harness 미완료. | 15-01 sync state |
| 16 Backup/restore/ops | 11+ | CANDIDATE_IMPLEMENTED / validation gaps remain | 16-01~11 synthetic tools, protected preview UI, in-memory adapter, virtual scheduler and retention dry-run. 운영 연결/apply/실제 scheduler/삭제 미구현. 복구 경쟁·중단·rollback matrix 확대 및 manual review 잔여. | Restore validation closure |
| 17 Service integration | 7 | IN_PROGRESS / candidate only | 17-01 registry/mock providers; 17-02 MY WEB rooted targets and manifest hardening; 17-03 capability matrix and service-scoped partial recovery review preview. External calls and other repo access are 0. | 17-04 |
| 18 Quality/accessibility/CI | 10 | NOT_STARTED | Cross-feature gates, larger synthetic fixtures, accessibility/manual matrix, and CI workflow/cost review remain. | 18-01 |
| 19 Integration/push | 8 | NOT_STARTED | Feature candidate integration and full-tree verification only; main/production remain prohibited. | 19-01 |

> Phase 01–15는 과거 `NOT_STARTED` 표기가 실제 코드와 달라 위와 같이 갱신했다. 이는 세부 task 전체의 완료가 아니다. 이번 검증에서 확인한 테스트 근거, 구현 범위, 차단 사유와 남은 기능은 `docs/development/mega-phase-16-17-remaining-features.md`의 Phase 01–15 표를 기준으로 한다.

## Phase 00 진행

- `00-01 PASS`: 시작 main clean; local/main origin `2146dce`. 통합 후보 local/origin `637e763`, security `f70e7d7`, dependency `975a90e`. 기존 worktrees 등록 유지. 일반 sandbox fetch는 `.git/FETCH_HEAD` 권한 거부; 승인된 fetch로 refs 확인.
- `00-02 PASS`: 기준은 통합 후보 SHA이며 main은 수정하지 않는다.
- `00-03 COMPLETE`: 본 Registry 작성 및 저장. `PROJECT_DOCS.config` 확인: README/CHANGELOG/Deployment/Handoff auto-update ON, DEVLOG OFF.
- `00-04 COMPLETE`: 읽기전용 조사 두 건을 독립 위임해 결과 수신; 충돌 파일을 공유 수정하지 않음.
- `00-05 COMPLETE`: Phase 단위 독립 branch, 집중검사, 명시 checkpoint 규칙 등록.

### Phase 16 진행 상황

- `16-01` 후보 Registry는 확인 가능한 경로 분류만 담는다. timetable sets/periods의 실제 schema와 audit log retention은 HOLD로 두고 미확인 자료를 승인 대상으로 만들지 않는다.
- `16-02`는 synthetic manifest allowlist/path/target/category/count/size/checksum 형식 검사와 no-apply dry-run만 수행한다. checksum content verification과 실제 source read/write는 하지 않는다.
- `16-03`은 metadata-only verifier다. `16-04`는 fixture metadata restore plan만 반환하며 apply/overwrite를 차단한다. `16-05` synthetic restore engine은 `demo-myweb-restore-engine`, loopback 8086 Emulator에서 신규/동일 재시도/다른 workspace 차단/기존 데이터 보호/부분 실패 atomic rollback을 검증했다. backup 회귀 18/18, emulator 5/5. emulator가 종료되고 `firestore-debug.log`는 보존됐다. Java 21 실행 PASS, firebase-tools Java 25 future warning. 다음 `16-06`은 운영 생성/삭제가 없는 UI 후보 경계를 검토한다.
- `16-05` 보강: workspace 단위 operation record가 bundle ID를 canonical payload hash에 묶고 완료 결과 data hash/backup ID를 재검증한다. 같은 요청 5회/문서 순서 변경, 다른 입력 재사용 거부, 다른 bundle 덮어쓰기 차단, 동시 경쟁·workspace 분리, 누락/변조된 완료 문서 거부를 Demo Emulator 11/11로 확인했다. 중단/서버 확인 실패/권한 변경 경합/rollback matrix는 남아 있다. 상세: 상단 최신 handoff.
- Phase 01–15 감사(2026-12-18): baseline Functions unit 559/559 및 Demo Emulator 11 suites, isolated candidate Functions unit 576/576 및 Emulator 15/15 통과. 빠져 있던 candidate test wiring을 추가했다. Node22 runner 미설치로 Node24.22.1 실행. Candidate Rules 및 최신 dependency audit 미실행. 전체 Phase 완료가 아니며 상세 잔여는 linked gap table에 기록했다.
- `16-06 IN_PROGRESS`: 기존 `admin-preview`의 RequireAuth/ProtectedRoute(admin) 아래에 synthetic-only UI를 추가했다. Dashboard count/error/recent, 검색, service/status/date range filter, date/size sort, pagination/reset, detail/collection/file metadata, 5-state integrity status, restore dry-run/conflict protection, filtered synthetic history, safe JSON/CSV/print, empty/error examples를 포함한다. UID/path/document ID/checksum 원문은 숨기고 export에서 제외하며 CSV formula-leading values를 escape한다. `npm test` PASS(backup/preview Node suite 23/23 포함), typecheck PASS, preview guard 4/4, temporary Vite build PASS, diff check PASS. Build의 기존 classic script/use client 및 chunk size warning은 남았다. UI Browser/Emulator E2E는 NOT RUN. 모든 값은 fixture이며 운영 접근/쓰기와 restore apply는 없다. 다음은 `16-07` synthetic operations dashboard.
- `16-06` 완료: checkpoint `cd2702b`, handoff push는 2026-12-17 기록 참조. 상세 기능과 검증 결과는 최신 handoff에 기록했다.
- `16-07 IN_PROGRESS`: 보호된 admin preview에 synthetic operations dashboard. 실제 연결 미확인 영역 `UNKNOWN`/`NOT_CONNECTED`, 운영 모드 6종은 로컬 안내 문구만 미리보기, feature registry filter/sort를 제공한다. Auth/Firestore/Functions/외부 서비스 조회 및 모드 설정은 없다. `npm test` PASS(backup/preview Node suite 26/26), typecheck PASS, guard 3/3, temporary Vite build PASS, diff check PASS. UI Browser/Emulator E2E는 NOT RUN. 다음 `16-08` synthetic error center.
- `16-07` 완료: checkpoint `33da44d` 및 handoff push 기록은 Git refs와 상단 기록을 따른다.
- `16-08 IN_PROGRESS`: synthetic error center에 11개 오류 유형, scope-safe grouping, severity/retry/admin review, local-only 상태 전환, Markdown/JSON/print report 후보를 추가했다. `npm test` PASS(backup/preview Node suite 29/29), typecheck PASS, guard 3/3, temporary Vite build PASS, diff check PASS. 운영 event 수집·외부 전송 0. Browser E2E NOT RUN. 다음 `16-09`.
- `16-08` 완료 checkpoint는 최신 Git refs를 따른다.
- `16-09 IN_PROGRESS`: safe synthetic DTO + mock diagnosis hypothesis, tests/risk/approval fields 및 local-only approve/reject workflow. 적용 `NOT_CONNECTED`, rollback `NOT_PERFORMED`; 외부 AI/운영 write 0. `npm test` PASS(backup/preview Node suite 33/33), typecheck PASS, guard 4/4, temporary Vite build PASS, diff check PASS. Browser E2E NOT RUN. 다음 `16-10` Local/Mock storage adapter.
- `16-10` 완료: checkpoint `55e6455` push. 상세는 handoff 상단의 Phase 16-10 항목을 따른다.
- `16-11` 완료 checkpoint `16d13ab` push.
- `17-01 COMPLETE / candidate only`: MY WEB/Record/Chat service registry, selected-only mock providers, combined manifest/ref contracts, partial/failure/auth/timeout/version mismatch and independent service isolation. `npm test` PASS(service 포함 Node suite 57/57), typecheck/build/diff PASS, focused tests 12/12. Network/auth/other-repo access 0. checkpoint `a2b958c` push 완료.
- `17-02 COMPLETE / candidate only`: MY WEB 필수 target과 네 가지 preset을 pure contract 및 protected preview에 반영했다. Record/Chat 단독 선택은 provider 호출 전 차단하고 provider result와 manifest 상태/metadata/reference를 검증·allowlist 정규화한다. Service contract 13/13, `npm test` 58/58, typecheck/build/diff PASS, Browser Emulator 36/36 및 8 viewport overflow 검사 PASS. external/network/auth/other repo access 0.
- `17-03 COMPLETE / synthetic candidate`: capability matrix에서 MY WEB의 검토용 dry-run과 Record/Chat의 미연결 restore를 구분했다. 통합 manifest를 allowlist 검증하고 서비스별 recovery preview를 MY WEB 단위로 제한하며 schema/status/manifest 실패 시 차단한다. 복구는 review-only, overwrite=false, apply=false다. Service contract 18/18, `npm test` 63/63, typecheck, isolated Vite build, Browser Emulator 36/36 통과. 8 viewport overflow 검사는 Browser suite에 포함된다. 외부 API/auth/데이터/실제 apply 0.
- Phase 16–17의 남은 추가 기능과 게이트는 `docs/development/mega-phase-16-17-remaining-features.md`에 우선순위 및 완료 조건과 함께 정리했다. 다음은 Restore Emulator 경합·중단·부분실패/rollback 검증 공백을 닫은 뒤 `18-01` synthetic 규모·성능 기준선을 계측한다.
### 읽기전용 gap 조사

- Phase 11–15: account/login-device/workspace access preview read-only, 공지·일정·시간표 CRUD/print와 async isolation은 이미 존재. 설정 UI, Workspace management, global search/export, sync error center는 부족. 작은 후보는 Firestore/Auth 쓰기 없는 browser-only 글자 크기 설정. 후보 파일 `src/app-next/AppNextAccountReadOnly.tsx`, `appNextAccountSettingsUtils.ts`; 진단 테스트도 확인한다. Workspace write UI는 서버 계약 전 production route 연결 금지.
- Phase 16–18: backup 절차 초안만 있고 manifest validator/dry-run 도구 없음. 작은 후보는 synthetic bundle manifest의 checksum/schema/version/ID/secret-pattern 검사 후 계획만 반환하는 pure module. apply 경로는 만들지 않는다. GitHub Actions workflow가 없고 CI 실행 비용 검토가 필요하다.

## Blocker Registry

| ID | 분류 | 범위 | 해제조건 |
|---|---|---|---|
| MB01 | 보안 계약 | Workspace lifecycle/invite direct writes | candidate endpoint/strict Rules + legacy writer cutover·rollback |
| MB02 | 보안 계약 | HTTPS/App Check | demo auth matrix 가능, production export/token 별도 승인 |
| MB03 | 승인 | 학교 데이터/P1.5/IAM | 사용자 별도 승인 및 승인 packet |
| MB04 | 데이터 계약 | Migration/restore apply | synthetic dry-run 및 별도 승인 |
| MB05 | 호환성 | tar 8.x/firebase-tools 15 | 공식 호환 범위와 전체 CLI 회귀 입증 |
| MB06 | 수동 QA | 기기/보조공학/타 브라우저/인쇄 | 사용자 실제 환경 검사 |
| MB07 | 비용 | GitHub Actions/cloud resources | 비용 자원 생성 전 사용자 승인 |

## Checkpoints

| 날짜 | Task | Branch | Commit | Push | 상태/검증 | 다음 |
|---|---|---|---|---|---|---|
| 2026-12-16 | 16-01~05 | `codex/feat-synthetic-backup-manifest` | `801fd88` | push 완료 | backup unit 18/18, isolated Emulator 5/5, `npm test`, typecheck, diff check PASS; 운영 접근 없음 | 16-06 UI boundary review |
| 2026-12-17 | 16-05 adapter audit | `codex/feat-synthetic-backup-manifest` | `4682d1a` | push 완료 | adapter 내부 demo/loopback 검증, Emulator 6/6, root test/typecheck/diff PASS | 16-06 synthetic UI |
| 2026-12-17 | 16-06 UI | `codex/feat-synthetic-backup-manifest` | `cd2702b` + docs | push 완료 | preview guard 4/4, test 23/23, typecheck/build/diff PASS; 운영 연결 0 | 16-07 synthetic ops dashboard |
| 2026-12-17 | 16-07 ops dashboard | `codex/feat-synthetic-backup-manifest` | `33da44d` | push 완료 | operations guard 3/3, test 26/26, typecheck/build/diff PASS; 운영 연결 0 | 16-08 synthetic error center |
| 2026-12-17 | 16-08 error center | `codex/feat-synthetic-backup-manifest` | pending | pending | error guard 3/3, test 29/29, typecheck/build/diff PASS; 운영 수집/전송 0 | 16-09 diagnostics/adapter candidate |
| 2026-12-17 | 16-09 diagnostics | `codex/feat-synthetic-backup-manifest` | `b919360` | push 완료 | diagnostics guard 4/4, test 33/33, typecheck/build/diff PASS; 외부 AI/적용 0 | 16-10 Local/Mock adapter |
| 2026-12-17 | 16-10 storage adapter | `codex/feat-synthetic-backup-manifest` | `55e6455` | push 완료 | adapter unit 6/6, test 39/39, typecheck/build/diff PASS; network/disk access 0 | 16-11 scheduler/retention |
| 2026-12-17 | 16-11 scheduler/retention | `codex/feat-synthetic-backup-manifest` | `16d13ab` | push 완료 | scheduler/retention unit 6/6, test 45/45, typecheck/build/diff PASS; timer/file deletion 0 | 17-01 service registry |
| 2026-12-17 | 17-01 service registry | `codex/feat-synthetic-backup-manifest` | `a2b958c` | push 완료 | service contract 12/12, test 57/57, typecheck/build/diff PASS; network/auth 0 | 17-02 mock target selector |
| 2026-12-17 | 17-02 target selector/manifest | `codex/feat-synthetic-backup-manifest` | `0d99b2f` | push 완료 | service 13/13, root 58/58, typecheck/build/diff PASS, Browser 36/36, 8 viewport PASS; no live integration | 17-03 capability/partial recovery preview |
| 2026-12-18 | 17-03 capability/partial recovery preview | `codex/feat-synthetic-backup-manifest` | `c07964e` | push 완료 | service 18/18, root 63/63, typecheck/build PASS, Browser 36/36, 8 viewport overflow 0; external API/auth/apply 0 | Restore validation closure, then 18-01 |
| 2026-12-18 | 16-05 Restore request integrity | `codex/feat-synthetic-backup-manifest` | `b3c6f68` | push 완료 | Demo Emulator 11/11, root `npm test` 63/63, typecheck PASS; remaining interruption/network/permission/rollback scenarios stay open | Restore validation closure |
| 2026-12-16 | 00-01~05 | `codex/mega-development-batch-01` | 문서 checkpoint 생성 후 기입 | 이후 push | worktree 생성, refs/docs 확인, Master Registry 및 인계 갱신 | 11-03 browser-only setting 후보 구현 |
