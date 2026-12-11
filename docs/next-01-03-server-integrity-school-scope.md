# NEXT-01~03 서버 무결성·학교 Scope·보안 통합 개발 Batch

작성일: 2026-12-09  | 브랜치: `codex/feat-server-integrity-school-scope` | 기준: `2146dceb5f67d5a9352e0965643933d7f7bf3a1d`

## 판정

이 Batch는 **격리 후보 구현·검증 완료, 운영 전환 미완료**다. 후보 transaction과 학교 범위 판정기는 추가했으나 Cloud Functions 공개 export, 클라이언트 전환, Active Rules 쓰기 차단은 하지 않았다. legacy writer 전체 인벤토리/전환과 실데이터 정합성 증명이 완료되지 않아 후보의 `inventoryVerified` 및 `directWritesFenced` gate를 운영에서 활성화할 수 없다. NEXT-01~03의 운영 readiness는 `PARTIAL_WITH_MANUAL_AND_MIGRATION_GATES`; 교시 hard delete는 기존 `period-delete-blocked`를 유지한다.

## A. 데이터 모델과 writer 인벤토리

| 경로 | 용도 | 발견된 writer / 읽기 경계 |
|---|---|---|
| `workspaces/{workspaceId}/timetable` | 시간표 수업 row | App Next row CRUD; legacy `app.js` V111/V120/V135 경로 및 `workspaceDataService.js` sync/flush; V136 copy batch도 임의 row ID 생성 |
| `.../timetableSets` | 시간표 세트 및 lifecycle | App Next management; legacy V135/V136 set lifecycle·copy 및 store flush |
| `.../periodTimes` | 세트별 교시와 시간 | App Next management; legacy 설정/editor 저장 및 workspace sync/flush |
| `.../teacherAssignments` | 교사 배정 권한 | canonical assignment repository/계약. 학교 교사 배정은 유효기간·상태·target를 함께 읽어야 함 |
| `.../studentRegistry`, `classRegistry`, `subjectRegistry`, `studentEnrollments` | canonical 학사 entity/소속 | 기존 registry/enrollment repository. P1.5 intake/bootstrap 게이트는 이 경로를 대신하는 쓰기 권한이 아님 |

legacy V135 수업 생성은 `tt-${setId}-${day}-${period}-${Date.now()}` 임의 ID로 period server read 후 별도 row `set(merge)`를 수행한다. period 확인과 row 쓰기가 하나의 transaction이 아니며 알려진 Rules는 row/period 참조 전체를 강제하지 않는다. 따라서 결정적 ID나 클라이언트 중복 검사만으로 교시 삭제·중복 행 경쟁을 보장할 수 없다. V136 복사와 `saveStore`/workspace data sync 역시 서버 경계를 우회할 수 있어 writer별 cutover 또는 서버 거부 증거가 필요하다. 이 Batch에서는 production 문서나 실제 tenant 데이터를 읽지 않았다.

## B. NEXT-01 무결성 후보

추가한 `functions/src/candidates/timetableIntegrityCandidate.ts`는 기존 trusted transaction 추상화를 재사용한다. transaction 안에서 authority/control/set/period/요청을 읽고, canonical cell key 및 `timetableCells` 점유 문서로 동일 cell의 create 경합을 직렬화한다. idempotency request는 actor·operation·payload digest에 묶고 create-if-absent이며 row update는 revision 조건과 unknown field 보존, delete는 row와 점유 해제를 원자화한다. period deactivation은 control revision과 활성 참조 조회를 같은 transaction에서 수행하고 hard delete는 항상 거부한다. 임의 ID legacy row 충돌은 별칭을 점검하고 모호한 row는 fail closed 한다. 프로그램 binding 또는 불완전한 referential data도 막는다.

필수 선행 gate는 모든 writer의 증명 가능한 inventory와 cutover, 중복/orphan/alias 데이터 감사, 운영 control 문서의 승인된 전환, 재시도와 제한 초과 문서량 처리 정책이다. 한 배치의 조회 범위·legacy field alias 전체·대규모 workspace query/index 비용은 별도 운영 review 대상이다. 현재 control 문서는 합성 Emulator fixture에만 있다.

## C. NEXT-02 학교 scope 후보

`schoolTimetableScopeCandidate.ts`와 backend candidate는 **활성 workspace의 teacher + 동일 workspace canonical `class_subject` assignment + active class/subject registry 확인**만 허용한다. class-only/subject-only 배정, 다른 workspace/UID, expired/inactive/malformed assignment, registry 불명 상태는 거부 또는 unverifiable로 닫힌다. 학교 모드 manager/system owner 위임 계약은 정의되지 않았으므로 허용하지 않는다. 학교에서 배정 밖 target, 임의 free-text를 canonical class/subject로 간주하는 처리는 금지한다.

시간표 legacy row는 안정적인 `classId`·`subjectId`를 항상 갖지 않으므로 전체 school 데이터 mapping과 P1.5/authority evidence 없이는 운영 write authorization을 열 수 없다. 역할 메뉴 숨김, 사용자의 workspace 선택, profile role 또는 legacy text는 authority가 아니다. 사용자별 entitlement 및 기존 read projection은 별도 유지한다.

## D. Active Rules와 Functions 경계

Active `firestore.rules`, root `firebase.json`, `functions/src/index.ts`, workspace permission catalog는 수정하지 않았다. 현 Functions export는 기존 `trustedBackendHealth` 그대로이며 후보 파일은 export entry에 연결되지 않아 배포 가능한 endpoint가 아니다.

`tools/firestore-rules-tests/fixtures/server-integrity-candidate.rules`와 전용 loopback config만 추가했다. 후보는 timetable rows/sets/periods, integrity/cell/request documents, teacher assignment와 canonical registries/enrollment의 client direct writes를 deny하며 reads/general schedule manager writes는 기존 contract대로 시험한다. 이 deny fence를 실제 Rules에 옮기는 것은 모든 legacy/admin/import/restore writer를 이행하거나 차단한 뒤 별도 승인된 단계다.

## E. 의존성 보안 검토 (2026-12-09)

npm audit 보고 기준(집계끼리 중복 가능): root 38 (critical 2, high 18, moderate 18), root production-only 14 (2/7/5), Functions 11 (2/1/8), Rules tools 37 (2/16/19). 잠긴 핵심 버전은 `cross-spawn@7.0.6`, `websocket-driver@0.7.5`; 두 패키지의 보고 범위는 각각 7.0.0–7.1.0, ≤0.8.2다. 주요 식별자:

- `cross-spawn`: GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f.
- `websocket-driver`: GHSA-c4gv-fww2-jp3r, GHSA-v36f-rjg3-3v46, GHSA-9g4r-f5gq-qjrr, GHSA-7487-9gcw-9w8w, GHSA-v674-7268-hvqh, GHSA-j7r2-xppq-m353, GHSA-mxfr-rg9v-vp3c, GHSA-pgmr-8h6h-x8vv.
- `@grpc/grpc-js`: GHSA-m9gg-hp2v-232j, GHSA-f596-whhp-79r4 (보고 범위 <1.13.6). 앱 lockfile은 1.14.5, Functions 1.14.6, Rules tools 1.9.16으로 각 lockfile 개별 설치/경로 해석은 보안 remediaton 검토에서 확인해야 한다.
- root/production React Router 보고: GHSA-2rq8-3rm6-2w8f, GHSA-qhgm-jj2j-75wj (<7.18.5).

이번 단계는 lockfile-only audit으로 조사했으며 manifest/lockfile 변경은 0이다. advisory count는 고유 취약점 수나 exploitability를 뜻하지 않는다. `npm audit fix` 및 major downgrade를 하지 않았다. 후속은 패키지별 의존 경로·실행 위치·production bundle 도달성 확인 → 호환 가능한 patch/minor 후보와 Firebase/Functions/Rules 도구 버전 분리 → 격리 업데이트 → 전 회귀 및 audit 재수집 순서다. 해결 또는 비도달을 선언하지 않는다.

## F. App Next parity 분류

| 기능 영역 | 현재 구분 | Batch 결과 / 잔여 |
|---|---|---|
| Dashboard, account/settings, sign-in/status, preview/diagnostics | 구현 또는 읽기 전용 | 기존 route/guard. 운영 legacy 전체 메뉴의 대체를 의미하지 않음 |
| workspace notices, schedules | 부분 parity | beta CRUD와 server confirmation 존재, Browser 역할/오류 및 재연결 검사 통과. legacy 전체 schema·모든 업무 흐름 parity는 별도 |
| timetable row/set/period management | 부분 parity + fail closed | 기존 App Next CRUD 유지. `period-delete-blocked`; school manager/teacher 쓰기 확대 없음. 후보 transaction은 아직 UI/Functions export와 연결 안 됨 |
| Notifications, print/read projections | 부분 parity/읽기 전용 구간 | 35 Browser 흐름 및 인쇄·재연결 시나리오 통과. 교차 브라우저·실기기·스크린리더·실물 인쇄는 `MANUAL_REQUIRED` |
| Legacy operational sections (personal, attendance, academic, students/teachers/materials, exams, portfolios, penalties, requests, meals, clubs 등) | `PARTIAL` 또는 `NOT_IMPLEMENTED` by route | `app.js` 전체 업무 영역을 17개 App Next route가 모두 대체하지 않음. 개별 route의 목록·권한·쓰기·출력 parity 검토 전 완료로 승격 금지 |
| School scoped writes / program-linked timetable integrity | `BLOCKED_BY_SECURITY` | canonical target/authority 불완전, 운영 Rules/Functions 경계 미완성 |
| Real-device/accessibility/cross-browser/physical print | `MANUAL_REQUIRED` | 자동화에서 관측하지 않은 실제 QA |

## G. 검증과 변경 경계

통과: root `npm test`, `npm run typecheck`, 합성 demo 설정 main/admin build, release gate 33/33, owner preview manifest 18/18, predeploy final gate 18/18, App Next 생성 멱등성 21/21, context isolation 10/10, timetable management 8/8, row CRUD 10/10, Functions Node 22 570/570 (후보 단위검사 11개 포함), 후보 Functions Emulator 3/3, 기존 Functions 통합 중 health 외 10/10, Active Rules 171/171, 후보 Rules 7/7, Browser recovery 35/35, `git diff --check`. 기존 Functions `health.integration.js`는 status 200을 기대하지만 Functions Emulator가 503 `TB_CREDENTIAL_ENV_BLOCKED`를 반환했다. handler가 감지한 credential environment의 출처는 guard를 약화하지 않고 추가 조사해야 하므로 기존 11-flow 전체 suite는 PASS가 아니다. 추가 trusted-backend profile suite는 strict 67/67, live 3/3이며 local profile은 3 pass/2 fail이다. 실패한 두 local assertion은 client workspace lifecycle 및 legacy invite 직접 쓰기가 성공해야 한다고 기대했으나 현재 Emulator Rules가 거부했다. 이 오래된 호환성 기대값은 미해결로 두고 수정하지 않았다. 후보 backend/Browser Emulator에는 `MetadataLookupWarning ETIMEDOUT/ENOTFOUND`가 출력됐지만 해당 assertion은 통과했다. Functions Emulator는 Functions runtime에서 Node 22 요청과 호스트 Node 24 불일치 경고를 냈다; 직접 실행한 통합 test process와 Functions runtime 버전은 구분한다.

Emulator는 demo project + loopback만 사용했다. 최종 root log `firestore-debug.log` SHA-256 `0A326E8D7E2882402D9DDAA0E89B5CEF146E357D7F4EFDB8E0C1DE9658B27C83`와 archived Active Rules, candidate Rules, profile logs를 tmp에 보존하고 각 SHA를 handoff에 기록했다. Browser 최초 log `D4CD...`는 후속 Emulator run이 root log를 덮어쓸 때 별도 보관되지 못했다. 빌드의 기존 classic-script 및 React Router `use client` 경고가 남는다.

변경 경계: no Active Rules/root Firebase config/Functions export/permission catalog/legacy `app.js`/package manifest·lockfile change. No production Firebase read/write, migration, deploy, IAM or hard period deletion. 최신 자동 회귀 뒤 source-only 수정이 포함되면 관련 검사 재실행을 수행한다. 최종 SHA, staged/commit/push 증거와 Git 상태는 `docs/handoff/CURRENT_HANDOFF.md` 상단의 갱신 기록에 적는다.

## H–N. 최종 blocker 검증 및 보안 계획 (2026-12-09)

### H. Health 및 credential guard

- Health 503의 handler는 `assertTrustedBackendEmulatorOnly()`가 던진 guard 오류를 받아 503으로 응답한다. `TB_CREDENTIAL_ENV_BLOCKED`는 `GOOGLE_APPLICATION_CREDENTIALS`가 비어 있지 않을 때 첫 번째로 검사하는 의도된 차단이다. credential guard나 endpoint는 수정하지 않았다.
- 이전 실패의 정확한 503 코드는 확인됐지만, 당시 Functions worker의 환경 변수 원문/기원은 로그 보존이 없어 사후에 확정하지 않았다. shell 환경의 변수 존재 여부와 Functions worker 환경은 별도 경계다. 확인된 실행 누락은 Emulator worker용 `MYWEB_TRUSTED_BACKEND_MODE=emulator`가 전달되지 않은 점이며, Node 22.23.5 host/runtime와 Functions `.env.local`의 안전한 emulator mode 설정으로 해결했다.
- `run-trusted-backend-functions-regression.mjs`는 기존 `.env.local`이 있으면 중단하고, 없을 때만 비밀값 없는 mode 설정 파일을 exclusive create한 뒤 자기 파일만 정리한다. Node 22 PATH를 사용해 Functions runtime도 Node 22로 기동했다. Emulator에서 Health 200과 기존 11개 integration 흐름 전체 PASS. `emulatorGuard.test.js`의 non-empty credential negative case는 `TB_CREDENTIAL_ENV_BLOCKED`를 검증한다. 비밀값이나 실제 서비스 계정은 사용하지 않았다.
- 기준 main 별도 런타임 emulator 비교는 NOT RUN이다. 기준 main과 후보가 같은 `2146dce`이고 Health/guard source diff가 없는 점 및 성공한 safe runner 결과로 원인은 `TEST_ENVIRONMENT_MISMATCH`로 분류하되, BASELINE runtime PASS를 주장하지 않는다.

### I. Trusted Backend Rules Profile

- 실패 fixture는 `seedCanonicalActors()`만 호출해 `systemOwners`/membership를 넣고, Active Rules가 모든 actor에 요구하는 `users/{uid}.status=active` 문서를 넣지 않았다. 따라서 workspace lifecycle와 invite create가 operation 규칙에 도달하기 전에 `userIsActive()`에서 거부됐다. 두 시험에 각각 활성 owner/manager profile fixture를 추가했다. assertion 의미와 Active Rules는 바꾸지 않았다.
- 최신 결과: TRANSITION 67/67, STRICT 67/67, LIVE exact snapshot 3/3, Active LOCAL 5/5. 각 profile은 별도 검사이며 합산하지 않는다. LOCAL의 workspace lifecycle와 legacy invite create는 현재 규칙에서 유효한 활성 owner/manager에게 허용되는 경로를 그대로 재현한다.
- 제품 계약: P0-5B2에서 `setWorkspaceLifecycle`은 feature flag가 켜지면 trusted backend를 통해서만 라우팅하는 계약이다. legacy client/Active Rules 경로의 잔존은 cutover 차단 항목이다. Target-email invitation은 P1로 연기됐고 flag ON 시 fail closed이며, invitation service의 legacy direct writer도 후속 client/backend cutover 대상이다. TRANSITION/STRICT profile은 legacy invite write를 거부하고 초대 검증을 trusted endpoint로 이동하도록 명시한다. 이 batch에서 허용/거부 정책을 바꾸거나 Active Rules를 수정하지 않았다.

### J–K. candidate race 및 학교 scope

- Functions candidate deterministic unit 12/12, 실제 Firestore Emulator integration 7/7. 추가 실제 race: 동일 요청 replay 및 다른 payload 충돌, update/delete 경합, delete/period-deactivate 경합, 복수 legacy row의 period deactivate 차단. 기존 create/create, create/deactivate, legacy 임의 ID 충돌도 다시 통과했다.
- 학교 scope unit에서는 manager/super_manager/normal/viewer/print_account, active system-owner+manager membership, 비활성 membership, null/incomplete context, 교사 UID mismatch, workspace mismatch, 누락·비활성 registry, malformed/inactive/expired/wrong-target assignment, forged class를 검사한다. 정확한 active `class_subject` teacher assignment만 candidate allow다. 신규 candidate Rules는 7/7, Active Rules는 171/171.
- 후보 resolver는 workspace membership, assignment 및 class/subject registry를 mutation transaction에서 읽어 snapshot으로 검증한다. Firestore transaction 충돌에 의한 retry 자체는 실제 emulator의 contention으로 일부 확인했지만, role/session 전환 직후의 실제 HTTP 요청 경합, assignment revoke vs commit을 의도적으로 동기화한 emulator race, 모든 legacy schema 조합은 NOT VERIFIED다. 그 일관성 및 all-writer cutover가 끝나기 전 운영 허용은 금지한다.
- 기존 legacy arbitrary-ID writer는 candidate endpoint 밖에서 계속 쓸 수 있다. candidate 내부의 fence 검증은 모든 writer 차단 증거가 아니다. `period-delete-blocked`, `inventoryVerified`, `directWritesFenced` 운영 gate, P1.5, 학교 scope 제한 및 IAM HOLD를 유지한다.

### L. Critical dependency 정밀 조사 및 후속안

2026-12-09 GitHub Advisory Database 기준 고유 Critical은 두 개다. 설치된 세 dependency tree(root, Functions, Rules tools)에서 반복 집계된 건수는 동일 취약점을 중복 집계한다.

| 패키지 | 잠금 버전 / Critical advisory | 실제 chain과 scope | 영향·우선순위 | 후속 목표 |
|---|---|---|---|---|
| `cross-spawn` | 7.0.6; GHSA-ghv9-86vm-4v8m / CVE-2026-137199. 영향 `>=7.0.0 <7.1.0`, 수정 `7.1.0`; 관련 GHSA-m6qr-m48x-3xhh는 `7.1.0`, GHSA-w3gc-668g-rf8f는 `7.1.1`부터 수정 | root 및 Rules tools의 `firebase-tools`/`cross-env`와 `glob -> foreground-child` chain; Functions에서는 optional `firebase-admin -> @google-cloud/firestore -> google-auth-library -> gaxios -> rimraf -> glob -> foreground-child` chain. root production, Functions runtime dependency graph, Rules tool tree에 설치됨. 브라우저 bundle reachability는 이전 bundle scan에서 발견되지 않았고, server-side Windows batch invocation이 실제 사용자 입력에 도달하는지는 NOT VERIFIED | Windows `.bat/.cmd` spawn 인자 injection. 확인된 web entrypoint 없음; production transitive tree 존재 때문에 P1, 배포 전 고정 필요 | 세 lockfile의 tree별 호환 dependency/override 설계. 최소 `7.1.1`; 회귀 보정이 포함된 `7.1.2` 후보를 검증. root 및 Rules CLI, Functions build/test, bundle scan, audit 재실행. manifest/lockfile: root `package.json`/`package-lock.json`, `functions/package.json`/`functions/package-lock.json`, `tools/firestore-rules-tests/package.json`/`package-lock.json` |
| `websocket-driver` | 0.7.5; GHSA-v36f-rjg3-3v46 / CVE-2026-140004. 영향 `<0.8.0`, 수정 `0.8.0` | root `firebase -> @firebase/database -> faye-websocket -> websocket-driver`; `firebase-admin -> @firebase/database-compat -> @firebase/database -> faye-websocket -> websocket-driver`. Functions에는 Admin SDK 선택적/간접 의존성으로 포함되고 Rules tools에서는 Firebase test/client dependency로 포함됨. Realtime Database API 호출과 브라우저 bundle 도달성은 현재 소스 검색에서 발견되지 않았으나 실제 dependency 실행 가능성을 완전히 배제하지 않음 | draft75/76 WebSocket 메시지 파싱에 따른 메시지 중복/서비스 거부. 현재 외부 peer 노출 경로는 확인되지 않음; production tree 존재 및 도달성 미확정으로 P1, 배포 전 수정 또는 별도 보안 승인 필요 | `faye-websocket`/Firebase SDK/Admin 상향 또는 `websocket-driver >=0.8.0`의 별도 tree별 override를 검토. API/프로토콜 호환성 확인 후 root web build, Functions test, Rules Emulator, audit 및 production bundle/Node graph 재검증. 같은 여섯 manifest/lockfile 대상 |

- 자동 advisory 요약은 root 38(2C/18H/18M), root production 14(2C/7H/5M), Functions 11(2C/1H/8M), Rules tools 37(2C/16H/19M)다. Critical 중복 수는 고유 advisory 수가 아니다. 해당 advisory 범위와 수정 버전은 [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f), [GHSA-v36f-rjg3-3v46](https://github.com/advisories/GHSA-v36f-rjg3-3v46)에서 확인했다.
- 이번 batch는 manifest/lockfile를 변경하지 않았다. 권장 후속 브랜치는 `codex/fix-dependency-security-critical`; 목표 버전으로 바꾼 뒤 audit, 실제 의존 graph, browser production bundle 및 Node runtime graph를 다시 확인하고 전체 회귀를 실행한다. `npm audit fix --force`는 사용하지 않는다. 두 P1 미해결 advisory 때문에 운영 배포는 보안 검토/수정 전까지 hold다.

### M–N. 검증·Git 최종 상태

- 이번 재실행 PASS: root `npm test`, root typecheck, Functions build, Functions unit 559/559와 후보 unit 12/12, Functions integration 11/11, Trusted Rules Profiles, Active Rules 171/171, candidate Rules 7/7, candidate Functions Emulator 7/7. 이전 같은 branch에서 main/admin demo build, release 33/33, manifest 18/18, predeploy 18/18, App Next 집중 suites, Browser 35/35와 configured/candidate Rules 39/39가 통과했으며 이번 변경은 frontend/Active Rules/config/manifest에 닿지 않았다. 이 후자 검증은 이전 증거이며 이번 batch에서 재실행하지 않았다.
- 이번 추가 코드 변경은 Functions test 및 regression harness에 한정된다. `functions/src/index.ts`, Active Rules, root Firebase config, package manifest/lockfile는 불변이다. Emulator process는 종료됐다. safe harness는 자신이 만든 `functions/.env.local`만 정리하며 사전 존재 파일이 있으면 거부한다.
- Git에서 tracked 수정: `AGENTS.md`, `CHANGELOG.md`, `docs/handoff/CURRENT_HANDOFF.md`, `docs/next-01-03-server-integrity-school-scope.md`, `functions/test/serverIntegrityCandidate.integration.ts`, `functions/test/serverIntegrityCandidate.test.ts`, `tools/firestore-rules-tests/run-trusted-backend-functions-regression.mjs`, `tools/firestore-rules-tests/tests/trusted-backend-candidate.rules.test.mjs`. 이전 candidate 신규 source/config/test 파일은 보존한다. staged 0, commit/push는 핵심 지정 gate 및 full N 검증 미완료로 수행하지 않는다.
- 남은 검증: health credential guard를 실제 Health HTTP endpoint에서 차단 확인하는 별도 runtime test, main worktree와 동일 실행계약의 별도 Health baseline run, release/manifest/predeploy/app-next idempotency/context/management/row/Browser/configured Rules39 suites fresh run, full diff sensitive scan. 이 상태에서는 최종 판정 `SECURITY_CANDIDATE_PARTIAL`이며 commit/push blocker다. 운영 Firebase/credentials/IAM/deploy/Active Rules/Functions export/실데이터/migration 및 학교 권한 확대는 실행하지 않았다.

## O–S. 2026-12-12 후속 보안·전환 작업

### O. Health 및 Rules 재검증

- Functions Emulator 허용 환경 Health HTTP 200, credential sentinel 환경은 HTTP 503 및 generic response 비노출을 확인했다. Sentinel은 인증/외부 호출에 사용되지 않는 문자열이다. credential guard는 유지했다.
- `emulatorGuard.test.ts`는 credential 존재, 잘못된/누락 mode, demo가 아닌 project, 누락 project, emulator host 오설정을 거부한다. 잘못된 mode/project의 HTTP endpoint 검사는 하지 않았으므로 runtime 503 결과로 보고하지 않는다.
- Functions regression runner는 실행별 고유 폴더에 Firebase 로그를 남기고 기존 로그를 보존한다. Node 22.23.5 host의 `process.execPath`가 npm CLI 및 Functions Emulator를 구동하도록 보정했다. Health 포함 integration 11/11, credential negative 503 별도 검사 PASS. 기존 `functions/.env.local`이 있으면 중단하고 자신이 만든 파일만 정리한다.
- Trusted Rules transition 67/67, strict 67/67, live fixture 3/3, local 10/10. `live`는 `firestore.rules.console-current` 로컬 파일을 Emulator에 로드한 profile 이름이며 운영 Firebase 사용이 아니다. local fixture는 활성 사용자 문서 전제조건을 유지하고 profile 없음/status 없음/inactive·suspended·disabled/self status forging/다른 UID owner-status 혼동을 거부한다. 현재 LOCAL의 workspace lifecycle과 legacy invite 허용은 호환성 관찰로 남기며 Rules를 바꾸지 않았다.
- Active Rules 171/171, candidate integrity Rules 7/7. Emulator 로그는 `tmp/server-integrity-validation/<run-id>/`에 저장한다. root `firestore-debug.log` SHA-256은 `0A326E8D7E2882402D9DDAA0E89B5CEF146E357D7F4EFDB8E0C1DE9658B27C83`; 기존 `tools/firestore-rules-tests/firestore-debug.log`는 수정 없이 SHA-256 `D112BFF58FB1A485FCE2E8D886081C6C95D449EA422BE385A4982E6D9B3013F`다.

### P. Transaction 내부 권한 확인 및 순서 계약

- callable/export 후보는 없다. 미래 endpoint adapter만 Firebase token에서 확인된 `VerifiedActor`를 전달해야 한다. candidate API의 synthetic actor 테스트는 endpoint token validation이나 위조 HTTP 요청 테스트를 대체하지 않는다.
- transaction callback은 재시도마다 Auth actor UID, `users/{uid}` active/disabled, workspace mode, canonical `members/{uid}` membership/role, `teacherAssignments` UID/workspace/target/status/유효기간, `classRegistry/{classId}`, `subjectRegistry/{subjectId}`, set, period, integrity control revision, idempotency request, legacy row scan, canonical row/revision 및 cell claim을 다시 읽는다. 실제 mutation과 동일 transaction read set에 둔다.
- deterministic fake retry는 role downgrade 후 권한을 재평가해 stale-authority row를 만들지 않음을 확인한다. Firestore Emulator에서 assignment revoke, membership role downgrade, registry inactive와 쓰기 경합을 실행해 partial write가 없는지 확인한다.
- 권한 변경이 쓰기 commit 전에 직렬화되면 최신 상태에서 쓰기를 거부한다. candidate 쓰기가 먼저 commit됐다면 뒤이은 revoke/role change는 기존 commit을 소급 취소하지 않는다. 모든 production HTTP timing은 검증하지 않았다.
- request ID는 workspace path로 scope한다. 동일 ID 문자열을 서로 다른 workspace에 사용해 각 workspace가 독립 request/row를 만드는 Emulator 회귀를 추가했다.

### Q–R. 시간표 및 학교 scope 회귀

- 확장 시나리오: 3개 동시 revision-1 update 중 단일 승자, create/create 다른 ID, 같은 request replay 및 payload mismatch, delete 후 동일 cell 재생성, update/delete, update/period-deactivate, create/period-deactivate, delete/period-deactivate, assignment revoke·membership downgrade·registry inactive 경합, 같은 ID의 cross-workspace 분리, 다른 workspace row ID 조작, 임의 ID legacy 중복/불명확한 요일, 다중 legacy 참조 period deactivate 차단. 잘못된/누락 revision, stale revision, unsupported row move는 deterministic 검사에서 거부한다.
- invalid legacy row·foreign workspace row ID·실패 transaction은 자동 정리/정규화하지 않고 부분 저장도 하지 않는다. 후보는 별도 읽기 진단이나 migration을 수행하지 않는다.
- 학교 assignment matrix는 동일 교사의 여러 exact pair, 같은 class의 다른 subject, 같은 subject의 다른 class, class-only/subject-only, 만료·철회·UID/workspace mismatch를 포함한다. 동일 workspace의 active canonical `class_subject` 및 active registry만 allow 후보다. 학교 mode manager/system-owner 위임은 미정 계약으로 거부한다.
- 공개 HTTP endpoint가 없어 외부 caller의 UID/role 위조 직접 호출은 검증하지 못한다. 합성 actor 함수 테스트로 이를 대신한다고 주장하지 않는다. P1.5와 실제 학교 scope 활성화는 HOLD다.
- `period-delete-blocked`를 유지한다. candidate에는 참조 없는 period의 비활성화 후보만 있고 hard delete는 없다. row move도 unsupported로 차단한다.

### S. Legacy writer inventory, adapter 및 rollback

| Writer | 경로·payload 및 ID | 권한·원자성 | 후보 적용·우회 위험 |
|---|---|---|---|
| `app.js` V111 period editor / `saveStore` | `workspaces/{workspaceId}/periodTimes`, store 배열·삭제 tombstone | UI role 및 workspace sync; period/row reference를 묶는 전용 transaction 없음 | generic flush 직접 writer 우회 가능 |
| `app.js` V135/V136 row, set editor/copy | `timetable`, `timetableSets`; `tt-${setId}-${day}-${period}` 및 일부 timestamp suffix, copied row payload | legacy UI 권한·별도 period read/row write·batch sync | 임의 ID 및 set/copy/lifecycle write가 candidate cell fence 밖에서 계속 가능 |
| `services/workspaceDataService.js` `flush`/`commitBatch` | `workspaces/{id}/{key}`; store의 `id` 또는 key를 doc ID로 한 set/delete batch | generic workspace row privacy/write policy, batch 분할; timetable 전용 ref transaction 없음 | bootstrap/sync/restore가 공통 direct writer. 모든 caller 이관 필요 |
| `src/app-next/appNextTimetableRowCrudService.ts` `mutate` | workspace `timetable`; cell helper ID 및 row draft | client `runTransaction` 및 서버 Rules; server Admin candidate와 별개 | 운영 direct client writer 유지, endpoint adapter 미연결 |
| `src/app-next/appNextTimetableManagementService.ts` | `timetableSets`, `periodTimes`; `periodTimeDocumentId`와 lifecycle/time payload | client transaction + server confirm; hard delete는 `period-delete-blocked` | candidate backend 전환 전 직접 writer 유지 |
| import/restore/admin | 별도 timetable 전용 writer는 `src` 검색에서 미발견. generic hydrate/flush 및 V135/V136 copy 의존성은 전체 runtime call graph 검증되지 않음 | 실데이터 restore/import/admin 미검증 | 미발견은 부재 증명이 아님; full inventory와 restore dry-run 선행 |

`functions/src/candidates/timetableCommandAdapter.ts`는 typed candidate-only bridge다. row C/U/D와 period deactivate는 transaction candidate로 전달하고, period add/time update 및 set lifecycle은 확장 handler가 없으면 `CANDIDATE_HANDLER_UNAVAILABLE`로 닫는다. stub harness는 payload/actor 전달만 검사하며 direct-write fallback은 없다. 이 세 종류의 server transaction handler는 미구현이고 adapter는 Functions export/UI/Active Rules에 연결되지 않았다.

전환 상태: `DIRECT_WRITE_LEGACY`는 현재 운영, `BACKEND_CANDIDATE`는 격리 prototype, `BACKEND_TEST_ONLY`는 현재 Emulator/test 전용, `DIRECT_WRITE_CUTOVER_READY`는 모든 writer·import/restore/admin inventory, mapping 및 duplicate/orphan 진단, P1.5, 모든 client 버전/rollback rehearsal 완료 후, `BACKEND_ENFORCED`는 승인된 callable과 Active Rules deny fence가 맞물린 뒤, `PERIOD_DELETE_ACTIVATION_READY`는 모든 writer 우회 증명과 server race 계약 및 별도 승인 후에만 가능하다.

장애/timeout/transaction contention/registry 불명확이면 해당 쓰기를 중지하거나 읽기 전용으로 제한한다. 같은 request ID와 server snapshot으로 복구한다. 서버 장애를 이유로 unrestricted direct-write fallback을 자동 허용하지 않는다. deny fence가 적용된 뒤 rollback하려면 검증된 endpoint/읽기 전용 복구가 있어야 하며 legacy direct write를 fail-open 하지 않는다.

O–S는 후보 재검증을 진행했으나 HTTPS direct-call auth evidence, import/restore/admin full inventory, 실제 legacy data 진단 및 모든 writer cutover, period/set extension handler, P1.5 승인은 남았다. 따라서 실제 운영 무결성·학교 scope 활성화는 차단 상태다.

## V. App Next 후속 이관 backlog (완료 CRUD 중복 개발 금지)

현재 App Next route는 dashboard, account/settings-readonly, timetable-readonly + 별도 row/set 관리, schedules-readonly + CRUD, devices, notifications, notices, admin/workspace preview와 auth/error 상태다. 기존 공지·일정·시간표 기능은 이 목록에서 제외하고 전체 parity 완료로 보지 않는다.

| 후속 영역 | 현재 상태 / 데이터 계약 | 역할·선행조건 | UI·서버 범위 | 검증·배포 gate |
|---|---|---|---|---|
| 사용자 계정/설정 | account 기본 read-only; 설정도 안전 상태 진단 중심. 기존 `users/{uid}`, `systemOwners`, workspace membership와 동기화 범위 구분 필요 | self profile, system owner 제한, actor별 데이터 소유권을 permission catalog와 Active Rules에 대조 | profile/status/locale 및 사용자가 승인한 안전 설정 편집, 서버 확인, 탈퇴·disable 분리 | auth/session unit, Active Rules profile, browser role/session 전환; candidate export부터 분리 배포 |
| Workspace 생성·가입·전환·구성원 관리 | `workspace-preview`는 preview; lifecycle/join/applications/invites 흐름은 legacy와 trusted backend에 분산 | active `users/{uid}`, canonical membership/role, owner lockout; P0 trusted contract 및 호환 client inventory | 목록/가입/승인/초대/역할·상태 UI; trusted backend 운영 endpoint는 별도 보안 승인 | Rules attack matrix, Functions race integration, legacy invite/lifecycle migration, Browser e2e; all-client cutover 전에 배포 금지 |
| 학교 사용자/학급/교과/학생·등록 | App Next CRUD route 없음; school scope candidate만 존재. canonical registry/enrollment/assignment 경로가 P1.5 intake와 연결되지 않음 | P1.5 승인 데이터 표본·ownership·retention 및 중복/orphan 감사 선행. 학교 manager 위임 미정 | 관리 메뉴, 학생/학급/교과/교사 배정; backend registry lifecycle과 tenant checks 필요 | fixture schema/property tests, Active Rules deny matrix, emulator multi-workspace, 실제 intake는 별도 승인 후 |
| 출결·개인기록·요청 | legacy route의 운영 기능; App Next 전용 대응 없음 | personal vs school scope/학생 actor 매핑/민감정보 접근 계약 | 조회 projection부터, 검증된 모델마다 수정·승인 UI; server audit/idempotency 필요 | 역할별 Rules/Functions, 최소 노출 회귀, 브라우저 권한 전환; route별 gate 통과 순차 배포 |
| 시험·성적·학습자료·과제·수업·프로젝트/portfolio | legacy exams, examSchedules, materials, lessons, assignments, records, projects, portfolios 존재; App Next 화면 부재 | 평가/첨부/수정 이력/학생 별칭 field mapping 및 retention schema 필요 | 영역별 목록·상세 read-only 후 CRUD; 파일 첨부는 storage path/rules 계약 별도 | parser/contract unit, Rules data-scope, CRUD emulator, print/export 및 Browser e2e; 한 번에 전체 이관 금지 |
| 벌점·급식·동아리·공지/일정 확장 | legacy penalties/meals/clubs. 공지·일정은 기존 App Next CRUD가 있으나 전체 legacy schema/flow parity는 아님 | workspace 종류별 허용 기능 및 집계/집단 데이터 정책 | 공지·일정은 mixed/alias read 호환 보강만; 나머지는 권한 계약 후 개별 route | legacy fixture matrix, totals/export parity, role Browser; 현 CRUD 안정화 suites를 회귀 gate로 유지 |
| 읽기·인쇄·내보내기·통합 검색 | timetable/schedules/notice와 print-report 일부. 전체 검색은 없음 | 다른 collection 접근 범위/검색 token 및 row-level privacy 먼저 정의 | read-only source registry와 필터, export projection; 쓰기 endpoint와 분리 | 개인정보 검색 음성 테스트, alias/unknown field, PDF text/print layout; 실물 printer/보조공학 수동 QA |
| 외부 서비스 연결 | 기존 App Next route나 계약 확인이 제한적; integration spec에 명시된 것만 | 상대 프로젝트 owner 승인, 연결 feature flag, env endpoint/secret 분리, 최소 DTO | 단일 integration boundary module; 기능 flag OFF 기본 | contract unit/mock, secret scan, disabled-path, endpoint e2e; 실제 연동은 상대 프로젝트 승인 이후 |

권장 순서: (1) workspace/profile 권한 데이터 계약 및 사용자 설정의 read/write 분리, (2) 독립적인 account/read-only/search/print 투영, (3) school/attendance/exam 등 각각의 P1.5 후속 intake와 backend 계약, (4) 검증된 단일 영역부터 CRUD/UI, (5) 역할·workspace browser와 Rules/Functions race gate, (6) client/Rules/backend 점진 전환·rollback. 다음 구현 브랜치는 workspace management 또는 개인 계정 설정 중 security 계약이 먼저 닫힌 작은 단위로만 시작하고, 학교 실제 데이터 CRUD는 intake 승인 전 시작하지 않는다.

## W. 2026-12-12 보안 후보 전체 회귀 마감

### 실행 결과

| 검사 | 결과 | 실행 경계 및 증거 |
|---|---:|---|
| Root `npm test`, `npm run typecheck` | PASS | 후보 worktree, Node 24.22.1. typecheck는 `tsc --noEmit`; `tmp/server-integrity-validation/root-tests-3cd76f3814844928b1b6a219658379bb/` |
| main/admin build | PASS | 격리 snapshot, synthetic Firebase 값, 기존 checkout 설정·dist 무변경; classic-script 및 React Router `use client` 기존 경고 |
| release / manifest / predeploy | 33/33, 18/18, 18/18 PASS | `tmp/server-integrity-validation/gate-65c3c6d1b53b4436b314724034ee054e/output.log`, `gate-162c790ca7c9410f92186bb68ce31fce/output.log`, `gate-61d88b910f9743f8b37d65c29c57bd07/output.log` |
| App Next idempotency / context / timetable management / row CRUD | 21/21, 10/10, 8/8, 10/10 PASS | 각 gate 실행별 `output.log`에 결과 보존 |
| Functions Node 22 unit / candidate deterministic / candidate Emulator | 559/559, 17/17, 15/15 PASS | candidate branch; Node 22 및 demo Firestore Emulator |
| Health + Functions integration / credential negative | 11/11, HTTP 503 PASS | Node 22 host 및 Functions runtime, credential은 guard가 초기화 전 거부하는 비밀값 아닌 sentinel |
| Trusted Rules transition / strict / local-live snapshot / local | 67/67, 67/67, 3/3, 10/10 PASS | `live`는 로컬 Rules snapshot을 emulator에 로드한 profile 이름 |
| Active Rules / candidate integrity Rules / configured teacher-scope Rules | 171/171, 7/7, 9/9 PASS | demo/loopback Emulator. Active Rules는 검증만 했고 수정하지 않음 |
| Browser recovery E2E | 35/35 PASS | 격리 snapshot의 demo Auth/Firestore, `tmp/server-integrity-validation/browser-e2e-20261212/output.log`; 60초 offline 후 재조회 포함 |
| `git diff --check` | PASS | tracked diff. 새 candidate 파일은 별도 민감정보 검사 대상 |

세부 기능 검증은 O–S 항목을 따른다. transaction 권한 read set, 권한 철회·역할 강등·registry 비활성 경쟁, workspace scoped request ID, legacy row collision 및 school assignment 경계는 합성 검사와 demo Emulator에서 통과했다. 단, 실제 HTTPS callable이 존재하지 않아 UID/role/workspace/class/subject를 위조한 외부 HTTP 직접 호출 검증은 미구현이다. 이미 commit된 요청은 이후 권한 철회로 소급 취소되지 않는다.

### 민감정보 및 변경 경계

- 이번 후보에서 package manifest/lockfile 변경 0. Active Rules, root Firebase config, Functions 공개 export, 운영 배포 설정, `app.js`, production UI 연결 변경 0.
- 운영 Firebase·실제 credential·운영 IAM·deploy·migration·학교 데이터 intake 접근은 0. credential negative test는 안전한 sentinel만 사용했다.
- root `firestore-debug.log` SHA-256 `0A326E8D7E2882402D9DDAA0E89B5CEF146E357D7F4EFDB8E0C1DE9658B27C83`; tools 기존 `firestore-debug.log` SHA-256 `D112BFF58FB1A485FCE2CE8D886081C6C95D449EA422BE385A4982E6D9B3013F`로 이전 기록의 오기(두 번째 SHA 중간부 `FCE2CE` 확인)를 바로잡았다. 기존 두 파일을 삭제·덮어쓰지 않았다. 새 Browser/Rules/Functions 로그는 전용 run directory에 보존했다.
- 민감정보 패턴 scan은 tracked diff와 untracked candidate를 포함한 변경 17개 파일에서 PASS했다. private-key marker, Firebase/GitHub/AWS token 및 secret assignment 패턴은 발견되지 않았다. 알려진 non-secret credential sentinel은 guard test에서만 쓴다. `git diff --check`도 PASS.

### O–X 단계 상태와 차단 조건

- O–S 및 W: 후보 구현과 자동 검증 PASS. 전체 운영 전환은 미완료다. imported/restored/admin writer의 runtime call graph, 실제 legacy dataset 진단, P1.5, HTTP auth contract, period/set extension handler와 모든 client cutover가 차단 조건이다.
- T–U: dependency 전용 `codex/fix-dependency-security-critical` worktree 생성 및 실제 advisory 대응은 다음 단계이며 미완료다. 현재 집계 감사의 Critical은 해결 전으로 취급한다. security candidate branch에서는 lockfile을 바꾸지 않는다.
- V: 다음 App Next 이관 backlog는 위 표에 기록했다. 작은 후속 개발도 workspace/profile security contract를 먼저 닫고 시작한다.
- X: 보안 후보 17개 명시 파일을 commit `b7ca03d6445eab683f8f900faf81dc9d8a1e45e8`로 확정해 같은 origin branch SHA를 확인했다. main 통합은 dependency remediation 및 별도 통합 회귀까지 통과하기 전에는 금지다.
- `period-delete-blocked`, P1.5, school scope HOLD, IAM HOLD, 실제 운영 Functions 미노출 및 fail-closed 유지. MANUAL_REQUIRED: 실기기·스크린리더·타 브라우저·실물 인쇄.
