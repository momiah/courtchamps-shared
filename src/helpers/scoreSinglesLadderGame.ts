import { COMPETITION_TYPES } from "../schema";
import { calculatePlayerPerformance } from "./calculatePlayerPerformance";
import type {
  Game,
  LadderGameCp,
  LadderMatchBonusRecord,
  ScoreboardProfile,
  UserProfile,
} from "../types";

import { roundLadderCp, toLadderGameCp } from "./ladderCp";
import { getLadderMatchBonuses } from "./ladderMatchBonuses";
import { teamUserIds } from "./ladderMatchResult";

type TeamLabel = "Team 1" | "Team 2";

export interface SinglesScoreInput {
  game: Game;
  /** The two players' per-ladder participant docs. */
  participants: ScoreboardProfile[];
  /** The two players' global user docs. */
  users: UserProfile[];
  /** True when this game clinches the match (best-of decided, first time). */
  matchDecided: boolean;
  /** Which side won the match overall, or null when undecided. */
  matchWinnerSide: TeamLabel | null;
  /** Award the long-distance and bounty bonuses (off for playoff matches). */
  withBonuses?: boolean;
  /** The share of the CP this meeting of the two players earns (getLadderFamiliarityCpShare). */
  familiarityShare?: number;
}

export interface SinglesScoreResult {
  participants: ScoreboardProfile[];
  matchCompleted: boolean;
  /** The bonuses the match was played for, when this game decided it. */
  matchBonuses?: LadderMatchBonusRecord;
  /** Each player's CP for this game, keyed by userId. */
  gameCp: Record<string, LadderGameCp>;
}

/**
 * Pure singles ladder scoring: the ladder competitionType makes the upset
 * multiplier use each participant's per-ladder CP as the basis (not global XP),
 * so prevGameXP is the CP this game earned in THIS ladder. Global profileDetail
 * XP still accumulates that same delta; the per-ladder CP is accumulated here,
 * floored at 0. Mutates participants and users in place; does no I/O.
 */
export const scoreSinglesLadderGame = ({
  game,
  participants,
  users,
  matchDecided,
  matchWinnerSide,
  withBonuses = false,
  familiarityShare = 1,
}: SinglesScoreInput): SinglesScoreResult => {
  const opponentOf = (p: ScoreboardProfile) =>
    participants.find((other) => other.userId !== p.userId);
  const bonusesFor = (p: ScoreboardProfile) => {
    const opponent = opponentOf(p);
    const bonuses = getLadderMatchBonuses({
      homeCourt: p.homeCourt,
      opponentHomeCourt: opponent?.homeCourt,
      opponentMatchResultLog: opponent?.matchResultLog,
    });
    return {
      ...bonuses,
      bountyXp: Math.round(bonuses.bountyXp * familiarityShare),
    };
  };

  const distanceMultiplierFor = (userId: string | undefined) => {
    const p = participants.find((x) => x.userId === userId);
    return withBonuses && p ? bonusesFor(p).distanceMultiplier : 0;
  };
  const gameCp: Record<string, LadderGameCp> = {};
  calculatePlayerPerformance(
    game,
    participants,
    users,
    COMPETITION_TYPES.LADDER,
    {
      distanceMultiplierFor,
      familiarityShare,
      onGameXp: (userId, breakdown, streakCount) => {
        if (!userId) return;
        gameCp[userId] = toLadderGameCp(breakdown, streakCount);
      },
    },
  );
  participants.forEach((p) => {
    p.competitionXP = roundLadderCp(
      Math.max(0, (p.competitionXP ?? 0) + (p.prevGameXP ?? 0)),
    );
  });

  let matchCompleted = false;
  let matchBonuses: LadderMatchBonusRecord | undefined;
  if (matchDecided && matchWinnerSide) {
    const winnerIds = teamUserIds(game, matchWinnerSide);
    if (withBonuses && participants[0]) {
      const { distanceMiles, distanceMultiplier } = bonusesFor(participants[0]);
      matchBonuses = {
        distanceMiles,
        distanceMultiplier,
        bountyXp: Object.fromEntries(
          participants
            .filter((p) => p.userId)
            .map((p) => [p.userId as string, bonusesFor(p).bountyXp]),
        ),
      };
    }
    if (withBonuses) {
      participants
        .filter((p) => p.userId && winnerIds.includes(p.userId))
        .forEach((p) => {
          const { bountyXp } = bonusesFor(p);
          if (bountyXp <= 0) return;
          p.competitionXP = roundLadderCp((p.competitionXP ?? 0) + bountyXp);
          p.prevGameXP = (p.prevGameXP ?? 0) + bountyXp;
          p.bountyWin = (p.bountyWin ?? 0) + 1;
          const user = users.find((u) => u.userId === p.userId)?.profileDetail;
          if (user) {
            user.XP += bountyXp;
            user.bountyWin = (user.bountyWin ?? 0) + 1;
          }
        });
    }
    participants.forEach((p) => {
      const won = p.userId ? winnerIds.includes(p.userId) : false;
      p.matchResultLog = [...(p.matchResultLog ?? []), won ? "W" : "L"].slice(
        -20,
      );
    });
    matchCompleted = true;
  }

  return { participants, matchCompleted, matchBonuses, gameCp };
};
