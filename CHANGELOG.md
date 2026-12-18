# Changelog

All notable release-relevant changes to this project should be documented here.

## 2026-11-14 PC parity 안정화

- 모바일 메뉴 닫힘과 작은 화면 넘침을 수정하고 긴 공지 및 빈 목록 인쇄를 보완했습니다.
- 공지·시간표의 재연결 재조회와 공지 workspace 및 일정·시간표 계정 전환 시 기존 목록 격리를 강화했습니다.
- demo Emulator 회귀 검증과 의존성 감사 결과를 인계 문서에 기록했습니다. 실물 인쇄와 실기기 검증은 남아 있습니다.

## Unreleased
- Documented Phase 06 static writer boundaries across legacy flush/auth/timetable/records, App Next, Functions candidates, and emulator-only restore; runtime inventory and cutover remain incomplete.
- Added browser-local App Next theme and font-size preferences with allowlisted storage and safe fallback. No account or workspace data is written.
- Connected server integrity candidate tests to the Functions unit and Emulator test scripts; isolated candidate verification passed 576 unit tests and 15 Emulator scenarios.
- Audited Master Registry Phases 01–15 against current implementation and evidence. Updated stale `NOT_STARTED` labels to `PARTIAL`, `CANDIDATE`, `BLOCKED`, or `NOT_VERIFIED`; detailed remaining features and blockers are in the development backlog.
- No production Firebase, Active Rules, Functions deployment, migration, main branch, or dependency manifest changes.
- Security: synthetic Restore transaction이 workspace-scoped request ID를 payload fingerprint에 결합하고 완료 결과의 data hash를 재검증합니다. 반복 요청은 멱등 처리하고 동일 ID의 다른 입력·누락/변조 결과·기존 문서 덮어쓰기는 차단합니다.
- Added: Phase 17-03 서비스 capability matrix와 서비스별 부분 복구 검토 preview를 추가했습니다. 현재 schema의 검증된 MY WEB synthetic 결과만 검토 가능으로 표시하며 Record/Chat, 잘못된 manifest 및 미지원 schema는 차단합니다. 실제 연결·복구 적용·덮어쓰기는 없습니다.
- Added: Phase 17-02에서 MY WEB 필수 기반의 네 가지 합성 백업 대상 preset을 제공하고, 서비스 결과·집계 상태·manifest 교차 참조를 검증 및 정규화합니다. 운영 연결, 타 프로젝트 접근, 복구 적용은 없습니다.
- Added: MY WEB/Record/Chat의 synthetic Service Registry, 선택 서비스 전용 Mock provider, 부분 성공/실패 구분 및 통합 manifest 후보를 추가했습니다. 타 프로젝트 접근과 실제 연결은 없습니다.
- Added: 가상 시계 백업 스케줄·중복 실행 차단과 보호 항목을 유지하는 retention cleanup dry-run을 추가했습니다. 실제 예약과 파일 삭제는 수행하지 않습니다.
- Added: synthetic memory-only Local/Mock backup storage adapter와 idempotent write, checksum, partial multi-store status를 추가했습니다. 외부 provider 기능은 미확정으로 남기고 네트워크/실파일 접근은 하지 않습니다.
- Added: synthetic 진단 요청 DTO와 Mock 가설/테스트 계획, 로컬 승인 workflow를 추가했습니다. 외부 AI 호출 및 승인 없는 수정 적용은 하지 않습니다.
- Added: synthetic 오류센터의 scope-safe 반복 오류 그룹, fixture 상태 전환, 안전한 Markdown/JSON/인쇄 장애보고서 후보를 추가했습니다. 실제 오류 수집·운영 티켓·외부 전송은 하지 않습니다.
- Added: 관리자 보호 미리보기 안에 synthetic operations 상태, disconnected/unknown 표기, 운영 모드 후보 설명 및 기능 상태 Registry preview를 추가했습니다. 실제 상태 조회나 운영 모드 변경은 하지 않습니다.
- Added: 관리자 보호 미리보기 안에 합성 백업 Dashboard, 검색/정렬/페이지, 상세·복구 계획, 처리 이력, safe JSON/CSV/인쇄 보고서를 추가했습니다. 운영 데이터 접근 및 복구 실행은 포함하지 않습니다.
- Security: 호출자 주입 저장소를 제거하고 내부 demo Emulator adapter가 project/loopback을 검사한 뒤 transaction을 수행하도록 바꿨습니다.
- Added: 후보 데이터 Registry, synthetic manifest/integrity verifier, restore dry-run, demo Firestore Emulator 전용 synthetic restore engine을 추가했습니다. 운영 데이터 접근/restore와 apply/overwrite는 차단합니다.
- Security: H–N/O–X 보안 후보와 의존성 remediation을 별도 branch에서 검증하고 통합 후보에 결합했습니다. 통합 회귀 결과와 main 차단 조건은 `docs/security-integrity-dependency-integration-20261212.md`에 기록했습니다.
- Security: Critical audit 결과는 0으로 줄었으나 tar High 1개와 Moderate 결과가 남아 dependency remediation은 PARTIAL입니다. 활성 Rules의 workspace lifecycle 및 legacy invite 직접 쓰기, endpoint/writer cutover와 P1.5 미완료로 main 통합은 차단합니다.
- Test: 통합 후보에서 Functions 559/559, candidate 17/17·15/15, Trusted Rules 147/147, Active Rules 171/171, Browser 35/35 및 release/manifest/predeploy/App Next 전체 gate를 통과했습니다. 운영 설정과 Active Rules는 변경하지 않았습니다.
- Security: 세 dependency scope에서 cross-spawn 7.1.2와 websocket-driver 0.8.3을 고정하고 중첩 gRPC High 결과를 제거했습니다. 현재 Audit Critical은 0이며, firebase-tools의 tar 7.x 호환범위에 남은 High와 Moderate 결과는 docs/dependency-security-remediation.md에 기록했습니다. 전체 remediation은 PARTIAL입니다.
- Test: Candidate Rules LOCAL fixture에 active user 상태를 보완해 현재 workspace lifecycle 및 legacy invite direct-write 허용 위험을 재현했습니다. Active Rules는 수정하지 않았습니다.

- O–S 보안 후보와 W 전체 회귀를 마쳤습니다. Release 33/33, Manifest/Predeploy 18/18, Functions 559/559 + candidate Emulator 15/15, Active Rules 171/171, Candidate Rules 7/7, configured scope Rules 9/9, Browser 35/35 등 상세 결과는 핸드오프에 기록했습니다. 운영 endpoint/export/UI 연결과 Active Rules 변경은 없습니다.
- demo Health 정상 200·credential sentinel 차단 503, Trusted Rules 67/67·67/67·3/3·10/10을 검증했습니다. 실운영 credential/Firebase 사용 없이 기존 로그를 보존했습니다.
- cross-spawn/websocket-driver Critical remediation은 별도 dependency branch에서 후속 진행하며 아직 해결로 표시하지 않습니다. `period-delete-blocked`, P1.5, 학교 scope HOLD, IAM HOLD를 유지합니다.
- O–S 서버 무결성 후보를 확장했습니다. Functions unit 559/559, candidate deterministic 17/17, candidate Firestore Emulator 15/15, Trusted Rules 4 profiles 및 candidate Rules 7/7, Active Rules 171/171을 검증했습니다. 실제 endpoint/export/UI 연결과 운영 Rules 전환은 없습니다.
- Health Node 22 Emulator 정상 200·credential guard 차단 503을 검증하고 Functions/Rules runner가 기존 로그를 보존하도록 실행별 고유 경로를 사용합니다. dependency manifest/lockfile 변경은 없습니다.
- 시간표 legacy writer inventory, candidate-only command adapter와 fail-closed 전환/rollback 계약을 문서화했습니다. 남은 App Next writer cutover 및 P1.5 승인 전까지 운영 무결성/학교 scope 활성화는 차단 상태입니다.
- Health Emulator 환경 runner와 Trusted Rules profile fixture를 보정했습니다. Functions 11개 통합, Trusted Backend Profiles 67/67·67/67·3/3·5/5를 통과했습니다.
- 시간표 candidate의 재시도, update/delete 및 period 경합과 학교 scope 역할·registry 경계를 보강했습니다. Functions 후보 unit 12/12, Emulator race 7/7을 확인했습니다. 운영 Rules/Functions와 dependency 버전은 바꾸지 않았습니다.
- cross-spawn 및 websocket-driver Critical advisory의 실제 의존성 chain과 P1 수정 계획을 문서화했습니다. 취약점은 아직 해결되지 않았습니다.
- App Next 시간표의 원자적 row/period 무결성, 정확한 학교 교사 배정 scope, client direct-write 차단을 격리 candidate로 설계·검증했습니다. Active Rules/Functions export와 legacy writer는 그대로 두어 운영 전환은 계속 차단 상태입니다.
- 최신 lockfile audit을 재기록하고 critical dependency advisory 대응 계획을 추가했습니다. 이번 Batch에서 의존성 버전은 변경하지 않았습니다.

- App Next 공지·일정·시간표의 context 전환 뒤 오래된 비동기 응답이 새 화면 상태를 바꾸지 않도록 격리하고, 운영 일정의 혼합 legacy 필드 표시·검색·필터·보고서 호환성을 보완했습니다.


- 공지·일정 생성의 확인 실패 뒤 재시도에서 보존된 같은 요청 ID와 원자적 생성으로 중복과 덮어쓰기를 막습니다. 원문은 브라우저에 저장하지 않습니다.
- 시간표 관리에서 잘못된 날짜 형식이 예외로 화면을 중단하지 않도록 처리합니다.

### 기능

- App Next 공지·일정·시간표에 현재 승인된 조회 목록만 출력하는 전용 인쇄 레이아웃을 추가했습니다. 일반 화면의 편집기와 개발 진단은 인쇄에서 제외합니다.
- App Next 일정은 네트워크 재연결 시 현재 workspace/session 기준으로 서버 목록을 자동 재조회합니다.

- App Next 시간표에 기존 set·활성 교시 기반 수업 단일 row CRUD를 추가했습니다. 역할·학교 scope Guard, 기존 문서 필드 보존, transaction 중복 방지와 문서·목록 서버 확인을 적용했습니다. set/period/program과 운영 legacy 코드는 변경하지 않았습니다.
- App Next 시간표 관리자는 set 생성·메타데이터 수정·보관·보관 해제·재활성화와 set 전용 교시 추가·시간 수정을 지원합니다. 교시 삭제는 legacy 저장 경로의 경쟁 상태를 Rules가 차단하지 못해 안전성 검토 후 fail-closed 처리했습니다. 배정 수업과 기존 period를 보존하며 Firestore Rules, Functions, 패키지 설정, 운영 legacy 코드는 변경하지 않았습니다.
- App Next 일정 화면에 기존 workspace 일정 schema 기반 등록·수정·삭제를 추가했습니다. 활성 역할 Guard, 입력 검증, 중복 제출 방지 및 문서·목록 서버 확인을 적용했습니다.
- 일정 생성·수정은 기존 Rules의 관리자·교사·일반 역할, 삭제는 전역 system owner와 workspace 관리자 역할에 한정합니다. 기존 canonical 일정의 작성자·추가 필드는 보존하고 mixed schema 조회를 유지합니다.

### 보안

- membership 역할 변경 시 기존·요청 역할의 관리자 권한을 단일 경로에서 검증해 Firestore Rules 평가식 사용량을 줄였습니다. 전체 보조 Rules Emulator suite 171/171 통과.
- Firebase Admin과 Firestore Rules 테스트 도구 의존성을 호환 범위에서 갱신해 npm 감사 경고를 줄였습니다. 일부 전이 의존성 advisory는 별도 조사 브랜치에서 후속 검토 중입니다.

### 보안 및 인증

- 채팅·지원 스레드와 메시지의 참여자 접근을 같은 workspace의 활성 membership으로 제한하고, 일반 참여자의 참여자 목록 변경 및 비활성 플래그 불일치 membership 접근을 Rules에서 차단했습니다.
- 민감 행 UI 필터가 레거시 프로필 역할 대신 canonical 역할을 사용하도록 수정하고, assignment 범위가 검증되지 않은 교사의 민감 학사 데이터 직접 쓰기와 UI 편집을 fail-closed로 제한했습니다.
- 활성 Firestore Rules에서 `viewer`·`print_account`의 직접 workspace 쓰기와 경로와 다른 workspace 식별자를 가진 쓰기 payload를 차단했습니다.
- 두 Rules 계열에서 읽기 전용 역할의 일반 workspace 읽기는 허용하면서, 소유자 예외를 통한 직접 쓰기·삭제는 차단하고 전체 7개 역할의 동적 권한 matrix를 추가했습니다. 활성 Rules의 민감 행 제한과 teacher 직접 쓰기 거부는 유지합니다.
- Rules의 역할 해석에서 중복 document lookup을 줄이고, canonical `systemOwners` 문서의 비활성 flag를 권한 판정에 반영했습니다.
- 활성 Rules에서 inactive canonical user profile이 남은 workspace membership을 통한 접근을 얻지 못하게 하고, `settings` 직접 쓰기를 관리자 역할로 제한했습니다.
- canonical `systemOwners/{uid}` 문서가 없는 사용자의 `users.globalRole` 승격을 거부하고, 접근이 거부된 선택적 레거시 membership 진단이 canonical 인증 세션을 중단시키지 않도록 보정했습니다.

### 버그 수정

- 공지·일정 CRUD와 시간표 관리/수업 변경 중 계정·워크스페이스·역할이 바뀌거나 화면이 닫히면 이전 응답이 새 화면의 목록 확인·완료 메시지·선택·busy 상태를 갱신하지 않도록 요청 세대와 컨텍스트를 확인합니다.
- 운영 일정 표·보고서는 구형 제목·날짜/시간·설명 표현을 표시·검색·날짜 필터링할 때만 정규화하고 원본 문서는 바꾸지 않습니다. 지원하지 않는 mixed schema의 수정은 막습니다. legacy app.js 캐시 버전은 167입니다.

- 닫힌 모바일 사이드바의 화면 가림·키보드 접근을 차단하고 Escape 닫기와 메뉴 버튼 포커스 복귀를 추가했습니다.
- legacy 일정 표·보고서 내보내기의 name/startAt/description 별칭을 원본 저장 변경 없이 표시하도록 보완했습니다. app.js 캐시는 165로 갱신했습니다.

- 기본 앱과 App Next의 release manifest 캐시 버전을 일치시켜 서로 다른 정책 파일이 캐시에 남을 가능성을 줄였습니다. 회귀 검사는 두 진입점이 동일한 manifest 경로와 버전을 사용하는지 확인합니다.
- 사용자 실시간 갱신 callback에서 선언되지 않은 이전 역할 참조를 보정해 로그인 직후 발생하던 `ReferenceError`를 막았습니다.
- 인증 상태와 권한 판정을 공용 정책으로 통합하고, 역할 처리와 Firestore 보안 규칙을 강화했습니다.
- 에뮬레이터 전용 신뢰 백엔드 기반, 서버에서 검증하는 행위자 인증 미들웨어, 엄격한 권한 판정기를 추가했습니다.
- 개발용 진단 경로가 운영 Functions 내보내기에 포함되지 않도록 정리했습니다.
