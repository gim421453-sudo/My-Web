import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TOOL_DIR = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = resolve(TOOL_DIR, "..", "..");
const CONFIG_PATH = resolve(ROOT_DIR, "firebase.trusted-backend-emulator.json");
const FIREBASE_CLI = resolve(TOOL_DIR, "node_modules", "firebase-tools", "lib", "bin", "firebase.js");
const npmLookup = spawnSync(process.platform === "win32" ? "where.exe" : "which", [
  process.platform === "win32" ? "npm.cmd" : "npm",
], { encoding: "utf8", shell: false });
const NPM_CMD = npmLookup.status === 0
  ? npmLookup.stdout.split(/\r?\n/, 1)[0].trim()
  : resolve(dirname(process.execPath), process.platform === "win32" ? "npm.cmd" : "npm");
const NPM_CLI = resolve(dirname(NPM_CMD), "node_modules", "npm", "bin", "npm-cli.js");
const FUNCTIONS_ENV_PATH = resolve(ROOT_DIR, "functions", ".env.local");
const RUN_DIR = resolve(ROOT_DIR, "tmp", "server-integrity-validation", `trusted-functions-${randomUUID()}`);
const XDG_HOME = resolve(RUN_DIR, "xdg-config");
let ownsFunctionsEnv = false;

function cleanupOwnedHarnessState() {
  if (ownsFunctionsEnv) rmSync(FUNCTIONS_ENV_PATH, { force: true });
}

function fail(message) {
  cleanupOwnedHarnessState();
  process.stderr.write(`[trusted-functions-regression] ${message}\n`);
  process.exitCode = 1;
}

function javaAvailable() {
  const result = spawnSync("java", ["-version"], { encoding: "utf8", shell: false });
  return !result.error && result.status === 0;
}

try {
  if (!existsSync(CONFIG_PATH) || !existsSync(FIREBASE_CLI) || !existsSync(NPM_CLI)) {
    throw new Error("trusted-functions-regression-file-missing");
  }
  if (!javaAvailable()) throw new Error("java-toolchain-required");
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS
    || process.env.FIREBASE_CONFIG
    || process.env.GCLOUD_PROJECT
    || process.env.GOOGLE_CLOUD_PROJECT) {
    throw new Error("cloud-credentials-or-project-forbidden");
  }
  if (existsSync(FUNCTIONS_ENV_PATH)) throw new Error("preexisting-functions-env-file");
  mkdirSync(RUN_DIR, { recursive: false });
  mkdirSync(XDG_HOME, { recursive: false });
  writeFileSync(FUNCTIONS_ENV_PATH, "MYWEB_TRUSTED_BACKEND_MODE=emulator\n", { flag: "wx" });
  ownsFunctionsEnv = true;

  const integrationCommand = `"${process.execPath}" "${NPM_CLI}" --prefix "${resolve(ROOT_DIR, "functions")}" run test:integration`;
  const child = spawn(process.execPath, [
    FIREBASE_CLI,
    "emulators:exec",
    "--config", CONFIG_PATH,
    "--project", "demo-myweb-trusted-backend",
    "--only", "functions,auth,firestore",
    integrationCommand,
  ], {
    cwd: RUN_DIR,
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      TEMP: process.env.TEMP,
      TMP: process.env.TMP,
      XDG_CONFIG_HOME: XDG_HOME,
      MYWEB_TRUSTED_BACKEND_MODE: "emulator",
      FIREBASE_SKIP_UPDATE_CHECK: "true",
      CI: "true",
    },
    shell: false,
    stdio: "inherit",
    windowsHide: true,
  });
  const timeout = setTimeout(() => child.kill(), 300_000);
  child.on("error", (error) => {
    clearTimeout(timeout);
    fail(error?.message || "trusted-functions-emulator-spawn-failed");
  });
  child.on("exit", (code, signal) => {
    clearTimeout(timeout);
    cleanupOwnedHarnessState();
    if (signal) fail(`trusted-functions-emulator-terminated:${signal}`);
    else process.exitCode = Number.isInteger(code) ? code : 1;
  });
} catch (error) {
  fail(error?.message || "trusted-functions-regression-preflight-failed");
}
