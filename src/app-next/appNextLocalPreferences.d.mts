export type AppNextTheme = "light" | "dark";
export type AppNextFontSize = "normal" | "large" | "extra-large";

export interface AppNextLocalPreferences {
  theme: AppNextTheme;
  fontSize: AppNextFontSize;
}

export function normalizeAppNextPreferences(value: unknown): AppNextLocalPreferences;
export function readAppNextPreferences(storage?: Storage): AppNextLocalPreferences;
export function writeAppNextPreferences(value: unknown, storage?: Storage): boolean;
export function applyAppNextPreferences(value: unknown, root?: HTMLElement): boolean;
