import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const component = readFileSync(new URL("../src/app-next/AppNextSyntheticDiagnosticsPreview.tsx", import.meta.url), "utf8");
const admin = readFileSync(new URL("../src/app-next/AppNextAdminAccessPreview.tsx", import.meta.url), "utf8");

test("diagnostics preview is restricted to the protected admin preview", () => {
  assert.match(admin, /<AppNextSyntheticDiagnosticsPreview\s*\/>/);
});

test("safe diagnostic DTO excludes secret-bearing and identifying input fields", () => {
  assert.match(component, /const SAFE_REQUEST = Object\.freeze/);
  for (const field of ["errorType", "relatedFeature", "safeLogSummary", "recentChangeSummary", "reproductionConditions", "impactScope", "verificationState", "requiredAction"]) assert.ok(component.includes(field));
  assert.doesNotMatch(component, /firebase\/functions|@firebase|fetch\(|apiKey|accessToken|privateKey|documentBody|emailAddress/);
});

test("mock hypotheses are separated from verified causes and require approval", () => {
  assert.match(component, /검증 원인 아님/);
  assert.match(component, /approvalRequired: true/);
  assert.match(component, /승인되지 않은 수정은 자동 적용되지 않으며/);
  assert.match(component, /실제 수정\/배포: 없음/);
});

test("workflow exposes all approval, rejection, apply-check and rollback states locally", () => {
  for (const state of ["DETECTED", "REQUESTED", "ANALYZED", "PROPOSED", "TEST_PLAN_READY", "APPROVAL_PENDING", "APPROVED_SIMULATED", "REJECTED_SIMULATED", "APPLY_NOT_CONNECTED", "ROLLBACK_NOT_PERFORMED", "CLOSED"]) assert.ok(component.includes(state));
  assert.match(component, /MOCK · NO AUTO APPLY/);
});
