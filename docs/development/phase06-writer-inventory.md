# Phase 06 — 정적 writer inventory 후보

갱신일: 2026-12-18
기준: `codex/feat-synthetic-backup-manifest` candidate tree. 이 문서는 정적 코드 검색으로 관측한 writer 경계 기록이며 runtime 전수 추적이나 운영 전환 판정이 아니다.

## 관측된 writer 경계

| 영역 | 정적 진입점 | 쓰기 범위·특징 | 상태 |
|---|---|---|---|
| Legacy 공통 저장/동기화 | `services/workspaceDataService.js`의 `flush`/`commitBatch` | pending rows를 `workspaces/{workspaceId}/{collection}`에 batch set/delete, settings snapshot 저장. `COLLECTION_KEYS`, `canWriteWorkspaceRow`, privileged delete 검사 적용. 자동 flush·재시도·offline queue는 호출 시점과 다른 작업을 묶을 수 있음. | Active client direct writer; runtime 작업 상관관계 미측정 |
| Legacy 인증/초기 bootstrap | `services/authService.js` | user profile/base invited user, membership bootstrap, `user_devices`, welcome notifications를 client SDK로 씀. Auth와 Firestore 단계가 분리된 경로도 포함. | 직접 쓰기; endpoint 전환/전체 재시도 행렬 미완료 |
| Legacy timetable | `app.js`의 V135/V136 계열 | `timetableSets`, `timetable`, `periodTimes` 생성·수정·삭제·copy/batch. V135의 임의 ID `tt-<set>-<day>-<period>-<timestamp>` 경로와 V136 row/set writer가 공존. period 참조 검사와 row set은 모든 경로에서 동일한 transaction 보장이 아니다. | `period-delete-blocked` 유지; 전수 fence 없음 |
| Legacy academic records | `app.js` V137/V139/V151/V154/V155 등 | lesson record/suppression, roster/portfolio, grade, approval, audit 등 workspace collection에 개별 set/delete 또는 batch. 일부는 audit와 원문 변경을 같은 batch에 둔다. | 정적 경로 일부 확인; 모든 화면/권한 조합 runtime 미추적 |
| Legacy workspace/notice/admin | `app.js` 및 `services/*` | bootstrap/legacy membership writer, bulk notice delete, generic collection CRUD 및 operation-mode/profile 관리 writer가 존재. `saveStore`/generic collection entrypoints는 호출부만으로 전체 동작을 닫기 어려움. | O–X에서 direct-write blocker 일부 재현; complete map 필요 |
| App Next notice/schedule | `src/app-next/appNextWorkspaceNoticeCrudService.ts`, `appNextScheduleCrudService.ts` | client Firestore transaction/set, update/delete, server-confirm. 새 생성은 operationId 기반; 기존 Rules 및 client policy 적용. | browser/service candidate client writer, HTTPS adapter 아님 |
| App Next timetable | `appNextTimetableRowCrudService.ts`, `appNextTimetableManagementService.ts` | client Firestore transaction으로 row CRUD, set lifecycle, period edits. 서버에서 `getDoc(s)FromServer` 재확인. period hard delete는 차단됨. | Candidate client writers, strict Rules 전환 전 server-authoritative writer가 아님 |
| Trusted Functions | `functions/src/**` 및 `functions/src/index.ts` | Authenticated operation/service 후보들은 repository transaction writer를 구현하지만 production entrypoint는 `trustedBackendHealth`만 export. timetable/school integrity 후보는 emulator test adapter에서 호출됨. | 핵심 함수는 미공개 candidate; production Functions export로 연결되지 않음 |
| Synthetic backup/restore | `scripts/backup-restore-emulator-adapter.mjs`, `scripts/backup-restore-engine.mjs` | demo/loopback Emulator 전용 adapter의 transaction write. app import/restore/운영 Storage writer와 연결되지 않음. | synthetic only; apply/storage 전환 없음 |

## 재현 가능한 차단 증거

- Active `firestore.rules`에서 모든 client writer를 전면 차단했다는 증거는 없다. 기존 integration handoff는 workspace lifecycle 및 legacy invite direct-write 허용과 O-3 direct-write finding을 기록한다.
- Phase 09 candidate Rules transition/strict는 Demo Emulator에서 67/67씩 통과하고 legacy/local snapshot 동작은 각각 3/3 및 10/10으로 분류했다. 이는 현재 Active Rules 변경이 아니다.
- timetable integrity candidate Rules는 manager/owner의 직접 row/set/period/registry 조작을 차단하는 7/7을 통과했다. App Next와 legacy writer가 해당 candidate server endpoint로 바뀌었다는 증거는 아니다.
- Functions entrypoint 검사에서 현재 export는 `trustedBackendHealth`뿐이다. 따라서 internal operations unit/integration pass는 공개 business endpoint 검증이 아니다.

## 아직 필요한 조사 및 cutover 근거

1. 사용자 흐름 단위 runtime trace: timetable create/edit/copy, period/set change, App Next CRUD, legacy offline flush/retry, notices bulk delete, import/restore, admin role update.
2. 각 호출의 actor/workspace/collection/document ID, client/server boundary, retry/idempotency, rule profile, server confirmation, rollback 상태를 synthetic fixture로 수집.
3. Import/CSV/관리 화면/장기 오프라인 queue/다중 탭과 외부 운영 도구의 writer 호출을 별도 분류. 정적 검색 결과만으로 부재 판정하지 않음.
4. business HTTPS adapter, strict Rules, client cutover 및 rollback rehearsal이 검증되기 전 legacy direct writer 삭제/fence나 Active Rules 변경을 하지 않음.

검증은 read-only source search 및 이미 실행한 Demo Emulator suites에 한정한다. 이 문서 작성 중 추가 writer를 실행하지 않았다. 다음은 isolated runtime writer trace harness이며 production 데이터는 사용하지 않는다.
