import { isAssignmentActiveAt, parseCanonicalTeacherAssignment } from "../teacherAssignments/teacherAssignmentContract.js";
import type { AuthorizationContext } from "../authz/authorizationTypes.js";

export type SchoolScopeDecision = Readonly<{
  decision: "ALLOW_CANDIDATE" | "DENY" | "UNVERIFIABLE";
  reasonCode: "EXACT_ASSIGNMENT_MATCH" | "MEMBERSHIP_REQUIRED" | "TEACHER_REQUIRED" | "TARGET_INVALID"
    | "ASSIGNMENT_MISSING" | "ASSIGNMENT_MALFORMED" | "ASSIGNMENT_INACTIVE" | "ASSIGNMENT_EXPIRED"
    | "ASSIGNMENT_MISMATCH" | "REGISTRY_UNVERIFIABLE" | "WORKSPACE_MISMATCH";
}>;
const result = (decision: SchoolScopeDecision["decision"], reasonCode: SchoolScopeDecision["reasonCode"]): SchoolScopeDecision =>
  Object.freeze({ decision, reasonCode });

/** Candidate only: no endpoint or permission-catalog entry is connected to this resolver. */
export function resolveSchoolTimetableScopeCandidate(input: Readonly<{
  context: AuthorizationContext | null;
  workspaceId: string;
  classId: unknown;
  subjectId: unknown;
  assignments: readonly unknown[];
  classRegistryState: "ACTIVE" | "MISSING" | "INACTIVE" | "MALFORMED" | "UNVERIFIABLE";
  subjectRegistryState: "ACTIVE" | "MISSING" | "INACTIVE" | "MALFORMED" | "UNVERIFIABLE";
  nowMs: number;
}>): SchoolScopeDecision {
  const c = input.context;
  if (!c || c.resolution !== "complete" || c.workspace.workspaceId !== input.workspaceId) return result("DENY", "WORKSPACE_MISMATCH");
  if (c.workspace.membership.state !== "ACTIVE") return result("DENY", "MEMBERSHIP_REQUIRED");
  if (c.workspace.membership.role !== "teacher") return result("DENY", "TEACHER_REQUIRED");
  const validId = (x: unknown) => typeof x === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(x);
  if (!validId(input.classId) || !validId(input.subjectId) || !Number.isFinite(input.nowMs)) return result("DENY", "TARGET_INVALID");
  if (!input.assignments.length) return result("DENY", "ASSIGNMENT_MISSING");
  const parsed = input.assignments.map(parseCanonicalTeacherAssignment);
  if (parsed.some((x) => x.state !== "VALID")) return result("UNVERIFIABLE", "ASSIGNMENT_MALFORMED");
  const all = parsed.flatMap((x) => x.state === "VALID" ? [x.assignment] : []);
  const canonical = all.filter((x) => x.workspaceId === input.workspaceId && x.teacherUid === c.actor.uid);
  if (!canonical.length) return result("DENY", "WORKSPACE_MISMATCH");
  const active = canonical.filter((x) => x.status === "active");
  if (!active.length) return result("DENY", "ASSIGNMENT_INACTIVE");
  const atNow = active.filter((x) => isAssignmentActiveAt(x, input.nowMs));
  if (!atNow.length) return result("DENY", "ASSIGNMENT_EXPIRED");
  if (input.classRegistryState !== "ACTIVE" || input.subjectRegistryState !== "ACTIVE") return result("UNVERIFIABLE", "REGISTRY_UNVERIFIABLE");
  const exact = atNow.some((x) => x.target.type === "class_subject"
    && x.target.classId === input.classId && x.target.subjectId === input.subjectId);
  return exact ? result("ALLOW_CANDIDATE", "EXACT_ASSIGNMENT_MATCH") : result("DENY", "ASSIGNMENT_MISMATCH");
}
