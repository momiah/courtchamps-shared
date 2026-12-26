import type { ApprovalStatus } from "../types";

const FRESH_STATUSES: string[] = ["", "Scheduled"];
const PENDING_STATUSES: string[] = ["Pending", "pending"];

export const GAME_ALREADY_REPORTED_MESSAGE =
  "This game has already been reported. Please refresh to see the latest status.";

export const GAME_ALREADY_PROCESSED_MESSAGE = "This game has already been processed.";

/**
 * Guards a game's approvalStatus transition so a second reporter cannot
 * overwrite a game that has already moved on. Shared by the tournament and
 * ladder score publish paths, in the app and in Cloud Functions, which write
 * into a pre-existing shell game. Tournaments seed shells with "Scheduled";
 * ladder match shells with "".
 *
 * Throws with a user-facing message when the transition is not allowed.
 */
export const assertGameTransition = (
  currentStatus: ApprovalStatus | string | undefined,
  newStatus: ApprovalStatus | string | undefined,
): void => {
  const current = currentStatus ?? "";

  if (PENDING_STATUSES.includes(newStatus ?? "") && !FRESH_STATUSES.includes(current)) {
    throw new Error(GAME_ALREADY_REPORTED_MESSAGE);
  }

  if (
    (newStatus === "approved" || newStatus === "declined") &&
    !FRESH_STATUSES.includes(current) &&
    !PENDING_STATUSES.includes(current)
  ) {
    throw new Error(GAME_ALREADY_PROCESSED_MESSAGE);
  }
};
