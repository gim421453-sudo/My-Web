import assert from "node:assert/strict";
import { test } from "node:test";
import { createRetentionDryRun, createVirtualBackupScheduler, evaluateSyntheticBackupRun, getNextSyntheticBackupRun } from "./backup-schedule-retention.mjs";

const schedule = { id: "fixture-schedule-daily", frequency: "daily" };
const runInput = (overrides = {}) => ({ schedule, dueAt: "2026-12-17T10:00:00Z", now: "2026-12-17T10:05:00Z", expectedTimezoneOffsetMinutes: 0, currentTimezoneOffsetMinutes: 0, ...overrides });
const backups = () => [
  { id: "fixture-old", createdAt: "2026-12-01T00:00:00Z", sizeBytes: 10 },
  { id: "fixture-middle", createdAt: "2026-12-10T00:00:00Z", sizeBytes: 20, protected: true },
  { id: "fixture-new", createdAt: "2026-12-15T00:00:00Z", sizeBytes: 30 },
  { id: "fixture-manual", createdAt: "2026-12-11T00:00:00Z", sizeBytes: 15, retainManually: true },
  { id: "fixture-failed", createdAt: "2026-12-09T00:00:00Z", sizeBytes: 50, status: "failed" },
  { id: "fixture-excluded", createdAt: "2026-12-08T00:00:00Z", sizeBytes: 40, excluded: true },
];

test("models manual, daily, weekly, monthly, one-time, paused and emergency schedules with a virtual clock", () => {
  const now = "2026-12-17T10:30:00Z";
  assert.equal(getNextSyntheticBackupRun({ frequency: "manual", now }).status, "MANUAL_ONLY");
  assert.equal(getNextSyntheticBackupRun({ frequency: "paused", now }).status, "PAUSED");
  assert.equal(getNextSyntheticBackupRun({ frequency: "emergency", now }).status, "MANUAL_TRIGGER_REQUIRED");
  assert.equal(getNextSyntheticBackupRun({ frequency: "daily", now, hour: 10, minute: 0 }).nextRunAt, "2026-12-18T10:00:00.000Z");
  assert.equal(getNextSyntheticBackupRun({ frequency: "weekly", now, weekday: 4, hour: 11 }).nextRunAt, "2026-12-17T11:00:00.000Z");
  assert.equal(getNextSyntheticBackupRun({ frequency: "monthly", now: "2026-01-31T02:00:00Z", dayOfMonth: 31, hour: 1 }).nextRunAt, "2026-02-28T01:00:00.000Z");
  assert.equal(getNextSyntheticBackupRun({ frequency: "once", now, runAt: "2026-12-18T00:00:00Z" }).nextRunAt, "2026-12-18T00:00:00.000Z");
  assert.equal(getNextSyntheticBackupRun({ frequency: "daily", now, hour: 10, timezoneOffsetMinutes: 540 }).nextRunAt, "2026-12-18T01:00:00.000Z");
});

test("blocks duplicate, unfinished, restart, timezone-change, not-due and delayed schedule runs", () => {
  assert.equal(evaluateSyntheticBackupRun(runInput({ now: "2026-12-17T09:59:00Z" })).status, "NOT_DUE");
  assert.equal(evaluateSyntheticBackupRun(runInput({ activeRun: { status: "running" } })).status, "PREVIOUS_RUN_UNFINISHED");
  assert.equal(evaluateSyntheticBackupRun(runInput({ previousRun: { status: "interrupted" } })).status, "PREVIOUS_RUN_UNFINISHED");
  assert.equal(evaluateSyntheticBackupRun(runInput({ expectedTimezoneOffsetMinutes: 0, currentTimezoneOffsetMinutes: 60 })).status, "TIMEZONE_REVIEW_REQUIRED");
  assert.equal(evaluateSyntheticBackupRun(runInput({ now: "2026-12-17T11:00:00Z" })).status, "DELAYED_REVIEW_REQUIRED");
  assert.equal(evaluateSyntheticBackupRun(runInput({ previousRun: { idempotencyKey: "fixture-schedule-daily:2026-12-17T10:00:00.000Z" } })).status, "DUPLICATE_BLOCKED");
});

test("virtual scheduler claims the same due run once and permits explicit in-memory release", () => {
  const scheduler = createVirtualBackupScheduler();
  const first = scheduler.claim(runInput());
  assert.equal(first.status, "CLAIMED_SYNTHETIC");
  assert.equal(scheduler.claim(runInput()).status, "DUPLICATE_BLOCKED");
  assert.equal(scheduler.release(first.idempotencyKey), true);
  assert.equal(scheduler.claim(runInput()).status, "CLAIMED_SYNTHETIC");
});

test("retention dry-run identifies expiration and limits while protecting pinned and excluded fixtures", () => {
  const result = createRetentionDryRun(backups(), { now: "2026-12-17T00:00:00Z", retentionDays: 5, maxBackups: 3, maxStorageBytes: 100 });
  assert.equal(result.valid, true);
  assert.equal(result.deleteAllowed, false);
  assert.equal(result.reviewRequired, true);
  assert.ok(result.plannedDelete.some((item) => item.id === "fixture-old" && item.reason === "retention-expired"));
  assert.ok(result.protected.some((item) => item.id === "fixture-middle"));
  assert.ok(result.protected.some((item) => item.id === "fixture-manual"));
  assert.ok(result.excluded.some((item) => item.id === "fixture-failed"));
  assert.ok(result.excluded.some((item) => item.id === "fixture-excluded"));
  assert.ok(result.reclaimedBytes > 0);
});

test("retention dry-run reports unmet storage/count limits when protected data cannot be removed", () => {
  const result = createRetentionDryRun([{ id: "fixture-protected", createdAt: "2026-12-17T00:00:00Z", sizeBytes: 500, protected: true }], {
    now: "2026-12-17T01:00:00Z", retentionDays: 365, maxBackups: 0, maxStorageBytes: 0,
  });
  assert.equal(result.unmetLimits, true);
  assert.equal(result.projectedBytes, 500);
  assert.deepEqual(result.plannedDelete, []);
  assert.equal(result.deleteAllowed, false);
});

test("retention validation rejects non-synthetic, duplicate, or invalid limits without a plan", () => {
  const invalid = createRetentionDryRun([{ id: "live-backup", createdAt: "2026-12-01T00:00:00Z", sizeBytes: 1 }], { now: "2026-12-17T00:00:00Z", retentionDays: 1, maxBackups: 1, maxStorageBytes: 2 });
  assert.equal(invalid.valid, false);
  assert.deepEqual(invalid.plannedDelete, []);
  const duplicate = backups();
  duplicate.push({ ...duplicate[0] });
  assert.equal(createRetentionDryRun(duplicate, { now: "2026-12-17T00:00:00Z", retentionDays: 1, maxBackups: 1, maxStorageBytes: 2 }).valid, false);
  assert.equal(createRetentionDryRun(backups(), { now: "invalid", retentionDays: -1, maxBackups: -1, maxStorageBytes: -1 }).valid, false);
});
