import { LADDER_MATCH_STATUS } from "../types/ladderMatch";
import type { LadderMatch } from "../types/ladderMatch";
import type { Ladder } from "../types/ladder";
import type { Game } from "../types";

import { assertGameTransition } from "./gameTransition";
import { isLadderMatchPlayFrozen } from "./ladderFreeze";
import { isLadderMatchCheckedIn } from "./ladderMatchCheckIn";
import { getReportableLadderGameId } from "./ladderMatchResult";
import { isLadderResultsClosed } from "./ladderSeasonClose";
import {
  buildReportedGame,
  pruneUndefinedFields,
  validateBadmintonScores,
} from "./reportedGame";

export type LadderGameReportRejection =
  | "not_a_participant"
  | "not_accepted"
  | "not_checked_in"
  | "frozen"
  | "results_closed"
  | "game_not_found"
  | "unavailable"
  | "match_decided"
  | "invalid_scores";

export interface PlanLadderGameReportInput {
  match: LadderMatch;
  ladder: Pick<Ladder, "status" | "playoffStartsAt"> | null | undefined;
  gameId: string;
  reporterId: string;
  score1: number;
  score2: number;
  now: Date;
  /** The report day ("DD-MM-YYYY") and time ("HH:mm") in the players' local time. */
  date: string;
  reportedTime: string;
}

export type PlanLadderGameReportResult =
  | { ok: false; reason: LadderGameReportRejection; message?: string }
  | {
      ok: true;
      /** True when this exact report is already saved (a retried call): write nothing. */
      alreadyReported: boolean;
      game: Game;
      games: Game[];
      /** The other side's players, who are notified to approve. */
      opponentUserIds: string[];
    };

/** "Singles" or "Doubles" for a ladder match, as the report form shows names. */
export const getLadderMatchGameType = (
  match: Pick<LadderMatch, "teams">,
): "Singles" | "Doubles" => ((match.teams?.length ?? 0) >= 2 ? "Doubles" : "Singles");

const isSameReport = (
  game: Game,
  reporterId: string,
  score1: number,
  score2: number,
): boolean =>
  !!game.result &&
  game.reporter === reporterId &&
  game.team1?.score === score1 &&
  game.team2?.score === score2;

/**
 * The single ladder score-report path: the checks a report must pass and the
 * game it writes. The app and the report callable both run it; the callable is
 * the only writer. Games are reported one at a time from game 1, the match locks
 * at the decider, and nothing can be reported until everyone has checked in.
 * Pure: no I/O, no clock.
 */
export const planLadderGameReport = ({
  match,
  ladder,
  gameId,
  reporterId,
  score1,
  score2,
  now,
  date,
  reportedTime,
}: PlanLadderGameReportInput): PlanLadderGameReportResult => {
  if (!(match.participants ?? []).includes(reporterId)) {
    return { ok: false, reason: "not_a_participant" };
  }
  if (isLadderMatchPlayFrozen(ladder?.status, match)) {
    return { ok: false, reason: "frozen" };
  }
  if (isLadderResultsClosed(ladder, match, now)) {
    return { ok: false, reason: "results_closed" };
  }

  const games = match.games ?? [];
  const index = games.findIndex((game) => game.gameId === gameId);
  if (index === -1) return { ok: false, reason: "game_not_found" };

  const scoreError = validateBadmintonScores(score1, score2);
  if (scoreError) {
    return { ok: false, reason: "invalid_scores", message: scoreError };
  }

  const current = games[index];
  if (isSameReport(current, reporterId, score1, score2)) {
    return {
      ok: true,
      alreadyReported: true,
      game: current,
      games,
      opponentUserIds: [],
    };
  }

  if (match.matchStatus !== LADDER_MATCH_STATUS.ACCEPTED) {
    return { ok: false, reason: "not_accepted" };
  }
  if (!isLadderMatchCheckedIn(match)) {
    return { ok: false, reason: "not_checked_in" };
  }

  try {
    assertGameTransition(current.approvalStatus, "Pending");
  } catch {
    return { ok: false, reason: "unavailable" };
  }

  const bestOf = match.bestOf ?? games.length;
  if (getReportableLadderGameId(games, bestOf) !== gameId) {
    return { ok: false, reason: "match_decided" };
  }

  const built = buildReportedGame({
    game: current,
    score1,
    score2,
    gameType: getLadderMatchGameType(match),
    reporterId,
    reportedAt: now,
    date,
    reportedTime,
  });
  const game = pruneUndefinedFields({ ...built.gameResult, createdAt: now });
  const nextGames = [...games];
  nextGames[index] = game;

  return {
    ok: true,
    alreadyReported: false,
    game,
    games: nextGames,
    opponentUserIds: built.opponentUserIds,
  };
};
