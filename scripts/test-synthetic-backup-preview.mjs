import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const component = readFileSync(new URL("../src/app-next/AppNextSyntheticBackupPreview.tsx", import.meta.url), "utf8");
const admin = readFileSync(new URL("../src/app-next/AppNextAdminAccessPreview.tsx", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/app-next/AppNext.tsx", import.meta.url), "utf8");

test("synthetic backup preview stays inside the protected admin preview route", () => {
  assert.match(admin, /<AppNextSyntheticBackupPreview\s*\/>/);
  assert.match(app, /<RequireAuth[\s\S]*?<ProtectedRoute\s+menuKey="admin"[\s\S]*?<AppNextAdminAccessPreview\s*\/>/);
});

test("preview provides list, integrity, detail, dry-run and explicit empty/error states", () => {
  for (const required of ["PASS", "WARNING", "FAILED", "NOT_VERIFIED", "UNSUPPORTED", "검색", "날짜 정렬", "읽기 전용 복구 계획", "빈 상태 예시", "조회 오류 예시", "합성 처리 이력"]) {
    assert.ok(component.includes(required), `missing preview capability: ${required}`);
  }
  assert.match(component, /apply|실행:[^\\n]*사용할 수 없음/i);
  assert.match(component, /덮어쓰기:[^\\n]*차단/);
});

test("exports exclude record identifiers and paths, and CSV cells guard spreadsheet formulas", () => {
  const exportBlock = component.match(/const exportRows = ([\s\S]*?)\n\s*function resetFilters/);
  assert.ok(exportBlock);
  assert.doesNotMatch(exportBlock[1], /\.id\b|path|workspaceId|documentId|sha256/i);
  assert.match(component, /\^\[\\s\\u0000-\\u001f\]\*\[=\+@\\-\]/);
  assert.match(component, /protectedText\.replace\(\/"\/g, '""'\)/);
});

test("preview imports no Firebase SDK or active storage adapter", () => {
  assert.doesNotMatch(component, /firebase\/firestore|firebase\/storage|@firebase|fetch\(|localStorage|sessionStorage/);
  assert.match(component, /Firebase, Storage, 파일 시스템을 읽거나 변경하지 않습니다/);
});
