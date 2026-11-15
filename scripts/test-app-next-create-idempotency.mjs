import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { webcrypto } from "node:crypto";
function load(file, require, extra = {}) {
  const module = { exports: {} };
  const js = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  vm.runInNewContext(js, { module, exports: module.exports, require, ...extra });
  return module.exports;
}
const utils = {
  notice: load("src/app-next/appNextWorkspaceNoticeCrudUtils.ts", () => { throw Error("unexpected import"); }),
  schedule: load("src/app-next/appNextScheduleCrudUtils.ts", () => { throw Error("unexpected import"); }),
};
function harness(kind) {
  const rows = new Map(); const writes = []; let failures = 0, rejectWrite = false, readGate = null, readStarted = null; let queue = Promise.resolve();
  const ref = (...p) => ({ id: p.at(-1), path: p.join("/") });
  const snapshot = r => { const data = rows.get(r.path); return { exists: () => !!data, data: () => data, metadata: { fromCache: false, hasPendingWrites: false } }; };
  const sdk = {
    doc: (_db, ...p) => ref(...p), serverTimestamp: () => "timestamp",
    getDocFromServer: async r => { if (readGate) { const gate = readGate; readGate = null; readStarted(); await gate; } if (failures > 0) { failures--; throw Object.assign(Error("unavailable"), { code: "unavailable" }); } return snapshot(r); },
    runTransaction: (_db, callback) => { const work = queue.then(async () => { let staged; const result = await callback({ get: async r => snapshot(r), set: (r, d) => { staged = [r, d]; } }); if (staged) { if (rejectWrite) throw Object.assign(Error("denied"), { code: "permission-denied" }); writes.push(staged[0].path); rows.set(staged[0].path, staged[1]); } return result; }); queue = work.catch(() => {}); return work; },
  };
  const file = kind === "notice" ? "src/app-next/appNextWorkspaceNoticeCrudService.ts" : "src/app-next/appNextScheduleCrudService.ts";
  const service = load(file, request => request === "firebase/firestore" ? sdk : request.endsWith("firebaseProvider") ? { getFirebaseDb: () => ({}) } : utils[kind]);
  const context = { phase: "authenticated", workspaceId: "workspace-a", session: { uid: "user-a", status: "active", currentWorkspaceId: "workspace-a", currentWorkspaceRole: "manager" } };
  const draft = kind === "notice" ? { title: "Notice", content: "Body" } : { ...utils.schedule.EMPTY_SCHEDULE_DRAFT, title: "Schedule", date: "2026-11-15" };
  const create = kind === "notice" ? service.createAppNextWorkspaceNotice : service.createAppNextSchedule;
  return { rows, writes, input: { ...context, ...draft }, create, failRead(n) { failures = n; }, rejectWrite(v) { rejectWrite = v; }, delayNextRead(gate, started) { readGate = gate; readStarted = started; } };
}
for (const kind of ["notice", "schedule"]) {
  test(`${kind}: three failed confirmations reuse the same id without duplicate or overwrite`, async () => {
    const h = harness(kind), input = { ...h.input, operationId: "a".repeat(32) }; h.failRead(3);
    for (let i = 0; i < 3; i++) await assert.rejects(h.create(input), { code: "unavailable" });
    assert.equal(h.rows.size, 1); assert.equal(h.writes.length, 1);
    await h.create(input); assert.equal(h.rows.size, 1);
    await assert.rejects(h.create({ ...input, title: "changed" }));
    assert.equal([...h.rows.values()][0].title, input.title);
    await h.create({ ...input, operationId: "b".repeat(32) }); assert.equal(h.rows.size, 2);
  });
  test(`${kind}: simultaneous same-id creates are serialized and denied write makes no document`, async () => {
    const h = harness(kind), input = { ...h.input, operationId: "c".repeat(32) };
    h.rejectWrite(true); await assert.rejects(h.create(input), { code: "permission-denied", definiteCreateRejection: true }); assert.equal(h.rows.size, 0);
    h.rejectWrite(false); await Promise.all([h.create(input), h.create(input), h.create(input)]);
    assert.equal(h.rows.size, 1); assert.equal(h.writes.length, 1);
    await assert.rejects(h.create({ ...input, workspaceId: "workspace-b" }), { code: kind === "notice" ? "permission-denied" : "workspace-mismatch" });
  });
}
test("pending creation persists only opaque id and digest across reload and isolates scopes", async () => {
  const map = new Map(), localStorage = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
  let queue = Promise.resolve(); const navigator = { locks: { request: (_k, _options, fn) => { const work = queue.then(() => fn({ name: "test" })); queue = work.catch(() => {}); return work; } } };
  const reload = () => load("src/app-next/appNextCreateOperation.ts", () => {}, { localStorage, navigator, crypto: webcrypto, TextEncoder, Uint8Array, globalThis: { crypto: webcrypto } });
  const common = { kind: "notice", uid: "user-a", workspaceId: "workspace-a", draft: { title: "private title", content: "private content" }, isCurrent: () => true };
  let first; await assert.rejects(reload().performAppNextCreate({ ...common, write: async id => { first = id; throw Error("unconfirmed"); } }));
  assert.doesNotMatch([...map.values()].join(""), /private title|private content/);
  await assert.rejects(reload().performAppNextCreate({ ...common, draft: { title: "different" }, write: async () => {} }), { code: "app-next-create-pending-mismatch" });
  let second; await reload().performAppNextCreate({ ...common, write: async id => { second = id; } }); assert.equal(first, second); assert.equal(map.size, 0);
  let other; await reload().performAppNextCreate({ ...common, uid: "user-b", write: async id => { other = id; } }); assert.notEqual(other, first);
});test("late completion after identity change retains the pending request and cannot appear as success", async () => {
  const map = new Map(), localStorage = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
  const navigator = { locks: { request: async (_key, _options, fn) => fn({ name: "test" }) } };
  const helper = load("src/app-next/appNextCreateOperation.ts", () => {}, { localStorage, navigator, crypto: webcrypto, TextEncoder, Uint8Array, globalThis: { crypto: webcrypto } });
  let release, started; const startedPromise = new Promise(resolve => { started = resolve; });
  const delayed = new Promise(resolve => { release = resolve; }); let current = true;
  const request = helper.performAppNextCreate({ kind: "schedule", uid: "user-a", workspaceId: "workspace-a", draft: { title: "fixture" }, isCurrent: () => current,
    write: async () => { started(); await delayed; return "confirmed"; } });
  await startedPromise; current = false; release();
  await assert.rejects(request, { code: "session-invalid" }); assert.equal(map.size, 1);
  const persisted = [...map.keys()][0]; assert.match(persisted, /user-a.*workspace-a/);
});test("definitive rejection releases pending ID while an uncertain failure retains it", async () => {
  const map = new Map(), localStorage = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
  const navigator = { locks: { request: async (_key, _options, fn) => fn({ name: "test" }) } };
  const helper = load("src/app-next/appNextCreateOperation.ts", () => {}, { localStorage, navigator, crypto: webcrypto, TextEncoder, Uint8Array, globalThis: { crypto: webcrypto } });
  const input = { kind: "notice", uid: "writer", workspaceId: "scope", draft: { title: "fixture" }, isCurrent: () => true };
  await assert.rejects(helper.performAppNextCreate({ ...input, write: async () => { throw Object.assign(Error("denied"), { code: "permission-denied", definiteCreateRejection: true }); } }));
  assert.equal(map.size, 0);
  await assert.rejects(helper.performAppNextCreate({ ...input, write: async () => { throw Object.assign(Error("unavailable"), { code: "unavailable" }); } }));
  assert.equal(map.size, 1);
});for (const kind of ["notice", "schedule"]) {
  test(`${kind}: repeated confirmation failures and module reload recover one real service operation`, async () => {
    const h = harness(kind), map = new Map();
    const localStorage = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
    const navigator = { locks: { request: async (_key, _options, fn) => fn({ name: "test" }) } };
    const reload = () => load("src/app-next/appNextCreateOperation.ts", () => {}, { localStorage, navigator, crypto: webcrypto, TextEncoder, Uint8Array, globalThis: { crypto: webcrypto } });
    const input = { kind, uid: "user-a", workspaceId: "workspace-a", draft: { title: h.input.title }, isCurrent: () => true,
      write: operationId => h.create({ ...h.input, operationId }) };
    h.failRead(3);
    for (let i = 0; i < 3; i++) { await assert.rejects(reload().performAppNextCreate(input), { code: "unavailable" }); assert.equal(h.rows.size, 1); }
    await reload().performAppNextCreate(input); assert.equal(h.rows.size, 1); assert.equal(h.writes.length, 1); assert.equal(map.size, 0);
  });
}test("notice: a changed author role cannot make an existing request match a different payload", async () => {
  const h = harness("notice"), input = { ...h.input, operationId: "f".repeat(32) };
  await h.create(input);
  await assert.rejects(h.create({ ...input, session: { ...input.session, currentWorkspaceRole: "teacher" } }));
  assert.equal(h.rows.size, 1); assert.equal(h.writes.length, 1);
});for (const kind of ["notice", "schedule"]) {
  for (const transition of ["workspace", "logout", "role"]) {
    test(`${kind}: pending completion after ${transition} cannot update new context`, async () => {
      const map = new Map(), localStorage = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
      const navigator = { locks: { request: async (_key, _options, fn) => fn({ name: "test" }) } };
      const helper = load("src/app-next/appNextCreateOperation.ts", () => {}, { localStorage, navigator, crypto: webcrypto, TextEncoder, Uint8Array, globalThis: { crypto: webcrypto } });
      let unblock, notify; const began = new Promise(r => { notify = r; }), delayed = new Promise(r => { unblock = r; }); let valid = true;
      const result = helper.performAppNextCreate({ kind, uid: "old-user", workspaceId: "old-workspace", draft: { title: "fixture" }, isCurrent: () => valid,
        write: async () => { notify(); await delayed; return "success"; } });
      await began; valid = false; unblock(); await assert.rejects(result, { code: "session-invalid" });
      assert.equal(map.size, 1); assert.match([...map.keys()][0], /old-user.*old-workspace/);
    });
  }
}test("overlapping tabs cannot issue a second create while the first holds the lock", async () => {
  const map = new Map(), localStorage = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
  let held = false; const navigator = { locks: { request: async (_key, options, fn) => {
    assert.equal(options.ifAvailable, true); if (held) return fn(null); held = true; try { return await fn({ name: "test" }); } finally { held = false; }
  } } };
  const helper = load("src/app-next/appNextCreateOperation.ts", () => {}, { localStorage, navigator, crypto: webcrypto, TextEncoder, Uint8Array, globalThis: { crypto: webcrypto } });
  let start, finish, writes = 0; const started = new Promise(r => { start = r; }), delay = new Promise(r => { finish = r; });
  const input = { kind: "notice", uid: "same", workspaceId: "scope", draft: { title: "same" }, isCurrent: () => true,
    write: async () => { writes++; start(); await delay; } };
  const first = helper.performAppNextCreate(input); await started;
  await assert.rejects(helper.performAppNextCreate(input), { code: "app-next-create-busy" });
  finish(); await first; assert.equal(writes, 1);
});for (const kind of ["notice", "schedule"]) {
  test(`${kind}: late first confirmation cannot create or overwrite another document`, async () => {
    const h = harness(kind), input = { ...h.input, operationId: "1".repeat(32) };
    let release, notify; const gate = new Promise(r => { release = r; }), started = new Promise(r => { notify = r; });
    h.delayNextRead(gate, notify); const first = h.create(input); await started;
    await h.create(input); assert.equal(h.rows.size, 1); assert.equal(h.writes.length, 1);
    release(); await first; assert.equal(h.rows.size, 1); assert.equal(h.writes.length, 1);
  });
}test("lock is already held while the first request hashes its draft", async () => {
  const map = new Map(), localStorage = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
  let held = false; const navigator = { locks: { request: async (_key, _options, fn) => { if (held) return fn(null); held = true; try { return await fn({ name: "test" }); } finally { held = false; } } } };
  let release, notify; const began = new Promise(r => { notify = r; }), gate = new Promise(r => { release = r; });
  const crypto = { getRandomValues: a => webcrypto.getRandomValues(a), subtle: { digest: async (...args) => { notify(); await gate; return webcrypto.subtle.digest(...args); } } };
  const helper = load("src/app-next/appNextCreateOperation.ts", () => {}, { localStorage, navigator, crypto, TextEncoder, Uint8Array, globalThis: { crypto } });
  let writes = 0; const input = { kind: "notice", uid: "writer", workspaceId: "scope", draft: { title: "fixture" }, isCurrent: () => true, write: async () => { writes++; } };
  const first = helper.performAppNextCreate(input); await began;
  await assert.rejects(helper.performAppNextCreate(input), { code: "app-next-create-busy" }); release(); await first; assert.equal(writes, 1);
});test("unavailable storage or Web Locks rejects before any server write", async () => {
  let writes = 0; const input = { kind: "schedule", uid: "user", workspaceId: "workspace", draft: { title: "fixture" }, isCurrent: () => true, write: async () => { writes++; } };
  const deniedStorage = { getItem: () => { throw new Error("blocked"); }, setItem: () => {}, removeItem: () => {} };
  const locks = { request: async (_key, _options, fn) => fn({ name: "test" }) };
  const withBlockedStorage = load("src/app-next/appNextCreateOperation.ts", () => {}, { localStorage: deniedStorage, navigator: { locks }, crypto: webcrypto, TextEncoder, Uint8Array, globalThis: { crypto: webcrypto } });
  await assert.rejects(withBlockedStorage.performAppNextCreate(input), { code: "app-next-create-storage-unavailable" });
  const withoutLocks = load("src/app-next/appNextCreateOperation.ts", () => {}, { localStorage: deniedStorage, navigator: {}, crypto: webcrypto, TextEncoder, Uint8Array, globalThis: { crypto: webcrypto } });
  await assert.rejects(withoutLocks.performAppNextCreate(input), { code: "app-next-create-storage-unavailable" }); assert.equal(writes, 0);
});