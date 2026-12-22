import {
  computeGameXp,
  GAME_XP_BASE,
  RANK_GAP_XP_MULTIPLIERS,
  DECISIVE_WIN_MARGIN,
  DECISIVE_WIN_XP_MULTIPLIER,
  LONG_DISTANCE_XP_MULTIPLIERS,
  getLongDistanceXpMultiplier,
  getRankGapXpMultiplier,
  getUpsetRatio,
  UPSET_CP_FLOOR,
  getWinStreakXpMultiplier,
  getLossStreakXpMultiplier,
  WIN_STREAK_MEDALS,
} from "../computeGameXp";

const base = {
  streakType: "W",
  streakCount: 1,
  combinedWinnerXp: 100,
  combinedLoserXp: 100,
  winnerScore: 21,
  loserScore: 15,
};

const sum = ({ baseXp, streakBonus, rankXp, demonBonus, distanceBonus }) =>
  baseXp + streakBonus + rankXp + demonBonus + distanceBonus;

describe("computeGameXp", () => {
  it("scores a plain win as the base win with no bonuses", () => {
    expect(computeGameXp(base)).toEqual({
      baseXp: 20,
      streakMultiplier: 0,
      streakBonus: 0,
      rankMultiplier: 0,
      rankXp: 0,
      demonBonus: 0,
      distanceMultiplier: 0,
      distanceBonus: 0,
      familiarityShare: 1,
      finalXp: 20,
    });
  });

  it("scales the whole game by the familiarity share, rounded to whole CP", () => {
    const streakWin = { ...base, streakCount: 2 };
    expect(computeGameXp({ ...streakWin, familiarityShare: 0.75 }).finalXp).toBe(30);
    const loss = { ...base, streakType: "L", streakCount: -1 };
    expect(computeGameXp({ ...loss, familiarityShare: 0.75 }).finalXp).toBe(-11);
    expect(computeGameXp({ ...base, familiarityShare: 0.1 }).finalXp).toBe(2);
    expect(computeGameXp({ ...base, familiarityShare: 0.75 }).familiarityShare).toBe(0.75);
  });

  it("adds the streak multiplier times the base win on top", () => {
    const xp = computeGameXp({ ...base, streakCount: 2 });
    expect(xp.streakMultiplier).toBe(1);
    expect(xp.streakBonus).toBe(20);
    expect(xp.finalXp).toBe(40);
    expect(computeGameXp({ ...base, streakCount: 7 }).finalXp).toBe(20 + 80);
  });

  it("adds the Assassin bonus on top for a 10+ margin, for both sides", () => {
    const win = computeGameXp({ ...base, winnerScore: 21, loserScore: 5 });
    expect(win.demonBonus).toBe(GAME_XP_BASE.WIN * DECISIVE_WIN_XP_MULTIPLIER);
    expect(win.finalXp).toBe(60);
    const loss = computeGameXp({
      ...base,
      streakType: "L",
      streakCount: -1,
      winnerScore: 21,
      loserScore: 5,
    });
    expect(loss.demonBonus).toBe(-30);
    expect(loss.finalXp).toBe(-45);
  });

  it("scores a plain loss as the base loss", () => {
    const xp = computeGameXp({ ...base, streakType: "L", streakCount: -1 });
    expect(xp.baseXp).toBe(-15);
    expect(xp.finalXp).toBe(-15);
  });

  it("adds the upset multiplier times the base, for winner and higher-ranked loser", () => {
    const upset = { ...base, combinedWinnerXp: 100, combinedLoserXp: 300 };
    expect(computeGameXp(upset).rankXp).toBe(60);
    expect(
      computeGameXp({ ...upset, streakType: "L", streakCount: -1 }).rankXp,
    ).toBe(-45);
  });

  it("gives an upset to a winner on 0 or negative CP against a much stronger loser", () => {
    const strong = UPSET_CP_FLOOR * 3;
    expect(
      computeGameXp({ ...base, combinedWinnerXp: 0, combinedLoserXp: strong })
        .rankMultiplier,
    ).toBe(3);
    expect(
      computeGameXp({ ...base, combinedWinnerXp: -60, combinedLoserXp: 500 })
        .rankXp,
    ).toBe(60);
    expect(
      computeGameXp({
        ...base,
        combinedWinnerXp: 0,
        combinedLoserXp: UPSET_CP_FLOOR * 2 - 1,
      }).rankMultiplier,
    ).toBe(0);
  });

  it("adds the long-distance multiplier times the base win, wins only", () => {
    const win = computeGameXp({ ...base, distanceMultiplier: 2 });
    expect(win.distanceBonus).toBe(40);
    expect(win.finalXp).toBe(60);
    const loss = computeGameXp({
      ...base,
      streakType: "L",
      streakCount: -1,
      distanceMultiplier: 2,
    });
    expect(loss.distanceMultiplier).toBe(0);
    expect(loss.distanceBonus).toBe(0);
  });

  it("never multiplies one bonus by another: the most a game earns is the sum", () => {
    const xp = computeGameXp({
      ...base,
      streakCount: 7,
      combinedLoserXp: 1000,
      winnerScore: 21,
      loserScore: 0,
      distanceMultiplier: 3,
    });
    expect(xp).toMatchObject({
      streakBonus: 80,
      rankXp: 60,
      demonBonus: 40,
      distanceBonus: 60,
      finalXp: 260,
    });
    expect(sum(xp)).toBe(xp.finalXp);
  });
});

describe("game XP constants", () => {
  it("gives each win-streak length its bonus multiplier", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 9].map(getWinStreakXpMultiplier)).toEqual([
      0, 1, 2, 2, 3, 3, 4, 4,
    ]);
  });

  it("gives each losing-streak length its extra multiplier", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(getLossStreakXpMultiplier)).toEqual([
      0, 0, 1, 1, 2, 2, 2,
    ]);
    expect(
      computeGameXp({ ...base, streakType: "L", streakCount: -5 }).finalXp,
    ).toBe(GAME_XP_BASE.LOSS * 3);
  });

  it("steps the upset multiplier by CP ratio, none below the smallest step", () => {
    const smallest = RANK_GAP_XP_MULTIPLIERS[RANK_GAP_XP_MULTIPLIERS.length - 1];
    expect(getRankGapXpMultiplier(smallest.ratio - 0.01)).toBe(0);
    expect([2, 2.9, 3, 10].map(getRankGapXpMultiplier)).toEqual([2, 2, 3, 3]);
  });

  it("floors each side at UPSET_CP_FLOOR when finding the upset ratio", () => {
    expect(getUpsetRatio(0, 0)).toBe(1);
    expect(getUpsetRatio(-100, 0)).toBe(1);
    expect(getUpsetRatio(-100, UPSET_CP_FLOOR * 3)).toBe(3);
    expect(getUpsetRatio(100, 300)).toBe(3);
  });

  it("steps long distance by miles, none under the shortest step or when unknown", () => {
    const [furthest] = LONG_DISTANCE_XP_MULTIPLIERS;
    expect(getLongDistanceXpMultiplier(furthest.miles)).toBe(
      furthest.multiplier,
    );
    expect([14.9, 15, 24.9, 25, 60].map(getLongDistanceXpMultiplier)).toEqual([
      0, 2, 2, 3, 3,
    ]);
    expect(getLongDistanceXpMultiplier(null)).toBe(0);
  });

  it("treats a margin of exactly DECISIVE_WIN_MARGIN as decisive", () => {
    const { demonBonus } = computeGameXp({
      ...base,
      winnerScore: 21,
      loserScore: 21 - DECISIVE_WIN_MARGIN,
    });
    expect(demonBonus).toBe(GAME_XP_BASE.WIN * DECISIVE_WIN_XP_MULTIPLIER);
  });
});

describe("WIN_STREAK_MEDALS", () => {
  it("lists each medal's streak with the stat field it counts in", () => {
    expect(WIN_STREAK_MEDALS).toEqual([
      { streak: 3, field: "winStreak3" },
      { streak: 5, field: "winStreak5" },
      { streak: 7, field: "winStreak7" },
    ]);
  });
});
