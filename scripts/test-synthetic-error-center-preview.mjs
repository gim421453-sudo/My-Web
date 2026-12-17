import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const component = readFileSync(new URL("../src/app-next/AppNextSyntheticErrorCenterPreview.tsx", import.meta.url), "utf8");
const admin = readFileSync(new URL("../src/app-next/AppNextAdminAccessPreview.tsx", import.meta.url), "utf8");

test("error center is placed inside the protected admin preview", () => {
  assert.match(admin, /<AppNextSyntheticErrorCenterPreview\s*\/>/);
});

test("covers error classes, scoped grouping, and local incident state transitions", () => {
  for (const kind of ["AUTH", "AUTHORIZATION", "WORKSPACE_SCOPE", "NETWORK", "FIRESTORE", "FUNCTIONS", "SYNC", "BACKUP_VALIDATION", "RESTORE", "REFERENTIAL_INTEGRITY", "SERVICE_CONNECTION"]) assert.ok(component.includes(kind));
  for (const status of ["NEW", "NEEDS_REVIEW", "ANALYZING", "RECOVERING", "RESOLVED", "RECURRED", "CLOSED"]) assert.ok(component.includes(status));
  assert.match(component, /scopeKey:\s*"fixture-scope-a"/);
  assert.match(component, /return `\$\{item\.scopeKey\}:\$\{item\.kind\}:\$\{item\.feature\}:\$\{item\.code\}`/);
});

test("incident report formats remain local and do not contain sensitive payload fields", () => {
  for (const format of ["text/markdown", "application/json", "window.print()"] ) assert.ok(component.includes(format));
  assert.match(component, /원인과 운영 영향 범위는 확인되지 않았습니다/);
  assert.doesNotMatch(component, /firebase\/firestore|@firebase|fetch\(|sendEmail|requestBody|accessToken|privateKey|localStorage|sessionStorage/);
  assert.match(component, /이메일·외부 AI·운영 티켓으로 전송되지 않습니다/);
});
