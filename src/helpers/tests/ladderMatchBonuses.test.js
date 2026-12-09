import {
  BOUNTY_XP,
  LONG_DISTANCE_XP_MULTIPLIERS,
  computeGameXp,
  getBountyXp,
  getLongDistanceXpMultiplier,
} from "../computeGameXp";
import {
  getHomeCourtDistanceMiles,
  getLadderMatchBonuses,
  getMatchWinStreak,
} from "../ladderMatchBonuses";
import { applyLadderTeamGameXp } from "../ladderTeamScoring";
import { planLadderGameApproval } from "../planLadderGameApproval";

const MILE_IN_LATITUDE = 1 / 69.05;
const homeCourt = (milesNorth) => ({
  courtId: `c${milesNorth}`,
  courtName: `Court ${milesNorth}`,
  location: { latitude: 51.5 + milesNorth * MILE_IN_LATITUDE, longitude: -0.12 },
});

const makeUser = (userId, XP = 500) => ({
  userId,
  username: userId,
  profileDetail: {
    XP,
    prevGameXP: 0,
    numberOfGamesPlayed: 0,
    numberOfWins: 0,
    numberOfLosses: 0,
    winPercentage: 0,
    highestWinStreak: 0,
    highestLossStreak: 0,
    winStreak3: 0,
    winStreak5: 0,
    winStreak7: 0,
    totalPoints: 0,
    demonWin: 0,
    totalPointDifference: 0,
    lastActive: null,
  },
});

const makeParticipant = (userId, over = {}) => ({
  userId,
  username: userId,
  competitionXP: 100,
  prevGameXP: 0,
  numberOfGamesPlayed: 0,
  numberOfWins: 0,
  numberOfLosses: 0,
  winPercentage: 0,
  resultLog: [],
  matchResultLog: [],
  pointDifferenceLog: [],
  totalPointDifference: 0,
  averagePointDifference: 0,
  currentStreak: { type: null, count: 0 },
  highestWinStreak: 0,
  highestLossStreak: 0,
  winStreak3: 0,
  winStreak5: 0,
  winStreak7: 0,
  demonWin: 0,
  totalPoints: 0,
  ...over,
});

const makeGame = (gameId, over = {}) => ({
  gameId,
  gameNumber: 1,
  date: "17-09-2026",
  reporter: "a",
  approvalStatus: "pending",
  numberOfApprovals: 0,
  numberOfDeclines: 0,
  approvers: [],
  team1: { player1: { userId: "a" } },
  team2: { player1: { userId: "b" } },
  result: {
    winner: { team: "Team 1", players: ["a"], score: 21 },
    loser: { team: "Team 2", players: ["b"], score: 15 },
  },
  ...over,
});

const approve = ({ games, gameId, participants, matchOver = {}, ladderStatus }) =>
  planLadderGameApproval({
    match: {
      ladderMatchId: "m1",
      bestOf: 5,
      participants: ["a", "b"],
      matchStatus: "accepted",
      games,
      ...matchOver,
    },
    gameId,
    actor: { kind: "user", userId: "b", username: "b" },
    ladderStatus: ladderStatus ?? "registrationClosed",
    participants,
    users: [makeUser("a"), makeUser("b")],
    ladderTeams: [],
    now: new Date("2026-10-01T12:00:00Z"),
  });

const clinchingGames = () => [
  makeGame("g1", { gameNumber: 1, approvalStatus: "approved" }),
  makeGame("g2", { gameNumber: 2, approvalStatus: "approved" }),
  makeGame("g3", { gameNumber: 3 }),
];

describe("long-distance multiplier", () => {
  it.each([
    [null, 1],
    [9.9, 1],
    [10, 1.5],
    [14.9, 1.5],
    [15, 2],
    [20, 2.5],
    [25, 3],
    [60, 3],
  ])("%s miles is ×%s", (miles, multiplier) => {
    expect(getLongDistanceXpMultiplier(miles)).toBe(multiplier);
  });

  it("lists the steps furthest first", () => {
    expect(LONG_DISTANCE_XP_MULTIPLIERS.map((s) => s.miles)).toEqual([
      25, 20, 15, 10,
    ]);
  });
});

describe("bounty", () => {
  it.each([
    [0, 0],
    [2, 0],
    [3, 50],
    [4, 50],
    [5, 80],
    [7, 110],
    [9, 140],
    [15, 140],
  ])("ending a %s-match win streak pays %s CP", (streak, xp) => {
    expect(getBountyXp(streak)).toBe(xp);
  });

  it("lists the steps longest first", () => {
    expect(BOUNTY_XP.map((s) => s.streak)).toEqual([9, 7, 5, 3]);
  });

  it("counts only the trailing match wins", () => {
    expect(getMatchWinStreak(undefined)).toBe(0);
    expect(getMatchWinStreak(["W", "W", "L"])).toBe(0);
    expect(getMatchWinStreak(["L", "W", "W", "W"])).toBe(3);
  });
});

describe("home court distance", () => {
  it("measures the miles between two home courts", () => {
    expect(getHomeCourtDistanceMiles(homeCourt(0), homeCourt(26))).toBeCloseTo(
      26,
      0,
    );
  });

  it("is unknown when either home court is missing", () => {
    expect(getHomeCourtDistanceMiles(null, homeCourt(26))).toBeNull();
    expect(getHomeCourtDistanceMiles(homeCourt(0), undefined)).toBeNull();
  });

  it("gives both sides the same multiplier and each side the other's bounty", () => {
    const user = getLadderMatchBonuses({
      homeCourt: homeCourt(0),
      opponentHomeCourt: homeCourt(16),
      opponentMatchResultLog: ["W", "W", "W", "W", "W"],
    });
    const opponent = getLadderMatchBonuses({
      homeCourt: homeCourt(16),
      opponentHomeCourt: homeCourt(0),
      opponentMatchResultLog: ["L"],
    });
    expect(user.distanceMultiplier).toBe(2);
    expect(opponent.distanceMultiplier).toBe(2);
    expect(user.bountyXp).toBe(80);
    expect(opponent.bountyXp).toBe(0);
  });
});

describe("computeGameXp distance bonus", () => {
  const base = {
    combinedWinnerXp: 100,
    combinedLoserXp: 100,
    winnerScore: 21,
    loserScore: 15,
  };

  it("multiplies the streak CP of a win", () => {
    const result = computeGameXp({
      ...base,
      streakType: "W",
      streakCount: 3,
      distanceMultiplier: 2.5,
    });
    expect(result.streakXp).toBe(60);
    expect(result.distanceBonus).toBe(90);
    expect(result.finalXp).toBe(150);
  });

  it("never touches a loss", () => {
    const result = computeGameXp({
      ...base,
      streakType: "L",
      streakCount: -1,
      distanceMultiplier: 3,
    });
    expect(result.distanceBonus).toBe(0);
    expect(result.finalXp).toBe(-15);
  });
});

describe("ladder approval with bonuses", () => {
  it("multiplies each won game when the home courts are far apart", async () => {
    const result = await approve({
      games: [makeGame("g1")],
      gameId: "g1",
      participants: [
        makeParticipant("a", { homeCourt: homeCourt(0) }),
        makeParticipant("b", { homeCourt: homeCourt(26) }),
      ],
    });
    const a = result.participants.find((p) => p.userId === "a");
    const b = result.participants.find((p) => p.userId === "b");
    expect(a.competitionXP).toBe(160);
    expect(a.longDistanceWin).toBe(1);
    expect(b.competitionXP).toBe(85);
    expect(b.longDistanceWin).toBeUndefined();
    expect(result.users.find((u) => u.userId === "a").profileDetail.XP).toBe(560);
  });

  it("pays the bounty once, to the match winner, for the loser's match streak", async () => {
    const result = await approve({
      games: clinchingGames(),
      gameId: "g3",
      participants: [
        makeParticipant("a"),
        makeParticipant("b", { matchResultLog: ["L", "W", "W", "W"] }),
      ],
    });
    expect(result.matchCompleted).toBe(true);
    const a = result.participants.find((p) => p.userId === "a");
    expect(a.competitionXP).toBe(170);
    expect(a.prevGameXP).toBe(70);
    expect(a.bountyWin).toBe(1);
    const user = result.users.find((u) => u.userId === "a").profileDetail;
    expect(user.XP).toBe(570);
    expect(user.bountyWin).toBe(1);
  });

  it("pays no bounty before the match is decided", async () => {
    const result = await approve({
      games: [makeGame("g1"), makeGame("g2", { gameNumber: 2 })],
      gameId: "g1",
      participants: [
        makeParticipant("a"),
        makeParticipant("b", { matchResultLog: ["W", "W", "W"] }),
      ],
    });
    expect(result.participants.find((p) => p.userId === "a").competitionXP).toBe(
      120,
    );
  });

  it("pays no bounty for a streak shorter than three matches", async () => {
    const result = await approve({
      games: clinchingGames(),
      gameId: "g3",
      participants: [
        makeParticipant("a"),
        makeParticipant("b", { matchResultLog: ["W", "W"] }),
      ],
    });
    const a = result.participants.find((p) => p.userId === "a");
    expect(a.competitionXP).toBe(120);
    expect(a.bountyWin).toBeUndefined();
  });

  it("gives playoff matches neither bonus", async () => {
    const result = await approve({
      games: [makeGame("g1")],
      gameId: "g1",
      matchOver: { playoffTieId: "r1-s0", playoffLeg: 1 },
      ladderStatus: "playoffs",
      participants: [
        makeParticipant("a", { homeCourt: homeCourt(0) }),
        makeParticipant("b", { homeCourt: homeCourt(26) }),
      ],
    });
    expect(result.users.find((u) => u.userId === "a").profileDetail.XP).toBe(520);
  });
});

describe("doubles team distance bonus", () => {
  const team = (over) => ({
    XP: 100,
    currentStreak: 1,
    prevGameXP: 0,
    ...over,
  });

  it("multiplies the winning team's game CP and counts the medal", () => {
    const winner = team({ teamKey: "a-c" });
    const loser = team({ teamKey: "b-d", currentStreak: -1 });
    const game = makeGame("g1");
    applyLadderTeamGameXp(winner, loser, game, 2);
    expect(winner.prevGameXP).toBe(40);
    expect(winner.XP).toBe(140);
    expect(winner.longDistanceWin).toBe(1);
    expect(loser.prevGameXP).toBe(-15);
  });
});
