import { LADDER_STATUS } from "../types/ladder";
import type { Ladder } from "../types/ladder";
import { toMs } from "./ladderAutoCancel";
import {
  LADDER_SEASON_EXTENSION_DAYS,
  deriveLadderSeasonDates,
} from "./ladderDates";
import type { DerivedLadderDates } from "./ladderDates";
import { LADDER_MIN_PLAYOFF_SIZE } from "./ladderPlayoffStructure";
import { getLadderEntrantNoun } from "./ladderPreRegistrationDisplay";
import { normalizeLadderStatus } from "./ladderStatus";

/** Entrants (players, or teams in doubles) a ladder needs for its season to start. */
export const LADDER_MIN_ENTRANTS_TO_START = LADDER_MIN_PLAYOFF_SIZE;

export const LADDER_SEASON_NOT_STARTED_MESSAGE =
  "Matches open when the season starts";

type DateLike = Date | { toDate: () => Date } | string | number | null;

export type SeasonStartLadder = Pick<Ladder, "status"> &
  Partial<Pick<Ladder, "entryFee" | "startAtEntrants">> & {
    seasonStartsAt?: DateLike;
    seasonStartedAt?: DateLike;
    seasonExtendedAt?: DateLike;
  };

type FillUpLadder = Partial<Pick<Ladder, "entryFee" | "startAtEntrants">>;

/**
 * A free ladder that starts when startAtEntrants have joined rather than on a
 * date. Paid ladders always start on their date, so entry fees are never held
 * open-ended.
 */
export const isFillUpLadder = (ladder: FillUpLadder | null | undefined): boolean =>
  !!ladder &&
  (ladder.entryFee ?? 0) === 0 &&
  typeof ladder.startAtEntrants === "number" &&
  ladder.startAtEntrants > 0;

/** Entrants the ladder needs for its season to start: never below the smallest playoff. */
export const getLadderEntrantsToStart = (
  ladder: FillUpLadder | null | undefined,
): number =>
  isFillUpLadder(ladder)
    ? Math.max(ladder?.startAtEntrants ?? 0, LADDER_MIN_ENTRANTS_TO_START)
    : LADDER_MIN_ENTRANTS_TO_START;

/**
 * Whether matches can be played: processLadderPhases has started the season,
 * or the ladder has moved past registration.
 */
export const isLadderSeasonStarted = (
  ladder: SeasonStartLadder | null | undefined,
): boolean =>
  !!ladder &&
  (normalizeLadderStatus(ladder.status) !== LADDER_STATUS.REGISTRATION_OPEN ||
    !!ladder.seasonStartedAt);

export type LadderSeasonStartStep = "start" | "extend" | "cancel";

/**
 * Whether processLadderPhases should count entrants now: a fill-up ladder any
 * time before it starts, a dated ladder once its season start is due.
 */
export const isLadderSeasonStartDue = (
  ladder: SeasonStartLadder,
  nowMs: number,
): boolean => {
  if (isLadderSeasonStarted(ladder)) return false;
  if (isFillUpLadder(ladder)) return true;
  const startsMs = toMs(ladder.seasonStartsAt ?? null);
  return startsMs !== null && nowMs >= startsMs;
};

/**
 * What processLadderPhases does once the season start is due: start the
 * season with enough entrants, otherwise move the start back once, then cancel.
 * A fill-up ladder starts as soon as it has enough and otherwise keeps waiting.
 */
export const getLadderSeasonStartStep = (
  ladder: SeasonStartLadder,
  entrantCount: number,
  nowMs: number,
): LadderSeasonStartStep | null => {
  if (isLadderSeasonStarted(ladder)) return null;
  if (isFillUpLadder(ladder)) {
    return entrantCount >= getLadderEntrantsToStart(ladder) ? "start" : null;
  }
  const startsMs = toMs(ladder.seasonStartsAt ?? null);
  if (startsMs === null || nowMs < startsMs) return null;
  if (entrantCount >= LADDER_MIN_ENTRANTS_TO_START) return "start";
  return ladder.seasonExtendedAt ? "cancel" : "extend";
};

/** How many more entrants the ladder needs before its season can start. */
export const getLadderEntrantsNeededToStart = (
  entrantCount: number,
  ladder?: FillUpLadder | null,
): number =>
  Math.max(getLadderEntrantsToStart(ladder) - Math.max(entrantCount, 0), 0);

/**
 * The fields processLadderPhases writes when the season starts. A fill-up
 * ladder had no real start date, so its season dates are counted from now.
 */
export const getLadderSeasonStartUpdate = (
  ladder: SeasonStartLadder,
  now: Date,
): { seasonStartedAt: Date } & Partial<DerivedLadderDates> =>
  isFillUpLadder(ladder)
    ? { seasonStartedAt: now, ...deriveLadderSeasonDates(now) }
    : { seasonStartedAt: now };

export interface LadderNotificationCopy {
  title: string;
  message: string;
}

type CopyLadder = Pick<Ladder, "name" | "ladderType">;

export const getLadderSeasonStartedNotification = (
  ladder: CopyLadder,
): LadderNotificationCopy => ({
  title: "The season has started",
  message: `${ladder.name} has started. Post or accept a match to start climbing the ladder.`,
});

export const getLadderSeasonExtendedNotification = (
  ladder: CopyLadder,
  entrantCount: number,
): LadderNotificationCopy => {
  const noun = getLadderEntrantNoun(ladder.ladderType);
  const needed = getLadderEntrantsNeededToStart(entrantCount);
  return {
    title: "Season start moved back",
    message: `${ladder.name} needs ${needed} more ${noun}${needed === 1 ? "" : "s"} to start, so the season now starts ${LADDER_SEASON_EXTENSION_DAYS} days later. Invite your friends to join. If fewer than ${LADDER_MIN_ENTRANTS_TO_START} ${noun}s have joined by then, the ladder will be cancelled and any entry fees refunded in full.`,
  };
};

export const getLadderSeasonCancelledNotification = (
  ladder: CopyLadder,
): LadderNotificationCopy => ({
  title: "Ladder cancelled",
  message: `${ladder.name} has been cancelled because fewer than ${LADDER_MIN_ENTRANTS_TO_START} ${getLadderEntrantNoun(ladder.ladderType)}s joined before the season start. If you paid an entry fee, it will be refunded to you in full.`,
});
