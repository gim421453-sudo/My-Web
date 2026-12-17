import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const component = readFileSync(new URL("../src/app-next/AppNextSyntheticOperationsPreview.tsx", import.meta.url), "utf8");
const admin = readFileSync(new URL("../src/app-next/AppNextAdminAccessPreview.tsx", import.meta.url), "utf8");

test("operations preview is inside the protected admin preview and uses explicit disconnected states", () => {
  assert.match(admin, /<AppNextSyntheticOperationsPreview\s*\/>/);
  for (const status of ["UNKNOWN", "NOT_CONNECTED", "CONNECTED", "DEGRADED", "BLOCKED"]) assert.ok(component.includes(status));
  assert.match(component, /실제 운영 health를 조회하지 않습니다/);
  assert.match(component, /실제 연결 확인 아님/);
});

test("candidate modes and feature registry cannot grant authorization", () => {
  for (const mode of ["NORMAL", "DEGRADED", "READ_ONLY", "ESSENTIAL_ONLY", "MAINTENANCE", "LOCKDOWN"]) assert.ok(component.includes(mode));
  for (const status of ["AVAILABLE", "DEGRADED", "DISABLED", "MAINTENANCE", "BLOCKED", "UNKNOWN"]) assert.ok(component.includes(status));
  assert.match(component, /인증·Rules 권한을 올리거나 쓰기를 허용하지 않습니다/);
  assert.match(component, /접근 통제와 서버 권한 검증을 대체하지 않습니다/);
});

test("operations preview has no live provider or persistence path", () => {
  assert.doesNotMatch(component, /firebase\/firestore|firebase\/functions|@firebase|fetch\(|localStorage|sessionStorage/);
});
