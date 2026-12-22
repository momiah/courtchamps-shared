import { calculatePlayerPerformance } from "./calculatePlayerPerformance";
import { calculateTeamPerformance } from "./calculateTeamPerformance";
import { normalizeTeamKey } from "./generateInitialTeamStats";
import type {
  Game,
  LadderGameCp,
  LadderMatchBonusRecord,
  ScoreboardProfile,
  TeamStats,
  UserProfile,
} from "../types";

import { roundLadderCp, toLadderGameCp } from "./ladderCp";
import { getLadderMatchBonuses } from "./ladderMatchBonuses";
import { buildLadderParticipant } from "./ladderParticipants";
import { teamUserIds } from "./ladderMatchResult";
import { applyLadderTeamGameXp } from "./ladderTeamScoring";

type TeamLabel = "Team 1" | "Team 2";

export interface DoublesScoreInput {
  game: Game;
  /** Existing per-ladder participant docs for the players (may be partial). */
  participants: ScoreboardProfile[];
  /** Global user docs for every player in the game. */
  users: UserProfile[];
  /** The two ladder team docs (by teamKey) for this match. */
  ladderTeams: TeamStats[];
  /** True when this game clinches the match (best-of decided, first time). */
  matchDecided: boolean;
  /** Which game side won the match overall, or null when undecided. */
  matchWinnerSide: TeamLabel | null;
  /** Award the long-distance and bounty bonuses (off for playoff matches). */
  withBonuses?: boolean;
  /** The share of the CP this meeting of the two teams earns (getLadderFamiliarityCpShare). */
  familiarityShare?: number;
}

export interface DoublesScoreResult {
  /** Participant docs to persist (existing or freshly seeded), mutated. */
  scoringParticipants: ScoreboardProfile[];
  /** [winnerTeam, loserTeam] to persist, mutated. */
  teams: TeamStats[];
  /** True when the match transitioned to completed this call. */
  matchCompleted: boolean;
  /** The bonuses the match was played for, when this game decided it. */
  matchBonuses?: LadderMatchBonusRecord;
  /** Each team's CP for this game, keyed by teamKey. */
  gameCp: Record<string, LadderGameCp>;
}

/**
 * Pure doubles ladder scoring: the team earns per-ladder CP (team standings)
 * and each player earns global rank XP + achievement medals. Player global
 * scoring runs through calculatePlayerPerformance, which needs a participant doc
 * per player as its streak carrier — one is seeded from the user profile when a
 * player has no participant doc yet. Mutates `users`, the participant docs and
 * the two team docs in place; does no I/O so the caller owns persistence.
 */
export const scoreDoublesLadderGame = async ({
  game,
  participants,
  users,
  ladderTeams,
  matchDecided,
  matchWinnerSide,
  withBonuses = false,
  familiarityShare = 1,
}: DoublesScoreInput): Promise<DoublesScoreResult> => {
  const participantById = new Map(participants.map((p) => [p.userId, p]));
  const scoringParticipants = users
    .filter((u) => u.userId)
    .map((u) => participantById.get(u.userId) ?? buildLadderParticipant(u));

  const [teamA, teamB] = ladderTeams;
  const { distanceMultiplier, distanceMiles } = withBonuses
    ? getLadderMatchBonuses({
        homeCourt: teamA?.homeCourt,
        opponentHomeCourt: teamB?.homeCourt,
      })
    : { distanceMultiplier: 0, distanceMiles: null };

  calculatePlayerPerformance(game, scoringParticipants, users, undefined, {
    distanceMultiplierFor: () => distanceMultiplier,
    familiarityShare,
  });

  const [winnerTeam, loserTeam] = await calculateTeamPerformance({
    game,
    allTeams: ladderTeams,
  });
  const teamXp = applyLadderTeamGameXp(
    winnerTeam,
    loserTeam,
    game,
    distanceMultiplier,
    familiarityShare,
  );
  const gameCp: Record<string, LadderGameCp> = {};
  if (winnerTeam.teamKey) {
    gameCp[winnerTeam.teamKey] = toLadderGameCp(
      teamXp.winner,
      winnerTeam.currentStreak,
    );
  }
  if (loserTeam.teamKey) {
    gameCp[loserTeam.teamKey] = toLadderGameCp(
      teamXp.loser,
      loserTeam.currentStreak,
    );
  }

  let matchCompleted = false;
  let matchBonuses: LadderMatchBonusRecord | undefined;
  if (matchDecided && matchWinnerSide) {
    const matchWinnerKey = normalizeTeamKey(teamUserIds(game, matchWinnerSide));
    if (withBonuses) {
      const sides = [winnerTeam, loserTeam];
      matchBonuses = {
        distanceMiles,
        distanceMultiplier,
        bountyXp: Object.fromEntries(
          sides
            .filter((team) => team.teamKey)
            .map((team) => {
              const opponent = sides.find((other) => other !== team);
              return [
                team.teamKey as string,
                Math.round(
                  getLadderMatchBonuses({
                    homeCourt: team.homeCourt,
                    opponentHomeCourt: opponent?.homeCourt,
                    opponentMatchResultLog: opponent?.matchResultLog,
                  }).bountyXp * familiarityShare,
                ),
              ];
            }),
        ),
      };
    }
    if (withBonuses) {
      const matchWinner = [winnerTeam, loserTeam].find(
        (team) => team.teamKey === matchWinnerKey,
      );
      const matchLoser = [winnerTeam, loserTeam].find(
        (team) => team.teamKey !== matchWinnerKey,
      );
      const { bountyXp: fullBountyXp } = getLadderMatchBonuses({
        homeCourt: matchWinner?.homeCourt,
        opponentHomeCourt: matchLoser?.homeCourt,
        opponentMatchResultLog: matchLoser?.matchResultLog,
      });
      const bountyXp = Math.round(fullBountyXp * familiarityShare);
      if (matchWinner && bountyXp > 0) {
        matchWinner.XP = roundLadderCp((matchWinner.XP ?? 0) + bountyXp);
        matchWinner.prevGameXP = (matchWinner.prevGameXP ?? 0) + bountyXp;
        matchWinner.bountyWin = (matchWinner.bountyWin ?? 0) + 1;
        const winnerIds = teamUserIds(game, matchWinnerSide);
        users
          .filter((u) => u.userId && winnerIds.includes(u.userId))
          .forEach((u) => {
            u.profileDetail.XP += bountyXp;
            u.profileDetail.bountyWin = (u.profileDetail.bountyWin ?? 0) + 1;
          });
        scoringParticipants
          .filter((p) => p.userId && winnerIds.includes(p.userId))
          .forEach((p) => {
            p.bountyWin = (p.bountyWin ?? 0) + 1;
          });
      }
    }
    [winnerTeam, loserTeam].forEach((team) => {
      const won = team.teamKey === matchWinnerKey;
      team.matchResultLog = [
        ...(team.matchResultLog ?? []),
        won ? "W" : "L",
      ].slice(-20);
    });
    matchCompleted = true;
  }

  return {
    scoringParticipants,
    teams: [winnerTeam, loserTeam],
    matchCompleted,
    matchBonuses,
    gameCp,
  };
};
