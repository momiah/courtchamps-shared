import {
  canTakeLadderDisputeAction,
  DISPUTE_SCORE_UNCHANGED_MESSAGE,
  isOwnGameVideoId,
  isValidDisputeEvidence,
  planLadderDisputeEvidence,
  planLadderDisputeOpen,
} from "../ladderDisputePlans";

const NOW = new Date("2026-12-20T12:00:00Z");
const POSITIONS = { team1: [{ userId: "a" }, null], team2: [{ userId: "b" }, null] };

const player = (userId) => ({ userId, username: userId, firstName: userId, lastName: "" });

const reportedGame = {
  gameId: "g1",
  gameNumber: 1,
  gamescore: "21-15",
  approvalStatus: "Pending",
  reporter: "a",
  numberOfApprovals: 0,
  numberOfDeclines: 0,
  approvers: [],
  team1: { player1: player("a"), player2: null, score: 21 },
  team2: { player1: player("b"), player2: null, score: 15 },
  result: {
    winner: { team: "Team 1", players: ["A"], score: 21 },
    loser: { team: "Team 2", players: ["B"], score: 15 },
  },
};

const makeMatch = (over = {}) => ({
  ladderMatchId: "m1",
  participants: ["a", "b"],
  matchStatus: "accepted",
  matchDate: "20-12-2026",
  matchTime: { start: "10:00", end: "11:00" },
  court: { courtName: "Park Courts" },
  games: [reportedGame],
  ...over,
});

const open = (over = {}) =>
  planLadderDisputeOpen({
    ladderId: "L1",
    ladder: { status: "active", name: "Winter Ladder" },
    match: makeMatch(),
    gameId: "g1",
    openerId: "b",
    score1: 15,
    score2: 21,
    evidence: { note: "It was the other way round" },
    activeDisputeExists: false,
    disputeId: "d1",
    now: NOW,
    date: "20-12-2026",
    reportedTime: "12:00",
    ...over,
  });

describe("isValidDisputeEvidence", () => {
  it("needs a note or a video, and positions go with a video", () => {
    expect(isValidDisputeEvidence({ note: "x" })).toBe(true);
    expect(isValidDisputeEvidence({})).toBe(false);
    expect(isValidDisputeEvidence({ videoId: "v", courtPositions: POSITIONS })).toBe(true);
    expect(isValidDisputeEvidence({ videoId: "v" })).toBe(false);
    expect(isValidDisputeEvidence({ note: "x", courtPositions: POSITIONS })).toBe(false);
  });
});

describe("isOwnGameVideoId", () => {
  it("accepts the player's match video and dispute uploads of this game only", () => {
    expect(isOwnGameVideoId("g1_b", "g1", "b")).toBe(true);
    expect(isOwnGameVideoId("g1_b_dispute_123", "g1", "b")).toBe(true);
    expect(isOwnGameVideoId("g1_a", "g1", "b")).toBe(false);
    expect(isOwnGameVideoId("g2_b", "g1", "b")).toBe(false);
  });
});

describe("planLadderDisputeOpen", () => {
  it("copies the original game from the match and builds the corrected one from the scores", () => {
    const result = open();
    expect(result.ok).toBe(true);
    expect(result.dispute).toMatchObject({
      disputeId: "d1",
      ladderId: "L1",
      ladderName: "Winter Ladder",
      ladderType: "Singles",
      ladderMatchId: "m1",
      gameId: "g1",
      originalGame: reportedGame,
      openedBy: "b",
      participantIds: ["a", "b"],
      stage: "under_review",
      matchDate: "20-12-2026",
      matchTime: "10:00",
      courtName: "Park Courts",
      createdAt: NOW,
      resolution: null,
    });
    expect(result.dispute.disputedGame).toMatchObject({
      gamescore: "15-21",
      reporter: "b",
      approvalStatus: "Pending",
      team1: { score: 15 },
      team2: { score: 21 },
      result: { winner: { team: "Team 2" } },
    });
    expect(result.dispute.events).toEqual([
      {
        note: "It was the other way round",
        type: "opened",
        stage: "under_review",
        createdBy: "b",
        createdAt: NOW,
      },
    ]);
    expect(result.games[0]).toEqual({ ...reportedGame, approvalStatus: "disputed" });
  });

  it("only lets the reporter's opponent open one", () => {
    expect(open({ openerId: "a" })).toEqual({ ok: false, reason: "not_opponent" });
  });

  it("refuses a second dispute on the same game", () => {
    expect(open({ activeDisputeExists: true })).toEqual({ ok: false, reason: "exists" });
  });

  it("refuses once the match is frozen", () => {
    expect(open({ ladder: { status: "playoffs" } })).toEqual({ ok: false, reason: "frozen" });
  });

  it("refuses an unchanged score", () => {
    expect(open({ score1: 21, score2: 15 })).toEqual({
      ok: false,
      reason: "invalid_scores",
      message: DISPUTE_SCORE_UNCHANGED_MESSAGE,
    });
  });

  it("refuses an invalid score", () => {
    expect(open({ score1: 21, score2: 21 })).toMatchObject({ ok: false, reason: "invalid_scores" });
  });

  it("refuses missing evidence or someone else's video", () => {
    expect(open({ evidence: {} })).toEqual({ ok: false, reason: "invalid" });
    expect(
      open({ evidence: { videoId: "g1_a", courtPositions: POSITIONS } }),
    ).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("planLadderDisputeEvidence", () => {
  const dispute = {
    disputeId: "d1",
    gameId: "g1",
    openedBy: "b",
    participantIds: ["a", "b"],
    stage: "more_evidence_requested",
    evidenceDueAt: new Date("2026-12-22T12:00:00Z"),
    events: [{ type: "opened", stage: "under_review", createdBy: "b", createdAt: NOW, videoId: "g1_b_dispute_1" }],
  };
  const add = (over = {}) =>
    planLadderDisputeEvidence({
      dispute,
      userId: "a",
      evidence: { note: "Here's my side" },
      frozen: false,
      now: NOW,
      ...over,
    });

  it("adds the phase and puts the dispute back under review", () => {
    const result = add();
    expect(result.ok).toBe(true);
    expect(result.update.stage).toBe("under_review");
    expect(result.update.evidenceDueAt).toBeNull();
    expect(result.update.events[1]).toEqual({
      note: "Here's my side",
      type: "notes_submitted",
      stage: "under_review",
      createdBy: "a",
      createdAt: NOW,
    });
  });

  it("refuses someone outside the game", () => {
    expect(add({ userId: "x" })).toEqual({ ok: false, reason: "invalid" });
  });

  it("refuses a resolved dispute", () => {
    expect(add({ dispute: { ...dispute, stage: "resolved" } })).toEqual({ ok: false, reason: "resolved" });
  });

  it("refuses when frozen", () => {
    expect(add({ frozen: true })).toEqual({ ok: false, reason: "frozen" });
  });

  it("holds each player to one video per round", () => {
    const evidence = { videoId: "g1_b_dispute_2", courtPositions: POSITIONS };
    expect(add({ userId: "b", evidence })).toEqual({ ok: false, reason: "video_limit" });
  });
});

describe("canTakeLadderDisputeAction", () => {
  const dispute = { openedBy: "b", originalGame: reportedGame };

  it("lets only the opener cancel", () => {
    expect(canTakeLadderDisputeAction(dispute, "b", "cancel")).toBe(true);
    expect(canTakeLadderDisputeAction(dispute, "a", "cancel")).toBe(false);
  });

  it("lets only the reporter's side accept the corrected score", () => {
    expect(canTakeLadderDisputeAction(dispute, "a", "accept")).toBe(true);
    expect(canTakeLadderDisputeAction(dispute, "b", "accept")).toBe(false);
    expect(canTakeLadderDisputeAction(dispute, "x", "accept")).toBe(false);
  });
});
