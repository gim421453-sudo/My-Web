# 연동 메모

## My Web

- 상대 프로젝트: `program-hub`
- 목적: `program-hub`의 Service Access API로 이용권 확인 예정
- 방향: `My Web` → `program-hub`
- 상태: 계획, 미착수
- 요청/응답 형태: `program-hub` 쪽 `docs/integration.md` 참고
- 구현 여부: 지금은 구현하지 않음

## MY WEB · Record · Chat 백업 연동 후보

- 상대 프로젝트: `Record`, `Chat`
- 목적: MY WEB 백업 대상에 연결 서비스를 선택하고 서비스별 manifest/검증 상태를 묶는 향후 계약 검토
- 방향: MY WEB이 승인된 서비스별 API 계약을 호출하는 구조를 검토할 예정
- 상태: 계획; 17-01~03의 registry/manifest/capability/partial recovery preview는 synthetic/mock 전용이며 실제 연동 미착수
- 요청/응답 형태: 미확정. 상대 저장소 및 서비스 계약을 읽거나 변경하지 않았으며, API/schema·인증·권한·복구 범위 검토 후 별도 합의 필요
- 구현 여부: 외부 endpoint, 인증, token 발급, 실제 데이터 송수신 및 복구는 구현하지 않음. MY WEB만 검토용 dry-run 대상이며 실제 apply 경로는 없음.
