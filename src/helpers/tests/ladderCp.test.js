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

  it("lists each bonus with its multiplier, each adding multiplier × the base win", () => {
    const cp = toLadderGameCp(
      computeGameXp({
        streakType: "W",
        streakCount: 3,
        combinedWinnerXp: 100,
        combinedLoserXp: 300,
        winnerScore: 21,
        loserScore: 8,
        distanceMultiplier: 2,
      }),
      3,
    );
    const lines = getLadderGameCpLines(cp);
    expect(lines).toEqual([
      { key: "win", value: 20 },
      { key: "streak", value: 40, streak: 3, multiplier: 2 },
      { key: "upset", value: 60, multiplier: 3 },
      { key: "assassin", value: 40, multiplier: 2 },
      { key: "longDistance", value: 40, multiplier: 2 },
    ]);
    expect(sum(lines)).toBe(cp.finalXp);
    expect(cp.finalXp).toBe(200);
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

  it("breaks a loss on a losing streak to a lower-ranked side into lines that add up", () => {
    const cp = toLadderGameCp(
      computeGameXp({
        streakType: "L",
        streakCount: -3,
        combinedWinnerXp: 100,
        combinedLoserXp: 250,
        winnerScore: 21,
        loserScore: 17,
      }),
      -3,
    );
    const lines = getLadderGameCpLines(cp);
    expect(lines).toEqual([
      { key: "loss", value: -15 },
      { key: "streak", value: -15, streak: 3, multiplier: 1 },
      { key: "upset", value: -30, multiplier: 2 },
    ]);
    expect(sum(lines)).toBe(cp.finalXp);
  });

  it("records no distance bonus on a loss", () => {
    const cp = toLadderGameCp(
      computeGameXp({
        streakType: "L",
        streakCount: -1,
        combinedWinnerXp: 100,
        combinedLoserXp: 100,
        winnerScore: 21,
        loserScore: 19,
        distanceMultiplier: 2,
      }),
      -1,
    );
    expect(cp.distanceMultiplier).toBe(0);
    expect(cp.distanceBonus).toBe(0);
  });
});
