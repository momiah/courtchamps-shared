import type { Court, LadderHomeCourt } from "../types";
import { getBountyXp, getLongDistanceXpMultiplier } from "./computeGameXp";
import { distanceInMeters, getCourtCoords } from "./ladderArrivals";
import { METERS_PER_MILE } from "./ladderEligibility";

type CourtWithLocation = Pick<Court, "location">;

/** Consecutive match wins at the end of a match result log ("W"/"L"). */
export const getMatchWinStreak = (
  matchResultLog: string[] | null | undefined,
): number => {
  const log = matchResultLog ?? [];
  let streak = 0;
  for (let i = log.length - 1; i >= 0 && log[i] === "W"; i -= 1) streak += 1;
  return streak;
};

/** Miles between two ladder home courts, or null when either lacks coordinates. */
export const getHomeCourtDistanceMiles = (
  homeCourt: LadderHomeCourt | null | undefined,
  opponentHomeCourt: LadderHomeCourt | null | undefined,
): number | null => {
  const from = getCourtCoords(homeCourt as CourtWithLocation | null | undefined);
  const to = getCourtCoords(
    opponentHomeCourt as CourtWithLocation | null | undefined,
  );
  return from && to ? distanceInMeters(from, to) / METERS_PER_MILE : null;
};

export interface LadderMatchBonuses {
  distanceMiles: number | null;
  distanceMultiplier: number;
  bountyXp: number;
}

/**
 * What a side stands to earn from beating its opponent in a ladder match: the
 * long-distance multiplier for how far apart the two home courts are (the same
 * for both sides), and the bounty for ending the opponent's run of match wins.
 */
export const getLadderMatchBonuses = ({
  homeCourt,
  opponentHomeCourt,
  opponentMatchResultLog,
}: {
  homeCourt: LadderHomeCourt | null | undefined;
  opponentHomeCourt: LadderHomeCourt | null | undefined;
  opponentMatchResultLog?: string[] | null;
}): LadderMatchBonuses => {
  const distanceMiles = getHomeCourtDistanceMiles(homeCourt, opponentHomeCourt);
  return {
    distanceMiles,
    distanceMultiplier: getLongDistanceXpMultiplier(distanceMiles),
    bountyXp: getBountyXp(getMatchWinStreak(opponentMatchResultLog)),
  };
};
