import {
  DISPUTE_ACTIVE_STAGES,
  DISPUTE_EVENT_TYPE,
  DISPUTE_RESOLUTION,
  DISPUTE_STAGE,
  canUploadDisputeVideo,
  getDisputeEvidenceBlocker,
  getDisputeSubmissionType,
  hasCourtPositions,
} from "../types/dispute";
import type {
  Dispute,
  DisputeEvent,
  DisputeEvidence,
  DisputeResolution,
} from "../types/dispute";
import { LADDER_TYPE } from "../types/ladder";
import type { Ladder } from "../types/ladder";
import type { LadderMatch } from "../types/ladderMatch";

import { isLadderMatchPlayFrozen } from "./ladderFreeze";
import { getLadderMatchGameType } from "./planLadderGameReport";
import {
  canApproveReportedGame,
  getReporterSideIds,
} from "./reportedGameApproval";
import {
  buildReportedGame,
  pruneUndefinedFields,
  toUnreportedGameShell,
  validateBadmintonScores,
} from "./reportedGame";
import { getDisputePlayerIds } from "./resolveDispute";

export const DISPUTE_SCORE_UNCHANGED_MESSAGE =
  "The corrected score must differ from the original.";

/** A note or a video, and a video carries court positions; positions need a video. */
export const isValidDisputeEvidence = (evidence: DisputeEvidence): boolean =>
  getDisputeEvidenceBlocker({
    note: evidence.note,
    hasVideo: Boolean(evidence.videoId),
    courtPositions: evidence.courtPositions,
  }) === null &&
  (Boolean(evidence.videoId) || !hasCourtPositions(evidence.courtPositions));

/**
 * True when a `gameVideos` id is one of `userId`'s own videos of this game: their
 * match video or one of their dispute uploads.
 */
export const isOwnGameVideoId = (
  videoId: string,
  gameId: string,
  userId: string,
): boolean =>
  videoId === `${gameId}_${userId}` ||
  videoId.startsWith(`${gameId}_${userId}_dispute_`);

export type LadderDisputeOpenRejection =
  | "invalid"
  | "invalid_scores"
  | "not_opponent"
  | "frozen"
  | "exists"
  | "game_not_found";

export interface PlanLadderDisputeOpenInput {
  ladderId: string;
  ladder: Pick<Ladder, "status" | "name"> | null | undefined;
  match: LadderMatch;
  gameId: string;
  openerId: string;
  score1: number;
  score2: number;
  evidence: DisputeEvidence;
  /** True when an unresolved dispute is already on file for the game. */
  activeDisputeExists: boolean;
  disputeId: string;
  now: Date;
  /** The report day ("DD-MM-YYYY") and time ("HH:mm") in the players' local time. */
  date: string;
  reportedTime: string;
}

export type PlanLadderDisputeOpenResult =
  | { ok: false; reason: LadderDisputeOpenRejection; message?: string }
  | { ok: true; dispute: Dispute; games: LadderMatch["games"] };

/**
 * Opening a dispute on a reported ladder game: the opponent of the reporter
 * proposes corrected scores with a note or a video. The original game is taken
 * from the match, never from the caller, and the corrected game is built from
 * the scores exactly as the report form builds one. Pure.
 */
export const planLadderDisputeOpen = ({
  ladderId,
  ladder,
  match,
  gameId,
  openerId,
  score1,
  score2,
  evidence,
  activeDisputeExists,
  disputeId,
  now,
  date,
  reportedTime,
}: PlanLadderDisputeOpenInput): PlanLadderDisputeOpenResult => {
  if (!isValidDisputeEvidence(evidence)) return { ok: false, reason: "invalid" };
  if (evidence.videoId && !isOwnGameVideoId(evidence.videoId, gameId, openerId)) {
    return { ok: false, reason: "invalid" };
  }

  const games = match.games ?? [];
  const index = games.findIndex((game) => game.gameId === gameId);
  if (index === -1) return { ok: false, reason: "game_not_found" };
  const originalGame = games[index];

  if (!canApproveReportedGame(originalGame, openerId)) {
    return { ok: false, reason: "not_opponent" };
  }
  if (isLadderMatchPlayFrozen(ladder?.status, match)) {
    return { ok: false, reason: "frozen" };
  }
  if (activeDisputeExists) return { ok: false, reason: "exists" };

  const scoreError = validateBadmintonScores(score1, score2);
  if (scoreError) {
    return { ok: false, reason: "invalid_scores", message: scoreError };
  }
  if (originalGame.team1?.score === score1 && originalGame.team2?.score === score2) {
    return {
      ok: false,
      reason: "invalid_scores",
      message: DISPUTE_SCORE_UNCHANGED_MESSAGE,
    };
  }

  const gameType = getLadderMatchGameType(match);
  const disputedGame = buildReportedGame({
    game: toUnreportedGameShell(originalGame),
    score1,
    score2,
    gameType,
    reporterId: openerId,
    reportedAt: now,
    date,
    reportedTime,
  }).gameResult;

  const dispute: Dispute = pruneUndefinedFields({
    disputeId,
    ladderId,
    ladderName: ladder?.name,
    ladderType: gameType === "Doubles" ? LADDER_TYPE.DOUBLES : LADDER_TYPE.SINGLES,
    ladderMatchId: match.ladderMatchId,
    gameId,
    originalGame,
    disputedGame,
    openedBy: openerId,
    participantIds: match.participants ?? getDisputePlayerIds(originalGame),
    stage: DISPUTE_STAGE.UNDER_REVIEW,
    events: [
      {
        ...evidence,
        type: DISPUTE_EVENT_TYPE.OPENED,
        stage: DISPUTE_STAGE.UNDER_REVIEW,
        createdBy: openerId,
        createdAt: now,
      },
    ],
    evidenceDueAt: null,
    resolution: null,
    finalGame: null,
    adminNotes: null,
    matchDate: match.matchDate,
    matchTime: match.matchTime?.start ?? "",
    courtName: match.court?.courtName ?? "",
    createdAt: now,
    resolvedAt: null,
    resolvedBy: null,
  });

  const nextGames = [...games];
  nextGames[index] = { ...originalGame, approvalStatus: "disputed" };
  return { ok: true, dispute, games: nextGames };
};

export type LadderDisputeEvidenceRejection =
  | "invalid"
  | "resolved"
  | "video_limit"
  | "frozen";

/**
 * A participant adding a note or a video to an unresolved dispute. It moves the
 * dispute back to `under_review` and clears any void deadline. Pure.
 */
export const planLadderDisputeEvidence = ({
  dispute,
  userId,
  evidence,
  frozen,
  now,
}: {
  dispute: Dispute;
  userId: string;
  evidence: DisputeEvidence;
  frozen: boolean;
  now: Date;
}):
  | { ok: false; reason: LadderDisputeEvidenceRejection }
  | {
      ok: true;
      update: Pick<Dispute, "stage" | "evidenceDueAt" | "events">;
    } => {
  if (!isValidDisputeEvidence(evidence)) return { ok: false, reason: "invalid" };
  if (!DISPUTE_ACTIVE_STAGES.includes(dispute.stage)) {
    return { ok: false, reason: "resolved" };
  }
  if (!(dispute.participantIds ?? []).includes(userId)) {
    return { ok: false, reason: "invalid" };
  }
  if (
    evidence.videoId &&
    !isOwnGameVideoId(evidence.videoId, dispute.gameId, userId)
  ) {
    return { ok: false, reason: "invalid" };
  }
  if (frozen) return { ok: false, reason: "frozen" };
  if (evidence.videoId && !canUploadDisputeVideo(dispute.events ?? [], userId)) {
    return { ok: false, reason: "video_limit" };
  }
  const event: DisputeEvent = pruneUndefinedFields({
    ...evidence,
    type: getDisputeSubmissionType(evidence),
    stage: DISPUTE_STAGE.UNDER_REVIEW,
    createdBy: userId,
    createdAt: now,
  });
  return {
    ok: true,
    update: {
      stage: DISPUTE_STAGE.UNDER_REVIEW,
      evidenceDueAt: null,
      events: [...(dispute.events ?? []), event],
    },
  };
};

/** What a player can do to their own dispute: the opener cancels; the reporter's side accepts. */
export type LadderDisputePlayerAction = "cancel" | "accept";

export const LADDER_DISPUTE_PLAYER_RESOLUTION: Record<
  LadderDisputePlayerAction,
  DisputeResolution
> = {
  cancel: DISPUTE_RESOLUTION.CANCELLED,
  accept: DISPUTE_RESOLUTION.UPHELD,
};

/**
 * Whether `userId` may take a player action on a dispute, whatever its stage
 * (the caller refuses a resolved dispute separately, as "resolved").
 */
export const canTakeLadderDisputeAction = (
  dispute: Pick<Dispute, "openedBy" | "originalGame">,
  userId: string,
  action: LadderDisputePlayerAction,
): boolean =>
  action === "cancel"
    ? dispute.openedBy === userId
    : dispute.openedBy !== userId &&
      getReporterSideIds(dispute.originalGame).includes(userId);
