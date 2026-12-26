import { planLadderGameReport, getLadderMatchGameType } from "../planLadderGameReport";

const NOW = new Date("2026-12-20T11:00:00Z");

const player = (userId) => ({ userId, username: userId, firstName: userId, lastName: "" });

const shell = (gameId, gameNumber) => ({
  gameId,
  gameNumber,
  gamescore: "",
  result: null,
  approvalStatus: "",
  numberOfApprovals: 0,
  numberOfDeclines: 0,
  approvers: [],
  reporter: "",
  team1: { player1: player("a"), player2: null, score: null },
  team2: { player1: player("b"), player2: null, score: null },
});

const reported = (game, score1, score2, reporter = "a") => ({
  ...game,
  gamescore: `${score1}-${score2}`,
  approvalStatus: "Pending",
  reporter,
  team1: { ...game.team1, score: score1 },
  team2: { ...game.team2, score: score2 },
  result: {
    winner: { team: score1 > score2 ? "Team 1" : "Team 2", players: [], score: Math.max(score1, score2) },
    loser: { team: score1 > score2 ? "Team 2" : "Team 1", players: [], score: Math.min(score1, score2) },
  },
});

const makeMatch = (over = {}) => ({
  ladderMatchId: "m1",
  participants: ["a", "b"],
  matchStatus: "accepted",
  bestOf: 3,
  checkIn: { checkedInBy: ["a", "b"], checkedInAt: {}, completed: true },
  games: [shell("g1", 1), shell("g2", 2), shell("g3", 3)],
  ...over,
});

const plan = (over = {}) =>
  planLadderGameReport({
    match: makeMatch(),
    ladder: { status: "active", playoffStartsAt: null },
    gameId: "g1",
    reporterId: "a",
    score1: 21,
    score2: 15,
    now: NOW,
    date: "20-12-2026",
    reportedTime: "11:00",
    ...over,
  });

describe("planLadderGameReport", () => {
  it("builds the pending game from the scores and names the approvers", () => {
    const result = plan();
    expect(result.ok).toBe(true);
    expect(result.alreadyReported).toBe(false);
    expect(result.opponentUserIds).toEqual(["b"]);
    expect(result.game).toMatchObject({
      gameId: "g1",
      gamescore: "21-15",
      approvalStatus: "Pending",
      reporter: "a",
      createdAt: NOW,
      result: { winner: { team: "Team 1" } },
    });
    expect(result.games[0]).toBe(result.game);
    expect(result.games[1]).toEqual(shell("g2", 2));
  });

  it("refuses a player who isn't in the match", () => {
    expect(plan({ reporterId: "x" })).toEqual({ ok: false, reason: "not_a_participant" });
  });

  it("refuses until everyone has checked in", () => {
    const match = makeMatch({ checkIn: { checkedInBy: ["a"], checkedInAt: {}, completed: false } });
    expect(plan({ match })).toEqual({ ok: false, reason: "not_checked_in" });
  });

  it("refuses a match that isn't accepted", () => {
    expect(plan({ match: makeMatch({ matchStatus: "posted" }) })).toEqual({ ok: false, reason: "not_accepted" });
  });

  it("refuses a regular match once playoffs have started", () => {
    expect(plan({ ladder: { status: "playoffs" } })).toEqual({ ok: false, reason: "frozen" });
  });

  it("refuses once results have closed", () => {
    const ladder = { status: "active", playoffStartsAt: new Date("2026-12-21T00:00:00Z") };
    expect(plan({ ladder })).toEqual({ ok: false, reason: "results_closed" });
  });

  it("refuses an unknown game", () => {
    expect(plan({ gameId: "nope" })).toEqual({ ok: false, reason: "game_not_found" });
  });

  it("refuses scores that aren't a valid game, with the form's message", () => {
    expect(plan({ score1: 21, score2: 20 })).toEqual({
      ok: false,
      reason: "invalid_scores",
      message: "At 21 points, the opponent's score must be 19 or less.",
    });
  });

  it("refuses reporting out of order", () => {
    expect(plan({ gameId: "g2" })).toEqual({ ok: false, reason: "match_decided" });
  });

  it("refuses a game someone already reported differently", () => {
    const match = makeMatch({ games: [reported(shell("g1", 1), 21, 10, "b"), shell("g2", 2), shell("g3", 3)] });
    expect(plan({ match })).toEqual({ ok: false, reason: "unavailable" });
  });

  it("refuses games past the decider", () => {
    const match = makeMatch({
      games: [reported(shell("g1", 1), 21, 10), reported(shell("g2", 2), 21, 10), shell("g3", 3)],
    });
    expect(plan({ match, gameId: "g3" })).toEqual({ ok: false, reason: "match_decided" });
  });

  it("treats the same report sent again as done, writing nothing", () => {
    const match = makeMatch({ games: [reported(shell("g1", 1), 21, 15), shell("g2", 2), shell("g3", 3)] });
    const result = plan({ match });
    expect(result).toMatchObject({ ok: true, alreadyReported: true, opponentUserIds: [] });
  });

  it("names both opponents in doubles", () => {
    const doublesShell = {
      ...shell("g1", 1),
      team1: { player1: player("a"), player2: player("c"), score: null },
      team2: { player1: player("b"), player2: player("d"), score: null },
    };
    const match = makeMatch({
      participants: ["a", "c", "b", "d"],
      teams: [
        { teamId: "t1", teamKey: "k1", playerIds: ["a", "c"] },
        { teamId: "t2", teamKey: "k2", playerIds: ["b", "d"] },
      ],
      games: [doublesShell],
      bestOf: 1,
    });
    const result = plan({ match });
    expect(result.opponentUserIds).toEqual(["b", "d"]);
    expect(result.game.result.winner.players).toHaveLength(2);
  });
});

describe("getLadderMatchGameType", () => {
  it("is doubles when the match has two teams", () => {
    expect(getLadderMatchGameType({ teams: [{}, {}] })).toBe("Doubles");
    expect(getLadderMatchGameType({})).toBe("Singles");
  });
});
