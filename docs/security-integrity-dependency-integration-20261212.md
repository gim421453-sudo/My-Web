# MY WEB H–N 및 O–X 보안·의존성 통합 결과 — 2026-12-12

## 최종 판정

- 보안 후보: `SECURITY_CANDIDATE_VALIDATED_AND_PUSHED` — 비활성 후보 코드로 별도 branch에 push 완료. 운영 endpoint/export/UI/Active Rules에 연결되지 않았다.
- 의존성: `DEPENDENCY_REMEDIATION_PARTIAL` — Critical 0건, root 및 Rules 도구에 tar High 1개와 Moderate 결과가 남았다.
- 통합 후보: `BLOCKED_BY_SECURITY_CONTRACT` — 통합 branch 전체 회귀는 통과했으나 현재 Active Rules의 직접 쓰기 경로, endpoint/auth 부재, writer 전환 및 P1.5 미완료로 main 조건 미달.
- `SECURITY_INTEGRATION_READY`: NO. `MAIN_PUSH_COMPLETE_AND_LOCAL_SYNCED`: NO. `BLOCKED_BY_VALIDATION_ENVIRONMENT`: NO.
- main 및 origin/main은 `2146dceb5f67d5a9352e0965643933d7f7bf3a1d`에 유지한다. main push/deploy/운영 활성화는 하지 않았다.

## Git 기준

| 구분 | Branch | 최종 입력 SHA | 원격 상태 |
|---|---|---|---|
| 보안 후보 O–S/W | `codex/feat-server-integrity-school-scope` | `f70e7d72b1f68cf117ce1798f00db566fab1996d` | origin branch와 일치 |
| 의존성 T–U | `codex/fix-dependency-security-critical` | `975a90ed5ad7e2bca0847f221faed1c11ac1fd77` | origin branch와 일치 |
| 통합 후보 | `codex/integrate-security-integrity-dependencies` | 보고서 작성 전 `b893952ad3fc08cd8a2ba70bbe4bba1383935bb6`; 이번 문서 commit 후 새 SHA 확인 | 이 보고서 commit 뒤 origin branch push 예정/결과는 Git refs로 확인 |
| main | `main` / `origin/main` | `2146dceb5f67d5a9352e0965643933d7f7bf3a1d` | 변경 없음 |

통합 후보는 main에서 시작해 보안·의존성 branch를 병합했으며 X-4의 최신 origin/main 자손 및 fast-forward 관계는 최종 fetch 후 다시 확인한다. main의 기존 사용자 변경이나 파일을 이 작업에서 덮어쓰지 않았다.

## 보안 후보 결과 O–S

- Health: demo Auth/Firestore Emulator에서 정상 HTTP 200 및 비밀값이 아닌 credential sentinel 차단 HTTP 503을 검증했다. 차단 응답은 credential 정보를 노출하지 않았다. 실제 credential은 쓰지 않았고 guard는 완화하지 않았다.
- 비승인 project 및 잘못된/missing emulator mode 등은 guard 단위검사 범위에서 거부됨을 확인했다. 각 조건을 Health HTTP endpoint에 주입한 별도 runtime 검사는 하지 않았다.
- Trusted Rules profiles 최종 통합 결과: transition 67/67, strict 67/67, 로컬 Rules snapshot profile 3/3, LOCAL 10/10; 총 147/147. `live` 이름은 로컬 Rules snapshot을 Emulator에 올린 profile을 뜻한다.
- O-3에서 활성 `users/{uid}.status=active` fixture를 추가했다. 현재 Active Rules는 활성 권한 actor가 workspace lifecycle 직접 수정 및 manager가 legacy invite 직접 생성하는 경로를 허용한다(`assertSucceeds`). 이는 확인된 direct-write 보안 차단 조건이다. Active Rules의 허용/거부 정책을 이 작업에서 변경하지 않았다.
- LOCAL fixture의 user 문서 없음, status 없음, 비활성/정지, 상태 위조 및 다른 UID 참조 거부 검사를 포함한다. 기존 허용 동작을 실패로 재분류하거나 fixture를 빼서 위험을 가리지 않았다.
- Transaction 후보는 active user, workspace membership/role, assignment, canonical class/subject registry, set/period, request/revision/cell 및 legacy row 조회를 mutation transaction read set에 포함한다. retry에서 권한을 재평가하고, 권한 철회가 commit 전에 관찰되면 거부하며, 이미 commit된 동작은 소급 취소하지 않는다.
- 시간표 후보: deterministic 17/17, Firestore Emulator concurrency 15/15, integrity candidate Rules 7/7. revision·멱등성·충돌·legacy arbitrary ID·교시 참조·학교 assignment 경계를 확인했다. 후보 범위에서 검증한 시나리오이며 모든 외부 호출/운영 writer의 경쟁을 보장한다고 주장하지 않는다.
- 학교 scope: configured teacher-scope Rules 9/9 및 candidate role/registry/assignment 테스트 통과. 활성 `class_subject` assignment를 가진 teacher의 범위로 제한한 후보이며 운영 scope를 확대하지 않았다.
- 기존 writer 목록은 `app.js` V111/V120/V135/V136, store sync/flush, `workspaceDataService.js` 등 확인된 경로에 한정된다. import/restore/admin runtime call graph 및 전체 legacy schema·실데이터 duplicate/orphan 진단은 완료되지 않았다. candidate adapter는 Functions 공개 export와 production UI에 연결되지 않았다.
- period/set extension handler 및 직접 호출 HTTPS 인증 계약도 없다. UID/role/workspace/class/subject 위조를 포함하는 실제 callable endpoint 공격 검증은 불가능해 NOT IMPLEMENTED다. 이미 commit된 정상 요청은 뒤이은 권한 철회로 취소되지 않는다.
- 실제 학교 데이터 intake/P1.5 승인, 모든 writer cutover/차단, legacy 데이터 진단·rollback 계획, endpoint 인증 검증, 별도 승인된 Rules/Functions 전환 전까지 운영 무결성 및 school scope 활성화는 HOLD다. `period-delete-blocked`를 유지한다.

## 의존성 결과 T–U

`npm audit`의 package vulnerability 집계(범위 간 중복 가능):

| Scope | 이전 | 수정 후 | 잔여 |
|---|---:|---:|---|
| Root | 38 (2 Critical/18 High/18 Moderate) | 17 (0/1/16) | tar High 1, Moderate 16 |
| Root production | 14 (2/7/5) | 5 (0/0/5) | Moderate 5 |
| Functions | 12 (2/1/9) | 8 (0/0/8) | Moderate 8 |
| Rules tools | 38 (2/16/20) | 19 (0/1/18) | tar High 1, Moderate 18 |

- `cross-spawn` 7.0.6 → 7.1.2로 GHSA-ghv9-86vm-4v8m 등 Critical advisory를 제거했다. `websocket-driver` 0.7.5 → 0.8.3으로 GHSA-v36f-rjg3-3v46 및 관련 advisory를 해결했다. 중첩 `@grpc/grpc-js` 1.14.7 및 호환 가능한 patch/minor 업데이트도 포함했다.
- 변경 파일: root, Functions, Rules tools의 `package.json` 및 `package-lock.json` 6개, Rules LOCAL test fixture 1개. 강제 major override와 `npm audit fix --force`는 사용하지 않았다.
- tar 7.5.24 High가 root 및 Rules tools에 남는다. 수정 버전 8.0.2는 firebase-tools 15 계열이 요구하는 tar 7.x 범위와 맞지 않아 강제하지 않았다. 별도 상위 호환 검토 및 집중 회귀가 남았다. 운영 전용 및 Functions scope에는 High가 없다.
- root/Functions/Rules tools에서 `npm ci --no-audit --no-fund` 재현 성공. Audit 명령의 종료 코드 1은 남은 advisory를 반영한다.

## 전체 통합 회귀 W

통합 branch의 최종 트리에서 다시 실행한 결과:

- root `npm test` 및 typecheck PASS; main/admin synthetic demo build PASS.
- Release 33/33, Manifest 18/18, Predeploy 18/18 PASS.
- App Next 멱등성 21/21, context 10/10, 시간표 관리 8/8, row CRUD 10/10 PASS.
- Node 22 Functions unit 559/559, integrity deterministic 17/17, candidate Firestore Emulator 15/15 PASS.
- demo Functions Emulator integration 11개 flow PASS; Health HTTP 200 확인. credential sentinel negative Health는 HTTP 503 및 응답 redaction PASS.
- Active Rules 171/171, configured teacher-scope Rules 9/9, integrity candidate Rules 7/7 PASS. Trusted matrix는 위의 147/147.
- Browser recovery E2E 35/35 PASS(격리 demo Auth/Firestore, loopback; offline 재연결 시나리오 포함).
- 세 dependency scope의 `npm ci` PASS. 민감정보 및 `git diff --check`의 최종 보고서 commit 대상 검사는 문서 commit 직전에 실행한다.

통합 검증 증거는 `F:/dev/My-Web/tmp/dependency-security-integration-20261212/`의 `root-gates`, `functions`, `integrity-emulator`, `functions-emulator`, `health-negative`, `rules`, `trusted-rules-final`, `browser`에 보존한다. 과거 trusted profile의 145/147 실패는 active user fixture가 없는 잘못된 초기 기대를 발견한 실행이다. fixture를 보완하고 현재 Rules의 허용 동작을 `assertSucceeds`로 분류한 최종 147/147 결과가 판정 근거다. 기존 root/debug 로그와 신규 emulator 로그를 삭제하지 않았다.

## 기존 기능 및 V 후속 이관

기존 App Next 공지·일정·시간표 안정화와 parity 변경은 통합 branch에 포함됐으며 이번 보안/의존성 변경으로 되돌리지 않았다. 상세 이관 대상은 `docs/next-01-03-server-integrity-school-scope.md`의 V 표를 따른다. 다음 범위는 workspace/profile 권한 계약을 먼저 닫은 뒤 계정 설정 또는 workspace management 중 하나를 선택한다. 학교 사용자·학급·교과·학생/등록, 출결, 성적·학습자료·과제, 급식·동아리, 전체 검색/내보내기는 P1.5·데이터 계약·각 영역의 Rules/Functions/UI gate 전에 착수하지 않는다.

## 운영 경계 및 남은 수동 검사

- Active Rules, 운영 Functions export, Firebase 배포 설정, 운영 IAM 및 실제 데이터는 수정하지 않았다. 운영 Firebase 접근, credential 사용, migration/intake/deploy도 없었다.
- 학교 scope HOLD, IAM HOLD, P1.5 gate 및 `period-delete-blocked` 유지.
- `MANUAL_REQUIRED`: 실제 기기, 스크린리더, 다른 브라우저, 물리 프린터. 수동 검사는 운영 권한·endpoint blocker를 대체하지 않는다.
- 다음 필수 보안 단계: (1) 현재 direct-write 허용 경로를 폐쇄할 승인된 server contract와 client cutover/rollback 정의, (2) HTTPS callable auth 및 forged caller tests, (3) import/restore/admin 포함 전체 writer inventory, (4) 승인된 P1.5 data intake와 비파괴 legacy diagnostic, (5) extension handler와 권한/경쟁 검증, (6) 잔여 tar High 대응, (7) 이후 새 origin/main에서 전체 gate와 X-4 재평가.

## 작업 재개 환경 메모

이 통합 worktree는 이번 재개 때 Git 상태 명령이 sandbox 읽기 경계에서 실패해 승인된 읽기 전용 권한으로 확인했다. `git worktree repair`를 실행해 Git 메타데이터 연결을 확인했으며, 기존 linked worktree의 `.git` 포인터 메타데이터도 정정되었다. `git worktree list`에서 모두 등록되어 있고 소스 파일 삭제/이동/변경은 없었다. 기존 worktree와 진단 로그를 보존한다.
