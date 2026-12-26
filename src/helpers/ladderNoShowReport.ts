import { LADDER_TYPE } from "../types/ladder";
import type { Ladder } from "../types/ladder";
import type { LadderMatch } from "../types/ladderMatch";
import { REPORT_REASONS } from "../types/report";
import type { Report, ReportTarget, ReportWalkover } from "../types/report";

import {
  getLadderArrival,
  getLadderNoShowUnlockMs,
  getLadderOpponentIds,
  hasArrivedForLadderMatch,
} from "./ladderArrivals";
import { isLadderMatchCheckedIn } from "./ladderMatchCheckIn";
import { isLadderResultsClosed } from "./ladderSeasonClose";

export type LadderNoShowRejection =
  | "invalid"
  | "results_closed"
  | "too_early"
  | "checked_in"
  | "not_arrived"
  | "opponent_arrived";

/** The report fields a no-show claim writes; the caller adds the id, status and times. */
export type LadderNoShowReport = Pick<
  Report,
  | "ladderId"
  | "ladderType"
  | "ladderMatchId"
  | "reason"
  | "reportedBy"
  | "target"
  | "walkover"
  | "matchDate"
  | "matchTime"
  | "courtName"
>;

/**
 * A no-show claim from the check-in screen: who it's against and who wins the
 * walkover, both taken from the match, so the winner is always the reporter's
 * side. Refused unless the grace period has passed, check-in isn't complete,
 * the reporter's arrival is on record and the opponent's isn't. An admin still
 * approves or declines it. Pure.
 */
export const planLadderNoShowReport = ({
  ladderId,
  ladder,
  match,
  claimantUserId,
  now,
}: {
  ladderId: string;
  ladder: Pick<Ladder, "playoffStartsAt"> | null | undefined;
  match: LadderMatch;
  claimantUserId: string;
  now: Date;
}):
  | { ok: false; reason: LadderNoShowRejection }
  | { ok: true; report: LadderNoShowReport } => {
  if (!(match.participants ?? []).includes(claimantUserId)) {
    return { ok: false, reason: "invalid" };
  }
  if (isLadderResultsClosed(ladder, match, now)) {
    return { ok: false, reason: "results_closed" };
  }
  const unlockMs = getLadderNoShowUnlockMs(match);
  if (unlockMs === null || now.getTime() < unlockMs) {
    return { ok: false, reason: "too_early" };
  }
  if (isLadderMatchCheckedIn(match)) return { ok: false, reason: "checked_in" };
  if (!getLadderArrival(match, claimantUserId)) {
    return { ok: false, reason: "not_arrived" };
  }
  if (hasArrivedForLadderMatch(match, getLadderOpponentIds(match, claimantUserId))) {
    return { ok: false, reason: "opponent_arrived" };
  }

  const teams = match.teams ?? [];
  const isDoubles = teams.length === 2;
  let target: ReportTarget;
  let walkover: ReportWalkover;
  if (isDoubles) {
    const winner = teams.find((t) => t.playerIds.includes(claimantUserId));
    const noShow = teams.find((t) => !t.playerIds.includes(claimantUserId));
    if (!winner || !noShow) return { ok: false, reason: "invalid" };
    target = {
      type: "team",
      userIds: noShow.playerIds,
      teamKey: noShow.teamKey,
      teamId: noShow.teamId,
    };
    walkover = {
      winnerType: "team",
      winnerUserIds: winner.playerIds,
      winnerTeamKey: winner.teamKey,
      winnerTeamId: winner.teamId,
    };
  } else {
    const opponents = (match.participants ?? []).filter(
      (id) => id !== claimantUserId,
    );
    if (opponents.length === 0) return { ok: false, reason: "invalid" };
    target = { type: "player", userIds: opponents };
    walkover = { winnerType: "player", winnerUserIds: [claimantUserId] };
  }

  return {
    ok: true,
    report: {
      ladderId,
      ladderType:
        match.ladderType ?? (isDoubles ? LADDER_TYPE.DOUBLES : LADDER_TYPE.SINGLES),
      ladderMatchId: match.ladderMatchId,
      reason: REPORT_REASONS.NO_SHOW,
      reportedBy: claimantUserId,
      target,
      walkover,
      matchDate: match.matchDate,
      matchTime: match.matchTime?.start ?? "",
      courtName: match.court?.courtName ?? "",
    },
  };
};
