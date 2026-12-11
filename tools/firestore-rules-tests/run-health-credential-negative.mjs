import { spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TOOL_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(TOOL_DIR, "..", "..");
const FUNCTIONS_ENV_PATH = resolve(ROOT_DIR, "functions", ".env.local");
const FIREBASE_CLI = resolve(TOOL_DIR, "node_modules", "firebase-tools", "lib", "bin", "firebase.js");
const CONFIG_PATH = resolve(ROOT_DIR, "firebase.trusted-backend-emulator.json");
const TEST_PATH = resolve(ROOT_DIR, "functions", "lib", "test", "healthCredentialBlocked.integration.js");
const RUN_DIR = resolve(ROOT_DIR, "tmp", "server-integrity-validation", `health-negative-${randomUUID()}`);
let ownsEnv = false;

function cleanupOwnedFiles() {
  if (ownsEnv) rmSync(FUNCTIONS_ENV_PATH, { force: true });
}
function fail(code) {
  cleanupOwnedFiles();
  process.stderr.write(`[health-credential-negative] ${code}\n`);
  process.exitCode = 1;
}

try {
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.FIREBASE_CONFIG
    || process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT) throw new Error("cloud-environment-forbidden");
  if (existsSync(FUNCTIONS_ENV_PATH)) throw new Error("preexisting-functions-env-file");
  if (![FIREBASE_CLI, CONFIG_PATH, TEST_PATH].every(existsSync)) throw new Error("test-input-missing");
  mkdirSync(RUN_DIR, { recursive: false });
  writeFileSync(FUNCTIONS_ENV_PATH,
    "MYWEB_TRUSTED_BACKEND_MODE=emulator\nGOOGLE_APPLICATION_CREDENTIALS=blocked-test-sentinel\n", { flag: "wx" });
  ownsEnv = true;
  const child = spawn(process.execPath, [FIREBASE_CLI, "emulators:exec", "--config", CONFIG_PATH,
    "--project", "demo-myweb-trusted-backend", "--only", "functions",
    `"${process.execPath}" "${TEST_PATH}"`], {
    cwd: RUN_DIR,
    env: {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP,
      FIREBASE_SKIP_UPDATE_CHECK: "true", CI: "true",
    },
    stdio: "inherit", shell: false, windowsHide: true,
  });
  const timeout = setTimeout(() => child.kill(), 90_000);
  child.on("error", (error) => { clearTimeout(timeout); fail(error?.message || "emulator-spawn-failed"); });
  child.on("exit", (code, signal) => {
    clearTimeout(timeout);
    cleanupOwnedFiles();
    if (signal) fail(`emulator-terminated:${signal}`);
    else process.exitCode = Number.isInteger(code) ? code : 1;
  });
} catch (error) {
  fail(error?.message || "preflight-failed");
}
