import {
  getLadderGameCpLines,
  roundLadderCp,
  toLadderGameCp,
} from "../ladderCp";
import { computeGameXp } from "../computeGameXp";
import { compareLadderEntrants } from "../getRankInCompetition";

describe("roundLadderCp", () => {
  it("rounds to two decimals", () => {
    expect(roundLadderCp(0.1 + 0.2)).toBe(0.3);
    expect(roundLadderCp(12.3456)).toBe(12.35);
    expect(roundLadderCp(100)).toBe(100);
  });
});

describe("ladder placement with float CP", () => {
  it("treats 0.1 + 0.2 and 0.3 as a CP tie so wins decide", () => {
    const fiveWins = { competitionXP: 0.3, numberOfWins: 5 };
    const tenWins = { competitionXP: 0.1 + 0.2, numberOfWins: 10 };
    expect(compareLadderEntrants(tenWins, fiveWins)).toBeLessThan(0);
  });
});

describe("ladder game CP lines", () => {
  const sum = (lines) => roundLadderCp(lines.reduce((t, l) => t + l.value, 0));

  it("breaks a streak, assassin, long-distance win into lines that add up", () => {
    const breakdown = computeGameXp({
      streakType: "W",
      streakCount: 3,
      combinedWinnerXp: 100,
      combinedLoserXp: 100,
      winnerScore: 21,
      loserScore: 8,
      distanceMultiplier: 2,
    });
    const cp = toLadderGameCp(breakdown, 3, 2);
    const lines = getLadderGameCpLines(cp);
    expect(lines).toEqual([
      { key: "win", value: 20 },
      { key: "streak", value: 40, streak: 3, multiplier: 3 },
      { key: "assassin", value: 60 },
      { key: "longDistance", value: 60, multiplier: 2 },
    ]);
    expect(sum(lines)).toBe(cp.finalXp);
  });

  it("shows a single win as the base line only", () => {
    const cp = toLadderGameCp(
      computeGameXp({
        streakType: "W",
        streakCount: 1,
        combinedWinnerXp: 100,
        combinedLoserXp: 100,
        winnerScore: 21,
        loserScore: 19,
      }),
      1,
    );
    expect(getLadderGameCpLines(cp)).toEqual([{ key: "win", value: 20 }]);
  });

  it("breaks a loss with a losing streak and a rank gap into lines that add up", () => {
    const breakdown = computeGameXp({
      streakType: "L",
      streakCount: -2,
      combinedWinnerXp: 100,
      combinedLoserXp: 250,
      winnerScore: 21,
      loserScore: 17,
    });
    const cp = toLadderGameCp(breakdown, -2);
    const lines = getLadderGameCpLines(cp);
    expect(lines.map((l) => l.key)).toEqual(["loss", "streak", "upset"]);
    expect(lines[1]).toMatchObject({ streak: 2, multiplier: 1.5 });
    expect(sum(lines)).toBe(cp.finalXp);
  });

  it("records ×1 distance when no distance bonus was paid", () => {
    const cp = toLadderGameCp(
      computeGameXp({
        streakType: "L",
        streakCount: -1,
        combinedWinnerXp: 100,
        combinedLoserXp: 100,
        winnerScore: 21,
        loserScore: 19,
        distanceMultiplier: 3,
      }),
      -1,
      3,
    );
    expect(cp.distanceMultiplier).toBe(1);
  });
});
