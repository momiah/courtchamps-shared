import { planLadderNoShowReport } from "../ladderNoShowReport";

const START = "10:00";
const AFTER_GRACE = new Date("2026-12-20T10:31:00Z");
const ARRIVED = { verifiedAt: new Date("2026-12-20T09:55:00Z"), distanceMeters: 20, accuracyMeters: 10 };

const singles = (over = {}) => ({
  ladderMatchId: "m1",
  participants: ["a", "b"],
  matchStatus: "accepted",
  matchDate: "20-12-2026",
  matchTime: { start: START, end: "11:00" },
  court: { courtName: "Park Courts" },
  arrivals: { a: ARRIVED },
  checkIn: { checkedInBy: ["a"], checkedInAt: {}, completed: false },
  ...over,
});

const doubles = (over = {}) =>
  singles({
    participants: ["a", "c", "b", "d"],
    teams: [
      { teamId: "t1", teamKey: "k1", playerIds: ["a", "c"] },
      { teamId: "t2", teamKey: "k2", playerIds: ["b", "d"] },
    ],
    ...over,
  });

const plan = (over = {}) =>
  planLadderNoShowReport({
    ladderId: "L1",
    ladder: { playoffStartsAt: null },
    match: singles(),
    claimantUserId: "a",
    now: AFTER_GRACE,
    ...over,
  });

describe("planLadderNoShowReport", () => {
  it("makes the reporter the walkover winner in singles", () => {
    expect(plan()).toEqual({
      ok: true,
      report: {
        ladderId: "L1",
        ladderType: "Singles",
        ladderMatchId: "m1",
        reason: "no_show",
        reportedBy: "a",
        target: { type: "player", userIds: ["b"] },
        walkover: { winnerType: "player", winnerUserIds: ["a"] },
        matchDate: "20-12-2026",
        matchTime: START,
        courtName: "Park Courts",
      },
    });
  });

  it("makes the reporter's team the walkover winner in doubles", () => {
    const result = plan({ match: doubles() });
    expect(result.report.target).toEqual({ type: "team", userIds: ["b", "d"], teamKey: "k2", teamId: "t2" });
    expect(result.report.walkover).toEqual({
      winnerType: "team",
      winnerUserIds: ["a", "c"],
      winnerTeamKey: "k1",
      winnerTeamId: "t1",
    });
    expect(result.report.ladderType).toBe("Doubles");
  });

  it("refuses before the grace period ends", () => {
    expect(plan({ now: new Date("2026-12-20T10:29:00Z") })).toEqual({ ok: false, reason: "too_early" });
  });

  it("refuses when the reporter's arrival isn't on record", () => {
    expect(plan({ match: singles({ arrivals: {} }) })).toEqual({ ok: false, reason: "not_arrived" });
  });

  it("refuses when the opponent has arrived", () => {
    expect(plan({ match: singles({ arrivals: { a: ARRIVED, b: ARRIVED } }) })).toEqual({
      ok: false,
      reason: "opponent_arrived",
    });
  });

  it("refuses once everyone has checked in", () => {
    const match = singles({ checkIn: { checkedInBy: ["a", "b"], checkedInAt: {}, completed: true } });
    expect(plan({ match })).toEqual({ ok: false, reason: "checked_in" });
  });

  it("refuses someone outside the match", () => {
    expect(plan({ claimantUserId: "x" })).toEqual({ ok: false, reason: "invalid" });
  });

  it("refuses once results have closed", () => {
    expect(plan({ ladder: { playoffStartsAt: new Date("2026-12-21T00:00:00Z") } })).toEqual({
      ok: false,
      reason: "results_closed",
    });
  });
});
