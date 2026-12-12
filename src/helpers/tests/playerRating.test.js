import {
  getPlayerRating,
  getTeamRating,
  PLAYER_RATING_MIN_MATCHES,
} from "../playerRating";

const now = new Date("2026-11-19T09:00:00Z");
const monthsAgo = (months, days = 0) => {
  const d = new Date(now.getTime());
  d.setUTCMonth(d.getUTCMonth() - months);
  d.setUTCDate(d.getUTCDate() - days);
  return d;
};
let seq = 0;
const strike = (reason, over = {}) => ({
  reportId: `r${++seq}`,
  ladderId: "L1",
  reason,
  targetType: "player",
  teamKey: null,
  at: monthsAgo(1),
  ...over,
});

describe("getPlayerRating", () => {
  it("scores the worked example: 2 no-shows in 25 matches and one cheating strike", () => {
    const rating = getPlayerRating({
      history: [strike("no_show"), strike("no_show"), strike("cheating")],
      matchesPlayed: 25,
      now,
    });
    expect(rating).toMatchObject({
      status: "rated",
      reliability: 92,
      conduct: 85,
      overall: 88,
      band: "good",
      noShows: 2,
      cappedByConduct: false,
    });
  });

  it("scores a clean player 100", () => {
    expect(getPlayerRating({ history: [], matchesPlayed: 12, now })).toMatchObject({
      overall: 100,
      reliability: 100,
      conduct: 100,
      band: "excellent",
      factors: [],
      nextChangeAt: null,
    });
  });

  it("hides reliability and overall for a new player but still shows conduct", () => {
    const rating = getPlayerRating({ history: [strike("abuse")], matchesPlayed: 3, now });
    expect(rating).toMatchObject({
      status: "new",
      overall: null,
      band: null,
      reliability: null,
      conduct: 75,
      matchesNeeded: PLAYER_RATING_MIN_MATCHES - 3,
    });
  });

  it("divides by at least 10 matches so one early no-show can't sink a player", () => {
    expect(getPlayerRating({ history: [strike("no_show")], matchesPlayed: 5, now }).reliability).toBe(90);
  });

  it("halves strikes older than 12 months and drops no-shows after 24", () => {
    const rating = getPlayerRating({
      history: [
        strike("no_show", { at: monthsAgo(13) }),
        strike("no_show", { at: monthsAgo(25) }),
        strike("abuse", { at: monthsAgo(30) }),
      ],
      matchesPlayed: 10,
      now,
    });
    expect(rating.noShows).toBe(1);
    expect(rating.reliability).toBe(95);
    expect(rating.conductPointsLost).toBe(12.5);
    expect(rating.conduct).toBe(88);
    expect(rating.factors.map((f) => f.weight)).toEqual([0.5, 0.5]);
  });

  it("caps overall at conduct + 10 so reliability can't mask misconduct", () => {
    const rating = getPlayerRating({
      history: [strike("abuse"), strike("harassment")],
      matchesPlayed: 50,
      now,
    });
    expect(rating.conduct).toBe(55);
    expect(rating.overall).toBe(65);
    expect(rating.cappedByConduct).toBe(true);
    expect(rating.band).toBe("fair");
  });

  it("floors scores at 0", () => {
    const rating = getPlayerRating({
      history: [...Array(6)].map(() => strike("abuse")).concat([...Array(20)].map(() => strike("no_show"))),
      matchesPlayed: 10,
      now,
    });
    expect(rating).toMatchObject({ conduct: 0, reliability: 0, overall: 0, band: "poor" });
  });

  it("splits a doubles-pair strike between the partners", () => {
    const rating = getPlayerRating({
      history: [strike("no_show", { targetType: "team", teamKey: "a_b" })],
      matchesPlayed: 10,
      now,
    });
    expect(rating.reliability).toBe(95);
    expect(rating.factors[0]).toMatchObject({ shared: true, weight: 0.5, impact: 0.5 });
  });

  it("counts a duplicated report once and ignores junk, future and undated entries", () => {
    const dup = strike("cheating");
    const rating = getPlayerRating({
      history: [
        dup,
        { ...dup },
        strike("cheating", { at: new Date(now.getTime() + 60_000) }),
        strike("cheating", { at: "not a date" }),
        strike("other"),
        null,
        { reason: "abuse" },
      ],
      matchesPlayed: 10,
      now,
    });
    expect(rating.conduct).toBe(85);
    expect(rating.factors).toHaveLength(1);
  });

  it("reads Firestore timestamps and tolerates a bad match count or missing history", () => {
    const at = monthsAgo(2);
    const rating = getPlayerRating({
      history: [strike("no_show", { at: { toDate: () => at } })],
      matchesPlayed: Number.NaN,
      now,
    });
    expect(rating).toMatchObject({ matchesPlayed: 0, status: "new", noShows: 1 });
    expect(getPlayerRating({ history: undefined, matchesPlayed: -3, now }).matchesPlayed).toBe(0);
  });

  it("says when the rating next improves", () => {
    const rating = getPlayerRating({
      history: [strike("no_show", { at: monthsAgo(11) }), strike("cheating", { at: monthsAgo(13) })],
      matchesPlayed: 10,
      now,
    });
    const elevenMonthsAgo = monthsAgo(11);
    elevenMonthsAgo.setUTCMonth(elevenMonthsAgo.getUTCMonth() + 12);
    expect(rating.nextChangeAt).toEqual(elevenMonthsAgo);
    expect(rating.factors[1].expiresAt).toBeNull();
  });
});

describe("getTeamRating", () => {
  it("counts the pair's own strikes in full, once, and ignores other partnerships", () => {
    const pairNoShow = strike("no_show", { targetType: "team", teamKey: "a_b" });
    const rating = getTeamRating({
      histories: [
        [pairNoShow, strike("abuse", { teamKey: "a_c" }), strike("cheating")],
        [{ ...pairNoShow }, strike("cheating", { teamKey: "a_b" })],
      ],
      teamKey: "a_b",
      matchesPlayed: 10,
      now,
    });
    expect(rating).toMatchObject({ reliability: 90, conduct: 85, noShows: 1, status: "rated" });
    expect(rating.factors.every((f) => !f.shared && f.weight === 1)).toBe(true);
  });
});
