import type { VerifiedActor } from "../auth/verifiedActor.js";
import {
  CandidateError,
  createCandidateTimetableRow,
  deactivateCandidatePeriod,
  deleteCandidateTimetableRow,
  updateCandidateTimetableRow,
  type CandidateDependencies,
  type CandidateExistingRowInput,
  type CandidatePeriodInput,
  type CandidateResult,
  type CandidateRowInput,
  type CandidateRowUpdateInput,
} from "./timetableIntegrityCandidate.js";

export type CandidateTimetableCommand =
  | Readonly<{ kind: "row.create"; input: CandidateRowInput }>
  | Readonly<{ kind: "row.update"; input: CandidateRowUpdateInput }>
  | Readonly<{ kind: "row.delete"; input: CandidateExistingRowInput }>
  | Readonly<{ kind: "period.deactivate"; input: CandidatePeriodInput }>
  | Readonly<{ kind: "period.add" | "period.update-time"; input: Readonly<Record<string, unknown>> }>
  | Readonly<{ kind: "set.manage"; action: "create" | "update" | "archive" | "unarchive" | "reactivate"; input: Readonly<Record<string, unknown>> }>;

export interface CandidateTimetableExtensionHandlers {
  addPeriod?(actor: VerifiedActor, input: Readonly<Record<string, unknown>>): Promise<unknown>;
  updatePeriodTime?(actor: VerifiedActor, input: Readonly<Record<string, unknown>>): Promise<unknown>;
  manageSet?(actor: VerifiedActor, action: "create" | "update" | "archive" | "unarchive" | "reactivate", input: Readonly<Record<string, unknown>>): Promise<unknown>;
}

/** Candidate-only bridge. It has no Firebase export and never falls back to a direct client write. */
export function createCandidateTimetableCommandAdapter(
  actor: VerifiedActor,
  dependencies: CandidateDependencies,
  extensions: CandidateTimetableExtensionHandlers = {},
) {
  return async (command: CandidateTimetableCommand): Promise<unknown> => {
    switch (command.kind) {
      case "row.create": return createCandidateTimetableRow(actor, command.input, dependencies);
      case "row.update": return updateCandidateTimetableRow(actor, command.input, dependencies);
      case "row.delete": return deleteCandidateTimetableRow(actor, command.input, dependencies);
      case "period.deactivate": return deactivateCandidatePeriod(actor, command.input, dependencies);
      case "period.add":
        if (extensions.addPeriod) return extensions.addPeriod(actor, command.input);
        break;
      case "period.update-time":
        if (extensions.updatePeriodTime) return extensions.updatePeriodTime(actor, command.input);
        break;
      case "set.manage":
        if (extensions.manageSet) return extensions.manageSet(actor, command.action, command.input);
        break;
      default: {
        const unreachable: never = command;
        throw new CandidateError(`UNSUPPORTED_COMMAND:${String(unreachable)}`);
      }
    }
    throw new CandidateError("CANDIDATE_HANDLER_UNAVAILABLE");
  };
}

export type CandidateTimetableAdapterResult = CandidateResult;
