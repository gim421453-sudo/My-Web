import { before, after, test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { doc, setDoc, getDoc, runTransaction } from "firebase/firestore";
const projectId = "demo-myweb-create-transaction";
const address = String(process.env.FIRESTORE_EMULATOR_HOST || "");
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(address)) throw new Error("loopback emulator required");
const [host, port] = address.split(":");
let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId, firestore: { host, port: Number(port), rules: readFileSync("firestore.rules", "utf8") } });
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const [uid, role] of [["writer", "manager"], ["viewer", "viewer"]]) {
      await setDoc(doc(db, `users/${uid}`), { uid, status: "active", globalRole: "user", currentWorkspaceId: "scope-a" });
      await setDoc(doc(db, `workspaces/scope-a/members/${uid}`), { uid, role, status: "active", workspaceId: "scope-a" });
    }
  });
});
after(async () => { if (env) await env.cleanup(); });
for (const collection of ["notices", "schedules"]) {
  test(`${collection}: transaction create-if-absent is permitted and never overwrites`, async () => {
    const db = env.authenticatedContext("writer").firestore();
    const ref = doc(db, `workspaces/scope-a/${collection}/same-operation`);
    const data = { workspaceId: "scope-a", workspace_id: "scope-a", title: "original", authorUid: "writer", createdByUid: "writer" };
    const create = () => runTransaction(db, async tx => { const snap = await tx.get(ref); if (!snap.exists()) tx.set(ref, data); });
    await assertSucceeds(Promise.all([create(), create(), create()]));
    assert.equal((await getDoc(ref)).data().title, "original");
    await assertSucceeds(runTransaction(db, async tx => { const snap = await tx.get(ref); if (!snap.exists()) tx.set(ref, { ...data, title: "changed" }); }));
    assert.equal((await getDoc(ref)).data().title, "original");
  });
  test(`${collection}: viewer and other workspace cannot create`, async () => {
    const viewer = env.authenticatedContext("viewer").firestore();
    const ref = doc(viewer, `workspaces/scope-a/${collection}/viewer-write`);
    await assertFails(runTransaction(viewer, async tx => { const snap = await tx.get(ref); if (!snap.exists()) tx.set(ref, { workspaceId: "scope-a", authorUid: "viewer" }); }));
    const writer = env.authenticatedContext("writer").firestore();
    const other = doc(writer, `workspaces/scope-b/${collection}/wrong-scope`);
    await assertFails(runTransaction(writer, async tx => { const snap = await tx.get(other); if (!snap.exists()) tx.set(other, { workspaceId: "scope-b", authorUid: "writer" }); }));
  });
}