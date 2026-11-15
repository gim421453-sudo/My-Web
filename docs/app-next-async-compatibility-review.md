# App Next 비동기 검증 및 의존성 후속 계획

## 재현된 통합 차단 결함

제어된 가짜 Firestore에서 실제 서비스 코드를 호출했다. 일정과 공지는 서버 쓰기 성공 후 확인 읽기가 실패하면 호출자에게 오류를 반환한다. 같은 내용을 다시 생성하면 새 문서 ID가 발급되어 두 문서가 생성된다. 일정은 쓰기 자체의 거부 시 문서가 생성되지 않는 경우도 별도로 확인했다. 진단 스크립트는 `tmp/pc-parity-validation-1d27abe9/async-schedule-diagnostic.cjs`, `async-notice-diagnostic.cjs`에 보존했다. 실제 네트워크나 운영 데이터는 사용하지 않았다.

안전한 후속 설계는 생성 요청의 안정적인 ID 및 원래 요청 상태를 계정·workspace에 묶고 서버 재조회와 불확실 상태를 분리해야 한다. 지연된 원래 쓰기와 재시도가 경합할 때 기존 문서를 덮어쓰지 않는 보장, 재시작·다중 탭·권한 변경 및 확정된 실패의 복구까지 검증해야 한다. 기존 Firestore Rules의 create/update 계약을 유지하며 결정적 테스트와 demo Emulator 테스트가 통과하기 전에는 main 통합을 보류한다. 이 진단은 저장 중 연결 단절, 늦은 요청, 토큰 만료 등 나머지 시나리오의 통과를 의미하지 않는다.

## 수동 QA 체크리스트

- [ ] 실제 Android/iOS 기기에서 메뉴·스크롤·터치·폼과 화면 회전 확인
- [ ] 스크린리더와 키보드로 포커스 순서, 메뉴·모달·Escape 확인
- [ ] Chrome 외 브라우저에서 긴 공지 및 일정·시간표 인쇄 미리보기 확인
- [ ] 실물 프린터로 A4 가로·세로 여백·잘림·페이지 나눔 확인

## 감사 해석

아래 내용은 이전 PC 작업에서 보존한 npm audit JSON을 재분석한 결과이며 새 네트워크 감사가 아니다. 동일 패키지는 환경 사이 중복 집계된다. P1은 높은 심각도의 운영 의존성 후보, P2는 그 외이며 실제 도달 가능성은 미확인이다. P0으로 확정된 항목은 없다. npm의 수정 제안은 호환성이 검증된 권장안이 아니다. 별도 작업에서 advisory와 현재 지원 버전을 다시 확인하고 기능·Rules·Emulator 회귀를 거쳐 단계적으로 갱신한다. 자동 강제 업데이트는 금지한다.

### 루트

| 패키지 | 우선순위 / 심각도 | 직접 여부 | 잠긴 버전 | 취약 범위 | advisory 또는 의존 경로 | npm 수정 제안 |
| --- | --- | --- | --- | --- | --- | --- |
| @firebase/firestore | P1 / high | 간접 | 4.17.2 | 1.3.1-0 - 1.3.1-canary.df1b588 &#124;&#124; 1.3.2-0 - 1.3.3-canary.bc4a844 &#124;&#124; 1.13.1-0 - 1.13.1-canary.ce3addba &#124;&#124; 1.14.0-0 - 1.15.1 &#124;&#124; 3.7.3-20221108184443 - 3.7.3-canary.fde5adf63 &#124;&#124; >=3.8.0-20221206221533 | @grpc/grpc-js | firebase@9.14.0 (주 버전 변경) |
| @firebase/firestore-compat | P1 / high | 간접 | 0.4.14 | <=0.0.900-exp.520ca39d0 &#124;&#124; 0.2.3-20221108184443 - 0.2.3-canary.fde5adf63 &#124;&#124; >=0.3.0-20221206221533 | @firebase/firestore | firebase@9.14.0 (주 버전 변경) |
| @firebase/rules-unit-testing | P2 / high | 직접 | 5.0.2 | 1.1.0-2020103231751 - 1.1.0-canary.f69db37ca &#124;&#124; 1.1.4-2020112174150 &#124;&#124; 1.2.4-202121002818 - 1.2.4-202121018311 &#124;&#124; 2.0.2-202202622812 - 2.0.2-canary.7f959622d &#124;&#124; 2.0.5-20221025194556 - 2.0.5-canary.fde5adf63 &#124;&#124; 2.0.6-20230131204242 - 2.0.6-canary.d071bd1ac &#124;&#124; 2.0.7-20230203174750 - 2.0.7-canary.fe7da7ec3 &#124;&#124; >=3.0.0-20230706020734 | firebase | @firebase/rules-unit-testing@2.0.7 (주 버전 변경) |
| @google-cloud/pubsub | P2 / moderate | 간접 | 5.3.1 | 5.1.0 - 6.0.0 | @opentelemetry/core | firebase-tools@13.11.2 (주 버전 변경) |
| @grpc/grpc-js | P1 / high | 간접 | 1.14.5, 1.14.6, 1.9.16 | <=1.13.5 | https://github.com/advisories/GHSA-m9gg-hp2v-232j (<1.13.6); https://github.com/advisories/GHSA-f596-whhp-79r4 (<1.13.6) | firebase@9.14.0 (주 버전 변경) |
| @hono/node-server | P2 / moderate | 간접 | 2.1.1 | 1.19.10 - 2.1.5 | https://github.com/advisories/GHSA-rmxm-3fg6-px4f (>=1.19.10 <2.1.3); https://github.com/advisories/GHSA-qv5m-9pm6-hqp3 (>=2.0.0 <2.1.6); https://github.com/advisories/GHSA-jpvv-r467-5p4w (>=2.0.0 <2.1.6) | 범위 내 제안; 버전 확인 필요 |
| @opentelemetry/core | P2 / moderate | 간접 | 1.30.1 | <2.8.0 | https://github.com/advisories/GHSA-8988-4f7v-96qf (<2.8.0) | firebase-tools@13.11.2 (주 버전 변경) |
| archiver | P2 / moderate | 간접 | 7.0.1 | 7.0.0 - 7.0.1 | archiver-utils; zip-stream | firebase-tools@13.11.2 (주 버전 변경) |
| archiver-utils | P2 / moderate | 간접 | 5.0.2 | >=5.0.1 | glob | firebase-tools@13.11.2 (주 버전 변경) |
| basic-ftp | P2 / high | 간접 | 5.3.1 | <=6.2.3 | https://github.com/advisories/GHSA-c475-qrg2-pj4r (<=6.2.0); https://github.com/advisories/GHSA-5pm8-86m8-9m6r (<=6.2.3); https://github.com/advisories/GHSA-r4jh-29pc-gfqr (<=6.2.2) | firebase-tools@13.11.2 (주 버전 변경) |
| body-parser | P2 / high | 간접 | 2.3.0, 1.20.8 | <1.20.9 &#124;&#124; >=2.0.0 <2.4.0 | https://github.com/advisories/GHSA-27r3-jxmh-p828 (<1.20.9); https://github.com/advisories/GHSA-27r3-jxmh-p828 (>=2.0.0 <2.4.0) | 범위 내 제안; 버전 확인 필요 |
| exegesis | P2 / moderate | 간접 | 4.3.0 | >=4.1.2 | glob | firebase-tools@13.11.2 (주 버전 변경) |
| fast-uri | P2 / moderate | 간접 | 3.1.8 | 3.0.0 - 3.1.8 | https://github.com/advisories/GHSA-w74x-v6f9-j3xg (>=3.0.0 <3.1.9); https://github.com/advisories/GHSA-xhq7-xmqj-769h (>=3.0.0 <3.1.9); https://github.com/advisories/GHSA-wjr9-j795-jxcr (>=3.1.3 <3.1.9); https://github.com/advisories/GHSA-333x-w4r6-6crp (>=3.0.0 <3.1.9) | 범위 내 제안; 버전 확인 필요 |
| fast-xml-parser | P2 / low | 간접 | 5.11.2 | <=5.11.2 | https://github.com/advisories/GHSA-474x-hrwr-fgx4 (<=5.11.2) | 범위 내 제안; 버전 확인 필요 |
| firebase | P1 / high | 직접 | 12.19.0 | 0.900.22 &#124;&#124; 6.0.2-0 - 6.0.2-canary.42eae23 &#124;&#124; 6.0.3-0 - 6.0.4-canary.bc4a844 &#124;&#124; 7.9.1-0 - 7.9.1-canary.0396117e &#124;&#124; 7.13.2-0 - 7.13.2-canary.ce3addba &#124;&#124; 7.14.0-0 - 7.15.1 &#124;&#124; 8.10.0-20217172214 - 8.10.0-canary.f40c0db53 &#124;&#124; 9.0.0-20217250818 - 9.0.0-canary.d0d3acb10 &#124;&#124; 9.0.1-2021727231341 - 9.0.1-canary.e039e1472 &#124;&#124; 9.0.2-2021891633 - 9.0.2-canary.ff9baf70c &#124;&#124; 9.0.3-202181503543 - 9.1.0-canary.f7d8324a1 &#124;&#124; 9.1.1-2021830195733 - 9.1.1-canary.e70de6201 &#124;&#124; 9.1.2-20219523556 - 9.1.2-canary.fc1d36497 &#124;&#124; 9.13.1-20221108184443 - 9.14.0-canary.fde5adf63 &#124;&#124; >=9.15.0-20221206221533 | @firebase/firestore; @firebase/firestore-compat | firebase@9.14.0 (주 버전 변경) |
| firebase-tools | P2 / high | 직접 | 15.33.0 | >=12.4.5 | @google-cloud/pubsub; archiver; exegesis; gaxios; glob; proxy-agent | firebase-tools@13.11.2 (주 버전 변경) |
| gaxios | P2 / moderate | 간접 | 8.1.0, 7.3.1, 6.7.1, 7.1.5 | 6.4.0 - 6.7.1 | uuid | firebase-tools@13.11.2 (주 버전 변경) |
| get-uri | P2 / high | 간접 | 6.0.5 | >=5.0.0 | basic-ftp | firebase-tools@13.11.2 (주 버전 변경) |
| glob | P2 / moderate | 간접 | 10.5.0 | 9.0.0 - 14.0.1 | https://github.com/advisories/GHSA-3g3m-2fjr-6pw4 (>=9.0.0 <=14.0.1); minimatch | firebase-tools@13.11.2 (주 버전 변경) |
| google-gax | P2 / moderate | 간접 | 5.0.8, 6.12.1 | 5.0.5 - 5.0.8 | rimraf | 범위 내 제안; 버전 확인 필요 |
| hono | P2 / moderate | 간접 | 4.13.9 | <=4.13.15 | https://github.com/advisories/GHSA-5r4p-p66f-jhc7 (>=4.12.4 <4.13.11); https://github.com/advisories/GHSA-4m76-xfj5-7975 (<4.13.16); https://github.com/advisories/GHSA-h7mg-cq63-vhpq (>=4.1.4 <=4.13.15); https://github.com/advisories/GHSA-3gg2-335m-rxc6 (>=3.12.0 <=4.13.15); https://github.com/advisories/GHSA-46wx-v44x-9hh2 (<4.13.16); https://github.com/advisories/GHSA-4h7h-rv7c-7m2v (>=4.5.1 <=4.13.15) | 범위 내 제안; 버전 확인 필요 |
| ip-address | P2 / moderate | 간접 | 10.7.2 | <=10.7.3 | https://github.com/advisories/GHSA-rxp7-6hxx-x8q5 (<=10.7.3) | 범위 내 제안; 버전 확인 필요 |
| minimatch | P2 / moderate | 간접 | 9.0.9, 3.1.5, 5.1.9, 6.2.3 | 7.0.0 - 11.0.0 | https://github.com/advisories/GHSA-g3hv-75wg-m249 (>=7.0.0 <11.0.1) | firebase-tools@13.11.2 (주 버전 변경) |
| pac-proxy-agent | P2 / high | 간접 | 7.2.0 | >=6.0.0 | get-uri | firebase-tools@13.11.2 (주 버전 변경) |
| proxy-agent | P2 / high | 간접 | 6.5.0 | >=6.0.0 | pac-proxy-agent | firebase-tools@13.11.2 (주 버전 변경) |
| qs | P2 / moderate | 간접 | 6.16.0 | 6.7.0 - 6.16.0 | https://github.com/advisories/GHSA-6pq8-jhm2-2vcw (>=6.7.0 <=6.16.0) | 범위 내 제안; 버전 확인 필요 |
| re2js | P1 / high | 간접 | 2.8.6 | 2.2.0 - 2.8.6 | https://github.com/advisories/GHSA-gg6h-894w-4m9c (>=2.2.0 <2.8.7) | 범위 내 제안; 버전 확인 필요 |
| rimraf | P2 / moderate | 간접 | 5.0.10 | 4.2.0 - 6.1.3 | glob | 범위 내 제안; 버전 확인 필요 |
| undici | P2 / high | 간접 | 8.11.2, 6.29.0 | 4.0.0 - 6.29.0 &#124;&#124; 8.0.0 - 8.12.1 | https://github.com/advisories/GHSA-4qv8-2p9j-2685 (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-4qv8-2p9j-2685 (>=6.5.0 <6.29.1); https://github.com/advisories/GHSA-f72v-6w45-q472 (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-xjj6-f33q-929c (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-xjj6-f33q-929c (>=6.23.0 <6.29.1); https://github.com/advisories/GHSA-4w7w-5xrc-9h26 (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-2m5v-pch6-74hx (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-2m5v-pch6-74hx (>=4.0.0 <6.29.1); https://github.com/advisories/GHSA-qrxm-fqhp-jwvm (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-qrxm-fqhp-jwvm (>=4.2.1 <6.29.1); https://github.com/advisories/GHSA-9fm3-97px-rjf6 (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-9fm3-97px-rjf6 (>=5.15.0 <6.29.1); https://github.com/advisories/GHSA-55wc-3pg8-jfw6 (>=8.0.0 <8.12.2) | 범위 내 제안; 버전 확인 필요 |
| uuid | P2 / moderate | 간접 | 14.0.2, 9.0.1 | <11.1.1 | https://github.com/advisories/GHSA-w5hq-g745-h8pq (<11.1.1) | firebase-tools@13.11.2 (주 버전 변경) |
| zip-stream | P2 / moderate | 간접 | 6.0.1 | 6.0.0 - 6.0.1 | archiver-utils | firebase-tools@13.11.2 (주 버전 변경) |
| zod | P2 / high | 간접 | 4.6.5 | <4.6.6 | https://github.com/advisories/GHSA-mrhx-c7xc-m3w5 (<4.6.6) | 범위 내 제안; 버전 확인 필요 |

### Functions

| 패키지 | 우선순위 / 심각도 | 직접 여부 | 잠긴 버전 | 취약 범위 | advisory 또는 의존 경로 | npm 수정 제안 |
| --- | --- | --- | --- | --- | --- | --- |
| body-parser | P1 / high | 간접 | 2.3.0 | 2.0.0 - 2.3.0 | https://github.com/advisories/GHSA-27r3-jxmh-p828 (>=2.0.0 <2.4.0) | 범위 내 제안; 버전 확인 필요 |
| fast-xml-parser | P2 / low | 간접 | 5.11.2 | <=5.11.2 | https://github.com/advisories/GHSA-474x-hrwr-fgx4 (<=5.11.2) | 범위 내 제안; 버전 확인 필요 |
| gaxios | P2 / moderate | 간접 | 7.1.3, 7.3.1 | 7.1.3 | rimraf | 범위 내 제안; 버전 확인 필요 |
| gcp-metadata | P2 / moderate | 간접 | 8.1.4, 9.1.0 | 8.1.3 - 8.1.4 | gaxios | 범위 내 제안; 버전 확인 필요 |
| glob | P2 / moderate | 간접 | 10.5.0 | 9.0.0 - 14.0.1 | https://github.com/advisories/GHSA-3g3m-2fjr-6pw4 (>=9.0.0 <=14.0.1); minimatch | 범위 내 제안; 버전 확인 필요 |
| google-gax | P2 / moderate | 간접 | 5.0.8, 6.12.1 | 5.0.5 - 5.0.8 | rimraf | 범위 내 제안; 버전 확인 필요 |
| minimatch | P2 / moderate | 간접 | 9.0.9 | 7.0.0 - 11.0.0 | https://github.com/advisories/GHSA-g3hv-75wg-m249 (>=7.0.0 <11.0.1) | 범위 내 제안; 버전 확인 필요 |
| qs | P2 / moderate | 간접 | 6.16.0 | 6.7.0 - 6.16.0 | https://github.com/advisories/GHSA-6pq8-jhm2-2vcw (>=6.7.0 <=6.16.0) | 범위 내 제안; 버전 확인 필요 |
| rimraf | P2 / moderate | 간접 | 5.0.10 | 4.2.0 - 6.1.3 | glob | 범위 내 제안; 버전 확인 필요 |

### Rules 도구

| 패키지 | 우선순위 / 심각도 | 직접 여부 | 잠긴 버전 | 취약 범위 | advisory 또는 의존 경로 | npm 수정 제안 |
| --- | --- | --- | --- | --- | --- | --- |
| @firebase/firestore | P2 / high | 간접 | 4.17.2 | 1.3.1-0 - 1.3.1-canary.df1b588 &#124;&#124; 1.3.2-0 - 1.3.3-canary.bc4a844 &#124;&#124; 1.13.1-0 - 1.13.1-canary.ce3addba &#124;&#124; 1.14.0-0 - 1.15.1 &#124;&#124; 3.7.3-20221108184443 - 3.7.3-canary.fde5adf63 &#124;&#124; >=3.8.0-20221206221533 | @grpc/grpc-js | firebase@9.14.0 (주 버전 변경) |
| @firebase/firestore-compat | P2 / high | 간접 | 0.4.14 | <=0.0.900-exp.520ca39d0 &#124;&#124; 0.2.3-20221108184443 - 0.2.3-canary.fde5adf63 &#124;&#124; >=0.3.0-20221206221533 | @firebase/firestore | firebase@9.14.0 (주 버전 변경) |
| @firebase/rules-unit-testing | P2 / high | 직접 | 5.0.2 | 1.1.0-2020103231751 - 1.1.0-canary.f69db37ca &#124;&#124; 1.1.4-2020112174150 &#124;&#124; 1.2.4-202121002818 - 1.2.4-202121018311 &#124;&#124; 2.0.2-202202622812 - 2.0.2-canary.7f959622d &#124;&#124; 2.0.5-20221025194556 - 2.0.5-canary.fde5adf63 &#124;&#124; 2.0.6-20230131204242 - 2.0.6-canary.d071bd1ac &#124;&#124; 2.0.7-20230203174750 - 2.0.7-canary.fe7da7ec3 &#124;&#124; >=3.0.0-20230706020734 | firebase | @firebase/rules-unit-testing@2.0.7 (주 버전 변경) |
| @google-cloud/pubsub | P2 / moderate | 간접 | 5.3.1 | 5.1.0 - 6.0.0 | @opentelemetry/core | firebase-tools@13.11.2 (주 버전 변경) |
| @grpc/grpc-js | P2 / high | 간접 | 1.9.16, 1.14.6 | <=1.13.5 | https://github.com/advisories/GHSA-m9gg-hp2v-232j (<1.13.6); https://github.com/advisories/GHSA-f596-whhp-79r4 (<1.13.6) | firebase@9.14.0 (주 버전 변경) |
| @hono/node-server | P2 / moderate | 간접 | 2.1.0 | 1.19.10 - 2.1.5 | https://github.com/advisories/GHSA-rmxm-3fg6-px4f (>=1.19.10 <2.1.3); https://github.com/advisories/GHSA-qv5m-9pm6-hqp3 (>=2.0.0 <2.1.6); https://github.com/advisories/GHSA-jpvv-r467-5p4w (>=2.0.0 <2.1.6) | 범위 내 제안; 버전 확인 필요 |
| @opentelemetry/core | P2 / moderate | 간접 | 1.30.1 | <2.8.0 | https://github.com/advisories/GHSA-8988-4f7v-96qf (<2.8.0) | firebase-tools@13.11.2 (주 버전 변경) |
| archiver | P2 / moderate | 간접 | 7.0.1 | 7.0.0 - 7.0.1 | archiver-utils; zip-stream | firebase-tools@13.11.2 (주 버전 변경) |
| archiver-utils | P2 / moderate | 간접 | 5.0.2 | >=5.0.1 | glob | firebase-tools@13.11.2 (주 버전 변경) |
| basic-ftp | P2 / high | 간접 | 5.3.1 | <=6.2.3 | https://github.com/advisories/GHSA-c475-qrg2-pj4r (<=6.2.0); https://github.com/advisories/GHSA-5pm8-86m8-9m6r (<=6.2.3); https://github.com/advisories/GHSA-r4jh-29pc-gfqr (<=6.2.2) | firebase-tools@13.11.2 (주 버전 변경) |
| body-parser | P2 / high | 간접 | 2.3.0, 1.20.8 | <1.20.9 &#124;&#124; >=2.0.0 <2.4.0 | https://github.com/advisories/GHSA-27r3-jxmh-p828 (<1.20.9); https://github.com/advisories/GHSA-27r3-jxmh-p828 (>=2.0.0 <2.4.0) | 범위 내 제안; 버전 확인 필요 |
| exegesis | P2 / moderate | 간접 | 4.3.0 | >=4.1.2 | glob | firebase-tools@13.11.2 (주 버전 변경) |
| fast-uri | P2 / moderate | 간접 | 3.1.8 | 3.0.0 - 3.1.8 | https://github.com/advisories/GHSA-w74x-v6f9-j3xg (>=3.0.0 <3.1.9); https://github.com/advisories/GHSA-xhq7-xmqj-769h (>=3.0.0 <3.1.9); https://github.com/advisories/GHSA-wjr9-j795-jxcr (>=3.1.3 <3.1.9); https://github.com/advisories/GHSA-333x-w4r6-6crp (>=3.0.0 <3.1.9) | 범위 내 제안; 버전 확인 필요 |
| firebase | P2 / high | 직접 | 12.19.0 | 0.900.22 &#124;&#124; 6.0.2-0 - 6.0.2-canary.42eae23 &#124;&#124; 6.0.3-0 - 6.0.4-canary.bc4a844 &#124;&#124; 7.9.1-0 - 7.9.1-canary.0396117e &#124;&#124; 7.13.2-0 - 7.13.2-canary.ce3addba &#124;&#124; 7.14.0-0 - 7.15.1 &#124;&#124; 8.10.0-20217172214 - 8.10.0-canary.f40c0db53 &#124;&#124; 9.0.0-20217250818 - 9.0.0-canary.d0d3acb10 &#124;&#124; 9.0.1-2021727231341 - 9.0.1-canary.e039e1472 &#124;&#124; 9.0.2-2021891633 - 9.0.2-canary.ff9baf70c &#124;&#124; 9.0.3-202181503543 - 9.1.0-canary.f7d8324a1 &#124;&#124; 9.1.1-2021830195733 - 9.1.1-canary.e70de6201 &#124;&#124; 9.1.2-20219523556 - 9.1.2-canary.fc1d36497 &#124;&#124; 9.13.1-20221108184443 - 9.14.0-canary.fde5adf63 &#124;&#124; >=9.15.0-20221206221533 | @firebase/firestore; @firebase/firestore-compat | firebase@9.14.0 (주 버전 변경) |
| firebase-tools | P2 / high | 직접 | 15.33.0 | >=12.4.5 | @google-cloud/pubsub; archiver; exegesis; gaxios; glob; proxy-agent | firebase-tools@13.11.2 (주 버전 변경) |
| gaxios | P2 / moderate | 간접 | 7.3.0, 6.7.1, 7.1.3 | 6.4.0 - 6.7.1 &#124;&#124; 7.1.3 | rimraf; uuid | firebase-tools@13.11.2 (주 버전 변경) |
| gcp-metadata | P2 / moderate | 간접 | 8.1.2, 6.1.1, 8.1.4 | 8.1.3 - 8.1.4 | gaxios | 범위 내 제안; 버전 확인 필요 |
| get-uri | P2 / high | 간접 | 6.0.5 | >=5.0.0 | basic-ftp | firebase-tools@13.11.2 (주 버전 변경) |
| glob | P2 / moderate | 간접 | 10.5.0 | 9.0.0 - 14.0.1 | https://github.com/advisories/GHSA-3g3m-2fjr-6pw4 (>=9.0.0 <=14.0.1); minimatch | firebase-tools@13.11.2 (주 버전 변경) |
| google-gax | P2 / moderate | 간접 | 5.0.8 | 5.0.5 - 5.0.8 | rimraf | 범위 내 제안; 버전 확인 필요 |
| googleapis-common | P2 / moderate | 간접 | 8.0.3 | 8.0.2-rc.0 - 9.0.1 | gaxios | 범위 내 제안; 버전 확인 필요 |
| hono | P2 / moderate | 간접 | 4.13.13 | <=4.13.15 | https://github.com/advisories/GHSA-4m76-xfj5-7975 (<4.13.16); https://github.com/advisories/GHSA-h7mg-cq63-vhpq (>=4.1.4 <=4.13.15); https://github.com/advisories/GHSA-3gg2-335m-rxc6 (>=3.12.0 <=4.13.15); https://github.com/advisories/GHSA-46wx-v44x-9hh2 (<4.13.16); https://github.com/advisories/GHSA-4h7h-rv7c-7m2v (>=4.5.1 <=4.13.15) | 범위 내 제안; 버전 확인 필요 |
| ip-address | P2 / moderate | 간접 | 10.7.3 | <=10.7.3 | https://github.com/advisories/GHSA-rxp7-6hxx-x8q5 (<=10.7.3) | 범위 내 제안; 버전 확인 필요 |
| minimatch | P2 / moderate | 간접 | 9.0.9, 3.1.5, 5.1.9, 6.2.3 | 7.0.0 - 11.0.0 | https://github.com/advisories/GHSA-g3hv-75wg-m249 (>=7.0.0 <11.0.1) | firebase-tools@13.11.2 (주 버전 변경) |
| pac-proxy-agent | P2 / high | 간접 | 7.2.0 | >=6.0.0 | get-uri | firebase-tools@13.11.2 (주 버전 변경) |
| proxy-agent | P2 / high | 간접 | 6.5.0 | >=6.0.0 | pac-proxy-agent | firebase-tools@13.11.2 (주 버전 변경) |
| qs | P2 / moderate | 간접 | 6.16.0 | 6.7.0 - 6.16.0 | https://github.com/advisories/GHSA-6pq8-jhm2-2vcw (>=6.7.0 <=6.16.0) | 범위 내 제안; 버전 확인 필요 |
| re2js | P2 / high | 간접 | 2.8.6 | 2.2.0 - 2.8.6 | https://github.com/advisories/GHSA-gg6h-894w-4m9c (>=2.2.0 <2.8.7) | 범위 내 제안; 버전 확인 필요 |
| rimraf | P2 / moderate | 간접 | 5.0.10 | 4.2.0 - 6.1.3 | glob | firebase-tools@13.11.2 (주 버전 변경) |
| undici | P2 / high | 간접 | 6.29.0, 8.11.2 | 4.0.0 - 6.29.0 &#124;&#124; 8.0.0 - 8.12.1 | https://github.com/advisories/GHSA-4qv8-2p9j-2685 (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-4qv8-2p9j-2685 (>=6.5.0 <6.29.1); https://github.com/advisories/GHSA-f72v-6w45-q472 (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-xjj6-f33q-929c (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-xjj6-f33q-929c (>=6.23.0 <6.29.1); https://github.com/advisories/GHSA-4w7w-5xrc-9h26 (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-2m5v-pch6-74hx (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-2m5v-pch6-74hx (>=4.0.0 <6.29.1); https://github.com/advisories/GHSA-qrxm-fqhp-jwvm (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-qrxm-fqhp-jwvm (>=4.2.1 <6.29.1); https://github.com/advisories/GHSA-9fm3-97px-rjf6 (>=8.0.0 <8.12.2); https://github.com/advisories/GHSA-9fm3-97px-rjf6 (>=5.15.0 <6.29.1); https://github.com/advisories/GHSA-55wc-3pg8-jfw6 (>=8.0.0 <8.12.2) | 범위 내 제안; 버전 확인 필요 |
| uuid | P2 / moderate | 간접 | 14.0.1, 9.0.1 | <11.1.1 | https://github.com/advisories/GHSA-w5hq-g745-h8pq (<11.1.1) | firebase-tools@13.11.2 (주 버전 변경) |
| zip-stream | P2 / moderate | 간접 | 6.0.1 | 6.0.0 - 6.0.1 | archiver-utils | firebase-tools@13.11.2 (주 버전 변경) |
| zod | P2 / high | 간접 | 4.4.3 | <4.6.6 | https://github.com/advisories/GHSA-mrhx-c7xc-m3w5 (<4.6.6) | 범위 내 제안; 버전 확인 필요 |


## 이번 작업에서 실제 실행한 검증

- `npm test`, `npm run typecheck`: 통과. release gate 33/33, manifest 18/18, 사전 배포 gate 18/18 통과.
- demo Browser 전체 33/33: 실패·skip 0. viewport 320/375/390/768/1024/1280의 공지·시간표 가로 넘침 검사를 포함한다. 기존 PDF와 스크린샷을 해시 확인 후 보존했다. 기존 suite의 PDF 출력은 수행됐으나 이번에 새로 시각 검사하거나 A4 가로 출력을 검증하지는 않았다.
- demo active Rules 171/171, configured/candidate 39/39 통과. active Rules 첫 시도는 필수 `PM_RULES_TEST_PROJECT_ID` 누락으로 시작 직후 실패했으며 설정 후 재실행 통과했다. 로그 삭제 동작이 있는 기본 래퍼 대신 demo Emulator를 직접 실행했다.
- 이번 단계 기본 main/admin build와 Functions 단위·통합은 NOT RUN. 기존 산출물을 지우거나 덮어쓸 수 있는 lifecycle 및 `functions`의 `clean` 스크립트를 실행하지 않았다. 시작 HEAD에서의 직전 통과 결과는 기존 인계에 남아 있으나 이번 재실행 결과가 아니다.
- Browser·Rules 로그와 진단 스크립트는 `tmp/pc-parity-validation-1d27abe9`의 `async-batch-*`, `async-*-diagnostic.cjs`에 보존한다. 현재 비추적 보고서와 미커밋 문서·viewport 테스트는 이 단계의 작업 결과다.
- 기존 `app.js` 변경은 legacy 일정의 읽기·출력 projection과 모바일 sidebar 동작이며 운영 화면 변경이 포함된다. `index.html`은 캐시 버전 164→166이다. 확인한 release gate 변경은 기존 역할/격리 검사 삭제가 아니라 캐시 기대값 갱신이며, auth 모듈의 in-flight 검사는 기존 구조가 바뀌어 새 세대/세션 조건 검사로 변경됐다. 전체 보안 증명으로 해석하지 않는다.
## 2026-11-15 생성 중복 수정 후 검증

이전 중복 재현 기록은 당시 상태다. 이후 공지·일정 생성은 브라우저에 계정·workspace별 임의 ID와 입력의 SHA-256만 보존하고 해당 ID에 대해 transaction으로 존재 여부를 확인한 뒤 없을 때만 생성한다. 존재하는 문서의 범위·작성자·입력이 일치하지 않으면 실패한다. Web Locks가 겹치는 탭의 동시 요청을 차단한다. 서버 확인이 불확실하면 보류 ID를 유지하며, 같은 내용을 다시 입력한 확인 요청은 같은 문서를 사용한다. 명확한 transaction 권한 거부는 별도로 처리한다.

PC 검증: npm test/typecheck 및 demo 기본 main/admin build, release gate 33/33, manifest 및 사전 배포 gate 각 18/18, Functions 559/559 및 demo 통합 11개, active Rules 171/171, configured/candidate Rules 39/39, 새 transaction Rules 4/4, Browser 35/35, 생성 멱등성 결정적 검사 21/21, 시간표 관리 6/6 통과. 실제 Browser 새로고침 복구 검사는 서버 쓰기 뒤 테스트에서 확인 실패를 모사했고, 실제 서비스의 `getDocFromServer` 실패는 제어된 가짜 SDK에서 별도 재현했다. 첫 전체 재시도 중 legacy 탐색과 로그인 초기화 시간 초과가 각 한 번 있었으며 이후 통과했고 원인은 확정되지 않았다.

기존 저장소가 삭제되거나 다른 기기에서 같은 작업을 다시 입력하면 서버 측 멱등성 키가 없으므로 중복을 완전히 방지할 수 없다. Web Locks·저장소가 없으면 안전하게 생성을 차단한다. 페이지 새로고침 후 저장되지 않은 원문을 같은 내용으로 다시 입력해야 하며, 역할 변경·logout·workspace 전환의 늦은 응답은 제어된 helper 수준으로 검증했다. 실제 네트워크 저장 중 단절·전환 전체 조합, 구형 schema 전체 조합 및 실기기·스크린리더·실물 인쇄는 여전히 추가 검증이 필요하다. A4 가로·세로의 긴 공지 PDF는 demo 출력을 시각 확인했다.