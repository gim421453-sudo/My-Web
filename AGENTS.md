## 2026-12-18 Phase 01–15 Functions candidate audit

- Feature branch `codex/feat-synthetic-backup-manifest`: verified existing Phase 01–03/07 Functions baseline and Phase 05/08 timetable/school-scope candidates rather than duplicating them. Registry states are PARTIAL/CANDIDATE; business HTTP exports, direct-writer cutover, Active Rules transition, and full account/workspace/search/offline features remain open.
- Connected `serverIntegrityCandidate.test.js` to the Functions default test script and added `test:integrity-candidate:emulator`. Isolated candidate Functions tree passed 576/576 and Emulator 15/15; baseline main passed 559/559 and 11 integration suites. Candidate Rules transition 67/67, strict 67/67, stored snapshot 3/3, local 10/10, server integrity 7/7 (154/154) passed. Firebase CLI returned exit 2 at shutdown after suites passed. Node22 was unavailable; Node24.22.1 used. Current root/Functions/Rules audits were blocked by registry DNS `ENOTFOUND`.
- Demo Auth/Firestore/Functions Emulator only. No production access, Active Rules edit, migration, dependency update, deploy, or main change. Full phase-by-phase gaps are in `docs/development/mega-phase-16-17-remaining-features.md` and `docs/development/mega-development-batch-01.md`.
- Phase06 static writer boundaries are cataloged in `docs/development/phase06-writer-inventory.md`; runtime tracing of legacy flush/offline, import/admin, and all operation-to-path pairs remains incomplete. No writer cutover or direct-write fence was activated.
- Phase 11-03: browser-local light/dark theme and three font sizes now persist in a versioned localStorage record; allowlist, storage-failure fallback, app-root apply and focused helper tests added. Root `npm test` Node suite 67/67, `npm run typecheck`, isolated Vite build PASS. Browser E2E did not complete and remains NOT_VERIFIED; no Auth/Firestore writes were added.

## 2026-12-18 Phase 16-05 Restore request integrity reinforcement

- Restore `bundleId`를 workspace-scoped operation record의 canonical payload hash에 묶고, 재실행 시 완료 결과와 실제 데이터 hash를 확인한다. 같은 요청 반복/문서 순서 변경은 멱등, 같은 ID 다른 manifest·결과 누락·변조는 fail-closed, 다른 bundle의 기존 문서 덮어쓰기는 거부한다.
- Demo Firestore Emulator 회귀 11/11 PASS. 같은 요청 5회, 동시 동일/상이한 bundle, workspace 격리, payload 충돌, 누락·변조 결과, 기존 데이터 보호, checksum/schema/project/scope 거부 포함. Root `npm test` 63/63 및 typecheck PASS.
- 코드 checkpoint `b3c6f68`은 feature 원격에 push했다. 변경은 `scripts/backup-restore-engine.mjs`, `tests/firestore/backup-restore-engine.integration.mjs`. 남은 중단·네트워크 불확실성·권한 변경 경합·rollback 확장은 backlog 문서에 남겼다. 운영 Firebase/데이터, Rules, Functions, IAM, 외부 서비스는 변경하지 않았다.

## 2026-12-18 Phase 17-03 service capability and partial recovery review

- `codex/feat-synthetic-backup-manifest`에서 MY WEB의 synthetic dry-run과 Record/Chat의 mock-only·미연결 상태를 분리했다. 통합 manifest는 allowlist 검증하고, service별 preview는 정상 schema의 MY WEB만 `READY_FOR_REVIEW`로 표시한다. 미선택/실패/누락/schema mismatch/잘못된 manifest는 차단한다. overwrite/apply/외부 API·auth/외부 데이터는 0.
- 검증: focused service contract 18/18, `npm test` 63/63, typecheck/build PASS, Browser Emulator 36/36(320·375·390·768·1024·1280·1440·1920px overflow 0). 기존 Vite classic-script/use-client/chunk-size 및 Firebase CLI Java 25 future warning 유지. 운영/실기기/스크린리더/외부 브라우저 검증은 하지 않았다.
- Phase 17-03 체크포인트 `c07964e`는 feature 원격에 push했다. 남은 Phase 16/17 검증과 Phase 18/19, Master Registry 01–15 미착수 기능 목록은 `docs/development/mega-phase-16-17-remaining-features.md`. 현재는 candidate 전용이며 main 통합/운영 연결 금지.

## 2026-12-17 Phase 17-02 synthetic service target selection and manifest hardening

- 작업 branch `codex/feat-synthetic-backup-manifest`, 시작 checkpoint `a2b958c`; MY WEB 기준 대상 고정과 MY WEB / +Record / +Chat / +Record+Chat 네 조합을 mock selector와 contract에 반영했다. Record/Chat 단독 target은 provider 실행 전에 차단한다.
- provider 결과는 서비스 ID·status·schema·count·size·validation allowlist로 검증한다. 서비스 결과 및 manifest 순서를 정규화하고 overallStatus 불일치, MY WEB 누락, 잘못된 교차 참조를 거부한다. cross-reference 객체는 허용 필드만 복사한다.
- 관리자 보호 Preview UI에 target presets와 필수 MY WEB 표시를 추가했다. 인증/SSO/OAuth/token, 타 저장소 read, network call, external data collection, restore apply는 없다.
- 검증: service contract 13/13, `npm test` 58/58, typecheck/build/diff PASS, Browser Emulator suite 36/36, 320·375·390·768·1024·1280·1440·1920 viewport overflow 0. 기존 build 경고 및 Firebase CLI의 Java 25 future warning 유지. Feature checkpoint `0d99b2f` push 완료.
- Emulator 로그와 Browser artifact는 `F:\dev\My-Web\tmp\p17-02-*`에 보존했다. worktree의 기존 `firestore-debug.log`는 보존 사본과 SHA가 일치하며 수정/삭제하지 않았다. 후속: 17-03 mock capability matrix 및 partial recovery preview. 운영 service connection은 별도 승인 전 구현하지 않는다.

## 2026-12-17 Phase 16-11 virtual scheduler and retention dry-run

- 가상 시계 기반 manual/daily/weekly/monthly/once/paused/emergency schedule 계산, timezone offset 변동/지연/미완료/재시작/중복 실행 차단, 동시 claim 보호를 pure candidate로 추가했다. 실제 timer/OS scheduler를 등록하지 않는다.
- retention dry-run은 기간/count/size limit 후보를 계산하고 protected/manual retain/failed/incomplete/excluded fixture는 삭제 후보에서 보호한다. 미달 limit을 노출하며 `deleteAllowed=false`; 파일 삭제 기능은 없다.
- `npm test` PASS (backup/preview Node suite 45/45), typecheck/build/diff PASS, scheduler/retention unit 6/6. 기존 Vite warnings 유지.
- Phase 16-11 checkpoint `16d13ab` push 완료. 다음 17-01 상태는 상단 최신 기록을 따른다.

## 2026-12-17 Phase 16-10 Local/Mock backup storage adapter

- `scripts/backup-storage-adapter.mjs`에 in-memory synthetic adapter를 추가했다. list/getMetadata/read/write/verify/exists/delete, fixture object path/size 제한, create-if-absent 및 conflicting overwrite 차단, SHA-256 metadata 검증을 제공한다. disk/browser storage는 사용하지 않는다.
- Mock `failOn` 주입과 multi-store 시나리오로 기본/보조 성공·실패, partial, idempotent 재저장, checksum mismatch, 복구 후 재검증을 검사한다. 전체 replica가 성공할 때만 `COMPLETE_SYNTHETIC`; 일부 성공은 `PARTIAL_SYNTHETIC`이다.
- Google Drive/R2/B2/GCS capability matrix는 모두 `NOT_VERIFIED`. Credential/network/외부 업로드·삭제는 없다. `npm test` PASS (backup/preview Node suite 39/39), typecheck PASS, adapter test 6/6, temporary Vite build PASS, diff check PASS. 기존 classic-script/use-client/chunk 경고는 남는다.
- Phase 16-10 checkpoint `55e6455`는 feature branch에 push 완료. 다음 16-11 진행은 본 파일 최상단 최신 기록을 따른다.

## 2026-12-17 Phase 16-09 synthetic diagnostics workflow

- 보호된 preview에 개인정보/비밀값 없이 구성된 진단 DTO, 외부 호출 없는 Mock 분석, 가설/검증 원인 구분, 테스트 계획·위험도, 승인/거절 synthetic workflow를 추가했다. 승인된 후보도 적용 결과 `NOT_CONNECTED`, 롤백 `NOT_PERFORMED`이며 수정/배포 경로는 없다.
- `npm test` PASS (backup/preview Node suite 33/33), typecheck PASS, diagnostics guard 4/4 PASS, temporary Vite build PASS, diff check PASS. 기존 Vite script/use-client/chunk 경고 유지. Browser E2E NOT RUN.
- 다음: 16-10 Local/Mock backup storage adapter 후보. 외부 저장소 credential/전송은 구현하지 않는다.

## 2026-12-17 Phase 16-08 synthetic error center

- 기존 관리자 보호 미리보기에 오류 종류/심각도/상태/재시도/사용자 조치/관리자 확인/시각이 포함된 synthetic error center를 추가했다. 동일 오류는 합성 scope·기능·유형·코드가 모두 같을 때만 묶으며 fixture 상태 전환 및 Markdown/JSON/인쇄 장애보고서 후보를 제공한다.
- 로그/원본 요청·인증정보/개인정보를 수집하지 않는다. 오류 그룹 조작은 React 화면 상태만 변경하고 email, AI, 운영 티켓 전송은 없다.
- `npm test` PASS (backup/preview Node suite 29/29), typecheck PASS, error center guard 3/3 PASS, temporary Vite build PASS, diff check PASS. UI Browser E2E는 NOT RUN; 기존 classic script/use-client 및 chunk-size warning 유지.
- 다음: 16-09 진단/복구 adapter 후보 검토. 외부 AI/운영 오류 수집은 구현하지 않는다.

## 2026-12-17 Phase 16-07 synthetic operations dashboard

- 기존 보호된 `admin-preview` route 아래 synthetic operations preview를 추가했다. 상태 공급자는 고정 fixture만 사용하며 미연결·미확인 상태와 합성 정상/저하 시나리오를 표시한다. 6개 운영 모드 후보 및 기능 상태 Registry 필터/정렬을 제공한다.
- 운영 시스템/인증/Firestore/Functions/외부 서비스 조회·설정 변경은 없다. 운영 모드 선택은 문구 미리보기만 바꾸고 권한을 늘리지 않는다. 서버 판정 불가 상태는 UNKNOWN/NOT_CONNECTED, 복구는 BLOCKED다.
- 전체 `npm test` PASS(backup/preview Node suite 26/26), typecheck PASS, phase preview guard 3/3 PASS, Vite 임시 build PASS, diff check PASS. 기존 classic-script/use-client 및 chunk-size warning 유지. Browser/Emulator E2E는 NOT RUN.
- 다음: 16-08 synthetic error center. 운영 오류 수집/티켓 생성 및 외부 전송은 미구현. Cross-device readiness: `READY_WITH_WARNINGS`.
- Phase 16-07 feature checkpoint `33da44d`를 원격 feature branch에 push 완료. 최종 SHA는 다음 handoff 갱신 commit 후 Git refs에서 확인한다.

## 2026-12-17 Phase 16-06 synthetic backup management preview

- `codex/feat-synthetic-backup-manifest`의 기존 `admin-preview` 보호 경로 안에 합성 전용 백업 관리 UI를 추가했다. Dashboard 요약, 검색/서비스·상태·날짜·크기 필터 및 정렬/페이지, 상세 metadata, 복구 dry-run 요약과 충돌 보호, 상태/유형/날짜별 이력, JSON/CSV/인쇄 보고서를 제공한다. 빈 상태와 조회 오류는 로컬 예시 상태로 전환한다.
- 모든 표본은 합성 fixture이며 UID, 파일 경로, 문서 ID, checksum 원문은 표시/내보내기에서 제외한다. CSV 수식 입력을 escape한다. Firebase/Storage/파일 접근·운영 백업·복구 실행은 없다. 일반 사용자는 기존 `RequireAuth`/`ProtectedRoute menuKey=admin` 정책을 통과해야 한다.
- `npm test` PASS(마지막 Node test 23/23), `npm run typecheck` PASS, `node --test scripts/test-synthetic-backup-preview.mjs` 4/4 PASS, 임시 경로 `vite build` PASS. 기존 Vite classic-script/use-client 및 큰 chunk warning은 남았다. Emulator/browser E2E는 이 UI 단계에서 실행하지 않았다.
- 다음: 16-07 synthetic operations dashboard. 운영 status provider, server access, production restore는 구현하지 않는다. Cross-device readiness: `READY_WITH_WARNINGS`.
- 기능 checkpoint `cd2702b` 및 문서 checkpoint `eaf67dc`, `962ede2`를 모두 feature branch에 push했다. 마지막 push 후 local/origin 일치를 확인했다. 최신 ref는 Git에서 확인하며 `origin/main` `2146dce`는 유지.

## 2026-12-17 Phase 16-05 Emulator adapter 재구성

- `bee4053`에서 차단했던 호출자 주입 store 경계를 제거했다. `backup-restore-emulator-adapter.mjs`가 실제 `GCLOUD_PROJECT` 및 `FIRESTORE_EMULATOR_HOST`를 검사하고 `@firebase/rules-unit-testing`으로 demo 전용 test environment와 Rules-disabled transaction client를 직접 생성/정리한다. Restore API는 project, host, store 인자를 받지 않는다.
- Firestore Emulator 재검증 6/6 PASS: 신규/동일 재실행, 다른 workspace 차단, 기존 데이터 보호, preflight 실패 무기록/재시도, 동시 동일 요청 3회 중 1회 생성, schema/checksum/service 검증. 전체 `npm test` 및 typecheck PASS. 현재 diff 검사는 공백 2행 수정 후 재실행 예정.
- production/runtime 앱은 test-only scripts 모듈을 import하지 않는다. 실제 운영 복구/승인 UI/외부 저장소는 미구현. 기존 logs는 보존한다. 다음은 Phase 16-06 synthetic management UI boundary.
## 2026-12-17 복구 adapter 보안 감사 — 실행 차단

- `8498a51`에서 재개. 보안 통합 후보 `637e763`은 현재 브랜치의 조상이다. 복구 엔진의 projectId/emulatorHost 및 transaction store가 모두 호출자 제공이므로 실제 연결을 증명하지 못한다. 이 경로를 `restore-adapter-untrusted`로 차단했고 호출자 위조 값에도 transaction이 호출되지 않는 회귀를 추가했다.
- 기존 Emulator 5/5는 이전 구현의 결과이며 현재 차단된 엔진에 그대로 적용되지 않는다. 신뢰할 수 있는 Emulator 전용 adapter와 credential guard, idempotency/concurrency/rollback 재검증이 필요하다. Phase 16-05는 재검증 대기, Phase 16/17 확장은 미완료다. 다음은 adapter 경계 설계 및 테스트다.
## 2026-12-16 Phase 16-01~05 synthetic backup 후보

- 별도 branch `codex/feat-synthetic-backup-manifest`에 후보 registry, manifest/integrity verifier, apply 없는 restore dry-run, demo Firestore Emulator 전용 transaction restore engine을 추가했다. 모든 restore ID는 fixture prefix이며 non-demo project/production scope를 거부한다.
- Backup 회귀 18/18, isolated Emulator 5/5, `npm test`, `npm run typecheck`, `git diff --check` PASS. 신규/재시도/충돌/부분 실패/원자적 무변경을 확인했다. Java 25 향후 호환 warning은 있었으나 Java 21 실행 통과. 생성한 `firestore-debug.log`는 보존한다.
- 16-01~05 checkpoint `801fd88`까지 원격 push 완료. 당시 다음 Task였던 16-06 구현 상태는 본 파일 최상단 최신 기록을 따른다.
## 2026-12-16 MEGA DEVELOPMENT BATCH 01 — Phase 00 완료

- 승인된 20-Phase 작업은 통합 후보 `637e763f24d03f31cf1ab33a2ddf057d79145356`에서 만든 `codex/mega-development-batch-01` worktree에서 진행한다. 시작 main/origin/main `2146dceb5f67d5a9352e0965643933d7f7bf3a1d`; main 변경 금지 및 운영/IAM/P1.5/실데이터/배포 제한은 Mega Batch 첨부를 따른다.
- Phase 00 Master Registry `docs/development/mega-development-batch-01.md`와 cross-device handoff를 갱신했다. 20개 Phase의 세부 Task 수, 상태, blocker, 담당 branch/다음 Task를 기록했다. Phase 00은 COMPLETE, 다음 safe code task는 App Next 11-03 browser-only display setting이다.
- 독립 읽기 조사 11–15 및 16–18을 subagents에 위임 완료. 로컬 설정과 synthetic backup dry-run은 후보; workspace/Invite server contract, actual school scope, production backup/apply, CI 비용은 차단 조건.
- 문서만 바꾸는 Phase 00이므로 source test는 실행하지 않았다. `git diff --check` PASS. branch checkpoint commit/push 상태는 Git refs로 확인한다.
## 2026-12-12 O–X 통합 회귀 완료, MAIN 차단

- 통합 후보 branch `codex/integrate-security-integrity-dependencies`에서 보안 후보와 의존성 branch를 병합했다. W 통합 gate PASS: root test/typecheck, demo main/admin build, release 33/33, manifest/predeploy 18/18, App Next 21/21·10/10·8/8·10/10, Functions 559/559 및 candidate 17/17·15/15, integration 11 flows, Active Rules 171/171, configured scope 9/9, candidate Rules 7/7, Trusted matrix 147/147, Browser 35/35.
- branch 독립 push SHA는 보안 `f70e7d72b1f68cf117ce1798f00db566fab1996d`, dependency `975a90ed5ad7e2bca0847f221faed1c11ac1fd77`. 통합 문서 commit/push 후 SHA는 Git refs를 확인한다. main/origin/main `2146dceb5f67d5a9352e0965643933d7f7bf3a1d`는 변경하지 않았다.
- Audit Critical은 0. root 38→17, prod 14→5, Functions 12→8, Rules tools 38→19. tar High 1개(root/Rules tools)와 Moderate가 남아 `DEPENDENCY_REMEDIATION_PARTIAL`.
- O-3 active user fixture에서 현재 Active Rules가 workspace lifecycle 및 manager legacy invite 직접 쓰기를 허용함을 확인했다. endpoint/UI/export cutover, forged HTTP caller tests, import/restore/admin 전체 writer inventory, P1.5 및 legacy 진단 미완료로 `BLOCKED_BY_SECURITY_CONTRACT`; main 통합/운영 활성화 금지.
- Active Rules·운영 Functions export·deploy/IAM/data 변경 없음. school scope HOLD, P1.5, IAM HOLD, `period-delete-blocked` 유지. 수동 QA: 실제 기기·스크린리더·다른 브라우저·실물 프린터.
- 상세 보고서: `docs/security-integrity-dependency-integration-20261212.md`. 증거: `F:/dev/My-Web/tmp/dependency-security-integration-20261212/`.
## 2026-12-12 NEXT-01~03 O–S 및 W 검증 완료, dependency remediation 후속

- 작업 worktree `C:\Users\alswn\.codex\worktrees\feat-server-integrity-school-scope\My-Web`, branch `codex/feat-server-integrity-school-scope`, 기준 HEAD `2146dceb5f67d5a9352e0965643933d7f7bf3a1d`. O–S 구현 및 W 전체 회귀를 완료하고 `b7ca03d6445eab683f8f900faf81dc9d8a1e45e8`를 commit/push했다. 현재 이 기록 후속 갱신은 문서 변경이다.
- PASS: root test/typecheck, synthetic main/admin build, release 33/33, manifest/predeploy 18/18씩, App Next idempotency/context/management/row 21/21·10/10·8/8·10/10, Functions Node 22 unit 559/559, candidate deterministic/Firestore Emulator 17/17·15/15, Health integration 11/11 및 safe credential sentinel HTTP 503, Trusted Rules 67/67·67/67·3/3·10/10, Active Rules 171/171, candidate integrity Rules 7/7, configured teacher-scope Rules 9/9, Browser E2E 35/35, `git diff --check`.
- Browser와 configured Rules는 기존 로그 보존을 위해 isolated snapshot에서 demo/loopback으로 실행했다. root/tools의 보호 로그 SHA-256 및 모든 증거 경로는 `docs/next-01-03-server-integrity-school-scope.md`와 handoff에 기록한다. 기존 tools log SHA 기록의 중간 오타를 실제 `Get-FileHash` 결과로 정정했다.
- candidate transaction read set에 active user, membership/role, workspace, assignment, canonical registries, set/period, revision/request/cell 및 legacy row scan을 포함했다. 실제 HTTPS endpoint/auth 검증과 전체 import/restore/admin runtime inventory는 미완료. adapter는 export/UI 미연결이고 extension handler 부재 요청은 fail closed.
- 운영 전환 readiness는 미완료: 실제 data intake/P1.5, 모든 writer cutover, legacy 데이터 감사, Functions/Rules endpoint activation은 차단 상태. `period-delete-blocked`, 학교 scope 제한, P1.5, IAM HOLD 유지.
- 다음 할 일: handoff 문서 후속 commit/push를 마친 뒤 별도 worktree `codex/fix-dependency-security-critical`에서 최신 audit/advisory 확인과 안전한 Critical·High dependency remediation을 수행한다. 이후 두 branch를 독립 검증한 뒤 통합 gate를 진행한다. dependency 변경은 이 branch에 섞지 않는다.

## 2026-12-09 NEXT-01~03 blocker 검증 업데이트

- 작업 branch `codex/feat-server-integrity-school-scope`, HEAD `2146dceb5f67d5a9352e0965643933d7f7bf3a1d`. Git status의 사용자 변경은 보존하며 stage/commit/push는 최종 필수 gate가 완료되기 전까지 하지 않는다.
- Health 503 환경 전달 문제를 Node 22.23.5 + safe temporary Functions Emulator mode config로 해결해 11 integration 흐름 PASS했다. credential guard negative unit은 유지한다. Trusted Backend profile fixture에 active user 문서를 추가해 Transition/Strict/Live/Local 결과를 각각 67/67, 67/67, 3/3, 5/5로 확인했다. Current local lifecycle/invite direct writes는 migration finding이며 Active Rules 변경이 아니다.
- Timetable candidate tests: deterministic 12/12, Firestore Emulator races 7/7; school-scope candidate role/registry/assignment boundaries 추가. Functions full unit 559/559, root test/typecheck, Active Rules 171/171, candidate Rules 7/7 PASS.
- Cross-spawn GHSA-ghv9-86vm-4v8m, websocket-driver GHSA-v36f-rjg3-3v46의 tree·수정 목표·P1 plan은 `docs/next-01-03-server-integrity-school-scope.md`에 있다. 이번 batch package/lockfiles 불변. 운영 deployment는 보안 수정/검토 전 hold.
- 아직 runtime Health negative endpoint, main baseline replay, release/manifest/predeploy/App Next/Browser/configured Rules fresh run 및 최종 민감정보/diff gate가 남았다. 이를 끝내기 전 commit/push 금지. 운영 Firebase/IAM/deploy/Active Rules/Functions export/migration, 교시 hard delete, 학교 scope 확대 금지; `period-delete-blocked`, P1.5, IAM HOLD 유지.

## 2026-12-09 NEXT-01~03 서버 무결성·학교 Scope·보안 Batch

- 시작 기준 `main`/`origin/main` `2146dceb5f67d5a9352e0965643933d7f7bf3a1d`에서 `codex/feat-server-integrity-school-scope` feature branch를 만들었다. 작업 worktree 경로는 `C:\Users\alswn\.codex\worktrees\feat-server-integrity-school-scope\My-Web`이며 최종 commit/push SHA는 Git refs로 확인한다. 목적 branch만 push; main 통합/push 금지.
- 격리 candidate: `functions/src/candidates/timetableIntegrityCandidate.ts`, `schoolTimetableScopeCandidate.ts`, deterministic unit/integration tests 및 candidate-only Rules/config/tests. Transaction row create/update/delete, empty-cell reuse, revision/idempotency, period deactivation reference gate, legacy arbitrary-ID collision fail-closed와 정확한 active class-subject teacher assignment 검증을 추가했다. 학교 teacher candidate create/update와 forged class 거부를 단위검사했다. 실제 endpoint 연결/Functions export/Active Rules 적용은 없다.
- 데이터 writer inventory에서 legacy `app.js` V111/V120/V135/V136, store sync/flush, `workspaceDataService.js` direct sync와 임의 row ID 및 별도 read/set 경로를 확인했다. 모든 writer cutover, canonical school target coverage, duplicate/orphan legacy audit가 끝나지 않아 integrity control fence는 운영 활성화 금지. NEXT-01/02/03 판정 `PARTIAL_WITH_MANUAL_AND_MIGRATION_GATES`; `period-delete-blocked`, P1.5 gates, IAM HOLD 유지.
- 검증 PASS: root test/typecheck, synthetic demo main/admin build, release gate 33/33, manifest 18/18, predeploy 18/18, focused App Next idempotency 21/21/context 10/10/management 8/8/row 10/10, Functions Node 22 570/570 (candidate unit 11 포함), candidate Functions Emulator 3/3과 기존 integration 중 비-health flow 10/10 통과. `health.integration.js`는 emulator handler의 `TB_CREDENTIAL_ENV_BLOCKED` 503 때문에 200 기대를 충족하지 못해 11-flow 전체는 PASS가 아니다. credential environment 원인은 조사 필요하며 guard를 완화하지 않았다. 추가 trusted-backend profile은 strict 67/67, live 3/3, local 3 pass/2 fail; local의 두 assertion은 현재 Emulator가 거부한 workspace lifecycle 및 legacy invite 직접 쓰기가 성공해야 한다고 기대했다. Active Rules 171/171, 격리 candidate Rules 7/7, Browser 35/35. Emulator에서 `MetadataLookupWarning ETIMEDOUT/ENOTFOUND`가 있었지만 해당 assertion은 통과했다. Functions Emulator는 Functions runtime에서 Node 22 요청/호스트 Node 24 불일치 경고를 냈다. 빌드의 기존 classic-script 및 React Router `use client` 경고 유지.
- 최신 audit: root 38 (2 critical/18 high/18 moderate), production 14 (2/7/5), Functions 11 (2/1/8), Rules tools 37 (2/16/19). locked `cross-spawn@7.0.6`, `websocket-driver@0.7.5`; 구체적인 advisory와 버전별 해석은 `docs/next-01-03-server-integrity-school-scope.md`. lockfile 변경 0, 취약점 해결/비도달 주장은 하지 않는다.
- 빌드와 emulator는 `demo-myweb-server-integrity-candidate`/`demo-myweb-recovery-e2e` 및 loopback만 썼다. production Firebase/data/migration/Rules/Functions export/IAM/deploy 작업 0. 새 Emulator debug log를 보존했다: 현재 root `firestore-debug.log` SHA-256 `0A326E8D7E2882402D9DDAA0E89B5CEF146E357D7F4EFDB8E0C1DE9658B27C83`, 이전 Active Rules log `tmp/server-integrity-validation/active-rules-firestore-debug.log` SHA-256 `1437274BAF85AA193D615C2D3CDCAAA84D396A8034AE2FACB344CAAE4435B03F`, candidate Rules log `tmp/server-integrity-validation/candidate-rules-firestore-debug.log` SHA-256 `5908C6FA9738EDBF5501C5F979B1BB0111D05B0831214C7AD9CBEAE3375608D1`, trusted profile log `tmp/server-integrity-validation/trusted-backend-profiles-firestore-debug.log` SHA-256 `7FBA311B4C3773C428F6EBE835B83DE83441E63C94B93D21C736BC59ED9178D2`. Browser suite가 처음 만든 root log SHA `D4CD...`는 이후 emulator 실행에서 별도 archive 없이 덮어써져 현재 파일은 마지막 emulator log다. `MANUAL_REQUIRED`: 실제 기기, 스크린리더, 다른 브라우저, 실물 인쇄.
- 상세 A–G 결과: `docs/next-01-03-server-integrity-school-scope.md`. Cross-device readiness: `READY_WITH_WARNINGS` (운영 전환 게이트는 미완료). 다음 할 일은 모든 timetable writer/운영 도구 inventory와 direct-write cutover plan을 검토해 control fence 선행조건을 증명하는 것이다.

## 2026-12-12 O-X 보안 배치 진행 상태

- 기존 security candidate는 codex/feat-server-integrity-school-scope의 f70e7d72b1f68cf117ce1798f00db566fab1996d까지 push되어 있다. 이 결과와 dependency 작업은 분리한다.
- Dependency branch codex/fix-dependency-security-critical은 2146dceb5f67d5a9352e0965643933d7f7bf3a1d에서 시작했다. Critical cross-spawn/websocket-driver 결과를 모든 scope에서 제거했고, Node 22.23.5 기준 root/Functions/main·admin build, release/manifest/predeploy, Functions, Active/configured/Candidate Rules, Browser 회귀가 통과했다. 정확한 결과는 docs/dependency-security-remediation.md를 따른다.
- Audit는 root 38→17, 운영 전용 14→5, Functions 12→8, Rules 도구 38→19다. Critical은 모두 0이며 High tar 1개가 root 및 Rules 도구에 남는다. tar 7.5.24 advisory 수정은 8.0.2 이상이지만 firebase-tools 15 계열의 요구범위를 벗어나므로 의존성 변경은 PARTIAL 판정이다.
- Candidate Rules LOCAL 두 검사는 users/{uid}.status=active fixture가 빠져 있었다. 활성 사용자 fixture를 추가한 후 현재 Rules가 workspace lifecycle 수정과 legacy invite 직접 생성을 허용함을 assertSucceeds로 확인했다. 이는 남은 direct-write 보안 위험이며 Rules 정책은 바꾸지 않았다.
- 현재 branch 변경과 최종 audit 검사는 아직 dependency branch 단독 상태다. 별도 통합 브랜치에서 보안 candidate 및 dependency 전체 회귀를 다시 실행해야 한다. P/Q/R/S 중 서버 adapter 연결·전체 writer inventory·transaction 내부 권한 경쟁·실제 school data 승인 등 미완료 blocker가 해소되기 전에는 main 통합과 운영 활성화를 보류한다.
- 계속 유지: production Firebase/IAM/deploy/data migration 미실행, school scope HOLD, P1.5 intake gate, period-delete-blocked, Active Rules 보호 및 운영 Functions export 불변.
- 검사 증거는 F:/dev/My-Web/tmp/dependency-security-audit-final-20261212 및 F:/dev/My-Web/tmp/dependency-validation-final-20261212-*에 보존한다. 사용자 기존 로그는 보존했다.

## 2026-12-08 저장소 F:\dev 이전 후 Firebase 서비스 계정 키 위치 정리

- 저장소가 C:\dev에서 F:\dev로 이전됐다(C:\dev는 F:\dev를 가리키는 정션, 원본 백업은 C:\dev_backup). 작업 경로는 F:\dev\My-Web을 쓴다.
- Admin SDK 키 json은 프로젝트 밖 F:\secret\ 로 옮겼다. .env의 FIREBASE_SERVICE_ACCOUNT_PATH가 F:\secret\ 아래 파일을 가리킨다. .env는 .gitignore 대상이며 키 내용은 문서·커밋에 넣지 않는다.
- 이전 전 .env는 옛 PC 경로를 가리켜 키를 찾지 못했다. 재발 방지: 저장소 이전 시 .env 안의 절대경로를 함께 확인한다.
- 앱 실행으로 Firebase 연결을 확인하는 단계는 사용자 확인 대기 중이다. 작업 시작 당시 Git 작업은 하지 않았다. 이후 최종 통합 상태는 아래 최신 기록을 따른다.
- 참고: 위 HANDOFF.md의 '작업 폴더' 경로(C:\Users\USER\Documents\My Web)는 이전 전 PC 기록이라 현재와 다르다.

## 2026-12-08 App Next 안정화 종료 및 MAIN 통합 완료

- 최종 통합 branch `codex/integrate-app-next-parity-final`; 통합 commit `84ee72005b707e0cf06821fc83e3788069313098`. 작업 feature `codex/feat-app-next-parity-hardening` commit `ecebfaf86c697da133e8b1fdae8009c6930834b8`는 원격과 일치했다. 최종 main push는 정상 fast-forward였고, push 후 local main과 origin/main이 동일했다. 사용자 main 문서 2개는 original backup/SHA 확인 후 통합 commit에 포함했으며 ignored 문서 2개는 미추적 그대로 보존했다.
- App Next 공지·일정 CRUD 및 시간표 관리/row editor의 오래된 비동기 응답이 바뀐 session/workspace/role/mode/target 화면의 목록·메시지·busy 상태를 갱신하지 않도록 guard를 보강했다. context 10/10, idempotency 21/21, management 8/8, row CRUD 10/10. Legacy 일정 읽기 전용 projection은 별칭·Date/Timestamp를 표시·검색·날짜 필터·보고서에 적용하고 unknown field를 보존하며 미지원 mixed 편집을 차단한다. `app.js` cache 167.
- feature 최종 자동검증 PASS: `npm test`, typecheck, demo main/admin build, release 33/33, manifest/predeploy 18/18, Browser 35/35, Functions Node 22 559/559 및 demo integration 11 flows, active Rules 171/171, configured/candidate Rules 39/39, mixed projection, 민감정보 추가행 scan, diff check. 통합 worktree 재검증도 main/admin build, root tests/typecheck, gates, focused suites 및 Browser rerun 35/35 PASS다. 첫 통합 Browser run은 login setup timeout 1건(34/35) 이후 같은 suite 재실행에서 35/35로 통과했으며 원인은 미확정이다.
- 최신 npm audit은 root 38(critical 2/high 18/moderate 18), production 14(2/7/5), Functions 11(2/1/8), Rules tools 37(2/16/19)이다. `cross-spawn@7.0.6`, `websocket-driver@0.7.5` critical lockfile 결과는 남아 있다. 생성 Browser bundles/source에서 코드 도달성은 찾지 못했지만 production audit findings는 미해결이므로 운영 배포 전 별도 보안 review가 필요하다. 이 Batch에서 manifest/lockfile 변경은 0이다.
- `period-delete-blocked`, school scope 제한 및 IAM HOLD를 유지한다. 실제 모바일·스크린리더·다른 브라우저·실물 인쇄 QA는 `MANUAL_REQUIRED`. 운영 Firebase 접근·데이터 수정·migration·Rules/Functions/IAM 변경·배포는 하지 않았다.
- 후속 설계 단계: `NEXT-01_TIMETABLE_REFERENTIAL_INTEGRITY`, `NEXT-02_SCHOOL_SCOPE_ENFORCEMENT`, `NEXT-03_DEPENDENCY_SECURITY_REMEDIATION`. Cross-device readiness: `READY_WITH_WARNINGS`. 최신 SHA는 이 handoff 변경을 포함한 Git refs로 확인한다.

## 2026-11-15 공지·일정 중복 생성 수정 및 검증

- 작업 브랜치 `codex/feat-app-next-parity-hardening` 기준 `c6f60501f3e0effb9f43cec5f243730a0c9de765`. main 기준 `cda1f1de2d18b835a4aa8dd92afba9271f28e3b2`. 이전 인계와 미커밋 문서·viewport 검사는 보존했다.
- 공지·일정 생성은 계정·workspace별 보류 ID와 payload SHA-256을 브라우저에 저장하고 같은 ID의 transaction create-if-absent 및 서버 확인을 수행한다. 본문과 토큰은 저장하지 않는다. 동일 문서의 소유자·범위·입력이 다르면 덮어쓰지 않는다. 중복 탭 요청은 Web Locks로 차단한다. 저장 결과가 불명확할 때는 ID를 유지하고 같은 입력으로 확인한다. 서버가 transaction 권한을 명백히 거부하면 보류를 해제한다.
- 최신 PC 검사: npm test 및 typecheck, demo main/admin 기본 build lifecycle, release gate 33/33, manifest·사전 배포 각 18/18, Functions 단위 559/559 및 demo 통합 11개, active Rules 171/171, configured/candidate Rules 39/39, transaction Rules 4/4, Browser 35/35, 신규 결정적 생성 회귀 21/21, 시간표 관리 6/6 통과. 빌드 전 설정·산출물을 보존하고 설정 해시를 복원 확인했다. Browser 초기 재실행에서 legacy 탐색 또는 로그인 초기화 시간 초과가 각 1회 있었으며 이후 전체 검사 35/35 통과했다. 원인은 확정하지 않았다.
- 확인된 범위: 확인 조회 실패 3회 후 같은 ID 단일 문서, 다른 신규 ID의 별도 문서, 충돌 덮어쓰기 차단, 동시 요청, 늦은 완료, 실제 demo 브라우저 새로고침 복구 및 연속 클릭. workspace·로그아웃·역할 전환의 늦은 완료는 제어된 helper 테스트이며 모든 실제 UI·네트워크 타이밍을 검증한 것은 아니다.
- 제한: Web Locks 또는 브라우저 저장소를 사용할 수 없으면 생성이 차단된다. 저장소 삭제·다른 기기에서 동일 요청 ID가 사라지는 경우는 서버 측 멱등성 보장이 없다. 새로고침 후 원문은 다시 입력해야 한다. 전체 legacy schema 조합, 실제 기기·스크린리더·다른 브라우저·실물 프린터 및 저장 중 실제 단절은 추가 검증이 필요하다. 구형 시간표의 잘못된 날짜 예외는 수정했으며 `period-delete-blocked`와 IAM HOLD를 유지한다.
- 상세 감사·수동 QA 및 로그 위치는 `docs/app-next-async-compatibility-review.md`, `tmp/pc-parity-validation-1d27abe9`를 참조한다. 운영 Firebase 접근·배포·Rules/Functions/패키지 변경은 없다. 최종 커밋·원격 상태는 Git refs로 확인한다.
## 2026-11-15 공지·일정 생성 안정화 진행 중

- 기존 `c6f6050` 작업 브랜치에서 미커밋 문서와 테스트를 보존하며 수정 중이다. commit/push와 main 통합은 아직 하지 않았다.
- 공지·일정 생성에 명시적 요청 ID와 create-if-absent transaction을 적용했다. 동일 ID 문서가 이미 있으면 사용자·workspace·내용을 확인하고 덮어쓰지 않는다. 브라우저 보류 상태는 계정·workspace별 ID와 SHA-256 digest만 저장하며, 불확실한 결과는 같은 입력으로 복구한다. Web Locks 또는 브라우저 저장소가 없으면 등록을 차단한다.
- 실제 demo Rules의 동일 ID 경합·viewer/다른 workspace 거부 4/4, 실제 서비스의 3회 확인 실패 및 동일 ID 재시도 등 결정적 검사 7/7, 실제 서비스 demo Browser 멱등성 1/1 통과. Browser의 모듈 재로딩을 흉내 낸 보류 정보 보존 검증과 실제 브라우저 새로고침 검증은 구분해야 한다.
- 이전 전체 Browser 33/33 통과 후 새 멱등성 검사를 추가했으며 34개 전체 회귀 진행 중이다. 기본 build, Functions, 최종 Rules 및 전체 비동기·legacy 매트릭스는 이번 단계의 최신 결과를 별도 확인하기 전까지 미완료다. 데이터 복구 원문은 브라우저에 저장하지 않으므로 새로고침 후 사용자가 같은 입력을 다시 제공해야 한다.
- 안전성 한계: 브라우저 저장소 삭제·다른 기기에서의 동일 작업 식별 및 모든 UI 계정 전환 경합은 아직 검증되지 않았다. 실제 스마트폰·스크린리더·실물 인쇄는 수동 QA가 필요하다. 완료 전 commit/push하지 않는다.
## 2026-11-14 비동기 안정성 재검증: 통합 보류

- 브랜치 `codex/feat-app-next-parity-hardening` 시작 HEAD `c6f60501f3e0effb9f43cec5f243730a0c9de765`, 기준 main `cda1f1de2d18b835a4aa8dd92afba9271f28e3b2`. main과 운영 환경은 변경하지 않았다.
- 제어된 가짜 Firestore와 실제 서비스 코드로 일정·공지 생성 후 서버 확인 실패 및 재시도 시 새 ID로 중복 문서가 생성됨을 각각 재현했다. 일정의 서버 쓰기 거부 시 미생성도 확인했다. main 통합 차단 결함이다. 시간표 세트의 불확실 결과도 별도 검증이 필요하다.
- 안전한 후속 조치: 안정적인 생성 요청 ID, 요청 상태와 사용자·workspace 결합, 서버 확인, 다중 탭·재시작·지연 쓰기 경쟁을 함께 설계하고 덮어쓰기 없이 결정적으로 검증한다. Rules의 서버 권한을 대체하거나 운영 데이터 migration을 수행하지 않는다. 이번 재현만으로 보안이나 중복 방지가 해결됐다고 주장하지 않는다.
- 공지·시간표의 320/375/390/768/1024/1280 viewport 검사는 demo Emulator에서 통과했다. 루트 테스트·typecheck도 통과했다. 전체 Browser 33/33, active Rules 171/171, configured/candidate 39/39, release gate 33/33 및 manifest·사전 배포 gate 각 18/18 통과. 기본 build와 Functions 검사는 이번 단계 NOT RUN이다. 나머지 새 async 시나리오, mixed 전체 조합, 실기기·실물 인쇄는 미검증이다.
- 기존 감사 자료의 패키지별 advisory·버전·수정 제안, 수동 QA 및 진단 증거 위치는 `docs/app-next-async-compatibility-review.md`에 기록했다. P1은 운영 의존성 후보이며 실제 도달 가능성은 미확인이다.
- 검증이 끝나지 않아 이번 변경은 커밋·푸시하지 않았다. 작업 브랜치의 기존 추적되지 않은 진단 증거와 미커밋 문서/테스트 변경을 보존하고 재개 시 먼저 검토한다.
## 2026-11-14 PC 인수: App Next parity 안정화

- 작업 브랜치 `codex/feat-app-next-parity-hardening`, Cloud 인수 HEAD `21d2e9867ddbf1f35e99ce821e7422f484bd3056`, 기준 main `cda1f1de2d18b835a4aa8dd92afba9271f28e3b2`. 최종 커밋 및 원격 상태는 Git refs로 확인한다. main 병합·운영 배포는 승인 범위 밖이다.
- Cloud 구현의 모바일 sidebar, 공지·일정·시간표 인쇄, mixed 일정 표시 및 재연결을 유지했다. PC에서 sidebar 닫힘·작은 화면 넘침, 긴 공지·빈 목록 인쇄, 공지·시간표 재연결, 공지 workspace 전환과 일정·시간표 세션별 캐시 격리를 보완했다. 교시 삭제 fail-closed와 IAM HOLD를 유지한다.
- PC demo/loopback 검증: npm test, typecheck, main/admin 기본 build lifecycle, release gate 33/33, manifest 및 사전 배포 검사 각 18/18, Functions 단위 559/559 및 통합 11개, active Rules 171/171, configured/candidate 39/39, Browser 33/33 통과. Functions/Rules 검사는 최종 UI 전용 수정 전에 실행했으며 해당 코드에는 변경이 없다. 증거는 작업 worktree `tmp/pc-parity-validation-1d27abe9`에 보존한다.
- PC audit: 루트 32(높음 14), 운영 의존성 10(높음 5), Functions 9(높음 1), Rules 도구 33(높음 14). 중복 집계일 수 있으며 취약점 해결이나 실제 악용 가능성을 단정하지 않는다. 의존성 변경 없이 별도 업데이트 계획만 기록했다.
- 잔여: 실기기·접근성·실물 프린터 및 다른 브라우저 수동 QA, mixed 데이터 전체 조합, 저장 중 단절·토큰 만료·지연 응답 경쟁의 결정적 검증. A~D는 부분 완료, E는 감사 완료다. 상세 결과와 한계는 `docs/app-next-parity-hardening-handoff.md`를 따른다.
## 2026-11-13 PC·Cloud 최종 통합 검증 기록

- 최신 승인 범위는 Windows PC 로컬 통합과 GitHub main 반영 및 조건부 로컬 동기화다. 이전 클라우드 이전 취소 기록과 PC 단독 검증의 READY_FOR_MAIN_FF=NO는 당시 상태로 보존한다.
- 최종 브랜치 codex/integrate-myweb-pc-cloud-final-20261113에서 PC 문서 커밋 0e5861b와 Cloud 2cb0d88을 통합했다. handoff의 한 충돌은 양쪽 기록을 모두 보존해 해결했다. PC 시간표 관리 소스와 Cloud의 독립 변경은 원본과 대조했다.
- 새 통합 트리 검증 PASS: 루트 테스트·typecheck·main/admin 전체 build lifecycle, release gate 33/33, manifest 18/18, 관리 단위 6/6, row 단위 10/10, Functions 단위 559/559 및 통합 11개, active Rules 171/171, configured/candidate Rules 39/39, Browser 전체 21/21(실패/취소/skip/todo 0). demo Firebase 및 loopback Emulator만 사용했다.
- PC lockfile 감사 결과는 루트 32(높음14), 운영 의존성10(높음5), Functions9(높음1), Rules 도구33(높음14)이다. Cloud의 과거 수치와 구분하며 의존성 변경·취약점 해결을 주장하지 않는다. 감사 종료 코드1은 finding 결과다.
- 교시 삭제 period-delete-blocked는 계속 fail-closed다. 임의 ID legacy 동시성 검사는 한계 재현이며 서버 보장이 아니다. 학교 scope는 설계·음성 테스트만 추가됐고 새 운영 권한/endpoint는 없다. IAM HOLD, Rules·Functions runtime·legacy app.js·의존성 무변경을 유지했다.
- 원본 사용자 파일과 patch는 기존 백업 및 C:\dev\_git-safety\My-Web-pc-cloud-final-20261113-6af94dbb에 보존했다. 사용자 문서의 추가 문장은 모두 통합본에 존재한다. CLOUD_HANDOFF.md와 CLAUDE.md.mainpc-old는 추적하지 않는다.
- 잔여 수동 QA: legacy mixed 일정 표시/내보내기 parity, 모바일 sidebar, App Next 전용 인쇄 layout, 실물 인쇄·실제 운영 데이터·장시간 offline. 새 PDF 텍스트 검사에서 canonical 제목은 양쪽에 있고 mixed 제목은 App Next에만 있다.
- 상세 검증은 docs/pc-cloud-final-integration-20261113.md, 로그·최종 동기화 증거는 최종 worktree tmp/pc-final-validation-20261113에 보존한다. 이 커밋은 검증 시점의 기록이며 최종 원격·로컬 SHA는 Git refs와 final-state.json으로 확인한다. 운영 Firebase 접근·배포·IAM 변경은 없다.

## 2026-11-12 Codex Cloud 이전 취소

- 사용자가 클라우드 인계 계획을 전면 취소했다. CLOUD_HANDOFF.md의 판정을 CANCELLED로 갱신했다. 클라우드 연결·백업·인계 브랜치·커밋·푸시는 진행하지 않는다. 기존 로컬 프로젝트, 기존 개발 작업, 미커밋 변경 및 미추적 파일은 보존한다. 클라우드 이전과 무관한 기존 개발 작업은 취소하거나 되돌리지 않는다.

## 2026-11-12 Codex Cloud 인계 준비 (취소 이전의 과거 기록)

- 기능 개발 중단. 현재 main HEAD 1874119, 기존 진단 문서 변경과 미추적 CLAUDE.md.mainpc-old를 보존했다. CLOUD_HANDOFF.md에 환경·검사·비밀정보 점검과 백업·별도 브랜치 계획을 기록했다.
- 상태 BLOCKED: 사용자 승인에 따른 외부 백업·복원 검증, 추적 자료 공개 적합성 검토, GitHub 및 클라우드 연결과 인계 브랜치 전달은 미실행. Rules 로그 삭제 금지와 운영/IAM HOLD 유지.

- 2026-11-11 추가 확인: 로그를 삭제하지 않는 Rules --preflight PASS (demo 프로젝트, loopback 8083, Java 21 및 Firebase CLI 확인). 실제 Rules Emulator 테스트는 자동 승인 심사 거부로 NOT RUN. 기존 루트 firestore-debug.log 보존.

## 2026-11-11 진단 요약

- 사용자 승인으로 현재 main(HEAD 1874119)에서 진단했다. 상세 검사 결과와 기존 인계 브랜치 차이는 docs/handoff/CURRENT_HANDOFF.md 참조.
- 기본 테스트·타입 검사·격리 Vite 빌드 통과. owner preview manifest 전용 검사는 v=1 기대와 실제 v=4의 불일치로 17/18. npm audit에서 루트 32건, Functions 9건, Rules 도구 32건이 보고됐다. Rules 실행은 기존 로그 삭제 위험으로 자동 승인 심사에서 거부되었고 Browser/Functions 실행 검사는 미실행이다.
OWNER: Codex

## 프로젝트 담당표 (고정, 변경 계획 없음)

| 담당 | 프로젝트 |
| --- | --- |
| Claude | HoliDay-management / program-hub-v0.1(노트북 program-hub) / firesystem-sim(노트북 fire-simulation) / apartment-simulator / Drane / school-selfstudy-attendance |
| Codex | Web Record(노트북 Web-Record) / chat-service / Hwp / PDF2HWP(노트북 PDF-TO-HWP) / MeMo / Print-Scan(노트북 PrintScan) / My Web(노트북 My-Web) / SchoolControl(school.-control) |
| HOLD | Book-First(BookCoverStudio) / backup-control-center |
| 공유 | Obsidian (별도 규칙) |

## 규칙

- 이 저장소의 OWNER와 다른 AI는 이 저장소를 수정, 생성, 삭제하지 않는다(읽기만 가능). 담당 변경은 하지 않는다.
- 다른 담당의 프로젝트 폴더는 열어서 수정하지 않는다. 필요한 변경은 사용자에게 알린다.
- HOLD 프로젝트는 사용자가 풀기 전까지 아무도 수정하지 않는다.
- 작업 시작 전 AGENTS.md, 핸드오프, git status, 현재 브랜치를 읽는다. 작은 단위로 수정 → 확인 → 커밋. 큰 변경 전에는 git-rollback.cmd mark <name>. 백업 파일(.bak)은 만들지 않는다.
- 삭제, 강제 푸시, 히스토리 수정, 데이터 삭제는 먼저 묻는다. API 키/비밀번호/토큰은 코드에 넣지 않고 .env로 분리한다.
- 작업이 끝나면 핸드오프와 AGENTS.md를 함께 갱신한다. 실행/테스트하지 않은 것은 "동작한다"고 쓰지 않는다.

## 2026-11-12 App Next 시간표 관리 최종 안전성 검토 (당시 결과; 최신은 2026-11-13 기록)

- 당시 기준 main HEAD는 1874119fa5c7a871840df6a18c071455935f1788이며, 시간표 기능 브랜치 codex/feat-app-next-timetable-management-batch의 최종 커밋은 7f72dda9d35334f01cc63b65eebe4b20d938501f다. main 작업 트리와 사용자의 기존 변경은 별도 보존했다.
- App Next 시간표 set create/update/archive/unarchive/reactivate, 교시 add/time edit 및 기존 row CRUD를 유지한다. app.js V135 legacy writer는 tt-<set>-<day>-<period>-<timestamp> 형태의 classRow.id를 쓰며 활성 교시 확인과 row 저장을 하나의 transaction으로 묶지 않는다. Firestore Rules는 period 참조를 검증하지 않아 period delete race를 차단할 수 없다. management service는 period delete를 period-delete-blocked로 fail-closed하고 UI에서도 버튼을 비활성화한다.
- 최종 검증 PASS: npm test, npm run typecheck, management unit 6/6, row unit 9/9, release gate 33/33, Browser recovery 19/19, 기본 npm run build lifecycle, npm run build:admin, browser test 구문 검사, git diff --check. build는 demo 설정을 사용했다. root config와 dist 산출물은 실행 전 부재 확인, 생성 후 해시 검사해 tmp/final-safety-review-20261112-194028-2770b42f/build-artifacts에 보존했다.
- Emulator는 demo Auth/Firestore 및 loopback Vite만 사용했다. Rules warning은 권한 거부 테스트의 generic L539/L541 평가 및 fallback L1014와 일치하지만 log가 request path/uid를 제공하지 않아 요청별 귀속은 미확인이다. Node MetadataLookupWarning(ETIMEDOUT/ENOTFOUND)도 있었고 테스트는 통과했다. 기존 로그와 스크린샷은 SHA-256 일치로 보존했다.
- 변경은 tracked 8개 수정, 신규 source/test 4개, staged 0이며 commit/push/merge하지 않았다. Rules, Functions, manifest/lockfile, legacy app.js와 Firebase root config diff는 0이다. main 사용자 AGENTS.md, CURRENT_HANDOFF.md, CLOUD_HANDOFF.md, CLAUDE.md.mainpc-old의 사전·사후 해시는 동일하다. origin URL을 변경하지 않았다.
- 남은 수동 확인: 운영 화면의 legacy/mixed 시간표와 인쇄 비교 및 장시간 offline UX. 교시 삭제를 다시 허용하려면 별도 승인 아래 server-side 참조/경쟁 방지 계약을 먼저 설계해야 한다. 상세 파일·Git·테스트 보고는 docs/handoff/CURRENT_HANDOFF.md의 최신 항목을 따른다. COMMIT_READY=YES(당시 fail-closed 범위); 당시 commit/push/merge는 미수행.

## 연동 규칙 (지금은 구현하지 않음)
## 2026-11-13 시간표 관리 통합 검증 (PC 단독 검증 당시 상태)

- 통합 worktree C:\dev\\My-Web\\tmp\\codex-branches\\integration-review-timetable-management, 브랜치 codex/integration-review-timetable-management. 기능 커밋 5b4ec27, 7f72dda를 포함하며 이번 검증 뒤 문서 커밋 docs: reconcile timetable management handoff를 이 브랜치에 생성했다. main과 기능 브랜치는 변경하지 않았고 push/merge도 하지 않았다.
- main 문서 diff의 모든 추가 행을 통합본과 대조했다. main 사용자 파일 4개의 원본·보호 백업 SHA-256은 기존 manifest와 모두 일치한다. 백업: C:\dev\\_git-safety\\My-Web-main-merge-prep-20261112-221220-90082648.
- 교시 삭제는 임의 ID legacy writer와의 경쟁을 Rules/schema/Functions가 막지 못해 계속 fail-closed다. row CRUD, 교시 추가·시간 수정, set lifecycle 및 일반·학교·프로그램 호환성은 유지된다. IAM은 HOLD다.
- 통합 worktree 검증: npm test, npm run typecheck, release gate 33/33, 관리 단위 6/6, row 단위 9/9, npm run build, npm run build:admin, Browser recovery 19/19 모두 PASS.
- 두 빌드와 Browser는 demo demo-myweb-recovery-e2e 값 및 loopback Emulator만 사용했다. main firebase-config.local.js SHA-256은 실행 전후 동일하다. 운영 Firebase 접근·데이터 변경·배포·Rules/Functions/IAM 변경은 없다.
- 빌드의 classic script 및 React Router use client 경고와 Browser의 MetadataLookupWarning(ETIMEDOUT/ENOTFOUND)은 남았으나 자동 검증은 통과했다. 새 firestore-debug.log는 삭제하지 않고 보존했다(2,980행, error-level 18, warning-level 9, SHA-256 BDD1B36010C3151B3389F451C270150EF68FBC9A2A594505777745453EB2D7E5). 요청 경로/사용자 식별 정보가 없어 개별 로그 귀속은 NOT_VERIFIED다.
- origin/main은 fetch 후에도 main HEAD 1874119fa5c7a871840df6a18c071455935f1788과 같고, main에는 사용자 수정 AGENTS.md, docs/handoff/CURRENT_HANDOFF.md 및 미추적 CLOUD_HANDOFF.md, CLAUDE.md.mainpc-old가 남아 있다. 두 미추적 파일은 존재하며 통합 브랜치 .gitignore에서 ignored다.
- READY_FOR_MAIN_FF=NO: 커밋 그래프는 fast-forward 가능하지만 main tracked 문서 두 개가 미커밋이므로 이번에는 main을 이동하지 않았다. 다음 단계에서는 위 두 tracked 파일만 백업과 통합 커밋 포함 여부를 재확인한 뒤 처리한다.


- 모든 프로젝트는 다른 프로젝트 없이 단독으로 빌드, 실행, 테스트가 통과해야 한다. 연동 코드는 지금 만들지 않는다.
- 나중 연동을 위한 입구만 남긴다: 외부와 주고받는 경계(API 엔드포인트, 이벤트, 설정값)는 한 모듈에 모으고, 연동 대상 주소와 키는 .env로 분리한다. 기능 플래그가 꺼져 있으면 연동 코드는 동작하지 않는다.
- 예정된 연동은 docs/integration.md 한 파일에 적는다: 상대 프로젝트, 방향(누가 호출), 요청/응답 형태, 상태(계획/미착수/구현).
- 상대 프로젝트의 담당이 다른 AI여도 저장소는 읽기만 하고, 필요한 변경은 docs/integration.md에 요청으로 남긴다. 상대 저장소를 직접 수정하지 않는다.
- 연동 때문에 현재 프로젝트의 구조를 크게 바꾸지 않는다.

## 포맷 전 통합 인계 (2026-10-19)

- 로그인 문구 `4856347`과 시간표 row CRUD `6cb8546`은 각각 origin 작업 브랜치에 보존했다. `codex/docs-format-recovery`에서 통합·재검증하고 main에 fast-forward했다. 코드 통합 커밋 `1f3e08dcc4da9c67c8c53e962195af3c26b1908d`의 origin/main push와 원격 SHA 일치를 확인했다. 코드 충돌은 없었고 문서 충돌만 두 작업 기록을 보존해 해결했다. 현재 작업 브랜치는 main이며 문서 마무리만 수행한다.
- 포맷 후 재개는 `docs/handoff/FORMAT_RECOVERY.md` 순서를 따른다. 사용자가 2026-10-19 루트 `.env` 파일의 별도 백업 완료를 확인했다. 파일 내용/백업 위치는 조사하지 않았다. 브라우저 로컬 데이터와 Codex 개인 설정은 별도 보존 여부 미확인이다. production/deploy/IAM 작업은 재개하지 않는다.
- 통합 상태에서 로그인 회귀·시간표 단위 9/9·npm test(auth 모듈 668개)·typecheck·두 빌드·release gate 33/33·전체 browser 18/18 PASS를 2026-10-19 재확인했다. Functions/별도 전체 Rules는 재실행하지 않았다. 최종 main 반영 여부는 CURRENT_HANDOFF 최신 항목을 따른다.
- main에서도 npm test/로그인 회귀/typecheck/release gate 33/33을 재검증해 통과했다. 미커밋 기능 변경과 debug log 잔존은 없고 시간표 worktree도 원격과 동기화했다. `.env` 외부 백업 완료를 사용자가 확인했다. 브라우저 로컬 데이터·Codex 개인 설정 보존 여부는 미확인이다. 아래 10/17 이전 미커밋 문구는 과거 기록이다.

## 과거 로그인 문구 수정 인계 (2026-10-17 당시 상태)

- `codex/fix-login-copy`, 기준 HEAD `cf55bed`에서 로그인 기본 이름을 `통합 관리프로그램`으로 변경하고 초대 안내 문구의 HTML 및 동적 생성 경로를 제거했다. 기존 기본 이름은 표시 시에만 새 이름으로 처리하고 사용자 지정 이름과 저장 데이터는 보존한다. 인증 기능/Rules/의존성은 변경하지 않았다.
- `npm test` PASS. 추가 검증은 `node scripts/test-login-copy.mjs`로 실행한다. 변경은 미커밋 상태이며 stage/commit/push/merge는 수행하지 않았다. 이전 시간표 작업 worktree는 변경하지 않았다.

## 과거 시간표 인계 요약 (2026-10-17 당시 상태)

- 시간표 row/cell CRUD를 `codex/feat-app-next-timetable-row-crud`에서 이어서 구현했다. worktree는 `C:\dev\My-Web\tmp\codex-branches\feat-app-next-timetable-row-crud`, 기준 HEAD는 `cf55bedbfb6657ead3e3286fe9e231768a77a29c`다. main 작업과 stage/commit/push/merge는 하지 않았다. 변경은 로컬 unstaged/untracked 상태이며 upstream이 없어 ahead/behind는 미확인이다.
- 기존 주간 격자와 조회 normalization을 보존하고, 명시적으로 선택한 기존 set의 활성 교시에만 수업 추가/수정/단일 삭제를 연결했다. 쓰기 경로는 `workspaces/{workspaceId}/timetable`뿐이다. set/period/program 자동 생성이나 수정은 없고 기존 row ID·binding·unknown 필드는 유지한다. 문서 서버 확인과 목록 서버 재조회 뒤에만 성공을 표시한다.
- 권한은 Rules와 운영 정책의 교집합이다. system_owner/super_manager는 C/U/D, manager는 personal/academy에서만 C/U/D, teacher는 personal/academy에서만 C/U, normal은 알려진 모드에서 C/U, viewer/print_account는 조회만 가능하다. 학교 모드 manager/teacher 및 미확인 모드의 일반 역할은 fail closed 한다. 학교 제한은 클라이언트 운영 정책이며 새 서버 Rules를 추가한 것이 아니다.
- 실제 검증: 시간표 단위 9/9, npm test(auth 모듈 668개), typecheck/build/build:admin, release gate 33/33, 전체 browser recovery 18/18 PASS(기존 15개 + 시간표 3개, fail/skip/todo 0). Node 24.18.0 / JRE 21, demo Firebase와 loopback만 사용했다. desktop/mobile 캡처 및 모바일 가로 넘침 검사를 수행했다.
- 잔여 제한: 운영 화면과 mixed/legacy 표시·출력의 수동 비교, 장시간 오프라인 UX는 MANUAL_REQUIRED다. 동일 cell ID transaction은 App Next 동시 생성을 차단하지만 임의 ID를 쓰는 legacy 클라이언트와의 동시 생성 전체를 서버에서 보장하지는 않는다. 기존 npm advisory 및 IAM HOLD 유지. 상세 계약과 최종 Git 상태는 시간표 문서와 `docs/handoff/CURRENT_HANDOFF.md`를 참조한다.

- 최종 Git 검증: `git diff --check` PASS; 금지 Rules·manifest/lockfile·Functions·legacy app.js·workspaceDataService 및 Firebase 생성 설정 diff 0. Emulator/Vite 종료와 파일 잠금 해제를 확인하고 이번 firestore-debug.log를 제거했다. tracked 변경 15개 + 신규 4개가 남았으며 로그 잔존 없음. 필수 자동 검사 조건을 충족해 `COMMIT_READY`; stage/commit/push/merge는 수행하지 않았다.

## 이전 일정 CRUD 인계 기록 (2026-10-16)

- 일정 CRUD 작업: `codex/feat-app-next-schedule-crud`, worktree `tmp/codex-branches/feat-app-next-schedule-crud`, 기준 HEAD `6e1e0b9`. 시작 시 작업 트리는 깨끗했고 로컬 main/origin/main 기준도 같은 커밋이었다. 이 브랜치는 upstream이 없어 ahead/behind는 미확인이다. main 작업 및 stage/commit/push/merge는 수행하지 않았다.
- App Next 기존 `#/schedules-readonly` 경로를 유지하며 canonical 일정 CRUD를 구현했다. 활성 Rules와 legacy 기본 action 권한은 일치한다: system_owner/super_manager/manager는 생성·수정·삭제, teacher/normal은 생성·수정만 가능하며 작성자 제한은 없다. viewer/print_account는 조회만 가능하다. RequireAuth와 RequireWorkspaceRole, 서비스 preflight 및 서버 Rules로 workspace/권한 경계를 유지한다.
- `workspaces/{workspaceId}/schedules`의 운영 필드와 동일한 데이터를 쓰며 marker/별도 collection/migration은 없다. create/update는 write 후 `getDocFromServer`의 전체 편집 필드를 확인하고 delete는 서버 부재를 확인한다. 완료 문구는 목록 서버 재조회까지 통과해야 표시한다. 중복 제출 ref guard와 저장 중 수동 조회의 오래된 응답 재사용 방지를 추가했다. alternate 날짜 schema는 조회를 유지하되 자동 변환 없이 운영 화면에서 수정한다.
- 최종 검증: 전체 browser suite 15/15 PASS(기존 13개 + 일정 2개, skip/todo 0), npm test PASS(auth 모듈 659개), typecheck/build/build:admin PASS, release gate 32/32 PASS. 서비스 오류·server-confirm mismatch는 실제 서비스에 fake SDK를 넣어 deterministic하게 검증했다. 모바일 가로 넘침 검사와 desktop/mobile 캡처도 완료했다. Node 24.18.0 / Temurin JRE 21, demo project + loopback만 사용했다.
- 2026-10-16 최종 정리: Rules/Functions/의존성 manifest·lockfile 및 운영 앱 코드 diff 0, 생성 Firebase 설정 diff 0, `git diff --check` PASS. Emulator/Vite 종료와 파일 잠금 해제를 확인한 뒤 이번 `firestore-debug.log`를 삭제했다. 수정 파일 15개와 새 파일 4개가 unstaged/untracked 상태이며 stage/commit/push/merge는 하지 않았다. `COMMIT_READY`; IAM HOLD와 기존 npm advisory, 수동 비교 항목은 유지한다. 상세 내용은 `docs/handoff/CURRENT_HANDOFF.md`와 `docs/app-next-schedules-read-only-pilot.md`에 기록한다.

## 이전 공지 CRUD 인계 기록 (2026-10-15; 현재 일정 작업 상태는 위 요약 참조)

- App Next 공지 CRUD 최종 검증을 `codex/feat-app-next-core-crud` worktree에서 완료했다. Browser recovery suite `13/13 PASS`; `npm test`, `npm run typecheck`, `npm run build`, `npm run build:admin`, `git diff --check`도 통과했다. demo project와 loopback Emulator만 사용했으며 production 접근/데이터 변경/deploy/IAM/Rules/Functions/dependency 변경은 없었다.
- browser suite 실행 전 지정 포트에 stale emulator listener가 없고 locator 파일도 없었다. suite가 demo Auth/Firestore Emulator를 시작해 정상 종료했고, stale emulator 프로세스 종료는 불필요했다. 생성된 `firestore-debug.log`는 종료 및 잠금 해제 확인 후 삭제했다. 기존 `tmp/recovery-browser-emulator-debug.log`는 이번 실행 산출물이 아니어서 보존했다.
- 수정된 마지막 오류·지연 UI 테스트까지 통과했다. Firebase WebChannel 내부 confirmation read를 개별 HTTP 요청으로 차단하는 brittle E2E 주입은 제거되어 있고, 네트워크/server-confirm 오류 분류는 deterministic 유틸 테스트 경계에서 검사한다. build의 기존 Vite 비모듈 script 및 React Router `use client` 경고는 비차단 경고로 남았다.
- Git worktree 및 branch 확인: `codex/feat-app-next-core-crud`, HEAD `9bf213f`. Firebase 설정 생성 파일 diff는 없으며, 금지 파일 diff는 0이다. 상세 변경 목록은 `docs/handoff/CURRENT_HANDOFF.md`를 참조한다. commit/push/merge는 하지 않았다.
- 남은 수동 비교 항목은 운영 앱과 App Next의 legacy 공지 표시/정렬을 실제 사용자 화면 기준으로 대조하는 것이다. 브라우저 자동화 역할 및 CRUD 검증에는 남은 `MANUAL_REQUIRED`가 없다. 최종 요청 검증 조건을 충족해 `COMMIT_READY`이며, 사용자 제한에 따라 stage/commit/push/merge는 수행하지 않았다.

## 과거 인계 요약 (2026-10-12; 당시 결과는 위 최신 요약과 `docs/handoff/CURRENT_HANDOFF.md` 참조)

- 현재 별도 작업 브랜치 `codex/feat-app-next-core-crud`에서 App Next 공지 CRUD vertical slice를 구현했다. active Firestore Rules 변경 없이 기존 `workspaces/{workspaceId}/notices` 권한 계약을 사용하며, `system_owner`/`super_manager`/`manager`는 App Next 표식 공지를 관리하고 `teacher`/`normal`은 본인 공지만 관리한다. `viewer`/`print_account`는 쓰기 불가다. `RequireWorkspaceRole`, 서비스 계층, server-confirmed UI, 입력/권한/네트워크 오류 처리 및 테스트를 추가했다.
- 마지막 완료 전체 browser suite는 사용자 확인 기준 13개 중 12 PASS, 1 FAIL이다. 남은 실패는 Firestore WebChannel 내부의 confirmation read를 특정 HTTP request로 mock하려던 테스트 설계였다. E2E에서 transport 차단을 제거하고, unavailable 및 server-confirm 오류 분류를 관련 유틸에 deterministic error로 주입하는 단위 검사로 분리했다. 삭제 matcher는 완료 상태 문구를 확인한다. 제품 권한/서버 확인 코드는 수정하지 않았다. 신규 단위 검사는 통과했으나 targeted 및 전체 browser 실행은 현재 실행 컨텍스트에서 Emulator Hub 4400이 열리지 않아 테스트 본체에 도달하지 못했다. 13/13은 미확인이다. browser gate 미충족으로 전체 후속 regression/build는 실행하지 않았다. commit/push/merge는 하지 않았다.
- `.git` 연결 파일은 존재하고 `git rev-parse`는 worktree 루트를 반환하지만, 현재 실행 권한에서 `git status`/`git diff`가 `must be run in a work tree`로 실패했다. 최종 변경 목록과 금지 파일 무변경은 재확인 필요하다. `firestore-debug.log` 제거는 파일 접근 거부로 완료되지 않았다. 상세 결과는 `docs/handoff/CURRENT_HANDOFF.md`를 참조한다.

- 과거 main 상태 기록: `FULL_REGRESSION_PASS_WITH_DEPENDENCY_ADVISORIES`. 당시 코드 기준 커밋은 `6058771` (`fix: reduce firestore membership rules expression budget`)이고, 문서 갱신은 main에 커밋·푸시 완료됐다. 아래 요약은 해당 시점의 기록이다.
- Firestore Rules: membership 역할 변경 경로에서 `canUpdateMembershipRole`로 기존 역할 관리 권한과 요청 역할 부여 권한을 통합해 평가식 사용량을 줄였다. 자기 역할 변경 금지, `system_owner` 권한, 기존 역할 허용 범위를 유지했다. Rules Emulator 전체 suite `171/171 PASS`; 변경은 `main`에 반영 및 push 완료.
- 의존성 조사: `codex/dependency-audit-remediation` 결과는 main에 반영하지 않았다. root 감사 16건(높음 12, 보통 4), production-only 높은 위험 4건, Rules 도구 16건(높음 12, 보통 4), Functions 0건이다. Firebase 13/Rules Unit Testing 6 시험은 expression 한도 문제 재발과 감사 개선 부재로 철회했고, `firebase-tools` 14.23.0 하향은 critical 1건 포함 22건으로 악화되어 철회했다. 검증된 안전한 remediation은 없으며 manifest/lockfile은 기준 상태다.
- 전체 회귀: 별도 `codex/full-regression`에서 `npm test`, `npm run typecheck`, `npm run build`, `npm run build:admin` 통과, Functions 단위 테스트 `557/557`, Functions Emulator 통합 11개 흐름, Browser E2E `11/11` 통과. 최종 Rules suite `171/171 PASS`. 격리 런타임은 Node `22.23.2`/Temurin JRE 21 계열, demo project와 loopback emulator만 사용했다. 운영 Firebase 접근 및 배포는 없었다.
- 남은 작업은 npm advisory 후속 조사, 필요 시 Node 22 개발환경 정식화, 기존 수동 UI/출력 검증뿐이다. 별도 승인 전까지 IAM은 `HOLD`로 유지한다. 강제 override, major downgrade, `npm audit fix --force`는 적용하지 않았다.

## 과거 인계 요약 기록 (2026-10-11; 현재 상태는 위 요약과 `docs/handoff/CURRENT_HANDOFF.md` 참조)

- 최신 취약점 조사 후속(2026-10-10): 작업 브랜치는 `codex/dependency-investigation`, 기준 HEAD는 `eda5966a3ac62a03c730aa6915a3ad810cd8cd2a`이며 원격과 0 ahead / 0 behind다. root `firebase-admin`은 `13.6.0 → 14.5.0`, 별도 `tools/firestore-rules-tests`의 `firebase-tools`/Firebase SDK/Rules Unit Testing은 각각 `15.33.0`/`12.19.0`/`5.0.2` 계열로 갱신했다. 강제 override는 하지 않았다.
- 2026-10-11 npm 보안 레지스트리 재감사 완료: root 16건(높음 12, 보통 4), `npm audit --omit=dev` 4건(모두 높음), Rules 보조 패키지 16건(높음 12, 보통 4), Functions 0건. root 및 Rules 감사는 잔여 취약점 때문에 exit code 1로 종료했으며 레지스트리 연결/조회는 성공했다. root 감사 자동 권고는 Firebase 9.14.0, Firebase CLI 14.23.0 등 major downgrade를 제시하므로 적용하지 않았다.
- 취약점 조치: `npm audit fix`의 호환 범위 변경으로 root 및 보조 Rules 도구 감사 건수를 낮췄다. 남은 high advisory 중 `@grpc/grpc-js@1.9.16`은 Firebase Web SDK의 `@firebase/firestore@4.17.2`가 선언한 `~1.9.0` 경로이며, 보안 수정 버전은 그 범위 밖이다. `dist` 번들에는 gRPC 코드가 포함되지 않았고 Browser E2E는 통과했지만, 의존성 finding 자체는 남으며 전체 악용 불가를 증명하지 않는다. 적용 조건이 특정 서버 인증서/RBAC 구성인 두 advisory는 [GHSA-m9gg-hp2v-232j](https://github.com/advisories/GHSA-m9gg-hp2v-232j), [GHSA-f596-whhp-79r4](https://github.com/advisories/GHSA-f596-whhp-79r4)다.
- 검증: 취약점 수정 뒤 `npm test`, `npm run build`(타입 검사 포함), `npm run build:admin` 통과. 직전 후속 검증의 Firestore Rules Emulator 39/39 및 recovery Browser E2E 11/11도 통과했다. 2026-10-11 별도 `tools/firestore-rules-tests` 재실행은 체크섬 검증한 임시 Temurin JRE 21과 demo project/loopback에서 suite 본체까지 진행했지만 exit code 1이다. 사용자 프로필 및 invite 테스트 대부분은 통과하고, 기존 membership 허용 update 및 compatibility update 일부가 Firestore Rules 1,000 expression 평가 한도로 실패했다. 8083을 점유하던 이번 작업의 이전 Emulator Java 프로세스는 종료했고 기본 포트 및 임시 설정은 원복했다. 운영 Firebase 접속은 없었다.
- 변경 파일: `package.json`, `package-lock.json`, `tools/firestore-rules-tests/package.json`, `tools/firestore-rules-tests/package-lock.json`, `tools/firestore-rules-tests/tests/helpers.mjs`, `tools/firestore-rules-tests/tests/users.rules.test.mjs`, `CHANGELOG.md`, `AGENTS.md`, `docs/handoff/CURRENT_HANDOFF.md`. Emulator가 만든 `firestore-debug.log` 두 개는 미추적 상태로 남아 있어 커밋 대상이 아니다.
- 코드/의존성 조치 9개 파일은 `137c2ef` (`fix: reduce dependency audit vulnerabilities`)로 커밋되어 `origin/codex/dependency-investigation`에 푸시했다. 이어서 이 요약과 핸드오프를 푸시 결과에 맞게 갱신 중이다. 로그 두 개 외 tracked 변경은 없다.
- 현재 검토: `git diff --check` 통과. root와 Rules 보조 도구의 최상위 의존성 누락은 `npm ls --depth=0`에서 확인되지 않았다. 임시 JRE와 Emulator 프로세스는 정리했다. 로그 두 개(`firestore-debug.log`, `tools/firestore-rules-tests/firestore-debug.log`)는 테스트 산출물로 미추적 상태다. 다음 단계는 membership update 권한 규칙의 expression 비용을 분석하고 남은 advisory를 상위 SDK/CLI 호환성 단위로 분해하는 것이다. npm 감사는 재실행했으므로 레지스트리 재연결은 필요하지 않다.

- 현재 브랜치: `codex/dependency-investigation`
- 조사 기준 커밋: `273cb52` (`fix: update dependency audit and stabilize emulator tests`), base는 원격에 푸시한 `main`의 `fb36b4d54a7e4278a836a6e4e865261c78e287de`다.
- 의존성 조사: Vite/esbuild 호환 업데이트만 반영했고 테스트 및 양쪽 빌드를 통과했다. root 감사 22건(높음 12, 보통 10), 운영 의존성 12건(높음 4, 보통 8), Functions 0건이다. Firebase Web SDK가 취약 범위의 `@grpc/grpc-js@1.9.16`을 선언 범위 `~1.9.0`으로 가져오는 것이 주요 잔여 경로이며, 강제 override는 하지 않았다.
- 미해결 조치: Firebase SDK/CLI/Admin 및 Rules 테스트 도구의 major 업데이트/권고 downgrade는 조사 브랜치에서 호환성 실험과 Emulator/운영자 스크립트 회귀 검증 후 별도 결정한다. 실서비스 Firebase 검증은 하지 않았다.
- 2026-10-10 전체 정밀진단 최신 결과: `npm test`, `npm run typecheck`, `npm run build`, `npm run build:admin`, Functions 단위 테스트 `557/557`, Functions Emulator 통합 테스트 `11/11`, Firestore Rules Emulator `39/39`, recovery Browser E2E `11/11` 통과. 의존성 후속 조치 뒤 `npm test`, 두 빌드와 타입 검사를 재통과했다.
- 의존성 감사: Vite를 7.3.7, esbuild를 0.28.2로 기존 호환 범위 안에서 갱신해 esbuild 취약점 1건을 제거했다. root `npm audit` 잔여 22건(12 high, 10 moderate), `npm audit --omit=dev` 12건(4 high, 8 moderate). Functions `npm audit`는 0건으로 재확인했다. `--force`/주요 버전 강제 변경은 하지 않았다.
- 잔여 위험: Firebase Web SDK의 `@firebase/firestore@4.17.2`가 `@grpc/grpc-js ~1.9.0`을 고정해 high 2개 advisory가 남는다. 버전 강제는 선언 범위 위반이다. 설치된 취약 버전은 확인되지만 이번 `dist/assets` 검색에서 gRPC 코드 포함은 찾지 못했다(브라우저 악용 가능성 전체를 증명하는 검사는 아님). Firebase CLI/Admin 및 Rules Unit Testing 경로의 나머지 advisory는 major 업데이트 또는 권고 downgrade가 제시되어 별도 호환성 검토 전 보류했다.
- 빌드 경고 조치: `AuthContext.tsx`의 불필요한 `use client` 지시문을 제거하고 Firebase 청크를 분리했다. 최대 앱 청크는 427.74 kB로 500 kB 초과 경고가 사라졌다. 비모듈 HTML `<script>` 안내와 React Router 의존성의 무시 가능한 `use client` 지시문 경고는 남아 있다.
- 남은 검증/위험: root 의존성 감사 잔여 취약점은 추가 상위 의존성/주요 버전 변경 검토가 필요하다. `lint` 스크립트는 없다. 실서비스 로그인/권한/데이터 경로와 배포는 건드리거나 검증하지 않았다.
- 변경 파일 7개는 조사 브랜치의 `273cb52`에 커밋했고, 문서 인계 갱신을 포함한 브랜치는 `origin/codex/dependency-investigation`에 푸시했다. 현재 작업 트리는 깨끗하며 main도 `origin/main`과 동기화되어 있다.
- 작업 트리 경로: 현재 세션에서 예전 OneDrive 경로는 존재하지 않고 저장소는 `C:\dev\My-Web`에 있다. Git 읽기/검사는 승인된 접근으로 수행했다.
# AGENTS.md

## Repository expectations
- 자동 개발·문서화·검증·인계 작업은 현재 Git 저장소 루트 안에서만 수행한다. 루트 밖 파일을 읽거나 만들거나 수정·삭제하지 않으며, Codex에 보이는 다른 프로젝트나 sibling repository를 조사·수정하지 않는다. 사용자가 명시적으로 요청한 경우에만 cross-project 작업을 수행한다.
- 변경 전에 관련 파일을 먼저 읽고 짧은 계획을 제안한다.
- 대규모 리팩터링보다 최소 변경을 선호한다.
- 새 의존성 추가 전에는 반드시 사용자 확인을 요청한다.
- 민감정보, 토큰, PII를 로그에 남기지 않는다.

## Commands
- Install: `npm install`
- Dev: `npm run dev`
- Lint: 현재 루트 `package.json`에 스크립트 없음
- Test: `npm test`
- Build: `npm run build`

## Code style
- TypeScript strict mode를 유지한다.
- 기존 컴포넌트/훅 패턴을 따른다.
- 테스트는 기존 테스트 스타일과 유사하게 작성한다.

## Done means
- 관련 테스트가 추가되거나 업데이트되어야 한다.
- lint/test 결과를 마지막 응답에 포함해야 한다.
- 변경 파일 목록과 의도를 요약해야 한다.

# Cross-device continuation policy

<!-- PROJECT_HANDOFF_POLICY_START -->

## Session startup

Before performing meaningful project work:

1. Read `docs/handoff/CURRENT_HANDOFF.md` when present.
2. Read and follow the `project-handoff` skill.
3. Treat the handoff file as continuation context, not unquestionable truth.
4. Verify important state against the actual repository/workspace before making changes.
5. If the handoff conflicts with verified repository state, trust the verified state and record the discrepancy in the next handoff update.

## Mandatory session handoff

After any meaningful:

- implementation
- bug fix
- refactor
- configuration change
- architecture/design work
- testing/debugging
- deployment preparation
- migration work
- project planning that changes future implementation

you MUST use the `project-handoff` skill before giving the final response.

Update:

`docs/handoff/CURRENT_HANDOFF.md`

This is a completion requirement, not an optional documentation step.

Do not finish the task first and leave the handoff for a later session.

## Handoff scope

The handoff must capture enough verified state for another device or session to continue without asking the user to restate prior work.

At minimum record:

- session objective
- completed work
- files changed
- decisions made
- verification/tests
- known issues
- exact next action
- environment/config requirements
- cross-device readiness

## Secrets

Never place secret values, credentials, tokens, passwords,
private keys, cookies, session data, or `.env` contents in handoff documentation.

Allowed:

- environment variable names
- secret file names
- service names
- Firebase/GCP/Cloudflare project aliases or IDs when non-secret
- configuration requirements

## Git policy

Codex may inspect Git state when necessary for accurate documentation.

For every meaningful development, bug-fix, refactor, security, or investigation task, use this default workflow:

1. Synchronize `main` with the latest `origin/main` before starting.
2. Do not implement, fix, refactor, or investigate directly on `main`.
3. Create a separate `codex/*` branch for each task, based on the synchronized `main`.
4. Prefer a separate Git worktree for each branch when practical.
5. Implement or investigate on the task branch/worktree.
6. Run checks appropriate to the change, such as tests, typecheck, build, Rules, Functions, or Browser validation.
7. Run `git diff --check`.
8. Do not use `git add .` or `git add -A` by default; explicitly stage only intended files.
9. Commit on the task branch and push it to `origin` as a recovery point.
10. Synchronize `main` with the latest `origin/main` again before integration.
11. Prefer `--ff-only` when merging the task branch into `main`.
12. If fast-forward is not possible, do not force it; inspect and resolve the divergence cause first.
13. Run the core regression checks again on `main` after integration.
14. Push `main` only after those checks pass.
15. Update `CURRENT_HANDOFF` and other relevant project documents to describe the final `main` state.
16. Verify the integration is present on `main` and the remote before cleaning up temporary worktrees or branches.

Branch naming recommendations:

- `codex/feat-*`
- `codex/fix-*`
- `codex/refactor-*`
- `codex/security-*`
- `codex/test-*`
- `codex/docs-*`
- `codex/investigation-*`

Investigation and experiments also use a separate branch/worktree. If they yield no source change, do not merge the experiment branch solely for that reason; integrate only the useful findings into final documentation. Keep debug/emulator logs, temporary runtimes, and generated artifacts out of commits unless intentionally required.

Never use `git reset --hard`; force push is prohibited by default. Direct pushes to `main` are limited to verified merge results and final documentation updates. Production Firebase data changes, production deployments, and IAM changes remain subject to existing approval and HOLD policies. For urgent fixes, use a `codex/fix-*` branch whenever practical.

Git operations (including fetch, branch/worktree creation, staging, commit, merge, push, and cleanup) remain subject to explicit user authorization under this repository policy. This documented workflow defines the sequence when those operations are authorized; it does not authorize destructive or force operations. The user may instead perform the Git commands themselves.

## Final response requirement

After updating the handoff, include a short confirmation:

`Cross-device handoff updated.`

If the handoff could not be updated, explicitly state why.

<!-- PROJECT_HANDOFF_POLICY_END -->

<!-- PROJECT_DOCUMENTATION_POLICY_START -->
## Automatic project documentation
Before finishing meaningful project-changing work, use the `project-docs-manager` skill and read `PROJECT_DOCS.config`.

Managed documents:
- `README.md`
- `CHANGELOG.md`
- `docs/deployment/DEPLOYMENT.md`
- development logs under the configured root
- `docs/handoff/CURRENT_HANDOFF.md`

Rules:
1. README: update only when project purpose, setup, usage, major features, architecture, configuration, supported platforms, or useful repository structure materially changes.
2. CHANGELOG: update only for meaningful release-relevant changes. Use `Unreleased` when no verified release version is known.
3. Deployment docs: update only when build/release, hosting, environment, migration, domain/routing, rollback/recovery, or production verification behavior changes.
4. Development-log automation is controlled by `DEVLOG_AUTO_UPDATE` in `PROJECT_DOCS.config`.
5. When `DEVLOG_AUTO_UPDATE=false`, do not create or update development logs unless the user explicitly requests one.
6. Cross-device handoff remains mandatory after meaningful project-changing work.
7. Preserve existing project-specific documentation; never replace it with generic content unnecessarily.
8. Never write secret values into managed documents.
<!-- PROJECT_DOCUMENTATION_POLICY_END -->

## 2026-11-13 audit handoff

Current audit results and decisions: `docs/dependency-audit-20261113.md`; historical zero-vulnerability counts are not current. No dependency changes in this branch.
## 2026-11-13 backend validation

Branch `codex/backend-rules-validation-20261113`, base `1874119`. PASS: Node 22 Functions 557/557, active Rules 171/171, configured teacher scope 9/9, Functions integration all 11 scripts. Added `scripts/validate-backend-local.sh` and `docs/backend-validation-20261113.md`. Component commands executed; whole wrapper not rerun. Setup failures (ADC guard, concurrent logging-port race) diagnosed and successful isolated/sequential runs completed. No product/Rules/dependency changes. IAM/production HOLD. READY_WITH_WARNINGS; next: local UI/print/offline validation in its own branch.
## 2026-11-13 UI print and offline validation

Branch `codex/ui-print-offline-20261113`, base `1874119`. Added 2 meaningful Browser cases: local legacy/App Next display/print capture and 60-second offline/reconnect. Display+runtime successful rerun 2/2; offline case passed in earlier targeted run. Whole 20-case suite NOT RUN; original 18-case baseline previously PASS. Findings: mixed-schema title missing from legacy table/report, open mobile sidebar overlay, App Next generic print includes controls/diagnostics. See `docs/testing/ui-print-offline-20261113.md`; demo artifacts in ignored tmp. Actual production comparison, hours offline and physical printing remain MANUAL_REQUIRED. No UI policy/production/IAM changes. READY_WITH_WARNINGS; next: review/fix documented parity and print issues separately.
## 2026-11-13 timetable concurrency contract review

Branch `codex/timetable-concurrency-review-20261113`, base `1874119`. Added `docs/timetable-cell-uniqueness-contract.md` and deterministic late legacy-writer characterization. Existing service can leave 2 occupants after preflight; this is evidence of the limitation, not a fix. Timetable tests 10/10 PASS and root npm test PASS (Asia/Seoul). Proposed trusted operation + server occupancy + fencing/backfill + all-writer cutover; no browser-only uniqueness claim. No product code, Rules, schema migration or deployment changed. Next: implement/review the server protocol and rollout as a separate authorized change; IAM/production HOLD. READY_WITH_WARNINGS.
## 2026-11-13 school write scope design and branch index

Branch `codex/school-scope-design-20261113`, base `1874119`. Added `docs/school-write-scope-followup-design.md` and 2 negative authority-boundary tests: manager cannot use teacher resolver; student assignment does not authorize a timetable cell. Node 22 Functions build PASS; policy tests 63/63 PASS, no fail/skip/cancel/todo. No endpoint, Rules, UI permission or production exports changed. Proposed narrow student-scoped attendance transaction first; manager delegation and timetable-specific authorization need separate explicit contracts. Added `docs/followup-branches-20261113.md` indexing all 5 independent local branches and remaining work. No push/merge/deploy/publication. READY_WITH_WARNINGS. Next: review branch results, select implementation follow-up; existing school timetable denial and IAM HOLD remain.

## 2026-11-13 integrated full validation

Branch `codex/full-validation-20261113` merges all 5 independent follow-up branches from base `1874119`. Found and fixed pre-existing manifest cache mismatch: source fix `0476483`. Final PASS: root npm test (669 auth modules), login-copy, release gate 33/33, manifest 18/18, typecheck + main/admin compile builds, Node 22 Functions unit 559/559, active Rules 171/171, configured teacher scope 9/9, candidate Rules 30/30, Functions integration 11 flows, full Browser 20/20 in one run (fail/cancel/skip/todo 0). Complete backend wrapper executed successfully. See `docs/full-validation-20261113.md`. Fresh audit findings unchanged: root 55, production-only 14, Functions 16, Rules tooling 49. Existing functional limitations/manual checks remain. All test services shut down. Conditional push authorized by user after tests; main merge/deploy/IAM/environment publication not performed. READY_WITH_WARNINGS.

## 2026-11-13 privacy-safe branch publication

All full validation checks passed. Initial atomic push rejected by GitHub GH007 (private author email); no refs accepted. Original local branches preserved without rewriting. Created 6 new codex/*-publish-20261113 branches with Codex noreply metadata and verified their initial trees match the corresponding original tested-content trees. Current branch is codex/full-validation-publish-20261113; mapping in docs/followup-branches-20261113.md. Only documentation changed afterward. Global/repository user identity was not overwritten. Retry push of publication branches follows this commit; exact remote result must be checked. Main/deploy/IAM/environment publication remain unchanged.

## 2026-11-13 remote push confirmed

GitHub accepted the atomic push of all 6 codex/*-publish-20261113 branches. Read-only git ls-remote verified each remote branch exactly matched its local commit, including integrated publication commit 0b8abe1. This final documentation commit records that confirmed result and is then pushed to the same integration branch. All original local branches/commits preserved; no force push/history rewrite/main merge/deployment/environment publication. Full validation remains PASS with documented existing vulnerabilities and manual limitations (READY_WITH_WARNINGS). Next: review codex/full-validation-publish-20261113 or choose a separately scoped remediation; GitHub remote now retains all work.

## 2026-11-13 Cloud parity hardening continuation

Latest user authorizes only codex/feat-app-next-parity-hardening commit/push from base cda1f1d; prior Cloud cancellation stays historical. Implementation148ea67: mobile sidebar, 3-route print, read-only mixed schedule display/export, schedule auto reconnect. Browser23/23 and required root/build/release/backend/Rules checks PASS; detailed limits/PC rechecks in docs/app-next-parity-hardening-handoff.md. Never relax period-delete-blocked, school scope or IAM HOLD. No main push/deploy/PC-file access.
