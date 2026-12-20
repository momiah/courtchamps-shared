import {
  SPORTSMANSHIP_RATING_WINDOW_HOURS,
  getSportsmanshipOpponents,
  getSportsmanshipRatingClosesAt,
  getSportsmanshipTagOptions,
  isSportsmanshipRatingOpen,
  planSportsmanshipRelease,
} from "../sportsmanshipFeedback";

const HOUR = 60 * 60 * 1000;
const completedAt = new Date("2026-12-10T18:00:00Z");
const hoursAfter = (hours) => new Date(completedAt.getTime() + hours * HOUR);

const singles = {
  matchStatus: "completed",
  completedAt,
  participants: ["user", "opponent"],
};

const doubles = {
  matchStatus: "completed",
  completedAt,
  participants: ["user", "partner", "opp1", "opp2"],
  teams: [
    { teamId: "t1", teamKey: "partner_user", playerIds: ["user", "partner"] },
    { teamId: "t2", teamKey: "opp1_opp2", playerIds: ["opp1", "opp2"] },
  ],
};

const submit = (fromUserId, stars, over = {}) => ({
  fromUserId,
  stars,
  createdAt: hoursAfter(1),
  ...over,
});

describe("rating window", () => {
  it("closes 72 hours after a played-out match", () => {
    expect(getSportsmanshipRatingClosesAt(singles)).toEqual(
      hoursAfter(SPORTSMANSHIP_RATING_WINDOW_HOURS),
    );
    expect(isSportsmanshipRatingOpen({ match: singles, now: hoursAfter(71) })).toBe(true);
    expect(isSportsmanshipRatingOpen({ match: singles, now: hoursAfter(72) })).toBe(false);
  });

  it("can't be rated unless completed, and never after a walkover", () => {
    expect(getSportsmanshipRatingClosesAt({ ...singles, matchStatus: "accepted" })).toBeNull();
    expect(getSportsmanshipRatingClosesAt({ ...singles, walkover: true })).toBeNull();
    expect(getSportsmanshipRatingClosesAt({ ...singles, completedAt: undefined })).toBeNull();
  });
});

describe("getSportsmanshipOpponents", () => {
  it("rates the other player in singles", () => {
    expect(getSportsmanshipOpponents({ match: singles, userId: "user" })).toEqual({
      opponentIds: ["opponent"],
      targetType: "player",
      teamKey: null,
    });
  });

  it("rates the opponent pair in doubles", () => {
    expect(getSportsmanshipOpponents({ match: doubles, userId: "partner" })).toEqual({
      opponentIds: ["opp1", "opp2"],
      targetType: "team",
      teamKey: "opp1_opp2",
    });
  });

  it("is null for someone who didn't play", () => {
    expect(getSportsmanshipOpponents({ match: doubles, userId: "stranger" })).toBeNull();
  });
});

describe("getSportsmanshipTagOptions", () => {
  it("offers positive tags from 3 stars and negative tags up to 4", () => {
    expect(getSportsmanshipTagOptions(2).positive).toHaveLength(0);
    expect(getSportsmanshipTagOptions(2).negative.length).toBeGreaterThan(0);
    expect(getSportsmanshipTagOptions(3).positive.length).toBeGreaterThan(0);
    expect(getSportsmanshipTagOptions(5).negative).toHaveLength(0);
  });
});

describe("planSportsmanshipRelease", () => {
  const base = { ladderId: "L1", matchId: "m1" };

  it("holds ratings back until the other side has rated", () => {
    expect(
      planSportsmanshipRelease({
        ...base,
        match: singles,
        submissions: [submit("user", 4)],
        now: hoursAfter(2),
      }),
    ).toEqual({ ready: false, entries: [] });
  });

  it("releases once everyone has rated, onto the player they rated", () => {
    const release = planSportsmanshipRelease({
      ...base,
      match: singles,
      submissions: [submit("user", 4, { tags: ["On time", "Not a tag"] }), submit("opponent", 5)],
      now: hoursAfter(2),
    });
    expect(release.ready).toBe(true);
    expect(release.entries).toEqual([
      {
        userId: "opponent",
        rating: {
          matchId: "m1",
          ladderId: "L1",
          fromUserId: "user",
          stars: 4,
          tags: ["On time"],
          targetType: "player",
          teamKey: null,
          at: hoursAfter(1),
        },
      },
      {
        userId: "user",
        rating: expect.objectContaining({ fromUserId: "opponent", stars: 5 }),
      },
    ]);
  });

  it("in doubles, gives each rater's stars to both opponents as a pair rating", () => {
    const release = planSportsmanshipRelease({
      ...base,
      match: doubles,
      submissions: [submit("user", 4)],
      now: hoursAfter(72),
    });
    expect(release.ready).toBe(true);
    expect(release.entries.map((entry) => entry.userId)).toEqual(["opp1", "opp2"]);
    expect(release.entries[0].rating).toMatchObject({
      targetType: "team",
      teamKey: "opp1_opp2",
      stars: 4,
    });
  });

  it("releases whatever was given once the window closes", () => {
    const release = planSportsmanshipRelease({
      ...base,
      match: singles,
      submissions: [submit("user", 2)],
      now: hoursAfter(72),
    });
    expect(release.ready).toBe(true);
    expect(release.entries).toHaveLength(1);
  });

  it("ignores late, invalid, repeated and outsider ratings", () => {
    const release = planSportsmanshipRelease({
      ...base,
      match: singles,
      submissions: [
        submit("user", 4),
        submit("user", 1),
        submit("opponent", 5, { createdAt: hoursAfter(73) }),
        submit("stranger", 5),
        submit("opponent", 0),
        null,
      ],
      now: hoursAfter(80),
    });
    expect(release.entries).toHaveLength(1);
    expect(release.entries[0].rating).toMatchObject({ fromUserId: "user", stars: 4 });
  });

  it("never releases a match that can't be rated", () => {
    expect(
      planSportsmanshipRelease({
        ...base,
        match: { ...singles, walkover: true },
        submissions: [submit("user", 4), submit("opponent", 4)],
        now: hoursAfter(80),
      }),
    ).toEqual({ ready: false, entries: [] });
  });
});
