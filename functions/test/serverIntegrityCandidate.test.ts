import assert from "node:assert/strict";
import { test } from "node:test";
import type { VerifiedActor } from "../src/auth/verifiedActor.js";
import type { TrustedTransaction, TrustedTransactionRunner } from "../src/repositories/trustedTransaction.js";
import {
  CandidateError, createCandidateTimetableRow, deactivateCandidatePeriod,
  type CandidateAuthority, type CandidateDependencies, updateCandidateTimetableRow, deleteCandidateTimetableRow,
} from "../src/candidates/timetableIntegrityCandidate.js";
import { resolveSchoolTimetableScopeCandidate } from "../src/candidates/schoolTimetableScopeCandidate.js";
import { createCandidateTimetableCommandAdapter } from "../src/candidates/timetableCommandAdapter.js";
import type { AuthorizationContext } from "../src/authz/authorizationTypes.js";

type Snapshot = { exists: boolean; data?: Record<string, unknown> };
type Write = { kind: "create" | "update"; path: readonly string[]; data: Record<string, unknown> } | { kind: "delete"; path: readonly string[] };
const pathKey = (parts: readonly string[]) => parts.join("/");
class MemoryTransaction implements TrustedTransaction {
  readonly now = "2030-01-01T00:00:00.000Z";
  readonly writes: Write[] = [];
  constructor(private readonly state: Map<string, Record<string, unknown>>) {}
  async get(path: readonly string[]): Promise<Snapshot> {
    const value = this.state.get(pathKey(path));
    return value ? { exists: true, data: structuredClone(value) } : { exists: false };
  }
  async queryEqual(path: readonly string[], field: string, value: string | number | boolean) {
    const prefix = pathKey(path) + "/";
    return [...this.state.entries()].filter(([key, data]) => key.startsWith(prefix) && data[field] === value)
      .map(([, data]) => ({ exists: true, data: structuredClone(data) }));
  }
  create(path: readonly string[], data: Readonly<Record<string, unknown>>) {
    this.writes.push({ kind: "create", path, data: structuredClone(data) });
  }
  set(path: readonly string[], data: Readonly<Record<string, unknown>>) {
    this.writes.push({ kind: "create", path, data: structuredClone(data) });
  }
  update(path: readonly string[], data: Readonly<Record<string, unknown>>) {
    this.writes.push({ kind: "update", path, data: structuredClone(data) });
  }
  delete(path: readonly string[]) { this.writes.push({ kind: "delete", path }); }
  commit() {
    for (const write of this.writes) {
      const key = pathKey(write.path);
      if (write.kind === "create" && this.state.has(key)) throw new Error("already-exists");
      if (write.kind === "update" && !this.state.has(key)) throw new Error("not-found");
    }
    for (const write of this.writes) {
      const key = pathKey(write.path);
      if (write.kind === "delete") this.state.delete(key);
      else this.state.set(key, { ...(write.kind === "update" ? this.state.get(key) : {}), ...write.data });
    }
  }
}
class MemoryRunner implements TrustedTransactionRunner {
  readonly state = new Map<string, Record<string, unknown>>();
  private serial: Promise<unknown> = Promise.resolve();
  readonly seed = (path: string[], value: Record<string, unknown>) => this.state.set(pathKey(path), structuredClone(value));
  readonly read = (path: string[]) => this.state.get(pathKey(path));
  run<T>(callback: (transaction: TrustedTransaction) => Promise<T>): Promise<T> {
    const next = this.serial.then(async () => {
      const tx = new MemoryTransaction(this.state);
      const result = await callback(tx);
      tx.commit();
      return result;
    });
    this.serial = next.catch(() => undefined);
    return next;
  }
}
const actor: VerifiedActor = {
  uid: "teacher-a",
  auth: { tokenVerified: true, authTime: 1, issuedAt: 1, expiresAt: 2, emailVerified: true, disabled: false, provider: "password", mfaEvidence: "absent" },
  authority: { uidSource: "firebase-auth", emailVerifiedSource: "firebase-auth", disabledSource: "firebase-auth", mfaSource: "firebase-auth-token" },
  request: { requestId: "request-auth" }, authorizationStatus: "unresolved",
};
const managerAuthority: CandidateAuthority = {
  state: "ACTIVE", workspaceId: "ws-a", membershipActive: true, role: "manager", mode: "academy",
  systemOwnerActive: false, assignments: [],
};
function setup(authority: CandidateAuthority = managerAuthority): { runner: MemoryRunner; deps: CandidateDependencies } {
  const runner = new MemoryRunner();
  runner.seed(["workspaces", "ws-a"], { workspaceId: "ws-a", operationMode: "academy" });
  runner.seed(["workspaces", "ws-a", "timetableSets", "set-a"], { workspaceId: "ws-a", id: "set-a", status: "active" });
  runner.seed(["workspaces", "ws-a", "periodTimes", "period-a"], {
    workspaceId: "ws-a", timetableSetId: "set-a", period: "1교시", active: true,
  });
  runner.seed(["workspaces", "ws-a", "timetableIntegrity", "control"], {
    schemaVersion: 1, state: "active", inventoryVerified: true, directWritesFenced: true, revision: 0,
  });
  return { runner, deps: { runner, resolveAuthority: async (_tx, _actor, workspaceId) => ({ ...authority, workspaceId }), nowMs: () => 1_800_000_000_000 } };
}
const rowInput = (requestId = "create-1", row: Record<string, unknown> = { subject: "국어" }) => ({
  workspaceId: "ws-a", setId: "set-a", periodId: "period-a", day: "월", requestId, row,
});
const periodInput = (requestId = "period-1") => ({ workspaceId: "ws-a", setId: "set-a", periodId: "period-a", requestId });
async function expectCode(operation: Promise<unknown> | (() => unknown), code: string) {
  await assert.rejects(Promise.resolve().then(() => typeof operation === "function" ? operation() : operation),
    (error: unknown) => error instanceof CandidateError && error.code === code);
}

test("creates a canonical row, occupancy claim, fence revision, and idempotency record atomically", async () => {
  const { runner, deps } = setup();
  const result = await createCandidateTimetableRow(actor, rowInput(), deps);
  assert.equal(result.state, "created");
  assert.equal(runner.state.size, 7);
  const rows = [...runner.state.entries()].filter(([key]) => key.includes("/timetable/"));
  const cell = [...runner.state.entries()].find(([key]) => key.includes("/timetableCells/"));
  assert.equal(rows.length, 1);
  assert.equal(cell?.[1].state, "occupied");
  assert.equal(runner.read(["workspaces", "ws-a", "timetableIntegrity", "control"])?.revision, 1);
});

test("same request replays and changed payload cannot reuse its key", async () => {
  const { deps } = setup();
  const first = await createCandidateTimetableRow(actor, rowInput(), deps);
  const replay = await createCandidateTimetableRow(actor, rowInput(), deps);
  assert.equal(replay.replayed, true);
  assert.equal(replay.id, first.id);
  await expectCode(createCandidateTimetableRow(actor, rowInput("create-1", { subject: "수학" }), deps), "IDEMPOTENCY_KEY_REUSED");
});

test("two different writers cannot claim the same cell", async () => {
  const { deps } = setup();
  const results = await Promise.allSettled([
    createCandidateTimetableRow(actor, rowInput("create-a"), deps),
    createCandidateTimetableRow(actor, rowInput("create-b"), deps),
  ]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(results.filter((x) => x.status === "rejected").length, 1);
  assert.equal((results.find((x) => x.status === "rejected") as PromiseRejectedResult).reason.code, "DUPLICATE_CELL");
});

test("transaction retry resolves a downgraded role again and writes no stale-authority row", async () => {
  const { runner, deps } = setup();
  const membershipPath = ["workspaces", "ws-a", "members", actor.uid];
  runner.seed(membershipPath, { role: "manager", status: "active" });
  let callbackAttempts = 0;
  const retryRunner: TrustedTransactionRunner = {
    async run<T>(callback: (tx: TrustedTransaction) => Promise<T>): Promise<T> {
      if (callbackAttempts === 0) {
        callbackAttempts += 1;
        const firstSnapshot = new Map([...runner.state.entries()].map(([key, value]) => [key, structuredClone(value)]));
        await callback(new MemoryTransaction(firstSnapshot));
        runner.read(membershipPath)!.role = "viewer";
      }
      callbackAttempts += 1;
      const retryTx = new MemoryTransaction(runner.state);
      const result = await callback(retryTx);
      retryTx.commit();
      return result;
    },
  };
  const retryDeps: CandidateDependencies = {
    ...deps,
    runner: retryRunner,
    resolveAuthority: async (_tx, _actor, workspaceId) => ({
      ...managerAuthority, workspaceId, role: runner.read(membershipPath)?.role as CandidateAuthority["role"],
    }),
  };
  await expectCode(createCandidateTimetableRow(actor, rowInput("role-retry"), retryDeps), "PERMISSION_DENIED");
  assert.equal(callbackAttempts, 2);
  assert.equal([...runner.state.keys()].some((key) => key.includes("/timetable/")), false);
  assert.equal([...runner.state.keys()].some((key) => key.includes("/timetableCells/")), false);
});

test("legacy arbitrary-ID row blocks rather than being overwritten", async () => {
  const { runner, deps } = setup();
  runner.seed(["workspaces", "ws-a", "timetable", "legacy-random-998"], {
    id: "legacy-random-998", workspaceId: "ws-a", setId: "set-a", day: "월", period: "1교시", subject: "기존",
  });
  await expectCode(createCandidateTimetableRow(actor, rowInput(), deps), "DUPLICATE_CELL");
});

test("unverified inventory or unfenced legacy writers keep the operation closed", async () => {
  const { runner, deps } = setup();
  runner.seed(["workspaces", "ws-a", "timetableIntegrity", "control"], {
    schemaVersion: 1, state: "active", inventoryVerified: false, directWritesFenced: false, revision: 0,
  });
  await expectCode(createCandidateTimetableRow(actor, rowInput(), deps), "INTEGRITY_GATE_CLOSED");
});

test("missing, inactive, cross-set period and program references fail closed", async () => {
  const a = setup();
  await expectCode(createCandidateTimetableRow(actor, { ...rowInput(), periodId: "missing" }, a.deps), "PERIOD_REFERENCE_INVALID");
  const b = setup();
  b.runner.seed(["workspaces", "ws-a", "periodTimes", "period-a"], {
    workspaceId: "ws-a", timetableSetId: "set-a", period: "1교시", active: false,
  });
  await expectCode(createCandidateTimetableRow(actor, rowInput(), b.deps), "PERIOD_INACTIVE");
  const c = setup();
  c.runner.seed(["workspaces", "ws-a", "periodTimes", "period-a"], {
    workspaceId: "ws-a", timetableSetId: "other-set", period: "1교시",
  });
  await expectCode(createCandidateTimetableRow(actor, rowInput(), c.deps), "PERIOD_REFERENCE_INVALID");
  const d = setup();
  d.runner.seed(["workspaces", "ws-a", "timetableSets", "set-a"], { workspaceId: "ws-a", status: "active", programId: "program-x" });
  await expectCode(createCandidateTimetableRow(actor, rowInput(), d.deps), "PROGRAM_BINDING_UNVERIFIABLE");
  const e = setup();
  e.runner.seed(["workspaces", "ws-a", "timetableSets", "set-a"], { workspaceId: "ws-other", status: "active" });
  await expectCode(createCandidateTimetableRow(actor, rowInput(), e.deps), "WORKSPACE_MISMATCH");
});

test("invalid day, missing revision and unsupported row move fail closed without changing rows", async () => {
  const { runner, deps } = setup();
  await expectCode(() => createCandidateTimetableRow(actor, { ...rowInput("bad-day"), day: "Funday" }, deps), "INVALID_ARGUMENT");
  const created = await createCandidateTimetableRow(actor, rowInput(), deps);
  await expectCode(() => updateCandidateTimetableRow(actor, {
    workspaceId: "ws-a", setId: "set-a", periodId: "period-a", day: "월", rowId: created.id,
    expectedRevision: 0, requestId: "zero-revision", row: { subject: "다른 제목" },
  }, deps), "INVALID_ARGUMENT");
  await expectCode(() => updateCandidateTimetableRow(actor, {
    workspaceId: "ws-a", setId: "set-a", periodId: "period-a", day: "월", rowId: created.id,
    expectedRevision: 1, requestId: "unsupported-move", row: { subject: "다른 교시", periodId: "period-b" },
  }, deps), "INVALID_ARGUMENT");
  assert.equal(runner.read(["workspaces", "ws-a", "timetable", created.id])?.revision, 1);
});

test("create and period deactivation serialize without an orphan window", async () => {
  const { deps } = setup();
  const results = await Promise.allSettled([
    createCandidateTimetableRow(actor, rowInput("racing-create"), deps),
    deactivateCandidatePeriod(actor, periodInput("racing-deactivate"), deps),
  ]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  const rejected = results.find((x) => x.status === "rejected") as PromiseRejectedResult;
  assert.ok(["PERIOD_IN_USE", "PERIOD_INACTIVE"].includes(rejected.reason.code));
});

test("school teacher scope requires exact active class-subject assignment and canonical registry evidence", () => {
  const context: AuthorizationContext = {
    actor, operation: "timetable.write", global: { systemOwner: { state: "NOT_OWNER" } },
    workspace: { workspaceId: "ws-a", membership: { state: "ACTIVE", role: "teacher", source: "invite" }, role: "teacher" },
    capability: { resolution: "unresolved" }, assignment: { resolution: "unresolved" }, resolution: "complete",
  };
  const assignment = {
    schemaVersion: 1, workspaceId: "ws-a", teacherUid: actor.uid, target: { type: "class_subject", classId: "class-a", subjectId: "subject-a" },
    status: "active", source: "manual_admin", createdAt: 1, updatedAt: 1, createdBy: "manager-a", validFrom: 1, validUntil: 2_000_000_000_000,
  };
  const base = { context, workspaceId: "ws-a", classId: "class-a", subjectId: "subject-a", assignments: [assignment],
    classRegistryState: "ACTIVE" as const, subjectRegistryState: "ACTIVE" as const, nowMs: 1_800_000_000_000 };
  assert.equal(resolveSchoolTimetableScopeCandidate(base).decision, "ALLOW_CANDIDATE");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, classId: "class-b" }).decision, "DENY");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, subjectRegistryState: "UNVERIFIABLE" }).decision, "UNVERIFIABLE");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, assignments: [{ ...assignment, status: "inactive" }] }).reasonCode, "ASSIGNMENT_INACTIVE");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, assignments: [{ ...assignment, validUntil: 10 }] }).reasonCode, "ASSIGNMENT_EXPIRED");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, assignments: [{ ...assignment, workspaceId: "other" }] }).decision, "DENY");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, assignments: [{ ...assignment, target: { type: "class", classId: "class-a" } }] }).reasonCode, "ASSIGNMENT_MISMATCH");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, assignments: [assignment,
    { ...assignment, target: { type: "class_subject", classId: "class-b", subjectId: "subject-b" } }] }).decision, "ALLOW_CANDIDATE");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, classId: "class-a", subjectId: "subject-b",
    assignments: [{ ...assignment, target: { type: "class_subject", classId: "class-a", subjectId: "subject-a" } }] }).reasonCode, "ASSIGNMENT_MISMATCH");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, classId: "class-b", subjectId: "subject-a",
    assignments: [{ ...assignment, target: { type: "class_subject", classId: "class-a", subjectId: "subject-a" } }] }).reasonCode, "ASSIGNMENT_MISMATCH");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base,
    assignments: [{ ...assignment, target: { type: "subject", subjectId: "subject-a" } }] }).reasonCode, "ASSIGNMENT_MISMATCH");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, context: { ...context, workspace: { workspaceId: "ws-a", membership: { state: "ACTIVE", role: "manager", source: "invite" }, role: "manager" } } }).reasonCode, "TEACHER_REQUIRED");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, classId: "class-a/other" }).reasonCode, "TARGET_INVALID");
});

test("school scope denies every non-teacher role and incomplete session authority", () => {
  const baseContext: AuthorizationContext = {
    actor, operation: "timetable.write", global: { systemOwner: { state: "NOT_OWNER" } },
    workspace: { workspaceId: "ws-a", membership: { state: "ACTIVE", role: "teacher", source: "invite" }, role: "teacher" },
    capability: { resolution: "unresolved" }, assignment: { resolution: "unresolved" }, resolution: "complete",
  };
  const assignment = {
    schemaVersion: 1, workspaceId: "ws-a", teacherUid: actor.uid,
    target: { type: "class_subject", classId: "class-a", subjectId: "subject-a" },
    status: "active", source: "manual_admin", createdAt: 1, updatedAt: 1, createdBy: "manager-a",
    validFrom: 1, validUntil: 2_000_000_000_000,
  };
  const base = { context: baseContext, workspaceId: "ws-a", classId: "class-a", subjectId: "subject-a", assignments: [assignment],
    classRegistryState: "ACTIVE" as const, subjectRegistryState: "ACTIVE" as const, nowMs: 1_800_000_000_000 };
  for (const role of ["super_manager", "manager", "normal", "viewer", "print_account"] as const) {
    const context: AuthorizationContext = { ...baseContext, workspace: { ...baseContext.workspace, membership: { state: "ACTIVE", role, source: "invite" }, role } };
    assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, context }).reasonCode, "TEACHER_REQUIRED", role);
  }
  const globalOwner = { ...baseContext, global: { systemOwner: { state: "ACTIVE" as const, source: "trusted_migration" as const } },
    workspace: { ...baseContext.workspace, membership: { state: "ACTIVE" as const, role: "manager" as const, source: "invite" as const }, role: "manager" as const } };
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, context: globalOwner }).reasonCode, "TEACHER_REQUIRED");
  const inactive = { ...baseContext, workspace: { ...baseContext.workspace, membership: { state: "INACTIVE" as const, role: "teacher" as const, source: "invite" }, role: "teacher" as const } };
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, context: inactive }).reasonCode, "MEMBERSHIP_REQUIRED");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, context: null }).reasonCode, "WORKSPACE_MISMATCH");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, workspaceId: "ws-other" }).reasonCode, "WORKSPACE_MISMATCH");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, assignments: [{ ...assignment, teacherUid: "other-teacher" }] }).reasonCode, "WORKSPACE_MISMATCH");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, classRegistryState: "MISSING" }).reasonCode, "REGISTRY_UNVERIFIABLE");
  assert.equal(resolveSchoolTimetableScopeCandidate({ ...base, subjectRegistryState: "INACTIVE" }).reasonCode, "REGISTRY_UNVERIFIABLE");
});

test("row update preserves unknown fields and idempotency replay survives the revision increment", async () => {
  const { runner, deps } = setup();
  const created = await createCandidateTimetableRow(actor, rowInput(), deps);
  const rowPath = ["workspaces", "ws-a", "timetable", created.id];
  runner.read(rowPath)!.legacyExtension = "preserve-me";
  const input = { workspaceId: "ws-a", setId: "set-a", periodId: "period-a", day: "월", rowId: created.id,
    expectedRevision: 1, requestId: "update-1", row: { subject: "수학" } };
  const first = await updateCandidateTimetableRow(actor, input, deps);
  const replay = await updateCandidateTimetableRow(actor, input, deps);
  assert.equal(first.state, "updated");
  assert.equal(replay.replayed, true);
  assert.equal(runner.read(rowPath)?.subject, "수학");
  assert.equal(runner.read(rowPath)?.legacyExtension, "preserve-me");
  await expectCode(updateCandidateTimetableRow(actor, { ...input, requestId: "update-stale" }, deps), "CONCURRENT_MODIFICATION");
});

test("row delete empties its occupancy claim and same cell can be recreated", async () => {
  const { runner, deps } = setup();
  const created = await createCandidateTimetableRow(actor, rowInput(), deps);
  const input = { workspaceId: "ws-a", setId: "set-a", periodId: "period-a", day: "월", rowId: created.id,
    expectedRevision: 1, requestId: "delete-1" };
  const deleted = await deleteCandidateTimetableRow(actor, input, deps);
  const replay = await deleteCandidateTimetableRow(actor, input, deps);
  assert.equal(deleted.state, "deleted");
  assert.equal(replay.replayed, true);
  assert.equal(runner.read(["workspaces", "ws-a", "timetable", created.id]), undefined);
  assert.equal(runner.read(["workspaces", "ws-a", "timetableCells", ""]), undefined);
  assert.equal((await createCandidateTimetableRow(actor, rowInput("create-again"), deps)).state, "created");
});

test("candidate command adapter routes row operations through the transaction candidate", async () => {
  const { runner, deps } = setup();
  const execute = createCandidateTimetableCommandAdapter(actor, deps);
  const created = await execute({ kind: "row.create", input: rowInput("adapter-create") }) as { id: string; state: string };
  assert.equal(created.state, "created");
  assert.equal(runner.read(["workspaces", "ws-a", "timetable", created.id])?.subject, "국어");
});

test("candidate command adapter fails closed for period and set operations without handlers", async () => {
  const { deps } = setup();
  const execute = createCandidateTimetableCommandAdapter(actor, deps);
  await assert.rejects(execute({ kind: "period.add", input: { workspaceId: "ws-a" } }),
    (error: unknown) => error instanceof CandidateError && error.code === "CANDIDATE_HANDLER_UNAVAILABLE");
  await assert.rejects(execute({ kind: "period.update-time", input: { workspaceId: "ws-a" } }),
    (error: unknown) => error instanceof CandidateError && error.code === "CANDIDATE_HANDLER_UNAVAILABLE");
  await assert.rejects(execute({ kind: "set.manage", action: "archive", input: { workspaceId: "ws-a" } }),
    (error: unknown) => error instanceof CandidateError && error.code === "CANDIDATE_HANDLER_UNAVAILABLE");
});

test("candidate command adapter keeps extension payloads explicit and binds actor outside the request", async () => {
  const { deps } = setup();
  const received: Array<{ operation: string; uid: string; input: Readonly<Record<string, unknown>> }> = [];
  const execute = createCandidateTimetableCommandAdapter(actor, deps, {
    addPeriod: async (verifiedActor, input) => { received.push({ operation: "add-period", uid: verifiedActor.uid, input }); return { state: "candidate" }; },
    updatePeriodTime: async (verifiedActor, input) => { received.push({ operation: "update-period-time", uid: verifiedActor.uid, input }); return { state: "candidate" }; },
    manageSet: async (verifiedActor, action, input) => { received.push({ operation: `set-${action}`, uid: verifiedActor.uid, input }); return { state: "candidate" }; },
  });
  const add = { workspaceId: "ws-a", setId: "set-a", requestId: "adapter-period-add" };
  const editTime = { workspaceId: "ws-a", periodId: "period-a", requestId: "adapter-period-time", start: "09:00" };
  const setUpdate = { workspaceId: "ws-a", setId: "set-a", requestId: "adapter-set-update", name: "합성" };
  await execute({ kind: "period.add", input: add });
  await execute({ kind: "period.update-time", input: editTime });
  await execute({ kind: "set.manage", action: "update", input: setUpdate });
  assert.deepEqual(received.map(({ operation, uid }) => [operation, uid]), [
    ["add-period", actor.uid], ["update-period-time", actor.uid], ["set-update", actor.uid],
  ]);
  assert.deepEqual(received.map(({ input }) => input), [add, editTime, setUpdate]);
});
test("school candidate row writes require assigned teacher and canonical target verification", async () => {
  const authority: CandidateAuthority = {
    state: "ACTIVE", workspaceId: "ws-a", membershipActive: true, role: "teacher", mode: "school",
    systemOwnerActive: false, assignments: [{ workspaceId: "ws-a", teacherUid: actor.uid, classId: "class-a", subjectId: "subject-a", status: "active", validUntil: 2_000_000_000_000 }],
  };
  const { runner, deps } = setup(authority);
  deps.verifySchoolTarget = async (_tx, _workspaceId, classId, subjectId) => classId === "class-a" && subjectId === "subject-a";
  const created = await createCandidateTimetableRow(actor, rowInput("school-create", { subject: "국어", classId: "class-a", subjectId: "subject-a" }), deps);
  assert.equal(created.state, "created");
  const updated = await updateCandidateTimetableRow(actor, {
    workspaceId: "ws-a", setId: "set-a", periodId: "period-a", day: "월", rowId: created.id,
    expectedRevision: 1, requestId: "school-update", row: { subject: "수학", classId: "class-a", subjectId: "subject-a" },
  }, deps);
  assert.equal(updated.state, "updated");
  await expectCode(createCandidateTimetableRow(actor, rowInput("school-forged", { subject: "과학", classId: "class-b", subjectId: "subject-a" }), deps), "ASSIGNMENT_NOT_VERIFIED");
  await expectCode(updateCandidateTimetableRow(actor, {
    workspaceId: "ws-a", setId: "set-a", periodId: "period-a", day: "월", rowId: created.id,
    expectedRevision: 2, requestId: "school-move", row: { subject: "수학", classId: "class-b", subjectId: "subject-a" },
  }, deps), "ASSIGNMENT_NOT_VERIFIED");
});
