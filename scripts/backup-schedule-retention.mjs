const FIXTURE_ID = /^fixture-[A-Za-z0-9][A-Za-z0-9._-]{0,74}$/;
const FIXTURE_SCHEDULE_ID = /^fixture-schedule-[A-Za-z0-9_-]{1,60}$/;
const FREQUENCIES = new Set(["manual", "daily", "weekly", "monthly", "once", "paused", "emergency"]);

function parseInstant(value) {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) return null;
  return new Date(value);
}

function validOffset(value) {
  return Number.isInteger(value) && value >= -840 && value <= 840;
}

function nextLocalDaily(localNow, hour, minute) {
  const candidate = new Date(Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate(), hour, minute));
  if (candidate <= localNow) candidate.setUTCDate(candidate.getUTCDate() + 1);
  return candidate;
}

export function getNextSyntheticBackupRun({ frequency, now, hour = 0, minute = 0, weekday = 0, dayOfMonth = 1, runAt = null, timezoneOffsetMinutes = 0 } = {}) {
  const nowDate = parseInstant(now);
  if (!FREQUENCIES.has(frequency) || !nowDate) return Object.freeze({ status: "INVALID_SCHEDULE", nextRunAt: null, code: "schedule-input-invalid" });
  if (frequency === "paused") return Object.freeze({ status: "PAUSED", nextRunAt: null, code: null });
  if (frequency === "manual") return Object.freeze({ status: "MANUAL_ONLY", nextRunAt: null, code: null });
  if (frequency === "emergency") return Object.freeze({ status: "MANUAL_TRIGGER_REQUIRED", nextRunAt: null, code: null });
  if (!validOffset(timezoneOffsetMinutes) || !Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) {
    return Object.freeze({ status: "INVALID_SCHEDULE", nextRunAt: null, code: "schedule-time-invalid" });
  }
  if (frequency === "once") {
    const runDate = parseInstant(runAt);
    if (!runDate || runDate <= nowDate) return Object.freeze({ status: "INVALID_SCHEDULE", nextRunAt: null, code: "one-time-run-not-future" });
    return Object.freeze({ status: "SCHEDULED", nextRunAt: runDate.toISOString(), code: null });
  }
  if (frequency === "weekly" && (!Number.isInteger(weekday) || weekday < 0 || weekday > 6)) return Object.freeze({ status: "INVALID_SCHEDULE", nextRunAt: null, code: "schedule-weekday-invalid" });
  if (frequency === "monthly" && (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31)) return Object.freeze({ status: "INVALID_SCHEDULE", nextRunAt: null, code: "schedule-month-day-invalid" });

  const localNow = new Date(nowDate.getTime() + timezoneOffsetMinutes * 60_000);
  let localRun;
  if (frequency === "daily") localRun = nextLocalDaily(localNow, hour, minute);
  else if (frequency === "weekly") {
    const daysUntil = (weekday - localNow.getUTCDay() + 7) % 7;
    localRun = new Date(Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate() + daysUntil, hour, minute));
    if (localRun <= localNow) localRun.setUTCDate(localRun.getUTCDate() + 7);
  } else if (frequency === "monthly") {
    const buildMonth = (year, month) => {
      const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      return new Date(Date.UTC(year, month, Math.min(dayOfMonth, lastDay), hour, minute));
    };
    localRun = buildMonth(localNow.getUTCFullYear(), localNow.getUTCMonth());
    if (localRun <= localNow) localRun = buildMonth(localNow.getUTCFullYear(), localNow.getUTCMonth() + 1);
  } else return Object.freeze({ status: "INVALID_SCHEDULE", nextRunAt: null, code: "schedule-frequency-invalid" });

  return Object.freeze({ status: "SCHEDULED", nextRunAt: new Date(localRun.getTime() - timezoneOffsetMinutes * 60_000).toISOString(), code: null });
}

export function evaluateSyntheticBackupRun({ schedule, dueAt, now, activeRun = null, previousRun = null, expectedTimezoneOffsetMinutes, currentTimezoneOffsetMinutes, maxDelayMs = 15 * 60_000 } = {}) {
  if (!schedule || !FIXTURE_SCHEDULE_ID.test(schedule.id ?? "") || !FREQUENCIES.has(schedule.frequency)) return Object.freeze({ status: "BLOCKED", idempotencyKey: null, code: "synthetic-schedule-invalid" });
  if (["manual", "paused"].includes(schedule.frequency)) return Object.freeze({ status: "NOT_SCHEDULED", idempotencyKey: null, code: null });
  if (schedule.frequency === "emergency") return Object.freeze({ status: "MANUAL_TRIGGER_REQUIRED", idempotencyKey: null, code: null });
  if (!validOffset(expectedTimezoneOffsetMinutes) || !validOffset(currentTimezoneOffsetMinutes)) return Object.freeze({ status: "BLOCKED", idempotencyKey: null, code: "timezone-offset-invalid" });
  if (expectedTimezoneOffsetMinutes !== currentTimezoneOffsetMinutes) return Object.freeze({ status: "TIMEZONE_REVIEW_REQUIRED", idempotencyKey: null, code: "timezone-offset-changed" });
  if (activeRun || ["pending", "running", "interrupted"].includes(previousRun?.status)) return Object.freeze({ status: "PREVIOUS_RUN_UNFINISHED", idempotencyKey: null, code: "previous-run-incomplete" });
  const due = parseInstant(dueAt);
  const current = parseInstant(now);
  if (!due || !current || !Number.isSafeInteger(maxDelayMs) || maxDelayMs < 0) return Object.freeze({ status: "BLOCKED", idempotencyKey: null, code: "run-time-invalid" });
  const idempotencyKey = `${schedule.id}:${due.toISOString()}`;
  if (previousRun?.idempotencyKey === idempotencyKey) return Object.freeze({ status: "DUPLICATE_BLOCKED", idempotencyKey, code: "schedule-run-already-seen" });
  if (current < due) return Object.freeze({ status: "NOT_DUE", idempotencyKey, code: null });
  if (current.getTime() - due.getTime() > maxDelayMs) return Object.freeze({ status: "DELAYED_REVIEW_REQUIRED", idempotencyKey, code: "schedule-run-delayed" });
  return Object.freeze({ status: "READY_SYNTHETIC", idempotencyKey, code: null, autoExecution: false });
}

export function createVirtualBackupScheduler() {
  const claims = new Set();
  return Object.freeze({
    claim(input) {
      const result = evaluateSyntheticBackupRun(input);
      if (result.status !== "READY_SYNTHETIC") return result;
      if (claims.has(result.idempotencyKey)) return Object.freeze({ ...result, status: "DUPLICATE_BLOCKED", code: "concurrent-schedule-claim" });
      claims.add(result.idempotencyKey);
      return Object.freeze({ ...result, status: "CLAIMED_SYNTHETIC" });
    },
    release(idempotencyKey) {
      return claims.delete(idempotencyKey);
    },
  });
}

export function createRetentionDryRun(backups, { now, retentionDays, maxBackups, maxStorageBytes } = {}) {
  const nowDate = parseInstant(now);
  if (!Array.isArray(backups) || backups.length > 10_000 || !nowDate || !Number.isSafeInteger(retentionDays) || retentionDays < 0
    || !Number.isSafeInteger(maxBackups) || maxBackups < 0 || !Number.isSafeInteger(maxStorageBytes) || maxStorageBytes < 0) {
    return Object.freeze({ valid: false, errors: Object.freeze(["retention-input-invalid"]), plannedDelete: Object.freeze([]), protected: Object.freeze([]), excluded: Object.freeze([]), reclaimedBytes: 0, deleteAllowed: false, reviewRequired: true });
  }
  const ids = new Set();
  if (backups.some((backup) => {
    if (!backup || !FIXTURE_ID.test(backup.id ?? "") || ids.has(backup.id) || !parseInstant(backup.createdAt) || !Number.isSafeInteger(backup.sizeBytes) || backup.sizeBytes < 0) return true;
    ids.add(backup.id);
    return false;
  })) {
    return Object.freeze({ valid: false, errors: Object.freeze(["backup-fixture-invalid"]), plannedDelete: Object.freeze([]), protected: Object.freeze([]), excluded: Object.freeze([]), reclaimedBytes: 0, deleteAllowed: false, reviewRequired: true });
  }

  const ordered = [...backups].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const protectedItems = ordered.filter((backup) => backup.protected === true || backup.retainManually === true);
  const excluded = ordered.filter((backup) => backup.excluded === true || backup.status === "incomplete" || backup.status === "failed");
  const protectedIds = new Set(protectedItems.map((backup) => backup.id));
  const excludedIds = new Set(excluded.map((backup) => backup.id));
  const eligible = ordered.filter((backup) => !protectedIds.has(backup.id) && !excludedIds.has(backup.id));
  const selected = new Set();
  const cutoff = nowDate.getTime() - retentionDays * 86_400_000;
  for (const backup of eligible) if (Date.parse(backup.createdAt) < cutoff) selected.add(backup.id);

  const remaining = () => ordered.filter((backup) => !selected.has(backup.id)).length;
  for (const backup of eligible) {
    if (remaining() <= maxBackups) break;
    selected.add(backup.id);
  }
  const remainingBytes = () => ordered.filter((backup) => !selected.has(backup.id)).reduce((sum, backup) => sum + backup.sizeBytes, 0);
  for (const backup of eligible) {
    if (remainingBytes() <= maxStorageBytes) break;
    selected.add(backup.id);
  }

  const plannedDelete = ordered.filter((backup) => selected.has(backup.id)).map((backup) => Object.freeze({ id: backup.id, sizeBytes: backup.sizeBytes, reason: Date.parse(backup.createdAt) < cutoff ? "retention-expired" : "count-or-size-limit" }));
  const deletedBytes = plannedDelete.reduce((sum, backup) => sum + backup.sizeBytes, 0);
  const protectedRows = protectedItems.map((backup) => Object.freeze({ id: backup.id, reason: backup.protected ? "protected" : "manual-retain" }));
  const excludedRows = excluded.map((backup) => Object.freeze({ id: backup.id, reason: backup.excluded ? "explicitly-excluded" : "incomplete-or-failed" }));
  const unmetLimits = remaining() > maxBackups || remainingBytes() > maxStorageBytes;
  return Object.freeze({
    valid: true,
    errors: Object.freeze([]),
    plannedDelete: Object.freeze(plannedDelete),
    protected: Object.freeze(protectedRows),
    excluded: Object.freeze(excludedRows),
    reclaimedBytes: deletedBytes,
    projectedCount: remaining(),
    projectedBytes: remainingBytes(),
    unmetLimits,
    deleteAllowed: false,
    reviewRequired: plannedDelete.length > 0 || unmetLimits,
  });
}
