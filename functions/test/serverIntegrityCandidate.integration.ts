import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import type { VerifiedActor } from "../src/auth/verifiedActor.js";
import { createAdminTransactionRunner } from "../src/repositories/trustedTransaction.js";
import { CandidateError, createCandidateTimetableRow, deactivateCandidatePeriod, updateCandidateTimetableRow, deleteCandidateTimetableRow, createCanonicalCandidateDependencies } from "../src/candidates/timetableIntegrityCandidate.js";

const projectId = "demo-myweb-server-integrity-candidate";
const uid = "candidate-manager";
const app = initializeApp({ projectId }, "candidate-integrity-emulator-test");
const db = getFirestore(app);
const actor: VerifiedActor = {
  uid,
  auth: { tokenVerified: true, authTime: 1, issuedAt: 1, expiresAt: 2, emailVerified: true, disabled: false, provider: "password", mfaEvidence: "absent" },
  authority: { uidSource: "firebase-auth", emailVerifiedSource: "firebase-auth", disabledSource: "firebase-auth", mfaSource: "firebase-auth-token" },
  request: { requestId: "synthetic-request" }, authorizationStatus: "unresolved",
};
const runner = createAdminTransactionRunner(db);
const dependencies = createCanonicalCandidateDependencies(runner);
const teacherUid = "candidate-teacher";
const teacherActor: VerifiedActor = {
  uid: teacherUid,
  auth: { tokenVerified: true, authTime: 1, issuedAt: 1, expiresAt: 2, emailVerified: true, disabled: false, provider: "password", mfaEvidence: "absent" },
  authority: { uidSource: "firebase-auth", emailVerifiedSource: "firebase-auth", disabledSource: "firebase-auth", mfaSource: "firebase-auth-token" },
  request: { requestId: "synthetic-teacher-request" }, authorizationStatus: "unresolved",
};

async function seedWorkspace(workspaceId: string) {
  await db.doc("users/" + uid).set({ status: "active", disabled: false });
  await db.doc("workspaces/" + workspaceId).set({ workspaceId, operationMode: "academy" });
  await db.doc("workspaces/" + workspaceId + "/members/" + uid).set({
    schemaVersion: 1, uid, workspaceId, role: "manager", status: "active", disabled: false,
    active: true, source: "admin_approval",
  });
  await db.doc("workspaces/" + workspaceId + "/timetableSets/set-a").set({
    id: "set-a", workspaceId, status: "active", archived: false,
  });
  await db.doc("workspaces/" + workspaceId + "/periodTimes/period-a").set({
    id: "period-a", workspaceId, timetableSetId: "set-a", period: "1교시", active: true,
  });
  await db.doc("workspaces/" + workspaceId + "/timetableIntegrity/control").set({
    schemaVersion: 1, state: "active", inventoryVerified: true, directWritesFenced: true, revision: 0,
  });
}
async function seedSchoolWorkspace(workspaceId: string) {
  await db.doc(`users/${teacherUid}`).set({ status: "active", disabled: false });
  await db.doc(`workspaces/${workspaceId}`).set({ workspaceId, operationMode: "school" });
  await db.doc(`workspaces/${workspaceId}/members/${teacherUid}`).set({
    schemaVersion: 1, uid: teacherUid, workspaceId, role: "teacher", status: "active", disabled: false,
    active: true, source: "admin_approval", createdAt: 1, createdBy: uid, updatedAt: 1, updatedBy: uid,
  });
  await db.doc(`workspaces/${workspaceId}/timetableSets/set-a`).set({ id: "set-a", workspaceId, status: "active", archived: false });
  await db.doc(`workspaces/${workspaceId}/periodTimes/period-a`).set({
    id: "period-a", workspaceId, timetableSetId: "set-a", period: "1교시", active: true,
  });
  await db.doc(`workspaces/${workspaceId}/timetableIntegrity/control`).set({
    schemaVersion: 1, state: "active", inventoryVerified: true, directWritesFenced: true, revision: 0,
  });
  await db.doc(`workspaces/${workspaceId}/teacherAssignments/assignment-a`).set({
    schemaVersion: 1, workspaceId, teacherUid, target: { type: "class_subject", classId: "class-a", subjectId: "subject-a" },
    status: "active", source: "manual_admin", createdAt: 1, updatedAt: 1, createdBy: uid, validFrom: 0, validUntil: null,
  });
  await db.doc(`workspaces/${workspaceId}/classRegistry/class-a`).set({
    schemaVersion: 1, version: 1, workspaceId, classId: "class-a", status: "active", source: "manual_admin",
    createdAt: 1, updatedAt: 1, createdBy: uid, displayName: "합성 학급",
  });
  await db.doc(`workspaces/${workspaceId}/subjectRegistry/subject-a`).set({
    schemaVersion: 1, version: 1, workspaceId, subjectId: "subject-a", status: "active", source: "manual_admin",
    createdAt: 1, updatedAt: 1, createdBy: uid, displayName: "합성 교과",
  });
}
function input(workspaceId: string, requestId: string) {
  return { workspaceId, setId: "set-a", periodId: "period-a", day: "월", requestId, row: { subject: "합성 수업" } };
}

before(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST || process.env.GCLOUD_PROJECT !== projectId) {
    throw new Error("candidate-integrity-emulator-required");
  }
});
after(async () => { await deleteApp(app); });

test("Firestore Emulator serializes concurrent writers of the same cell", async () => {
  const workspaceId = "ws-concurrent";
  await seedWorkspace(workspaceId);
  const result = await Promise.allSettled([
    createCandidateTimetableRow(actor, input(workspaceId, "create-a"), dependencies),
    createCandidateTimetableRow(actor, input(workspaceId, "create-b"), dependencies),
  ]);
  assert.equal(result.filter((x) => x.status === "fulfilled").length, 1);
  const rejected = result.find((x) => x.status === "rejected") as PromiseRejectedResult;
  assert.ok(rejected.reason instanceof CandidateError);
  assert.equal(rejected.reason.code, "DUPLICATE_CELL");
  const rows = await db.collection("workspaces/" + workspaceId + "/timetable").get();
  assert.equal(rows.size, 1);
});

test("Firestore Emulator period deactivation races with create without producing an orphan", async () => {
  const workspaceId = "ws-period-race";
  await seedWorkspace(workspaceId);
  const outcomes = await Promise.allSettled([
    createCandidateTimetableRow(actor, input(workspaceId, "race-create"), dependencies),
    deactivateCandidatePeriod(actor, { workspaceId, setId: "set-a", periodId: "period-a", requestId: "race-period" }, dependencies),
  ]);
  assert.equal(outcomes.filter((x) => x.status === "fulfilled").length, 1);
  const rows = await db.collection("workspaces/" + workspaceId + "/timetable").get();
  const period = await db.doc("workspaces/" + workspaceId + "/periodTimes/period-a").get();
  if (period.data()?.status === "inactive") assert.equal(rows.size, 0);
  else assert.equal(rows.size, 1);
});

test("legacy arbitrary-ID occupancy is detected before canonical create", async () => {
  const workspaceId = "ws-legacy-row";
  await seedWorkspace(workspaceId);
  await db.doc("workspaces/" + workspaceId + "/timetable/legacy-random-1700000000").set({
    id: "legacy-random-1700000000", workspaceId, setId: "set-a", day: "월", period: "1교시", subject: "existing",
  });
  await assert.rejects(createCandidateTimetableRow(actor, input(workspaceId, "legacy-conflict"), dependencies),
    (error: unknown) => error instanceof CandidateError && error.code === "DUPLICATE_CELL");
});

test("Firestore Emulator retries the same request idempotently and rejects changed payload", async () => {
  const workspaceId = "ws-replay";
  await seedWorkspace(workspaceId);
  const first = await createCandidateTimetableRow(actor, input(workspaceId, "same-request"), dependencies);
  const replay = await createCandidateTimetableRow(actor, input(workspaceId, "same-request"), dependencies);
  assert.equal(replay.replayed, true);
  assert.equal(replay.id, first.id);
  await assert.rejects(
    createCandidateTimetableRow(actor, { ...input(workspaceId, "same-request"), row: { subject: "다른 내용" } }, dependencies),
    (error: unknown) => error instanceof CandidateError && error.code === "IDEMPOTENCY_KEY_REUSED",
  );
});

test("Firestore Emulator serializes row update against delete without stale occupancy", async () => {
  const workspaceId = "ws-update-delete-race";
  await seedWorkspace(workspaceId);
  const created = await createCandidateTimetableRow(actor, input(workspaceId, "seed-row"), dependencies);
  const common = { workspaceId, setId: "set-a", periodId: "period-a", day: "월", rowId: created.id, expectedRevision: 1 };
  const results = await Promise.allSettled([
    updateCandidateTimetableRow(actor, { ...common, requestId: "race-update", row: { subject: "수정" } }, dependencies),
    deleteCandidateTimetableRow(actor, { ...common, requestId: "race-delete" }, dependencies),
  ]);
  const row = await db.doc(`workspaces/${workspaceId}/timetable/${created.id}`).get();
  const cell = await db.collection(`workspaces/${workspaceId}/timetableCells`).get();
  if (row.exists) {
    assert.equal(row.data()?.revision, 2);
    assert.equal(cell.docs[0]?.data().state, "occupied");
  } else {
    assert.equal(cell.docs[0]?.data().state, "empty");
  }
  assert.equal(results.some((x) => x.status === "fulfilled"), true);
});

test("Firestore Emulator serializes three concurrent revision-1 updates with one winner", async () => {
  const workspaceId = "ws-three-updates";
  await seedWorkspace(workspaceId);
  const created = await createCandidateTimetableRow(actor, input(workspaceId, "seed-three-updates"), dependencies);
  const base = { workspaceId, setId: "set-a", periodId: "period-a", day: "월", rowId: created.id, expectedRevision: 1 };
  const results = await Promise.allSettled(["수학", "과학", "영어"].map((subject, index) =>
    updateCandidateTimetableRow(actor, { ...base, requestId: `update-${index}`, row: { subject } }, dependencies)));
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  const row = await db.doc(`workspaces/${workspaceId}/timetable/${created.id}`).get();
  assert.equal(row.data()?.revision, 2);
  assert.ok(["수학", "과학", "영어"].includes(String(row.data()?.subject)));
});

test("Firestore Emulator delete and period deactivation leave no active reference", async () => {
  const workspaceId = "ws-delete-period-race";
  await seedWorkspace(workspaceId);
  const created = await createCandidateTimetableRow(actor, input(workspaceId, "seed-delete-race"), dependencies);
  const results = await Promise.allSettled([
    deleteCandidateTimetableRow(actor, { workspaceId, setId: "set-a", periodId: "period-a", day: "월", rowId: created.id, expectedRevision: 1, requestId: "race-delete-period" }, dependencies),
    deactivateCandidatePeriod(actor, { workspaceId, setId: "set-a", periodId: "period-a", requestId: "race-deactivate" }, dependencies),
  ]);
  const row = await db.doc(`workspaces/${workspaceId}/timetable/${created.id}`).get();
  const period = await db.doc(`workspaces/${workspaceId}/periodTimes/period-a`).get();
  assert.equal(row.exists, false);
  assert.equal(period.data()?.status === "inactive", results.some((x) => x.status === "fulfilled" && (x.value as { state?: string }).state === "deactivated"));
});

test("multiple rows and legacy arbitrary ids block period deactivation", async () => {
  const workspaceId = "ws-multiple-period-refs";
  await seedWorkspace(workspaceId);
  await db.doc(`workspaces/${workspaceId}/timetable/legacy-a`).set({ id: "legacy-a", setId: "set-a", day: "월", period: "1교시" });
  await db.doc(`workspaces/${workspaceId}/timetable/legacy-b`).set({ id: "legacy-b", setId: "set-a", day: "화", period: "1교시" });
  await assert.rejects(deactivateCandidatePeriod(actor, { workspaceId, setId: "set-a", periodId: "period-a", requestId: "legacy-deactivate" }, dependencies),
    (error: unknown) => error instanceof CandidateError && error.code === "PERIOD_IN_USE");
});

test("Firestore Emulator serializes assignment revoke against an in-flight candidate write", async () => {
  const workspaceId = "ws-assignment-revoke-race";
  await seedSchoolWorkspace(workspaceId);
  const deps = createCanonicalCandidateDependencies(runner);
  const revoke = db.doc(`workspaces/${workspaceId}/teacherAssignments/assignment-a`).update({ status: "inactive", updatedAt: 2 });
  const write = createCandidateTimetableRow(teacherActor, {
    ...input(workspaceId, "assignment-race"),
    row: { subject: "합성 수업", classId: "class-a", subjectId: "subject-a" },
  }, deps);
  const writeResultPromise = Promise.allSettled([write]).then(([result]) => result);
  const [writeResult] = await Promise.all([writeResultPromise, revoke]);
  const rows = await db.collection(`workspaces/${workspaceId}/timetable`).get();
  const assignment = await db.doc(`workspaces/${workspaceId}/teacherAssignments/assignment-a`).get();
  assert.equal(assignment.data()?.status, "inactive");
  assert.equal(rows.size, writeResult.status === "fulfilled" ? 1 : 0);
  if (writeResult.status === "rejected") {
    assert.ok(writeResult.reason instanceof CandidateError);
    assert.ok(["ASSIGNMENT_NOT_VERIFIED", "SCHOOL_SCOPE_UNVERIFIABLE", "WORKSPACE_MISMATCH"].includes(writeResult.reason.code));
  }
});

test("Firestore Emulator serializes membership downgrade against an in-flight candidate write", async () => {
  const workspaceId = "ws-role-change-race";
  await seedSchoolWorkspace(workspaceId);
  const deps = createCanonicalCandidateDependencies(runner);
  const downgrade = db.doc(`workspaces/${workspaceId}/members/${teacherUid}`).update({ role: "viewer", updatedAt: 2, updatedBy: uid });
  const write = createCandidateTimetableRow(teacherActor, {
    ...input(workspaceId, "role-race"),
    row: { subject: "합성 수업", classId: "class-a", subjectId: "subject-a" },
  }, deps);
  const writeResultPromise = Promise.allSettled([write]).then(([result]) => result);
  const [writeResult] = await Promise.all([writeResultPromise, downgrade]);
  const rows = await db.collection(`workspaces/${workspaceId}/timetable`).get();
  const member = await db.doc(`workspaces/${workspaceId}/members/${teacherUid}`).get();
  assert.equal(member.data()?.role, "viewer");
  assert.equal(rows.size, writeResult.status === "fulfilled" ? 1 : 0);
  if (writeResult.status === "rejected") {
    assert.ok(writeResult.reason instanceof CandidateError);
    assert.ok(["WORKSPACE_MISMATCH", "PERMISSION_DENIED"].includes(writeResult.reason.code));
  }
});

test("Firestore Emulator keeps identical request ids isolated by workspace", async () => {
  const workspaceA = "ws-request-scope-a";
  const workspaceB = "ws-request-scope-b";
  await Promise.all([seedWorkspace(workspaceA), seedWorkspace(workspaceB)]);
  const requestId = "same-request-id";
  const [a, b] = await Promise.all([
    createCandidateTimetableRow(actor, input(workspaceA, requestId), dependencies),
    createCandidateTimetableRow(actor, input(workspaceB, requestId), dependencies),
  ]);
  assert.notEqual(a.id, b.id);
  assert.equal((await db.collection(`workspaces/${workspaceA}/timetable`).get()).size, 1);
  assert.equal((await db.collection(`workspaces/${workspaceB}/timetable`).get()).size, 1);
  const [requestA, requestB] = await Promise.all([
    db.doc(`workspaces/${workspaceA}/timetableOperationRequests/${requestId}`).get(),
    db.doc(`workspaces/${workspaceB}/timetableOperationRequests/${requestId}`).get(),
  ]);
  assert.equal(requestA.data()?.resultId, a.id);
  assert.equal(requestB.data()?.resultId, b.id);
});

test("legacy malformed period rows block deactivation without being normalized or deleted", async () => {
  const workspaceId = "ws-malformed-legacy-period";
  await seedWorkspace(workspaceId);
  const path = `workspaces/${workspaceId}/timetable/legacy-invalid-day`;
  const original = { id: "legacy-invalid-day", setId: "set-a", day: "월", period: "unknown-period", memo: "keep" };
  await db.doc(path).set(original);
  await assert.rejects(
    deactivateCandidatePeriod(actor, { workspaceId, setId: "set-a", periodId: "period-a", requestId: "reject-malformed" }, dependencies),
    (error: unknown) => error instanceof CandidateError && error.code === "LEGACY_ROW_AMBIGUOUS",
  );
  const [row, period] = await Promise.all([
    db.doc(path).get(), db.doc(`workspaces/${workspaceId}/periodTimes/period-a`).get(),
  ]);
  assert.deepEqual(row.data(), original);
  assert.equal(period.data()?.active, true);
});

test("foreign-workspace row id cannot update a row or create a local copy", async () => {
  const workspaceA = "ws-row-owner-a";
  const workspaceB = "ws-row-owner-b";
  await Promise.all([seedWorkspace(workspaceA), seedWorkspace(workspaceB)]);
  const foreign = await createCandidateTimetableRow(actor, input(workspaceA, "foreign-seed"), dependencies);
  await assert.rejects(updateCandidateTimetableRow(actor, {
    workspaceId: workspaceB, setId: "set-a", periodId: "period-a", day: "월", rowId: foreign.id,
    expectedRevision: 1, requestId: "foreign-update", row: { subject: "조작" },
  }, dependencies), (error: unknown) => error instanceof CandidateError && error.code === "ROW_NOT_FOUND");
  const foreignRow = await db.doc(`workspaces/${workspaceA}/timetable/${foreign.id}`).get();
  assert.equal(foreignRow.data()?.subject, "합성 수업");
  assert.equal((await db.collection(`workspaces/${workspaceB}/timetable`).get()).size, 0);
});

test("canonical registry deactivation races with a school write without partial rows", async () => {
  const workspaceId = "ws-registry-race";
  await seedSchoolWorkspace(workspaceId);
  const deactivate = db.doc(`workspaces/${workspaceId}/classRegistry/class-a`).update({ status: "inactive", updatedAt: 2 });
  const write = createCandidateTimetableRow(teacherActor, {
    ...input(workspaceId, "registry-race"),
    row: { subject: "합성 수업", classId: "class-a", subjectId: "subject-a" },
  }, createCanonicalCandidateDependencies(runner));
  const writeResultPromise = Promise.allSettled([write]).then(([result]) => result);
  const [writeResult] = await Promise.all([writeResultPromise, deactivate]);
  const [rows, registry] = await Promise.all([
    db.collection(`workspaces/${workspaceId}/timetable`).get(),
    db.doc(`workspaces/${workspaceId}/classRegistry/class-a`).get(),
  ]);
  assert.equal(registry.data()?.status, "inactive");
  assert.equal(rows.size, writeResult.status === "fulfilled" ? 1 : 0);
  if (writeResult.status === "rejected") {
    assert.ok(writeResult.reason instanceof CandidateError);
    assert.ok(["SCHOOL_SCOPE_UNVERIFIABLE", "WORKSPACE_MISMATCH"].includes(writeResult.reason.code));
  }
});

test("row update and period deactivation race keeps the referenced period active", async () => {
  const workspaceId = "ws-update-period-race";
  await seedWorkspace(workspaceId);
  const created = await createCandidateTimetableRow(actor, input(workspaceId, "update-period-seed"), dependencies);
  const outcomes = await Promise.allSettled([
    updateCandidateTimetableRow(actor, {
      workspaceId, setId: "set-a", periodId: "period-a", day: "월", rowId: created.id,
      expectedRevision: 1, requestId: "update-during-deactivate", row: { subject: "수정" },
    }, dependencies),
    deactivateCandidatePeriod(actor, { workspaceId, setId: "set-a", periodId: "period-a", requestId: "deactivate-during-update" }, dependencies),
  ]);
  assert.equal(outcomes.filter((result) => result.status === "fulfilled").length, 1);
  const [row, period] = await Promise.all([
    db.doc(`workspaces/${workspaceId}/timetable/${created.id}`).get(),
    db.doc(`workspaces/${workspaceId}/periodTimes/period-a`).get(),
  ]);
  assert.equal(row.data()?.revision, 2);
  assert.equal(row.data()?.subject, "수정");
  assert.equal(period.data()?.active, true);
});
