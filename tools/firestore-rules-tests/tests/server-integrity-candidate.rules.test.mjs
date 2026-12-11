import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import {
  assertFails, assertSucceeds, initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteDoc, doc, getDoc, setDoc, updateDoc,
} from "firebase/firestore";

const projectId = "demo-myweb-server-integrity-candidate";
const env = await initializeTestEnvironment({
  projectId,
  firestore: { host: "127.0.0.1", port: 8086 },
});
const workspaceId = "ws-school";
const managerUid = "manager-1";
const viewerUid = "viewer-1";
const ownerUid = "owner-1";
const at = (uid) => env.authenticatedContext(uid).firestore();
const ref = (db, collection, id = "row-1") => doc(db, "workspaces", workspaceId, collection, id);

before(async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "users", managerUid), { status: "active" });
    await setDoc(doc(db, "users", viewerUid), { status: "active" });
    await setDoc(doc(db, "users", ownerUid), { status: "active" });
    await setDoc(doc(db, "systemOwners", ownerUid), { status: "active" });
    await setDoc(doc(db, "workspaces", workspaceId), { workspaceId, operationMode: "school" });
    for (const uid of [managerUid, viewerUid, ownerUid]) {
      await setDoc(doc(db, "workspaces", workspaceId, "members", uid), {
        uid, workspaceId, role: uid === viewerUid ? "viewer" : "manager", status: "active",
      });
    }
    await setDoc(ref(db, "timetable", "existing"), { id: "existing", workspaceId, setId: "set-a", day: "월", period: "1교시" });
    await setDoc(ref(db, "timetableSets", "set-a"), { id: "set-a", workspaceId, status: "active" });
    await setDoc(ref(db, "periodTimes", "period-a"), { id: "period-a", workspaceId, setId: "set-a", period: "1교시" });
    await setDoc(ref(db, "schedules", "schedule-a"), { id: "schedule-a", workspaceId, title: "fixture" });
  });
});

after(async () => { await env.cleanup(); });

test("member can read timetable rows but manager cannot mutate them directly", async () => {
  const db = at(managerUid);
  await assertSucceeds(getDoc(ref(db, "timetable", "existing")));
  await assertFails(setDoc(ref(db, "timetable", "new"), { workspaceId, setId: "set-a", day: "화", period: "2교시" }));
  await assertFails(updateDoc(ref(db, "timetable", "existing"), { subject: "changed" }));
  await assertFails(deleteDoc(ref(db, "timetable", "existing")));
});

test("direct set and period edits are denied for manager", async () => {
  const db = at(managerUid);
  await assertFails(setDoc(ref(db, "timetableSets", "new"), { workspaceId, status: "active" }));
  await assertFails(updateDoc(ref(db, "timetableSets", "set-a"), { status: "archived" }));
  await assertFails(setDoc(ref(db, "periodTimes", "new"), { workspaceId, setId: "set-a", period: "2교시" }));
  await assertFails(deleteDoc(ref(db, "periodTimes", "period-a")));
});

test("workspace owner has no direct-write bypass for server-managed collections", async () => {
  const db = at(ownerUid);
  await assertFails(setDoc(ref(db, "timetableCells", "cell-a"), { state: "occupied" }));
  await assertFails(setDoc(ref(db, "timetableIntegrity", "control"), { state: "active" }));
  await assertFails(setDoc(ref(db, "timetableOperationRequests", "request-a"), { state: "created" }));
});

test("authority and registry collections reject direct writes", async () => {
  const db = at(managerUid);
  for (const collection of ["teacherAssignments", "studentRegistry", "classRegistry", "subjectRegistry", "studentEnrollments"]) {
    await assertFails(setDoc(ref(db, collection, "forged"), { workspaceId, status: "active" }));
  }
});

test("read-only viewer cannot write existing general workspace collections", async () => {
  const db = at(viewerUid);
  await assertSucceeds(getDoc(ref(db, "schedules", "schedule-a")));
  await assertFails(setDoc(ref(db, "schedules", "schedule-b"), { workspaceId, title: "forged" }));
});

test("existing manager schedule writes remain allowed in the isolated candidate", async () => {
  const db = at(managerUid);
  await assertSucceeds(setDoc(ref(db, "schedules", "schedule-new"), { workspaceId, title: "allowed baseline" }));
});

test("cross-workspace timetable writes remain denied", async () => {
  const db = at(managerUid);
  await assertFails(setDoc(doc(db, "workspaces", "ws-other", "timetable", "row"), {
    workspaceId: "ws-other", setId: "set-a", day: "월", period: "1교시",
  }));
});
