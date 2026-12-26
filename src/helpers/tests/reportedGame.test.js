import {
  assertGameTransition,
  GAME_ALREADY_PROCESSED_MESSAGE,
  GAME_ALREADY_REPORTED_MESSAGE,
} from "../gameTransition";
import {
  buildReportedGame,
  calculateGameResult,
  formatPlayerDisplayName,
  pruneUndefinedFields,
  toUnreportedGameShell,
  validateBadmintonScores,
} from "../reportedGame";

const player = (userId, firstName = userId, lastName = "") => ({
  userId,
  username: userId,
  firstName,
  lastName,
});

const shell = (over = {}) => ({
  gameId: "g1",
  gameNumber: 1,
  court: 1,
  gamescore: "",
  result: null,
  approvalStatus: "",
  numberOfApprovals: 0,
  numberOfDeclines: 0,
  approvers: [],
  reporter: "",
  team1: { player1: player("a", "anna", "smith"), player2: null, score: null },
  team2: { player1: player("b", "BEN", "jones"), player2: null, score: null },
  ...over,
});

const REPORTED_AT = new Date("2026-12-20T10:30:00Z");

describe("formatPlayerDisplayName", () => {
  it("capitalises the first name and adds the last initial", () => {
    expect(formatPlayerDisplayName({ firstName: "anna maria", lastName: "smith" })).toBe("Anna S");
  });

  it("is empty for a missing player", () => {
    expect(formatPlayerDisplayName(null)).toBe("");
  });
});

describe("calculateGameResult", () => {
  it("makes the higher score the winner", () => {
    const result = calculateGameResult(
      { player1: player("a", "anna"), player2: null, score: 15 },
      { player1: player("b", "ben"), player2: null, score: 21 },
    );
    expect(result).toEqual({
      winner: { team: "Team 2", players: ["Ben"], score: 21 },
      loser: { team: "Team 1", players: ["Anna"], score: 15 },
    });
  });

  it("lists both partners in doubles", () => {
    const result = calculateGameResult(
      { player1: player("a", "anna"), player2: player("c", "cat"), score: 21 },
      { player1: player("b", "ben"), player2: player("d", "dan"), score: 10 },
      "Doubles",
    );
    expect(result.winner.players).toEqual(["Anna", "Cat"]);
  });
});

describe("validateBadmintonScores", () => {
  it.each([
    [21, 19],
    [19, 21],
    [21, 0],
    [25, 23],
    [30, 29],
    [30, 28],
  ])("accepts %i-%i", (a, b) => {
    expect(validateBadmintonScores(a, b)).toBeNull();
  });

  it.each([
    [21, 21, "Scores cannot be equal. Please enter different scores."],
    [20, 18, "The winning score must be at least 21 points."],
    [21, 20, "At 21 points, the opponent's score must be 19 or less."],
    [25, 20, "Scores above 21 and below 30, the difference must be 2 points."],
    [30, 27, "At 30 points, the opponent's score must be 28 or 29."],
    [31, 29, "Scores cannot exceed 30 points. Please enter valid scores."],
  ])("refuses %i-%i", (a, b, message) => {
    expect(validateBadmintonScores(a, b)).toBe(message);
  });

  it.each([
    [21, -1],
    [21.5, 19],
    [NaN, 19],
    ["21", 19],
  ])("refuses values that aren't whole scores (%p, %p)", (a, b) => {
    expect(validateBadmintonScores(a, b)).toBe("Please enter valid scores.");
  });
});

describe("buildReportedGame", () => {
  const build = (over = {}) =>
    buildReportedGame({
      game: shell(),
      score1: 21,
      score2: 15,
      gameType: "Singles",
      reporterId: "a",
      reportedAt: REPORTED_AT,
      date: "20-12-2026",
      reportedTime: "10:30",
      ...over,
    });

  it("scores the shell as a pending game from the reporter", () => {
    const { gameResult, gamescore, opponentUserIds } = build();
    expect(gamescore).toBe("21-15");
    expect(opponentUserIds).toEqual(["b"]);
    expect(gameResult).toMatchObject({
      gameId: "g1",
      gamescore: "21-15",
      date: "20-12-2026",
      reportedAt: REPORTED_AT,
      reportedTime: "10:30",
      approvalStatus: "Pending",
      reporter: "a",
      numberOfApprovals: 0,
      numberOfDeclines: 0,
      team1: { score: 21 },
      team2: { score: 15 },
      result: { winner: { team: "Team 1", players: ["Anna S"], score: 21 } },
    });
  });

  it("names the other side as the approvers when team 2 reports", () => {
    expect(build({ reporterId: "b" }).opponentUserIds).toEqual(["a"]);
  });

  it("keeps the shell's other fields, so a knockout 3rd/4th playoff stays one", () => {
    const { gameResult } = build({ game: shell({ isThirdPlacePlayoff: true }) });
    expect(gameResult.isThirdPlacePlayoff).toBe(true);
  });
});

describe("toUnreportedGameShell", () => {
  it("clears the scores and result but keeps the players", () => {
    const reported = buildReportedGame({
      game: shell(),
      score1: 21,
      score2: 15,
      gameType: "Singles",
      reporterId: "a",
      reportedAt: REPORTED_AT,
      date: "20-12-2026",
      reportedTime: "10:30",
    }).gameResult;
    const cleared = toUnreportedGameShell(reported);
    expect(cleared).toMatchObject({
      gamescore: "",
      result: null,
      approvalStatus: "",
      team1: { player1: { userId: "a" }, score: null },
      team2: { player1: { userId: "b" }, score: null },
    });
  });
});

describe("pruneUndefinedFields", () => {
  it("drops undefined values at every depth and keeps dates", () => {
    expect(
      pruneUndefinedFields({ a: 1, b: undefined, c: { d: undefined, e: REPORTED_AT }, f: [{ g: undefined }] }),
    ).toEqual({ a: 1, c: { e: REPORTED_AT }, f: [{}] });
  });
});

describe("assertGameTransition", () => {
  it("lets a fresh shell be reported", () => {
    expect(() => assertGameTransition("", "Pending")).not.toThrow();
    expect(() => assertGameTransition("Scheduled", "Pending")).not.toThrow();
  });

  it("refuses a second report", () => {
    expect(() => assertGameTransition("Pending", "Pending")).toThrow(GAME_ALREADY_REPORTED_MESSAGE);
    expect(() => assertGameTransition("approved", "Pending")).toThrow(GAME_ALREADY_REPORTED_MESSAGE);
  });

  it("refuses approving a game that has already been processed", () => {
    expect(() => assertGameTransition("approved", "approved")).toThrow(GAME_ALREADY_PROCESSED_MESSAGE);
    expect(() => assertGameTransition("Pending", "approved")).not.toThrow();
  });
});
