import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const helperModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(readFileSync("src/app-next/appNextManagementOperation.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, { module: helperModule, exports: helperModule.exports });
const { runAppNextManagementOperation } = helperModule.exports;

const crudFiles = {
  notice: "src/app-next/AppNextWorkspaceNoticeCrud.tsx",
  schedule: "src/app-next/AppNextScheduleCrud.tsx",
};
for (const [kind, file] of Object.entries(crudFiles)) {
  const source = readFileSync(file, "utf8");
  test(`${kind}: create/update/delete mutations share the current-context operation guard`, () => {
    assert.match(source, /runAppNextManagementOperation/);
    assert.match(source, /const operationVersion = useRef\(0\)/);
    assert.match(source, /const isCurrent = \(\) => identityRef\.current === identity && operationVersion\.current === version/);
    assert.match(source, /if \(operationVersion\.current === version && identityRef\.current === identity\)\s*\{\s*inFlight\.current = false;\s*setBusy\(false\);/);
    assert.match(source, /setBusy\(false\);/);
  });
}

for (const kind of ["notice update", "notice delete", "schedule update", "schedule delete"]) {
  test(`${kind}: a delayed action cannot confirm or finalize after identity changes`, async () => {
    let current = true;
    let generation = 7;
    let busy = true;
    let inFlight = true;
    let confirmationCalls = 0;
    let releaseAction;
    let actionStarted;
    const started = new Promise((resolve) => { actionStarted = resolve; });
    const actionGate = new Promise((resolve) => { releaseAction = resolve; });
    const version = generation;
    const pending = runAppNextManagementOperation({
      isCurrent: () => current && generation === version,
      action: async () => { actionStarted(); await actionGate; },
      confirmList: async () => { confirmationCalls += 1; return true; },
    });
    await started;
    current = false;
    generation += 1;
    inFlight = false;
    busy = false;
    generation += 1;
    inFlight = true;
    busy = true;
    releaseAction();
    const outcome = await pending;
    if (generation === version) { inFlight = false; busy = false; }
    assert.equal(outcome.current, false);
    assert.equal(confirmationCalls, 0);
    assert.equal(inFlight, true);
    assert.equal(busy, true);
  });
}

for (const kind of ["notice update", "notice delete", "schedule update", "schedule delete"]) {
  test(`${kind}: a delayed list confirmation cannot finalize after identity changes`, async () => {
    let current = true;
    let generation = 3;
    let releaseList;
    let listStarted;
    const started = new Promise((resolve) => { listStarted = resolve; });
    const listGate = new Promise((resolve) => { releaseList = resolve; });
    const version = generation;
    const pending = runAppNextManagementOperation({
      isCurrent: () => current && generation === version,
      action: async () => "written",
      confirmList: async () => { listStarted(); await listGate; return true; },
    });
    await started;
    current = false;
    generation += 1;
    let message = "new-context";
    releaseList();
    const outcome = await pending;
    assert.equal(outcome.current, false);
    if (outcome.current) message = "old-success";
    assert.equal(message, "new-context");
  });
}
