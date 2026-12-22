import { computeGameXp } from "./computeGameXp";
import type { GameXpBreakdown } from "./computeGameXp";
import { roundLadderCp } from "./ladderCp";
import type { Game, TeamStats } from "../types";

/**
 * Apply a doubles ladder game's CP swing to the two team records, mirroring the
 * singles per-player CP path: the XP basis is each team's current per-ladder CP
 * (`XP`), the streak comes from the team's `currentStreak` (which
 * `calculateTeamPerformance` has already updated for this game), and the result
 * is floored at 0 so a team never drops below zero CP.
 *
 * Mutates `winnerTeam`/`loserTeam` in place: sets `prevGameXP` to the CP this
 * game earned and folds it into `XP`. Call after `calculateTeamPerformance`.
 * Returns each side's scored breakdown.
 */
export const applyLadderTeamGameXp = (
  winnerTeam: TeamStats,
  loserTeam: TeamStats,
  game: Game,
  distanceMultiplier = 0,
  familiarityShare = 1,
): { winner: GameXpBreakdown; loser: GameXpBreakdown } => {
  const winnerScore = game.result?.winner.score ?? 0;
  const loserScore = game.result?.loser.score ?? 0;
  const combinedWinnerXp = winnerTeam.XP ?? 0;
  const combinedLoserXp = loserTeam.XP ?? 0;

  const winner = computeGameXp({
    streakType: "W",
    streakCount: winnerTeam.currentStreak,
    combinedWinnerXp,
    combinedLoserXp,
    winnerScore,
    loserScore,
    distanceMultiplier,
    familiarityShare,
  });
  if (winner.distanceBonus > 0) {
    winnerTeam.longDistanceWin = (winnerTeam.longDistanceWin ?? 0) + 1;
  }
  const loser = computeGameXp({
    streakType: "L",
    streakCount: loserTeam.currentStreak,
    combinedWinnerXp,
    combinedLoserXp,
    winnerScore,
    loserScore,
    familiarityShare,
  });

  winnerTeam.prevGameXP = winner.finalXp;
  winnerTeam.XP = roundLadderCp(
    Math.max(0, combinedWinnerXp + winner.finalXp),
  );
  loserTeam.prevGameXP = loser.finalXp;
  loserTeam.XP = roundLadderCp(Math.max(0, combinedLoserXp + loser.finalXp));
  return { winner, loser };
};
