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
      cappedByConduct: false,
      counts: { no_show: 2, cheating: 1, harassment: 0, abuse: 0 },
    });
  });

  it("scores a clean player 100", () => {
    expect(getPlayerRating({ history: [], matchesPlayed: 12, now })).toMatchObject({
      overall: 100,
      reliability: 100,
      conduct: 100,
      band: "excellent",
      counts: { no_show: 0, cheating: 0, harassment: 0, abuse: 0 },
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

  it("counts strikes for 12 months, then drops them entirely", () => {
    const rating = getPlayerRating({
      history: [
        strike("no_show", { at: monthsAgo(11, 25) }),
        strike("no_show", { at: monthsAgo(12, 1) }),
        strike("abuse", { at: monthsAgo(13) }),
      ],
      matchesPlayed: 10,
      now,
    });
    expect(rating).toMatchObject({
      reliability: 90,
      conduct: 100,
      counts: { no_show: 1, abuse: 0 },
    });
  });

  it("scopes to one ladder when given a ladderId", () => {
    const history = [strike("cheating"), strike("abuse", { ladderId: "L2" })];
    expect(getPlayerRating({ history, ladderId: "L1", matchesPlayed: 10, now })).toMatchObject({
      conduct: 85,
      counts: { cheating: 1, abuse: 0 },
    });
    expect(getPlayerRating({ history, matchesPlayed: 10, now }).conduct).toBe(60);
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
    expect(rating.counts.no_show).toBe(1);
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
    expect(rating.counts.cheating).toBe(1);
  });

  it("reads Firestore timestamps and tolerates a bad match count or missing history", () => {
    const at = monthsAgo(2);
    const rating = getPlayerRating({
      history: [strike("no_show", { at: { toDate: () => at } })],
      matchesPlayed: Number.NaN,
      now,
    });
    expect(rating).toMatchObject({ matchesPlayed: 0, status: "new", counts: { no_show: 1 } });
    expect(getPlayerRating({ history: undefined, matchesPlayed: -3, now }).matchesPlayed).toBe(0);
  });
});

describe("getTeamRating", () => {
  it("counts the pair's own strikes in full, once, and ignores other partnerships", () => {
    const pairNoShow = strike("no_show", { targetType: "team", teamKey: "a_b" });
    const rating = getTeamRating({
      histories: [
        [pairNoShow, strike("abuse", { teamKey: "a_c" }), strike("cheating")],
        [
          { ...pairNoShow },
          strike("cheating", { teamKey: "a_b" }),
          strike("abuse", { teamKey: "a_b", ladderId: "L2" }),
        ],
      ],
      ladderId: "L1",
      teamKey: "a_b",
      matchesPlayed: 10,
      now,
    });
    expect(rating).toMatchObject({
      reliability: 90,
      conduct: 85,
      status: "rated",
      counts: { no_show: 1, cheating: 1, abuse: 0 },
    });
  });
});
