const STORAGE_KEY = "myweb:app-next:preferences:v1";

const DEFAULT_PREFERENCES = Object.freeze({
  theme: "light",
  fontSize: "normal",
});

export function normalizeAppNextPreferences(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_PREFERENCES };
  }
  return {
    theme: value.theme === "dark" ? "dark" : "light",
    fontSize: ["large", "extra-large"].includes(value.fontSize) ? value.fontSize : "normal",
  };
}

export function readAppNextPreferences(storage) {
  try {
    if (storage === undefined) storage = globalThis.localStorage;
    const raw = storage?.getItem(STORAGE_KEY);
    return normalizeAppNextPreferences(raw ? JSON.parse(raw) : null);
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function writeAppNextPreferences(value, storage) {
  const normalized = normalizeAppNextPreferences(value);
  try {
    if (storage === undefined) storage = globalThis.localStorage;
    if (!storage || typeof storage.setItem !== "function") return false;
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

export function applyAppNextPreferences(value, root = globalThis.document?.documentElement) {
  if (!root?.dataset) return false;
  const normalized = normalizeAppNextPreferences(value);
  root.dataset.appNextTheme = normalized.theme;
  root.dataset.appNextFontSize = normalized.fontSize;
  return true;
}

