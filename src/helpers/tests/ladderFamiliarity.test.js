import {
  LADDER_FAMILIARITY_CP_SHARES,
  LADDER_FAMILIARITY_FULL_CP_MEETINGS,
  countLadderMatchMeeting,
  countLadderMeeting,
  formatLadderCpShare,
  getLadderFamiliarityCpShare,
  getLadderMeetingCount,
  getNextLadderMeetingCpShare,
} from "../ladderFamiliarity";
import { getLadderGameCpLines } from "../ladderCp";
import { normalizeTeamKey } from "../generateInitialTeamStats";
import { planLadderGameApproval } from "../planLadderGameApproval";
import { planDisputeResolution } from "../resolveDispute";
import { scoreSinglesLadderGame } from "../scoreSinglesLadderGame";
import { GAME_XP_BASE } from "../computeGameXp";

const NOW = new Date("2026-10-01T12:00:00Z");

const detail = (XP = 500) => ({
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
});
const makeUser = (userId) => ({ userId, username: userId, profileDetail: detail() });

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

const makeMatch = (games, over = {}) => ({
  ladderMatchId: "m1",
  bestOf: 3,
  participants: ["a", "b"],
  matchStatus: "accepted",
  games,
  ...over,
});

/** Participants "a" and "b" who have already met `previous` times. */
const metBefore = (previous) => [
  makeParticipant("a", previous ? { opponentMeetings: { b: previous } } : {}),
  makeParticipant("b", previous ? { opponentMeetings: { a: previous } } : {}),
];

const approve = (match, gameId, participants) =>
  planLadderGameApproval({
    match,
    gameId,
    actor: { kind: "user", userId: "b", username: "b" },
    ladderStatus: "registrationClosed",
    participants,
    users: [makeUser("a"), makeUser("b")],
    ladderTeams: [],
    now: NOW,
  });

describe("getLadderFamiliarityCpShare", () => {
  it("pays full CP for the first three meetings, then 75%, 50%, 25% and 10%", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 12].map(getLadderFamiliarityCpShare)).toEqual([
      1, 1, 1, 0.75, 0.5, 0.25, 0.1, 0.1,
    ]);
    expect(LADDER_FAMILIARITY_FULL_CP_MEETINGS).toBe(3);
  });

  it("lists each step once, latest meeting first", () => {
    const meetings = LADDER_FAMILIARITY_CP_SHARES.map((step) => step.meeting);
    expect(meetings).toEqual([...meetings].sort((x, y) => y - x));
  });

  it("formats a share as a percentage", () => {
    expect(formatLadderCpShare(0.75)).toBe("75%");
    expect(formatLadderCpShare(0.1)).toBe("10%");
    expect(formatLadderCpShare(1)).toBe("100%");
  });
});

describe("countLadderMeeting", () => {
  it("counts a first meeting on both sides", () => {
    const [a, b] = metBefore(0);
    const result = countLadderMeeting({ match: {}, sides: [["a", a], ["b", b]] });
    expect(result).toEqual({ meetingNumber: 1, counted: true });
    expect(a.opponentMeetings).toEqual({ b: 1 });
    expect(b.opponentMeetings).toEqual({ a: 1 });
  });

  it("keeps each side's other opponents and takes the higher count if they differ", () => {
    const a = makeParticipant("a", { opponentMeetings: { b: 3, c: 2 } });
    const b = makeParticipant("b", { opponentMeetings: { a: 2 } });
    const result = countLadderMeeting({ match: {}, sides: [["a", a], ["b", b]] });
    expect(result.meetingNumber).toBe(4);
    expect(a.opponentMeetings).toEqual({ b: 4, c: 2 });
    expect(b.opponentMeetings).toEqual({ a: 4 });
  });

  it("reuses a match's meeting number without counting it again", () => {
    const [a, b] = metBefore(4);
    const result = countLadderMeeting({
      match: { meetingNumber: 4 },
      sides: [["a", a], ["b", b]],
    });
    expect(result).toEqual({ meetingNumber: 4, counted: false });
    expect(a.opponentMeetings).toEqual({ b: 4 });
  });

  it("does not count when a side is missing", () => {
    const [a] = metBefore(0);
    expect(
      countLadderMeeting({ match: {}, sides: [["a", a], ["b", undefined]] }),
    ).toEqual({ meetingNumber: null, counted: false });
    expect(a.opponentMeetings).toBeUndefined();
  });

  it("reads a side's count and the next match's share", () => {
    const [a] = metBefore(3);
    expect(getLadderMeetingCount(a, "b")).toBe(3);
    expect(getLadderMeetingCount(a, "z")).toBe(0);
    expect(getNextLadderMeetingCpShare(a, "b")).toBe(0.75);
    expect(getNextLadderMeetingCpShare(undefined, "b")).toBe(1);
  });
});

describe("countLadderMatchMeeting", () => {
  it("counts doubles by team, not by player", () => {
    const keyA = normalizeTeamKey(["p1", "p2"]);
    const keyB = normalizeTeamKey(["p3", "p4"]);
    const teamA = { teamKey: keyA, opponentMeetings: { [keyB]: 5 } };
    const teamB = { teamKey: keyB, opponentMeetings: { [keyA]: 5 } };
    const result = countLadderMatchMeeting({
      match: { participants: ["p1", "p2", "p3", "p4"], teams: [{ teamKey: keyA }, { teamKey: keyB }] },
      participants: [],
      ladderTeams: [teamA, teamB],
    });
    expect(result).toEqual({ meetingNumber: 6, counted: true, familiarityShare: 0.25 });
    expect(teamA.opponentMeetings[keyB]).toBe(6);
    expect(teamB.opponentMeetings[keyA]).toBe(6);
  });
});

describe("familiarity in ladder game approval", () => {
  it("scores a third meeting in full and a fourth at 75%", async () => {
    const third = await approve(makeMatch([makeGame("g1")]), "g1", metBefore(2));
    expect(third.nextMatch.games[0].cpBreakdown.a.finalXp).toBe(GAME_XP_BASE.WIN);
    expect(third.matchUpdate.meetingNumber).toBe(3);

    const fourth = await approve(makeMatch([makeGame("g1")]), "g1", metBefore(3));
    const cp = fourth.nextMatch.games[0].cpBreakdown;
    expect(cp.a).toMatchObject({ finalXp: 15, familiarityShare: 0.75 });
    expect(cp.b).toMatchObject({ finalXp: -11, familiarityShare: 0.75 });
    expect(fourth.matchUpdate.meetingNumber).toBe(4);
    const winner = fourth.participants.find((p) => p.userId === "a");
    expect(winner.competitionXP).toBe(115);
    expect(winner.opponentMeetings).toEqual({ b: 4 });
    expect(fourth.users.find((u) => u.userId === "a").profileDetail.XP).toBe(515);
  });

  it("counts a match once, on its first scored game", async () => {
    const participants = metBefore(3);
    const first = await approve(
      makeMatch([makeGame("g1"), makeGame("g2", { gameNumber: 2 })]),
      "g1",
      participants,
    );
    expect(first.matchUpdate.meetingNumber).toBe(4);

    const second = await approve(first.nextMatch, "g2", first.participants);
    expect(second.matchUpdate.meetingNumber).toBeUndefined();
    expect(second.nextMatch.meetingNumber).toBe(4);
    expect(second.participants.find((p) => p.userId === "a").opponentMeetings).toEqual({ b: 4 });
    expect(second.nextMatch.games[1].cpBreakdown.a.familiarityShare).toBe(0.75);
  });

  it("leaves playoff matches alone", async () => {
    const result = await planLadderGameApproval({
      match: makeMatch([makeGame("g1")], { playoffTieId: "r1-s0", playoffLeg: 1 }),
      gameId: "g1",
      actor: { kind: "user", userId: "b", username: "b" },
      ladderStatus: "playoffs",
      participants: metBefore(9),
      users: [makeUser("a"), makeUser("b")],
      ladderTeams: [],
      now: NOW,
    });
    expect(result.matchUpdate.meetingNumber).toBeUndefined();
    expect(result.users.find((u) => u.userId === "a").profileDetail.XP).toBe(520);
  });

  it("shows what familiarity took off as a CP line, so the lines add up", async () => {
    const result = await approve(makeMatch([makeGame("g1")]), "g1", metBefore(6));
    const cp = result.nextMatch.games[0].cpBreakdown.a;
    const lines = getLadderGameCpLines(cp);
    expect(lines.at(-1)).toEqual({ key: "familiarity", value: -18, share: 0.1 });
    expect(lines.reduce((sum, line) => sum + line.value, 0)).toBe(cp.finalXp);
  });
});

describe("familiarity bounty", () => {
  it("pays the bounty at the meeting's share", () => {
    const winner = makeParticipant("a", { opponentMeetings: { b: 4 } });
    const loser = makeParticipant("b", {
      opponentMeetings: { a: 4 },
      matchResultLog: ["W", "W", "W"],
    });
    const result = scoreSinglesLadderGame({
      game: makeGame("g1"),
      participants: [winner, loser],
      users: [makeUser("a"), makeUser("b")],
      matchDecided: true,
      matchWinnerSide: "Team 1",
      withBonuses: true,
      familiarityShare: 0.5,
    });
    expect(result.matchBonuses.bountyXp.a).toBe(25);
    expect(winner.bountyWin).toBe(1);
  });
});

describe("familiarity in dispute resolution", () => {
  const P = (userId) => ({ userId });
  const keyA = normalizeTeamKey(["mm", "sl"]);
  const keyB = normalizeTeamKey(["ak", "jp"]);
  const disputedGame = (a, b) => ({
    gameId: "g1",
    date: "22-09-2026",
    approvalStatus: "pending",
    team1: { player1: P("mm"), player2: P("sl"), score: a },
    team2: { player1: P("ak"), player2: P("jp"), score: b },
    result: {
      winner: { team: "Team 1", players: ["mm", "sl"], score: a },
      loser: { team: "Team 2", players: ["ak", "jp"], score: b },
    },
  });
  const team = (ids, opponentKey) => ({
    team: ids.slice().sort(), teamKey: normalizeTeamKey(ids), teamId: normalizeTeamKey(ids),
    playerIds: ids, numberOfWins: 0, numberOfLosses: 0, numberOfGamesPlayed: 0,
    resultLog: [], matchResultLog: [], pointDifferenceLog: [], averagePointDifference: 0,
    totalPointDifference: 0, currentStreak: 0, highestWinStreak: 0, highestLossStreak: 0,
    winStreak3: 0, winStreak5: 0, winStreak7: 0, demonWin: 0, lossesTo: {}, rival: null,
    XP: 100, prevGameXP: 0, opponentMeetings: { [opponentKey]: 4 },
  });
  const input = (resolution) => ({
    dispute: {
      disputeId: "d1", gameId: "g1", ladderType: "Doubles", openedBy: "ak",
      originalGame: disputedGame(21, 18), disputedGame: disputedGame(21, 18),
      events: [], adminNotes: null,
    },
    match: {
      matchStatus: "accepted", bestOf: 1, games: [disputedGame(21, 18)],
      participants: ["mm", "sl", "ak", "jp"],
      teams: [{ teamKey: keyA }, { teamKey: keyB }],
    },
    participants: [],
    users: ["mm", "sl", "ak", "jp"].map(makeUser),
    ladderTeams: [team(["mm", "sl"], keyB), team(["ak", "jp"], keyA)],
    resolution,
    actorId: "admin",
    now: NOW,
  });

  it("scores a kept game at the meeting's share and counts the meeting", async () => {
    const plan = await planDisputeResolution(input("cancelled"));
    expect(plan.matchUpdate.meetingNumber).toBe(5);
    expect(plan.finalGame.cpBreakdown[keyA]).toMatchObject({ familiarityShare: 0.5, finalXp: 10 });
    expect(plan.teams.find((t) => t.teamKey === keyA).opponentMeetings[keyB]).toBe(5);
  });

  it("does not count a discarded game", async () => {
    const plan = await planDisputeResolution(input("discarded"));
    expect(plan.matchUpdate.meetingNumber).toBeUndefined();
    expect(plan.teams).toEqual([]);
  });
});
