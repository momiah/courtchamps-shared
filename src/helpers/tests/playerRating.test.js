import {
  getPlayerRating,
  getTeamRating,
  PLAYER_RATING_MIN_MATCHES,
  SPORTSMANSHIP_MIN_RATINGS,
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

const rating = (stars, over = {}) => ({
  matchId: `m${++seq}`,
  ladderId: "L1",
  fromUserId: "opp",
  stars,
  targetType: "player",
  teamKey: null,
  at: monthsAgo(1),
  ...over,
});
const ratings = (...stars) => stars.map((n) => rating(n));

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

describe("sportsmanship", () => {
  it("scores 20 points a star and weights it 0.3 / 0.4 / 0.3", () => {
    const result = getPlayerRating({
      history: [strike("no_show"), strike("no_show"), strike("cheating")],
      ratings: ratings(5, 5, 4, 4, 4),
      matchesPlayed: 25,
      now,
    });
    expect(result).toMatchObject({
      reliability: 92,
      conduct: 85,
      sportsmanship: 88,
      sportsmanshipRatings: 5,
      sportsmanshipRatingsNeeded: 0,
      overall: 88,
      band: "good",
    });
    expect(
      getPlayerRating({ history: [], ratings: ratings(4, 4, 4, 4, 4), matchesPlayed: 10, now }),
    ).toMatchObject({ sportsmanship: 80, overall: 94 });
  });

  it("hides sportsmanship and keeps the 0.4 / 0.6 overall until 5 matches are rated", () => {
    const result = getPlayerRating({
      history: [strike("no_show"), strike("no_show"), strike("cheating")],
      ratings: ratings(1, 1, 1, 1),
      matchesPlayed: 25,
      now,
    });
    expect(result).toMatchObject({
      sportsmanship: null,
      sportsmanshipRatings: 4,
      sportsmanshipRatingsNeeded: SPORTSMANSHIP_MIN_RATINGS - 4,
      overall: 88,
    });
  });

  it("averages both doubles raters into one rating for the match", () => {
    const pair = (matchId, stars) =>
      stars.map((n, i) =>
        rating(n, { matchId, fromUserId: `opp${i}`, targetType: "team", teamKey: "a_b" }),
      );
    const result = getTeamRating({
      histories: [[], []],
      ratings: [
        [...pair("d1", [5, 3]), ...pair("d2", [5, 5]), ...pair("d3", [4, 4]), ...pair("d4", [5, 5])],
        [...pair("d1", [5, 3]), ...pair("d5", [3, 3]), rating(1, { teamKey: "a_c" })],
      ],
      ladderId: "L1",
      teamKey: "a_b",
      matchesPlayed: 10,
      now,
    });
    expect(result).toMatchObject({ sportsmanshipRatings: 5, sportsmanship: 84 });
  });

  it("counts pair ratings at half on each partner's own rating", () => {
    const result = getPlayerRating({
      history: [],
      ratings: [
        ...ratings(5, 5, 5, 5),
        rating(1, { targetType: "team", teamKey: "a_b" }),
      ],
      matchesPlayed: 10,
      now,
    });
    expect(result.sportsmanship).toBe(91);
  });

  it("scopes ratings to one ladder and drops them after 12 months", () => {
    const history = [
      ...ratings(5, 5, 5, 5),
      rating(5, { ladderId: "L2" }),
      rating(1, { at: monthsAgo(12, 1) }),
    ];
    expect(getPlayerRating({ history: [], ratings: history, ladderId: "L1", matchesPlayed: 10, now }))
      .toMatchObject({ sportsmanship: null, sportsmanshipRatings: 4 });
    expect(getPlayerRating({ history: [], ratings: history, matchesPlayed: 10, now }))
      .toMatchObject({ sportsmanship: 100, sportsmanshipRatings: 5 });
  });

  it("counts a rater once per match and ignores invalid stars", () => {
    const repeat = rating(1);
    const result = getPlayerRating({
      history: [],
      ratings: [
        ...ratings(5, 5, 5, 5),
        repeat,
        { ...repeat, stars: 5 },
        rating(0),
        rating(6),
        rating(4.5),
        null,
        { stars: 5 },
      ],
      matchesPlayed: 10,
      now,
    });
    expect(result).toMatchObject({ sportsmanshipRatings: 5, sportsmanship: 84 });
  });

  it("caps overall at conduct + 10 even with perfect stars", () => {
    const result = getPlayerRating({
      history: [strike("abuse"), strike("harassment")],
      ratings: ratings(5, 5, 5, 5, 5),
      matchesPlayed: 50,
      now,
    });
    expect(result).toMatchObject({ conduct: 55, sportsmanship: 100, overall: 65, cappedByConduct: true });
  });
});
