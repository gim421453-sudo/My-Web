# 의존성 보안 정리 결과

## 판정과 범위

판정은 DEPENDENCY_REMEDIATION_PARTIAL이다. 작업 브랜치는 codex/fix-dependency-security-critical이며 기준 HEAD는 2146dceb5f67d5a9352e0965643933d7f7bf3a1d이다. Critical 의존성 결과를 없애고 호환 가능한 High 패치를 적용했다. firebase-tools 계열이 요구하는 tar 7.x 범위의 High 결과는 호환성 검토 없이 major override 하지 않고 남겼다.

운영 Firebase, Active Rules, Functions export, IAM, 배포 설정, 실제 데이터는 변경하지 않았다. 검증은 Node 22.23.5, demo project, loopback Emulator로 실행했다.

## Audit 비교

수치는 npm audit JSON의 package vulnerability metadata 기준이며, 서로 다른 package scope 간 중복 집계를 제거하지 않았다.

| 범위 | 변경 전 | 변경 후 | 남은 항목 |
| --- | --- | --- | --- |
| Root 전체 | 38 (Critical 2, High 18, Moderate 18) | 17 (0, 1, 16) | High tar 1개, Moderate 16개 |
| Root 운영 전용 | 14 (2, 7, 5) | 5 (0, 0, 5) | Moderate 5개 |
| Functions | 12 (2, 1, 9) | 8 (0, 0, 8) | Moderate 8개 |
| Rules 검사 도구 | 38 (2, 16, 20) | 19 (0, 1, 18) | High tar 1개, Moderate 18개 |

변경 전 Critical advisory는 cross-spawn의 GHSA-ghv9-86vm-4v8m과 websocket-driver의 GHSA-v36f-rjg3-3v46이다. 각각 다른 workspace scopes에서도 같은 advisory가 집계되므로 scope별 숫자를 별도 package 수로 해석하지 않는다. 전체 package vulnerability 수는 38에서 17로, Critical은 모든 scope에서 0으로 줄었다. Root 운영 전용은 14에서 5로 감소했다.

현재 root 및 Rules 도구 audit에는 tar의 High package finding 한 건이 남는다. 설치된 tar는 7.5.24이며 관련 advisory는 22개(High 21, Moderate 1)다. GitHub Advisory는 일부 High 항목을 8.0.2에서 수정했다고 명시한다. firebase-tools 15.x dependency 계약은 tar 7.x를 요구하므로 tar 8.x 강제 override는 이번 범위에서 적용하지 않았다. 다음 조치는 firebase-tools 상위 호환 release의 tar major 범위 변경을 확인하고 별도 집중 회귀검증을 하는 것이다. Functions와 운영 전용 audit에는 High가 없다.

고유 Critical advisory 수정 근거:
- cross-spawn 7.0.6에서 7.1.2로 고정. GHSA-ghv9-86vm-4v8m 외 GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f도 해결 범위에 들어간다.
- websocket-driver 0.7.5에서 0.8.3으로 고정. GHSA-v36f-rjg3-3v46 및 신규 GHSA-mxfr-rg9v-vp3c의 patched 범위에 맞춘다.

## 변경 파일

- package.json, package-lock.json
- functions/package.json, functions/package-lock.json
- tools/firestore-rules-tests/package.json, tools/firestore-rules-tests/package-lock.json
- tools/firestore-rules-tests/tests/trusted-backend-candidate.rules.test.mjs

세 dependency scope에 cross-spawn 7.1.2와 websocket-driver 0.8.3 override를 추가했다. Firebase Firestore의 오래된 중첩 gRPC 연결은 @grpc/grpc-js 1.14.7 override로 올려 운영 High finding을 제거했다. Root와 Rules 도구에는 해당 중첩 @firebase/firestore dependency 계약용 override도 추가했다. firebase-tools 및 Functions의 호환 가능한 patch/minor 업데이트만 적용했다. npm audit fix --force, 전체 major update, 의존성 제거는 사용하지 않았다.

Candidate Rules LOCAL fixture에는 users/{uid}.status=active 전제조건이 누락되어 있었다. O-3 지정대로 활성 user fixture를 넣자 현재 Active Rules는 workspace lifecycle 수정과 manager legacy invite 직접 생성을 허용한다. 두 assertSucceeds 분류를 유지해 기존 위험을 숨기지 않으며, Active Rules 정책은 수정하지 않았다.

## 검증 결과

- 세 dependency scope에서 npm ci --no-audit --no-fund: PASS. 설치 로그는 dependency worktree의 tmp/dependency-security-audit-1e551d4a91404e3b94a90ca8d5b437eb/ci-patched-*.log에 보존했다.
- Root npm test, typecheck, demo main/admin build: PASS.
- Release gate 33/33, manifest 18/18, predeploy 18/18: PASS.
- App Next focused suites: idempotency 21/21, context 10/10, timetable management 8/8, row CRUD 10/10 PASS.
- Functions Node 22 단위 559/559, demo Emulator 통합 11/11 PASS.
- Active Rules 171/171, configured teacher-scope Rules 9/9 PASS.
- 기존 transition/strict/live/local Candidate Rules matrix 142/142 PASS. 최신 candidate integrity Rules와 Functions/Health 전용 검사는 보안 candidate 브랜치의 별도 기록을 따른다.
- Browser E2E 35/35 PASS. demo Auth/Firestore Emulator만 사용했다.
- npm audit 명령은 남은 advisory 때문에 종료 코드 1이지만 JSON 생성 및 검사는 완료됐다. 최신 결과 JSON은 F:/dev/My-Web/tmp/dependency-security-audit-final-20261212/에 보존했다.
- Rules 및 Browser 검사 출력은 F:/dev/My-Web/tmp/dependency-validation-final-20261212-rules/, F:/dev/My-Web/tmp/dependency-validation-final-20261212-candidate-rerun/, F:/dev/My-Web/tmp/dependency-validation-final-20261212-browser/에 보존했다.
- emulator의 Java 25 향후 지원 경고는 비차단 경고다. 현재 Node 22.23.5와 설치된 Java 21 조합에서 검사는 통과했다.

## 남은 항목

tar High와 Moderate advisory는 남아 있어 전체 취약점 0 또는 DEPENDENCY_REMEDIATION_COMPLETE로 판정하지 않는다. 학교 scope 및 transaction 권한 후보의 운영 활성화, candidate adapter 연결, P1.5 data-intake 승인, IAM, period-delete-blocked 해제는 이 의존성 브랜치의 범위가 아니며 별도 HOLD를 유지한다.

최종 통합 브랜치에서는 security candidate와 dependency branch를 함께 적용한 뒤 통합 회귀를 다시 실행해야 한다. 이 문서는 dependency branch 단독 검증을 기록하며 통합 또는 운영 준비 완료를 뜻하지 않는다.

## 공식 advisory 참고

- [cross-spawn GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)
- [websocket-driver GHSA-mxfr-rg9v-vp3c](https://github.com/advisories/GHSA-mxfr-rg9v-vp3c)
- [node-tar GHSA-7c32-79xj-j3jp: patched in 8.0.2](https://github.com/advisories/GHSA-7c32-79xj-j3jp)