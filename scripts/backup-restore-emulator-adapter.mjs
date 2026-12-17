import { readFileSync } from "node:fs";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, runTransaction } from "firebase/firestore";

export function assertSyntheticEmulatorEnvironment(env = process.env) {
  if (env.GCLOUD_PROJECT !== "demo-myweb-restore-engine") throw new Error("demo-project-required");
  if (typeof env.FIRESTORE_EMULATOR_HOST !== "string"
    || !/^(127\.0\.0\.1|localhost):\d+$/.test(env.FIRESTORE_EMULATOR_HOST)) {
    throw new Error("loopback-emulator-required");
  }
  return Object.freeze({ projectId: env.GCLOUD_PROJECT, address: env.FIRESTORE_EMULATOR_HOST });
}

export async function withSyntheticRestoreTransaction(callback) {
  const emulator = assertSyntheticEmulatorEnvironment();
  const parts = emulator.address.split(":");
  const testEnvironment = await initializeTestEnvironment({
    projectId: emulator.projectId,
    firestore: {
      host: parts[0],
      port: Number(parts[1]),
      rules: readFileSync("firestore.rules", "utf8"),
    },
  });
  try {
    let result;
    await testEnvironment.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      result = await runTransaction(db, (transaction) => callback({
        get: async (path) => {
          const snapshot = await transaction.get(doc(db, path));
          return snapshot.exists() ? snapshot.data() : null;
        },
        create: async (path, value) => transaction.set(doc(db, path), value),
      }));
    });
    return result;
  } finally {
    await testEnvironment.cleanup();
  }
}