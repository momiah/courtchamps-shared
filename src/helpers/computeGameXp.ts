export interface ComputeGameXpParams {
  /** The current streak type ("W" / "L") for the entity being scored. */
  streakType: string | null;
  /** The current streak count (positive for wins, negative for losses). */
  streakCount: number;
  /** Combined XP of the winning side (drives the upset multiplier). */
  combinedWinnerXp: number;
  /** Combined XP of the losing side. */
  combinedLoserXp: number;
  winnerScore: number;
  loserScore: number;
  /**
   * Ladder only: the winner's long-distance multiplier (see
   * {@link getLongDistanceXpMultiplier}). Ignored on a loss; defaults to ×0.
   */
  distanceMultiplier?: number;
  /**
   * Ladder only: the share of the game's CP this meeting of the two sides is
   * worth (see {@link getLadderFamiliarityCpShare}). Defaults to 1, full CP.
   */
  familiarityShare?: number;
}

/**
 * A game's CP: the base for the result plus each bonus. Every bonus is its
 * multiplier times the base, added on top, so ×2 on a 20 CP win adds 40.
 */
export interface GameXpBreakdown {
  /** {@link GAME_XP_BASE}: +20 for a win, −15 for a loss. */
  baseXp: number;
  streakMultiplier: number;
  /** `baseXp × streakMultiplier`. */
  streakBonus: number;
  rankMultiplier: number;
  /** The upset: `baseXp × rankMultiplier`, for both sides. */
  rankXp: number;
  /** The Assassin bonus: `baseXp × DECISIVE_WIN_XP_MULTIPLIER`, for both sides. */
  demonBonus: number;
  distanceMultiplier: number;
  /** `baseXp × distanceMultiplier`, wins only. */
  distanceBonus: number;
  /** The share of the CP this game is worth for how often the two sides have met. */
  familiarityShare: number;
  /** The sum of the base and every bonus, times the familiarity share and rounded: the game's CP change. */
  finalXp: number;
}

/** The CP a game is worth before any bonus: gained on a win, lost on a defeat. */
export const GAME_XP_BASE = { WIN: 20, LOSS: -15 } as const;

/**
 * Win-streak multipliers, longest streak first: the first whose `streak` the
 * current run reaches applies, adding that many times the base win on top. A
 * single win adds nothing.
 */
export const WIN_STREAK_XP_MULTIPLIERS = [
  { streak: 7, multiplier: 4 },
  { streak: 5, multiplier: 3 },
  { streak: 3, multiplier: 2 },
  { streak: 2, multiplier: 1 },
] as const;

/** Losing-streak multipliers on the base loss, longest streak first. */
export const LOSS_STREAK_XP_MULTIPLIERS = [
  { streak: 5, multiplier: 2 },
  { streak: 3, multiplier: 1 },
] as const;

/**
 * Upset multipliers, biggest gap first: once the loser has at least `ratio`
 * times the winner's CP, the winner gains `multiplier` times the base win on
 * top, and the higher-ranked loser loses `multiplier` times the base loss.
 */
export const RANK_GAP_XP_MULTIPLIERS = [
  { ratio: 3, multiplier: 3 },
  { ratio: 2, multiplier: 2 },
] as const;

/**
 * Each side's CP is counted as at least one base win when finding the upset
 * ratio, so a side on 0 or negative CP can still score an upset, while a gap
 * of a few CP near zero does not count.
 */
export const UPSET_CP_FLOOR = GAME_XP_BASE.WIN;

/** The upset ratio: the loser's CP over the winner's, each floored at {@link UPSET_CP_FLOOR}. */
export const getUpsetRatio = (
  combinedWinnerXp: number,
  combinedLoserXp: number,
): number =>
  Math.max(combinedLoserXp, UPSET_CP_FLOOR) /
  Math.max(combinedWinnerXp, UPSET_CP_FLOOR);

/**
 * The win-streak medals: a medal is earned when a run of wins reaches `streak`,
 * counted on the player, user or team in `field`.
 */
export const WIN_STREAK_MEDALS = [
  { streak: 3, field: "winStreak3" },
  { streak: 5, field: "winStreak5" },
  { streak: 7, field: "winStreak7" },
] as const;

/** Winning a game by at least this many points earns the Assassin bonus. */
export const DECISIVE_WIN_MARGIN = 10;

/** The Assassin multiplier: that many times the base on top, for both sides. */
export const DECISIVE_WIN_XP_MULTIPLIER = 2;

/**
 * Long-distance multipliers by miles between the two sides' ladder home
 * courts, furthest first: the first whose `miles` the distance reaches applies.
 * Under the shortest step is ×0 (no bonus).
 */
export const LONG_DISTANCE_XP_MULTIPLIERS = [
  { miles: 25, multiplier: 3 },
  { miles: 15, multiplier: 2 },
] as const;

/**
 * Bounty CP for beating a side on a run of consecutive match wins, longest run
 * first. Paid once, to the side that wins the match.
 */
export const BOUNTY_XP = [
  { streak: 9, xp: 140 },
  { streak: 7, xp: 110 },
  { streak: 5, xp: 80 },
  { streak: 3, xp: 50 },
] as const;

/** The long-distance multiplier for this many miles (×0 when unknown). */
export const getLongDistanceXpMultiplier = (
  miles: number | null | undefined,
): number =>
  typeof miles === "number" && Number.isFinite(miles)
    ? (LONG_DISTANCE_XP_MULTIPLIERS.find((step) => miles >= step.miles)
        ?.multiplier ?? 0)
    : 0;

/** The bounty CP for ending a run of this many consecutive match wins. */
export const getBountyXp = (matchWinStreak: number): number =>
  BOUNTY_XP.find((step) => matchWinStreak >= step.streak)?.xp ?? 0;

/** The multiplier for a run of `streak` games (wins or losses); ×0 below the table. */
const streakMultiplier = (
  table: readonly { streak: number; multiplier: number }[],
  streak: number,
) => table.find((step) => streak >= step.streak)?.multiplier ?? 0;

/** The bonus multiplier a win streak of this length earns. */
export const getWinStreakXpMultiplier = (streak: number) =>
  streakMultiplier(WIN_STREAK_XP_MULTIPLIERS, streak);

/** The extra multiplier a losing streak of this length costs. */
export const getLossStreakXpMultiplier = (streak: number) =>
  streakMultiplier(LOSS_STREAK_XP_MULTIPLIERS, streak);

/** The upset multiplier when the loser has `ratio` times the winner's CP. */
export const getRankGapXpMultiplier = (ratio: number): number =>
  RANK_GAP_XP_MULTIPLIERS.find((step) => ratio >= step.ratio)?.multiplier ?? 0;

/**
 * Pure CP calculation shared by {@link calculatePlayerPerformance} and the
 * ladder team scoring. Every bonus is its multiplier times the base, added on
 * top, so bonuses never multiply each other. Returns the breakdown for a single
 * game without mutating anything.
 */
export const computeGameXp = ({
  streakType,
  streakCount,
  combinedWinnerXp,
  combinedLoserXp,
  winnerScore,
  loserScore,
  distanceMultiplier = 0,
  familiarityShare = 1,
}: ComputeGameXpParams): GameXpBreakdown => {
  const won = streakType === "W";
  const baseXp = won ? GAME_XP_BASE.WIN : GAME_XP_BASE.LOSS;

  const ratio = getUpsetRatio(combinedWinnerXp, combinedLoserXp);
  const rankMultiplier = Number.isFinite(ratio)
    ? getRankGapXpMultiplier(ratio)
    : 0;

  const streakMultiplierValue = won
    ? getWinStreakXpMultiplier(streakCount)
    : getLossStreakXpMultiplier(-streakCount);
  const appliedDistance = won ? Math.max(0, distanceMultiplier) : 0;
  const demonMultiplier =
    winnerScore - loserScore >= DECISIVE_WIN_MARGIN
      ? DECISIVE_WIN_XP_MULTIPLIER
      : 0;

  const onTop = (multiplier: number) => (multiplier ? baseXp * multiplier : 0);
  const streakBonus = onTop(streakMultiplierValue);
  const rankXp = onTop(rankMultiplier);
  const demonBonus = onTop(demonMultiplier);
  const distanceBonus = onTop(appliedDistance);

  return {
    baseXp,
    streakMultiplier: streakMultiplierValue,
    streakBonus,
    rankMultiplier,
    rankXp,
    demonBonus,
    distanceMultiplier: appliedDistance,
    distanceBonus,
    familiarityShare,
    finalXp: Math.round(
      (baseXp + streakBonus + rankXp + demonBonus + distanceBonus) *
        familiarityShare,
    ),
  };
};
