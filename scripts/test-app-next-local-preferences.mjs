import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyAppNextPreferences,
  normalizeAppNextPreferences,
  readAppNextPreferences,
  writeAppNextPreferences,
} from "../src/app-next/appNextLocalPreferences.mjs";

function createStorage(initial = null) {
  const values = new Map(initial ? [["myweb:app-next:preferences:v1", initial]] : []);
  return {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
    get(key) { return values.get(key); },
  };
}

test("preferences accept only the supported local theme and font-size values", () => {
  assert.deepEqual(normalizeAppNextPreferences({ theme: "dark", fontSize: "large", uid: "private" }), {
    theme: "dark",
    fontSize: "large",
  });
  assert.deepEqual(normalizeAppNextPreferences({ theme: "system", fontSize: "huge" }), {
    theme: "light",
    fontSize: "normal",
  });
  assert.deepEqual(normalizeAppNextPreferences([]), { theme: "light", fontSize: "normal" });
});

test("read/write round-trip uses one browser-local key and excludes unrelated fields", () => {
  const storage = createStorage();
  assert.equal(writeAppNextPreferences({ theme: "dark", fontSize: "extra-large", email: "private@example.com" }, storage), true);
  assert.deepEqual(readAppNextPreferences(storage), { theme: "dark", fontSize: "extra-large" });
  assert.deepEqual(JSON.parse(storage.get("myweb:app-next:preferences:v1")), { theme: "dark", fontSize: "extra-large" });
});

test("malformed or unavailable browser storage fails safely to defaults", () => {
  assert.deepEqual(readAppNextPreferences(createStorage("{")), { theme: "light", fontSize: "normal" });
  assert.deepEqual(readAppNextPreferences({ getItem() { throw new Error("blocked"); } }), { theme: "light", fontSize: "normal" });
  assert.equal(writeAppNextPreferences({ theme: "dark" }, { setItem() { throw new Error("blocked"); } }), false);
});

test("preference application updates only presentation data attributes", () => {
  const root = { dataset: { existing: "preserved" } };
  assert.equal(applyAppNextPreferences({ theme: "dark", fontSize: "large" }, root), true);
  assert.deepEqual(root.dataset, {
    existing: "preserved",
    appNextTheme: "dark",
    appNextFontSize: "large",
  });
  assert.equal(applyAppNextPreferences({ theme: "dark" }, null), false);
});
