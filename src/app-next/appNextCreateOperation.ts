type Pending = { version: 1; id: string; digest: string };
function error(code: string): never { throw Object.assign(new Error("Create operation requires confirmation."), { code }); }
function key(kind: string, uid: string, workspaceId: string) {
  return `app-next-create-v1:${encodeURIComponent(kind)}:${encodeURIComponent(uid)}:${encodeURIComponent(workspaceId)}`;
}
export function hasPendingAppNextCreate(kind: "notice" | "schedule", uid: string, workspaceId: string): boolean {
  if (!uid || !workspaceId) return false;
  try { return localStorage.getItem(key(kind, uid, workspaceId)) !== null; } catch { return true; }
}
function readPending(storageKey: string): Pending | null {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return null;
  try {
    const item = JSON.parse(raw) as Pending;
    if (item.version === 1 && /^[a-f0-9]{32}$/.test(item.id) && /^[a-f0-9]{64}$/.test(item.digest)) return item;
  } catch { /* Invalid state must not generate a new id. */ }
  return error("app-next-create-pending-invalid");
}
export async function performAppNextCreate<T>(input: {
  kind: "notice" | "schedule"; uid: string; workspaceId: string; draft: unknown;
  isCurrent(): boolean; write(id: string): Promise<T>;
}): Promise<T> {
  if (!input.uid || !input.workspaceId || !input.isCurrent()) return error("session-invalid");
  if (!globalThis.crypto?.subtle || !navigator.locks) return error("app-next-create-storage-unavailable");
  const storageKey = key(input.kind, input.uid, input.workspaceId);
  return navigator.locks.request(storageKey, { ifAvailable: true }, async (lock) => {
    if (!lock) return error("app-next-create-busy");
    if (!input.isCurrent()) return error("session-invalid");
    const bytes = new TextEncoder().encode(JSON.stringify(input.draft));
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) => b.toString(16).padStart(2, "0")).join("");
    if (!input.isCurrent()) return error("session-invalid");
    let pending: Pending | null;
    try {
      pending = readPending(storageKey);
      if (pending && pending.digest !== digest) return error("app-next-create-pending-mismatch");
      if (!pending) {
        const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
        pending = { version: 1, id, digest };
        localStorage.setItem(storageKey, JSON.stringify(pending));
        const saved = readPending(storageKey);
        if (!saved || saved.id !== id || saved.digest !== digest) return error("app-next-create-storage-unavailable");
      }
    } catch (cause) {
      if (String((cause as { code?: unknown })?.code || "").startsWith("app-next-create-")) throw cause;
      return error("app-next-create-storage-unavailable");
    }
    if (!input.isCurrent()) return error("session-invalid");
    let result: T;
    try {
      result = await input.write(pending.id);
    } catch (cause) {
      // Permission denial from the transaction is a definitive rejection, not a failed confirmation read.
      if ((cause as { definiteCreateRejection?: unknown })?.definiteCreateRejection === true) {
        try { if (readPending(storageKey)?.id === pending.id) localStorage.removeItem(storageKey); } catch { /* keep failure closed */ }
      }
      throw cause;
    }
    if (!input.isCurrent()) return error("session-invalid");
    try {
      const saved = readPending(storageKey);
      if (!saved || saved.id !== pending.id || saved.digest !== digest) return error("app-next-create-pending-invalid");
      localStorage.removeItem(storageKey);
      if (localStorage.getItem(storageKey) !== null) return error("app-next-create-storage-unavailable");
    } catch (cause) {
      if (String((cause as { code?: unknown })?.code || "").startsWith("app-next-create-")) throw cause;
      return error("app-next-create-storage-unavailable");
    }
    return result;
  });
}
export function appNextCreateErrorMessage(cause: unknown): string | null {
  switch (String((cause as { code?: unknown })?.code ?? "")) {
    case "app-next-create-busy": return "같은 계정과 워크스페이스에서 등록을 확인 중입니다. 확인이 끝난 뒤 다시 시도해 주세요.";
    case "app-next-create-pending-mismatch": return "이전 등록 결과를 확인해야 합니다. 이전과 같은 내용을 입력해 다시 확인해 주세요.";
    case "app-next-create-pending-invalid": return "이전 등록 확인 정보가 올바르지 않습니다. 새 등록을 중단하고 관리자에게 문의해 주세요.";
    case "app-next-create-storage-unavailable": return "안전한 등록 확인 기능을 사용할 수 없어 등록을 중단했습니다. 브라우저 저장소와 보안 설정을 확인해 주세요.";
    case "app-next-create-conflict": return "이전 등록 문서가 입력한 내용과 다릅니다. 새 등록을 중단하고 목록을 확인해 주세요.";
    default: return null;
  }
}