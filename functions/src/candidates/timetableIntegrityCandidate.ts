import { createHash } from "node:crypto";
import type { VerifiedActor } from "../auth/verifiedActor.js";
import type { TrustedTransaction, TrustedTransactionRunner } from "../repositories/trustedTransaction.js";
import { buildWorkspaceAuthorizationContextWithOwnerOverride } from "../authz/authorizationContext.js";
import { createTeacherAssignmentRepository } from "../teacherAssignments/teacherAssignmentRepository.js";
import { parseCanonicalTeacherAssignment } from "../teacherAssignments/teacherAssignmentContract.js";
import { createEntityRegistryRepository } from "../registries/entityRegistryRepository.js";
import { isValidDocumentId } from "../authz/resolverUtils.js";

export type CandidateMode = "personal" | "academy" | "school" | "unknown";
export type CandidateRole = "system_owner" | "super_manager" | "manager" | "teacher" | "normal" | "viewer" | "print_account";
export interface CandidateAssignment {
  workspaceId: string; teacherUid: string; classId: string; subjectId: string;
  status: "active" | "inactive"; validFrom?: number | null; validUntil?: number | null;
}
export interface CandidateAuthority {
  state: "ACTIVE" | "DENIED" | "UNVERIFIABLE"; workspaceId: string; membershipActive: boolean;
  role: CandidateRole | null; mode: CandidateMode; systemOwnerActive: boolean;
  assignments: readonly CandidateAssignment[];
}
export interface CandidateDependencies {
  runner: TrustedTransactionRunner;
  resolveAuthority(tx: TrustedTransaction, actor: VerifiedActor, workspaceId: string): Promise<CandidateAuthority>;
  verifySchoolTarget?(tx: TrustedTransaction, workspaceId: string, classId: string, subjectId: string): Promise<boolean>;
  nowMs?: () => number;
}
export interface CandidateRowInput {
  workspaceId: string; setId: string; periodId: string; day: string; requestId: string;
  row: Readonly<Record<string, unknown>>;
}
export interface CandidatePeriodInput { workspaceId: string; setId: string; periodId: string; requestId: string }
export interface CandidateResult { replayed: boolean; id: string; state: "created" | "updated" | "deleted" | "deactivated" }
export class CandidateError extends Error {
  constructor(readonly code: string) { super("Timetable candidate rejected the request."); this.name = "CandidateError"; }
}
function reject(code: string): never { throw new CandidateError(code); }
const idOk = (x: unknown): x is string => typeof x === "string" && isValidDocumentId(x);
const DAYS = new Set(["월", "화", "수", "목", "금", "토", "일"]);
const FIELDS = new Set(["subject", "name", "teacher", "room", "location", "seat", "memo", "classId", "subjectId"]);

function assertActor(actor: VerifiedActor) {
  if (!actor || !idOk(actor.uid) || actor.auth?.tokenVerified !== true || actor.auth.disabled !== false
    || actor.authority?.uidSource !== "firebase-auth" || actor.authorizationStatus !== "unresolved") reject("AUTHENTICATION_FAILED");
}
function assertIds(input: CandidateRowInput | CandidatePeriodInput) {
  if (!idOk(input.workspaceId) || !idOk(input.setId) || !idOk(input.periodId) || !idOk(input.requestId)) reject("INVALID_ARGUMENT");
}
function periodNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 99) return value;
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{1,2})(?:교시)?$/);
  return match ? Number(match[1]) : null;
}
const sha = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const docPath = (workspaceId: string, collection: string, id: string) => ["workspaces", workspaceId, collection, id] as const;
const controlPath = (workspaceId: string) => docPath(workspaceId, "timetableIntegrity", "control");
const requestPath = (workspaceId: string, requestId: string) => docPath(workspaceId, "timetableOperationRequests", requestId);

function assertAuthority(a: CandidateAuthority, actor: VerifiedActor, workspaceId: string, row?: Readonly<Record<string, unknown>>, now = Date.now()): boolean {
  if (a.state !== "ACTIVE" || a.workspaceId !== workspaceId) reject("WORKSPACE_MISMATCH");
  if (!a.membershipActive) reject("MEMBERSHIP_INACTIVE");
  if (!a.role) reject("PERMISSION_DENIED");
  const role = a.role;
  if (["normal", "viewer", "print_account"].includes(role)) reject("PERMISSION_DENIED");
  if (role === "system_owner" && !a.systemOwnerActive) reject("PERMISSION_DENIED");
  if (a.mode === "unknown") reject("SCOPE_UNVERIFIABLE");
  if (a.mode !== "school") {
    if (!["system_owner", "super_manager", "manager"].includes(role)) reject("PERMISSION_DENIED");
    return false;
  }
  if (role !== "teacher" || !row || !idOk(row.classId) || !idOk(row.subjectId)) reject("SCHOOL_SCOPE_UNVERIFIABLE");
  const targetRow = row;
  const match = a.assignments.some((x) => x.workspaceId === workspaceId && x.teacherUid === actor.uid
    && x.classId === targetRow.classId && x.subjectId === targetRow.subjectId && x.status === "active"
    && (x.validFrom == null || now >= x.validFrom) && (x.validUntil == null || now <= x.validUntil));
  if (!match) reject("ASSIGNMENT_NOT_VERIFIED");
  return true;
}
function patchOf(row: Readonly<Record<string, unknown>>, school: boolean): Readonly<Record<string, unknown>> {
  if (!row || typeof row !== "object" || Array.isArray(row) || Object.keys(row).some((k) => !FIELDS.has(k))) reject("INVALID_ARGUMENT");
  for (const [key, value] of Object.entries(row)) {
    if (typeof value !== "string" || value.length > (key === "memo" ? 2000 : 240)) reject("INVALID_ARGUMENT");
  }
  if (!String(row.subject ?? row.name ?? "").trim()) reject("INVALID_ARGUMENT");
  if (school && (!idOk(row.classId) || !idOk(row.subjectId))) reject("SCHOOL_SCOPE_UNVERIFIABLE");
  return Object.freeze({ ...row });
}
function gate(data: Record<string, unknown> | undefined): number {
  if (!data || data.schemaVersion !== 1 || data.state !== "active" || data.inventoryVerified !== true
    || data.directWritesFenced !== true || !Number.isInteger(data.revision) || Number(data.revision) < 0) reject("INTEGRITY_GATE_CLOSED");
  return Number(data.revision);
}
function assertSet(data: Record<string, unknown>, workspaceId: string) {
  if ((data.workspaceId && data.workspaceId !== workspaceId) || (data.workspace_id && data.workspace_id !== workspaceId)) reject("WORKSPACE_MISMATCH");
  if (data.status !== "active" || data.archived === true || data.deleted === true) reject("SET_INACTIVE");
  if (typeof data.programId === "string" && data.programId.trim()) reject("PROGRAM_BINDING_UNVERIFIABLE");
}
function assertPeriod(data: Record<string, unknown>, setId: string): number {
  const bindings = [data.timetableSetId, data.setId, data.scheduleSetId].filter((x) => typeof x === "string" && x.length > 0);
  if (new Set(bindings).size !== 1 || bindings[0] !== setId) reject("PERIOD_REFERENCE_INVALID");
  if (data.active === false || data.deleted === true || data.status === "inactive" || data.status === "deleted") reject("PERIOD_INACTIVE");
  const n = periodNumber(data.periodNumber ?? data.period ?? data.id);
  if (n === null) reject("PERIOD_REFERENCE_INVALID");
  return n;
}
function inspectReplay(s: { exists: boolean; data?: Record<string, unknown> }, actor: VerifiedActor, operation: string, payloadHash: string): CandidateResult | null {
  if (!s.exists) return null;
  const d = s.data;
  if (!d || d.actorUid !== actor.uid || d.operation !== operation || d.payloadHash !== payloadHash || typeof d.resultId !== "string") reject("IDEMPOTENCY_KEY_REUSED");
  if (!["created", "updated", "deleted", "deactivated"].includes(String(d.state))) reject("IDEMPOTENCY_RECORD_MALFORMED");
  return Object.freeze({ replayed: true, id: String(d.resultId), state: d.state as CandidateResult["state"] });
}
async function queryRows(tx: TrustedTransaction, workspaceId: string, setId: string) {
  const p = ["workspaces", workspaceId, "timetable"] as const;
  const groups = await Promise.all(["setId", "timetableSetId", "scheduleSetId"].map((field) => tx.queryEqual(p, field, setId)));
  const out = new Map<string, Record<string, unknown>>();
  for (const group of groups) for (const item of group) if (item.exists && item.data) out.set(String(item.data.id ?? JSON.stringify(item.data)), item.data);
  return [...out.values()];
}
function rowBinding(d: Record<string, unknown>): string | null {
  const ids = [...new Set([d.setId, d.timetableSetId, d.scheduleSetId].filter((x) => typeof x === "string" && x.length > 0))];
  return ids.length === 1 ? String(ids[0]) : ids.length === 0 ? null : "!conflict!";
}
function existingCell(row: Record<string, unknown>, setId: string, day: string, n: number): boolean {
  const binding = rowBinding(row);
  if (binding === "!conflict!") reject("LEGACY_ROW_AMBIGUOUS");
  if (binding !== setId) return false;
  const rowDay = row.day ?? row.weekday ?? row.dayName;
  const rowPeriod = periodNumber(row.period ?? row.periodLabel ?? row.periodNumber);
  if (typeof rowDay !== "string" || !DAYS.has(rowDay) || rowPeriod === null) reject("LEGACY_ROW_AMBIGUOUS");
  return rowDay === day && rowPeriod === n;
}
function existingPeriodRow(row: Record<string, unknown>, setId: string, n: number): boolean {
  const binding = rowBinding(row);
  if (binding === "!conflict!") reject("LEGACY_ROW_AMBIGUOUS");
  if (binding !== setId) return false;
  const rowPeriod = periodNumber(row.period ?? row.periodLabel ?? row.periodNumber);
  if (rowPeriod === null) reject("LEGACY_ROW_AMBIGUOUS");
  return rowPeriod === n;
}

export function createCandidateTimetableRow(actor: VerifiedActor, input: CandidateRowInput, deps: CandidateDependencies): Promise<CandidateResult> {
  assertActor(actor); assertIds(input);
  if (!DAYS.has(input.day)) reject("INVALID_ARGUMENT");
  const patchHash = sha(JSON.stringify(input.row));
  const payloadHash = sha(JSON.stringify(["row.create", input.setId, input.periodId, input.day, patchHash]));
  return deps.runner.run(async (tx) => {
    // Authority and the write fence are reread inside every transaction retry.
    const authority = await deps.resolveAuthority(tx, actor, input.workspaceId);
    const school = assertAuthority(authority, actor, input.workspaceId, input.row, deps.nowMs?.());
    const rowPatch = patchOf(input.row, school);
    if (school && (!deps.verifySchoolTarget || !await deps.verifySchoolTarget(tx, input.workspaceId, String(input.row.classId), String(input.row.subjectId)))) reject("SCHOOL_SCOPE_UNVERIFIABLE");
    const [workspace, set, period, control, request] = await Promise.all([
      tx.get(["workspaces", input.workspaceId]), tx.get(docPath(input.workspaceId, "timetableSets", input.setId)),
      tx.get(docPath(input.workspaceId, "periodTimes", input.periodId)), tx.get(controlPath(input.workspaceId)),
      tx.get(requestPath(input.workspaceId, input.requestId)),
    ]);
    const replay = inspectReplay(request, actor, "row.create", payloadHash);
    if (replay) return replay;
    if (!workspace.exists || !workspace.data || !set.exists || !set.data) reject("SET_REFERENCE_INVALID");
    if (!period.exists || !period.data) reject("PERIOD_REFERENCE_INVALID");
    assertSet(set.data, input.workspaceId);
    const n = assertPeriod(period.data, input.setId);
    const revision = gate(control.data);
    const tuple = JSON.stringify([input.workspaceId, input.setId, input.day, n]);
    const cellId = sha(tuple);
    const rowId = "cell-" + cellId.slice(0, 48);
    const [cell, existing, rows] = await Promise.all([
      tx.get(docPath(input.workspaceId, "timetableCells", cellId)),
      tx.get(docPath(input.workspaceId, "timetable", rowId)),
      queryRows(tx, input.workspaceId, input.setId),
    ]);
    if ((cell.exists && cell.data?.state !== "empty") || existing.exists || rows.some((r) => existingCell(r, input.setId, input.day, n))) reject("DUPLICATE_CELL");
    if (cell.exists && (cell.data?.workspaceId !== input.workspaceId || cell.data?.setId !== input.setId || cell.data?.day !== input.day || cell.data?.periodNumber !== n)) reject("CELL_STATE_CONFLICT");
    const now = tx.now;
    tx.create(docPath(input.workspaceId, "timetable", rowId), {
      ...rowPatch, id: rowId, workspaceId: input.workspaceId, workspace_id: input.workspaceId,
      setId: input.setId, timetableSetId: input.setId, periodId: input.periodId, day: input.day,
      period: n + "교시", periodNumber: n, revision: 1, integrityProtocolVersion: 1, createdByUid: actor.uid, createdAt: now, updatedAt: now,
    });
    const cellClaim = {
      schemaVersion: 1, state: "occupied", workspaceId: input.workspaceId, setId: input.setId,
      periodId: input.periodId, day: input.day, periodNumber: n, rowId,
      revision: Number(cell.data?.revision ?? 0) + 1, updatedAt: now,
    };
    if (cell.exists) tx.update(docPath(input.workspaceId, "timetableCells", cellId), cellClaim);
    else tx.create(docPath(input.workspaceId, "timetableCells", cellId), cellClaim);
    tx.update(controlPath(input.workspaceId), { revision: revision + 1, updatedAt: now });
    tx.create(requestPath(input.workspaceId, input.requestId), {
      schemaVersion: 1, actorUid: actor.uid, operation: "row.create", payloadHash, resultId: rowId, state: "created", createdAt: now,
    });
    return Object.freeze({ replayed: false, id: rowId, state: "created" });
  });
}

export function deactivateCandidatePeriod(actor: VerifiedActor, input: CandidatePeriodInput, deps: CandidateDependencies): Promise<CandidateResult> {
  assertActor(actor); assertIds(input);
  const payloadHash = sha(JSON.stringify(["period.deactivate", input.setId, input.periodId]));
  return deps.runner.run(async (tx) => {
    const authority = await deps.resolveAuthority(tx, actor, input.workspaceId);
    assertAuthority(authority, actor, input.workspaceId, undefined, deps.nowMs?.());
    const [workspace, set, period, control, request] = await Promise.all([
      tx.get(["workspaces", input.workspaceId]), tx.get(docPath(input.workspaceId, "timetableSets", input.setId)),
      tx.get(docPath(input.workspaceId, "periodTimes", input.periodId)), tx.get(controlPath(input.workspaceId)),
      tx.get(requestPath(input.workspaceId, input.requestId)),
    ]);
    const replay = inspectReplay(request, actor, "period.deactivate", payloadHash);
    if (replay) return replay;
    if (!workspace.exists || !workspace.data || !set.exists || !set.data) reject("SET_REFERENCE_INVALID");
    if (!period.exists || !period.data) reject("PERIOD_REFERENCE_INVALID");
    assertSet(set.data, input.workspaceId);
    const n = assertPeriod(period.data, input.setId);
    const revision = gate(control.data);
    const occupied = await tx.queryEqual(["workspaces", input.workspaceId, "timetableCells"], "periodId", input.periodId);
    if (occupied.some((x) => x.exists && x.data?.state !== "empty")) reject("PERIOD_IN_USE");
    const rows = await queryRows(tx, input.workspaceId, input.setId);
    if (rows.some((r) => existingPeriodRow(r, input.setId, n))) reject("PERIOD_IN_USE");
    const now = tx.now;
    tx.update(docPath(input.workspaceId, "periodTimes", input.periodId), { active: false, deleted: true, status: "inactive", updatedAt: now });
    tx.update(controlPath(input.workspaceId), { revision: revision + 1, updatedAt: now });
    tx.create(requestPath(input.workspaceId, input.requestId), {
      schemaVersion: 1, actorUid: actor.uid, operation: "period.deactivate", payloadHash, resultId: input.periodId, state: "deactivated", createdAt: now,
    });
    return Object.freeze({ replayed: false, id: input.periodId, state: "deactivated" });
  });
}

export function blockCandidateHardPeriodDelete(): never { return reject("HARD_DELETE_NOT_SUPPORTED"); }


/**
 * Canonical, transaction-backed authority resolver for the isolated candidate.
 * Call only after verifyActorFromRequest produced the actor. It intentionally
 * requires active membership even for system owners and has no school-manager
 * delegation. It is not an exported Cloud Function.
 */
export function createCanonicalCandidateDependencies(runner: TrustedTransactionRunner): CandidateDependencies {
  return {
    runner,
    async resolveAuthority(tx, actor, workspaceId) {
      const context = await buildWorkspaceAuthorizationContextWithOwnerOverride(
        actor, "timetable.write", workspaceId, { reader: { getDocument: (path) => tx.get(path) } },
      );
      const [workspace, settings, user] = await Promise.all([
        tx.get(["workspaces", workspaceId]),
        tx.get(["workspaces", workspaceId, "settings", "app"]),
        tx.get(["users", actor.uid]),
      ]);
      if (!workspace.exists || !workspace.data || !user.exists || !user.data
        || user.data.status !== "active" || user.data.disabled === true) {
        return { state: "UNVERIFIABLE", workspaceId, membershipActive: false, role: null, mode: "unknown", systemOwnerActive: false, assignments: [] };
      }
      const membership = context.workspace.membership;
      if (membership.state !== "ACTIVE" || context.workspace.workspaceId !== workspaceId) {
        return { state: "DENIED", workspaceId, membershipActive: false, role: null, mode: "unknown",
          systemOwnerActive: context.global.systemOwner.state === "ACTIVE", assignments: [] };
      }
      const nested = workspace.data.settings && typeof workspace.data.settings === "object"
        ? workspace.data.settings as Record<string, unknown> : {};
      const modeValue = String(workspace.data.operationMode || nested.operationMode || settings.data?.operationMode || "").replace(/-/g, "_");
      const mode: CandidateMode = modeValue === "personal" || modeValue === "academy" || modeValue === "school" ? modeValue : "unknown";
      const assignments: CandidateAssignment[] = [];
      if (membership.role === "teacher") {
        const snapshots = await createTeacherAssignmentRepository(tx).listForTeacher(workspaceId, actor.uid);
        for (const snapshot of snapshots) {
          const parsed = parseCanonicalTeacherAssignment(snapshot.data);
          if (parsed.state !== "VALID") {
            return { state: "UNVERIFIABLE", workspaceId, membershipActive: true, role: membership.role, mode,
              systemOwnerActive: context.global.systemOwner.state === "ACTIVE", assignments: [] };
          }
          const item = parsed.assignment;
          if (item.target.type === "class_subject") assignments.push({
            workspaceId: item.workspaceId, teacherUid: item.teacherUid, classId: item.target.classId,
            subjectId: item.target.subjectId, status: item.status, validFrom: item.validFrom, validUntil: item.validUntil,
          });
        }
      }
      return {
        state: mode === "unknown" ? "UNVERIFIABLE" : "ACTIVE",
        workspaceId, membershipActive: true, role: membership.role, mode,
        systemOwnerActive: context.global.systemOwner.state === "ACTIVE", assignments,
      };
    },
    async verifySchoolTarget(tx, workspaceId, classId, subjectId) {
      const registries = createEntityRegistryRepository(tx);
      const [classResult, subjectResult] = await Promise.all([
        registries.getClass(workspaceId, classId), registries.getSubject(workspaceId, subjectId),
      ]);
      return classResult.state === "VALID" && classResult.entity.status === "active"
        && subjectResult.state === "VALID" && subjectResult.entity.status === "active";
    },
  };
}


export interface CandidateExistingRowInput {
  workspaceId: string; setId: string; periodId: string; day: string;
  rowId: string; expectedRevision: number; requestId: string;
}
export interface CandidateRowUpdateInput extends CandidateExistingRowInput {
  row: Readonly<Record<string, unknown>>;
}

async function mutateCandidateRow(
  actor: VerifiedActor,
  input: CandidateExistingRowInput | CandidateRowUpdateInput,
  action: "update" | "delete",
  deps: CandidateDependencies,
): Promise<CandidateResult> {
  assertActor(actor);
  assertIds(input);
  if (!idOk(input.rowId) || !Number.isInteger(input.expectedRevision) || input.expectedRevision < 1 || !DAYS.has(input.day)) reject("INVALID_ARGUMENT");
  const patchHash = action === "update" ? sha(JSON.stringify((input as CandidateRowUpdateInput).row)) : "";
  const payloadHash = sha(JSON.stringify(["row." + action, input.rowId, input.setId, input.periodId, input.day, input.expectedRevision, patchHash]));
  return deps.runner.run(async (tx) => {
    const authority = await deps.resolveAuthority(tx, actor, input.workspaceId);
    const request = await tx.get(requestPath(input.workspaceId, input.requestId));
    const replay = inspectReplay(request, actor, "row." + action, payloadHash);
    if (replay) {
      if (authority.state !== "ACTIVE" || authority.workspaceId !== input.workspaceId || !authority.membershipActive) reject("WORKSPACE_MISMATCH");
      if (authority.mode === "school") {
        const priorScope = { classId: request.data?.classId, subjectId: request.data?.subjectId };
        const priorSchool = assertAuthority(authority, actor, input.workspaceId, priorScope, deps.nowMs?.());
        if (!priorSchool || !deps.verifySchoolTarget || !idOk(priorScope.classId) || !idOk(priorScope.subjectId)
          || !await deps.verifySchoolTarget(tx, input.workspaceId, priorScope.classId, priorScope.subjectId)) reject("SCHOOL_SCOPE_UNVERIFIABLE");
      } else assertAuthority(authority, actor, input.workspaceId, undefined, deps.nowMs?.());
      return replay;
    }
    const rowSnapshot = await tx.get(docPath(input.workspaceId, "timetable", input.rowId));
    if (!rowSnapshot.exists || !rowSnapshot.data) reject("ROW_NOT_FOUND");
    const current = rowSnapshot.data;
    const school = assertAuthority(authority, actor, input.workspaceId, current, deps.nowMs?.());
    if ((current.workspaceId && current.workspaceId !== input.workspaceId)
      || rowBinding(current) !== input.setId
      || current.periodId !== input.periodId
      || current.day !== input.day
      || current.integrityProtocolVersion !== 1
      || current.deleted === true) reject("ROW_REFERENCE_INVALID");
    if (current.revision !== input.expectedRevision) reject("CONCURRENT_MODIFICATION");
    const [workspace, set, period, control] = await Promise.all([
      tx.get(["workspaces", input.workspaceId]), tx.get(docPath(input.workspaceId, "timetableSets", input.setId)),
      tx.get(docPath(input.workspaceId, "periodTimes", input.periodId)), tx.get(controlPath(input.workspaceId)),
    ]);
    if (!workspace.exists || !workspace.data || !set.exists || !set.data) reject("SET_REFERENCE_INVALID");
    if (!period.exists || !period.data) reject("PERIOD_REFERENCE_INVALID");
    assertSet(set.data, input.workspaceId);
    const n = assertPeriod(period.data, input.setId);
    if (period.data.periodId && period.data.periodId !== input.periodId) reject("PERIOD_REFERENCE_INVALID");
    if (periodNumber(current.periodNumber ?? current.period) !== n) reject("ROW_REFERENCE_INVALID");
    const revision = gate(control.data);
    const cellId = sha(JSON.stringify([input.workspaceId, input.setId, input.day, n]));
    const cellPath = docPath(input.workspaceId, "timetableCells", cellId);
    const cell = await tx.get(cellPath);
    if (!cell.exists || cell.data?.state !== "occupied" || cell.data.rowId !== input.rowId) reject("CELL_STATE_CONFLICT");
    if (school) {
      const classId = typeof current.classId === "string" ? current.classId : "";
      const subjectId = typeof current.subjectId === "string" ? current.subjectId : "";
      if (!deps.verifySchoolTarget || !await deps.verifySchoolTarget(tx, input.workspaceId, classId, subjectId)) reject("SCHOOL_SCOPE_UNVERIFIABLE");
    }
    const now = tx.now;
    if (action === "delete") {
      tx.delete(docPath(input.workspaceId, "timetable", input.rowId));
      tx.update(cellPath, { state: "empty", rowId: "", revision: Number(cell.data.revision || 0) + 1, updatedAt: now });
      tx.create(requestPath(input.workspaceId, input.requestId), {
        schemaVersion: 1, actorUid: actor.uid, operation: "row.delete", payloadHash,
        resultId: input.rowId, state: "deleted", classId: current.classId ?? "", subjectId: current.subjectId ?? "", createdAt: now,
      });
      tx.update(controlPath(input.workspaceId), { revision: revision + 1, updatedAt: now });
      return Object.freeze({ replayed: false, id: input.rowId, state: "deleted" });
    }
    const update = input as CandidateRowUpdateInput;
    const patch = patchOf(update.row, school);
    if (school && (patch.classId !== current.classId || patch.subjectId !== current.subjectId)) {
      const nextAuthority = assertAuthority(authority, actor, input.workspaceId, patch, deps.nowMs?.());
      if (!nextAuthority || !deps.verifySchoolTarget || !await deps.verifySchoolTarget(tx, input.workspaceId, String(patch.classId), String(patch.subjectId))) {
        reject("SCHOOL_SCOPE_UNVERIFIABLE");
      }
    }
    tx.update(docPath(input.workspaceId, "timetable", input.rowId), { ...patch, revision: input.expectedRevision + 1, updatedAt: now });
    tx.update(cellPath, { revision: Number(cell.data.revision || 0) + 1, updatedAt: now });
    tx.update(controlPath(input.workspaceId), { revision: revision + 1, updatedAt: now });
    tx.create(requestPath(input.workspaceId, input.requestId), {
      schemaVersion: 1, actorUid: actor.uid, operation: "row.update", payloadHash,
      resultId: input.rowId, state: "updated", classId: patch.classId ?? current.classId ?? "", subjectId: patch.subjectId ?? current.subjectId ?? "", createdAt: now,
    });
    return Object.freeze({ replayed: false, id: input.rowId, state: "updated" });
  });
}

export function updateCandidateTimetableRow(actor: VerifiedActor, input: CandidateRowUpdateInput, deps: CandidateDependencies): Promise<CandidateResult> {
  return mutateCandidateRow(actor, input, "update", deps);
}
export function deleteCandidateTimetableRow(actor: VerifiedActor, input: CandidateExistingRowInput, deps: CandidateDependencies): Promise<CandidateResult> {
  return mutateCandidateRow(actor, input, "delete", deps);
}
