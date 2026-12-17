import { LADDER_STATUS } from "../types/ladder";
import { LADDER_PLAYOFF_TIE_DAYS } from "../types/ladderPlayoff";
import {
  LADDER_PLAYOFF_START_DAYS,
  LADDER_REGISTRATION_CLOSE_DAYS,
  LADDER_SEASON_EXTENSION_DAYS,
  LADDER_SEASON_START_DAYS,
} from "./ladderDates";
import { LADDER_POSTING_CLOSE_DAYS } from "./ladderSeasonClose";
import { LADDER_MIN_ENTRANTS_TO_START } from "./ladderSeasonStart";
import { LADDER_STATUS_LABELS } from "./ladderStatus";
import { LADDER_CANCELLED_REFUND } from "../legal/disclaimers";

export const LADDER_SEASON_PHASE = {
  REGISTRATION_OPEN: LADDER_STATUS.REGISTRATION_OPEN,
  SEASON_STARTS: "seasonStarts",
  REGISTRATION_CLOSED: LADDER_STATUS.REGISTRATION_CLOSED,
  PLAYOFFS: LADDER_STATUS.PLAYOFFS,
  COMPLETED: LADDER_STATUS.COMPLETED,
} as const;

export type LadderSeasonPhaseKey =
  (typeof LADDER_SEASON_PHASE)[keyof typeof LADDER_SEASON_PHASE];

export interface LadderSeasonPhaseCopy {
  key: LadderSeasonPhaseKey;
  label: string;
  /** "14 - 28 days", "Day 1 - 60" (days of the season), "7 rounds". */
  length?: string;
  text: string;
}

type Noun = "player" | "team";

const days = (count: number) => `${count} day${count === 1 ? "" : "s"}`;

const registrationPhase = ({
  noun,
  isPaid,
  startAtEntrants,
}: {
  noun: Noun;
  isPaid: boolean;
  startAtEntrants?: number;
}): LadderSeasonPhaseCopy =>
  startAtEntrants
    ? {
        key: LADDER_SEASON_PHASE.REGISTRATION_OPEN,
        label: LADDER_STATUS_LABELS[LADDER_STATUS.REGISTRATION_OPEN],
        length: `Until ${startAtEntrants} join`,
        text: `Play starts as soon as ${startAtEntrants} ${noun}s have joined. There's no deadline: the ladder waits until it fills.`,
      }
    : {
        key: LADDER_SEASON_PHASE.REGISTRATION_OPEN,
        label: LADDER_STATUS_LABELS[LADDER_STATUS.REGISTRATION_OPEN],
        length: `${LADDER_SEASON_START_DAYS} - ${days(LADDER_SEASON_START_DAYS + LADDER_SEASON_EXTENSION_DAYS)}`,
        text: `Play starts once at least ${LADDER_MIN_ENTRANTS_TO_START} ${noun}s have joined. If there aren't enough after ${days(LADDER_SEASON_START_DAYS + LADDER_SEASON_EXTENSION_DAYS)}, the ladder is cancelled${isPaid ? ` and entry fees are ${LADDER_CANCELLED_REFUND}` : ""}.`,
      };

/**
 * The season timeline every How to Play guide shows, in order. Pass
 * startAtEntrants (getLadderEntrantsToStart) for a fill-up ladder.
 */
export const getLadderSeasonPhases = ({
  noun,
  playoffSpots,
  isPaid,
  startAtEntrants,
}: {
  noun: Noun;
  playoffSpots: number;
  isPaid: boolean;
  startAtEntrants?: number;
}): LadderSeasonPhaseCopy[] => [
  registrationPhase({ noun, isPaid, startAtEntrants }),
  {
    key: LADDER_SEASON_PHASE.SEASON_STARTS,
    label: "Play Starts",
    length: `Day 1 - ${LADDER_REGISTRATION_CLOSE_DAYS}`,
    text: `Matches open. Post or accept matches to climb. New ${noun}s can still join.`,
  },
  {
    key: LADDER_SEASON_PHASE.REGISTRATION_CLOSED,
    label: LADDER_STATUS_LABELS[LADDER_STATUS.REGISTRATION_CLOSED],
    length: `Day ${LADDER_REGISTRATION_CLOSE_DAYS + 1} - ${LADDER_PLAYOFF_START_DAYS}`,
    text: `No new ${noun}s join. Keep climbing; new matches close ${days(LADDER_POSTING_CLOSE_DAYS)} before the playoffs.`,
  },
  {
    key: LADDER_SEASON_PHASE.PLAYOFFS,
    label: LADDER_STATUS_LABELS[LADDER_STATUS.PLAYOFFS],
    length: `${Math.log2(playoffSpots)} rounds`,
    text: `The top ${playoffSpots} ${noun}s play a knockout. Each round is two matches, home and away, played within ${days(LADDER_PLAYOFF_TIE_DAYS)}.`,
  },
  {
    key: LADDER_SEASON_PHASE.COMPLETED,
    label: LADDER_STATUS_LABELS[LADDER_STATUS.COMPLETED],
    text: isPaid
      ? "The champion crowned. Cash paid. CP awarded."
      : "The champion crowned. CP awarded.",
  },
];

/**
 * The season start rules, for the Registration section of the ladder rules.
 * Pass startAtEntrants (getLadderEntrantsToStart) for a fill-up ladder.
 */
export const getLadderSeasonStartRules = (
  noun: Noun,
  startAtEntrants?: number,
): string[] =>
  startAtEntrants
    ? [
        `Matches open as soon as ${startAtEntrants} ${noun}s have joined. There is no start date: the ladder waits until it fills.`,
        `Registration stays open for the first ${LADDER_REGISTRATION_CLOSE_DAYS} days of the season.`,
      ]
    : [
        `Matches open when the season starts, ${LADDER_SEASON_START_DAYS} days after registration opens, once ${LADDER_MIN_ENTRANTS_TO_START} ${noun}s have joined.`,
        `If fewer have joined by then, the season start moves back ${LADDER_SEASON_EXTENSION_DAYS} days. If there are still too few, the ladder is cancelled and any entry fees are ${LADDER_CANCELLED_REFUND}.`,
        `Registration stays open for the first ${LADDER_REGISTRATION_CLOSE_DAYS} days of the season.`,
      ];
