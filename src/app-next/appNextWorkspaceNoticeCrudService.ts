import {
  runTransaction,
  deleteDoc,
  doc,
  getDocFromServer,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import type {
  AppSession,
  AuthPhase,
} from "../auth/authTypes";
import {
  getFirebaseDb,
} from "../services/firebaseProvider";
import {
  appNextWorkspaceNoticeWritePolicy,
  canManageAppNextWorkspaceNotice,
  validateAppNextWorkspaceNoticeDraft,
  type AppNextWorkspaceNoticeManagementRecord,
  type AppNextWorkspaceNoticeDraft,
} from "./appNextWorkspaceNoticeCrudUtils";

interface NoticeWriteContext {
  phase: AuthPhase;
  session: AppSession | null;
  workspaceId: string;
}

export class AppNextWorkspaceNoticeWriteError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "AppNextWorkspaceNoticeWriteError";
    this.code = code;
  }
}

function noticeReference(workspaceId: string, noticeId: string) {
  return doc(getFirebaseDb(), "workspaces", workspaceId, "notices", noticeId);
}

function assertCreateAllowed({ phase, session, workspaceId }: NoticeWriteContext) {
  const policy = appNextWorkspaceNoticeWritePolicy({ phase, session });
  if (!policy.canCreate || policy.workspaceId !== workspaceId) {
    throw new AppNextWorkspaceNoticeWriteError("permission-denied", "Notice create is not allowed.");
  }
  return policy;
}

async function assertManagedNoticeAllowed(
  context: NoticeWriteContext,
  noticeId: string,
): Promise<ReturnType<typeof noticeReference>> {
  if (!noticeId || noticeId.includes("/")) {
    throw new AppNextWorkspaceNoticeWriteError("invalid-argument", "Invalid notice id.");
  }

  const ref = noticeReference(context.workspaceId, noticeId);
  const snapshot = await getDocFromServer(ref);
  const data = snapshot.data();
  const policy = appNextWorkspaceNoticeWritePolicy(context);
  if (
    !snapshot.exists()
    || data?.appNextManaged !== true
    || data.workspaceId !== context.workspaceId
    || typeof data.authorUid !== "string"
    || !canManageAppNextWorkspaceNotice(policy, data.authorUid)
  ) {
    throw new AppNextWorkspaceNoticeWriteError("permission-denied", "Notice is not managed by this account.");
  }
  return ref;
}

function assertConfirmedNotice(
  exists: boolean,
  data: Record<string, unknown> | undefined,
  workspaceId: string,
  uid: string,
  draft: AppNextWorkspaceNoticeDraft,
  authorRole: string | null | undefined,
) {
  if (
    !exists
    || data?.appNextManaged !== true
    || data.workspaceId !== workspaceId
    || data.authorUid !== uid
    || data.authorRole !== authorRole
    || data.source !== "App Next"
    || data.category !== "일반"
    || data.scope !== "workspace"
    || data.createdFrom !== "app-next"
    || data.status !== "active"
    || data.title !== draft.title.trim()
    || data.content !== draft.content.trim()
  ) {
    throw new AppNextWorkspaceNoticeWriteError("app-next-write-unconfirmed", "Server confirmation did not match the notice write.");
  }
}

function validateDraft(draft: AppNextWorkspaceNoticeDraft) {
  if (validateAppNextWorkspaceNoticeDraft(draft)) {
    throw new AppNextWorkspaceNoticeWriteError("invalid-argument", "Invalid notice draft.");
  }
}

export async function createAppNextWorkspaceNotice(input: NoticeWriteContext & AppNextWorkspaceNoticeDraft & { operationId: string }) {
  const policy = assertCreateAllowed(input);
  validateDraft(input);
  if (!/^[a-f0-9]{32}$/.test(input.operationId)) throw new AppNextWorkspaceNoticeWriteError("invalid-argument", "Invalid operation id.");
  const draft = { title: input.title.trim(), content: input.content.trim() };
  const db = getFirebaseDb();
  const authorRole = input.session?.isSystemOwner ? "system_owner" : input.session?.currentWorkspaceRole;
  const ref = doc(db, "workspaces", input.workspaceId, "notices", input.operationId);
  await runTransaction(db, async (tx) => {
    const existing = await tx.get(ref);
    if (existing.exists()) {
      assertConfirmedNotice(true, existing.data(), input.workspaceId, policy.uid, draft, authorRole);
      return;
    }
    tx.set(ref, { ...draft, workspaceId: input.workspaceId, source: "App Next", category: "일반", scope: "workspace",
      createdFrom: "app-next", appNextManaged: true, authorUid: policy.uid,
      authorRole,
      status: "active", createdAt: serverTimestamp(), updatedAt: serverTimestamp(), publishedAt: serverTimestamp() });
  }).catch((cause: unknown) => {
    if (String((cause as { code?: unknown })?.code ?? "").replace(/^firestore\//, "") === "permission-denied") {
      throw Object.assign(new Error("Create was rejected by the server."), { code: "permission-denied", definiteCreateRejection: true });
    }
    throw cause;
  });
  const confirmed = await getDocFromServer(ref);
  if (confirmed.metadata.fromCache || confirmed.metadata.hasPendingWrites) throw new AppNextWorkspaceNoticeWriteError("app-next-write-unconfirmed", "Server confirmation unavailable.");
  assertConfirmedNotice(confirmed.exists(), confirmed.data(), input.workspaceId, policy.uid, draft, authorRole);
  return { id: ref.id, ...draft, authorUid: policy.uid } satisfies AppNextWorkspaceNoticeManagementRecord;
}

export async function updateAppNextWorkspaceNotice(input: NoticeWriteContext & AppNextWorkspaceNoticeDraft & { noticeId: string }) {
  validateDraft(input);
  const ref = await assertManagedNoticeAllowed(input, input.noticeId);
  const draft = {
    title: input.title.trim(),
    content: input.content.trim(),
  };
  await updateDoc(ref, {
    ...draft,
    updatedAt: serverTimestamp(),
  });
  const confirmed = await getDocFromServer(ref);
  const data = confirmed.data();
  if (
    !confirmed.exists()
    || data?.appNextManaged !== true
    || data.workspaceId !== input.workspaceId
    || data.title !== draft.title
    || data.content !== draft.content
  ) {
    throw new AppNextWorkspaceNoticeWriteError("app-next-write-unconfirmed", "Server confirmation did not match the notice update.");
  }
  return { id: input.noticeId, ...draft };
}

export async function deleteAppNextWorkspaceNotice(input: NoticeWriteContext & { noticeId: string }) {
  const ref = await assertManagedNoticeAllowed(input, input.noticeId);
  await deleteDoc(ref);
  const confirmed = await getDocFromServer(ref);
  if (confirmed.exists()) {
    throw new AppNextWorkspaceNoticeWriteError("app-next-write-unconfirmed", "Server still returns the deleted notice.");
  }
  return { id: input.noticeId, deleted: true as const };
}
