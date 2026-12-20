import { LADDER_MATCH_STATUS, type LadderMatch } from "../types/ladderMatch";
import { REPORT_TARGET_TYPE, type ReportTargetType } from "../types/report";
import {
  SPORTSMANSHIP_NEGATIVE_TAGS,
  SPORTSMANSHIP_POSITIVE_TAGS,
  type SportsmanshipRating,
  type SportsmanshipTag,
} from "../types/sportsmanship";
import { toMs } from "./ladderAutoCancel";

/** Hours after a match completes that its players can rate each other. Ratings unlock for both sides when it closes. */
export const SPORTSMANSHIP_RATING_WINDOW_HOURS = 72;

/** Subcollection of a ladder match holding one rating doc per rater, keyed by their userId. */
export const SPORTSMANSHIP_RATINGS_SUBCOLLECTION = "ratings";

/** Lowest star rating that offers the positive tags; the negative tags show up to 4 stars. */
export const SPORTSMANSHIP_POSITIVE_TAGS_FROM_STARS = 3;
export const SPORTSMANSHIP_NEGATIVE_TAGS_UP_TO_STARS = 4;

/** Ratings at or below this many stars suggest reporting cheating or abuse instead. */
export const SPORTSMANSHIP_REPORT_NUDGE_UP_TO_STARS = 2;

/** What a rater writes to `ratings/{fromUserId}`. */
export interface SportsmanshipRatingSubmission {
  fromUserId: string;
  stars: number;
  tags?: SportsmanshipTag[];
  createdAt: Date | string | { toDate: () => Date };
}

export interface SportsmanshipOpponents {
  opponentIds: string[];
  targetType: ReportTargetType;
  /** The opponents' pair in doubles; null in singles. */
  teamKey: string | null;
}

const HOUR_MS = 60 * 60 * 1000;

const ALL_TAGS = new Set<string>([
  ...SPORTSMANSHIP_POSITIVE_TAGS,
  ...SPORTSMANSHIP_NEGATIVE_TAGS,
]);

export const isValidSportsmanshipStars = (stars: unknown): stars is number =>
  Number.isInteger(stars) && (stars as number) >= 1 && (stars as number) <= 5;

/** Tags a rating of `stars` may carry, in display order. */
export const getSportsmanshipTagOptions = (stars: number) => ({
  positive:
    stars >= SPORTSMANSHIP_POSITIVE_TAGS_FROM_STARS ? [...SPORTSMANSHIP_POSITIVE_TAGS] : [],
  negative:
    stars >= 1 && stars <= SPORTSMANSHIP_NEGATIVE_TAGS_UP_TO_STARS
      ? [...SPORTSMANSHIP_NEGATIVE_TAGS]
      : [],
});

/** When rating closes for a played-out match, or null if it can't be rated (not completed, or a walkover). */
export const getSportsmanshipRatingClosesAt = (
  match: Pick<LadderMatch, "matchStatus" | "completedAt" | "walkover">,
): Date | null => {
  if (match.matchStatus !== LADDER_MATCH_STATUS.COMPLETED || match.walkover) return null;
  const completedMs = toMs(match.completedAt as Parameters<typeof toMs>[0]);
  return completedMs === null
    ? null
    : new Date(completedMs + SPORTSMANSHIP_RATING_WINDOW_HOURS * HOUR_MS);
};

export const isSportsmanshipRatingOpen = ({
  match,
  now,
}: {
  match: Pick<LadderMatch, "matchStatus" | "completedAt" | "walkover">;
  now: Date;
}): boolean => {
  const closesAt = getSportsmanshipRatingClosesAt(match);
  return closesAt !== null && now.getTime() < closesAt.getTime();
};

/** Who `userId` rates in this match, or null if they didn't play in it. */
export const getSportsmanshipOpponents = ({
  match,
  userId,
}: {
  match: Pick<LadderMatch, "participants" | "teams">;
  userId: string;
}): SportsmanshipOpponents | null => {
  const participants = match.participants ?? [];
  if (!participants.includes(userId)) return null;
  const teams = match.teams ?? [];
  if (teams.length === 2) {
    const own = teams.find((team) => team.playerIds.includes(userId));
    const opponent = teams.find((team) => team !== own);
    if (!own || !opponent) return null;
    return {
      opponentIds: [...opponent.playerIds],
      targetType: REPORT_TARGET_TYPE.TEAM,
      teamKey: opponent.teamKey,
    };
  }
  return {
    opponentIds: participants.filter((id) => id !== userId),
    targetType: REPORT_TARGET_TYPE.PLAYER,
    teamKey: null,
  };
};

export interface SportsmanshipRelease {
  /** Every player has rated, or the window has closed. */
  ready: boolean;
  /** Rating entries to add to each rated player's `sportsmanship.history`. */
  entries: { userId: string; rating: SportsmanshipRating }[];
}

/**
 * Whether a match's ratings can be revealed and counted, and the entries to
 * write. Ratings stay hidden until every player has rated or the window closes,
 * so nobody's stars show before the other side has had their say.
 */
export const planSportsmanshipRelease = ({
  match,
  ladderId,
  matchId,
  submissions,
  now,
}: {
  match: Pick<LadderMatch, "matchStatus" | "completedAt" | "walkover" | "participants" | "teams">;
  ladderId: string;
  matchId: string;
  submissions: SportsmanshipRatingSubmission[];
  now: Date;
}): SportsmanshipRelease => {
  const closesAt = getSportsmanshipRatingClosesAt(match);
  if (!closesAt) return { ready: false, entries: [] };
  const closesMs = closesAt.getTime();
  const valid = new Map<string, SportsmanshipRatingSubmission>();
  for (const submission of submissions) {
    const createdMs = toMs(submission?.createdAt as Parameters<typeof toMs>[0]);
    if (
      !submission ||
      typeof submission.fromUserId !== "string" ||
      !isValidSportsmanshipStars(submission.stars) ||
      createdMs === null ||
      createdMs > closesMs ||
      !getSportsmanshipOpponents({ match, userId: submission.fromUserId }) ||
      valid.has(submission.fromUserId)
    ) {
      continue;
    }
    valid.set(submission.fromUserId, submission);
  }
  const everyoneRated = (match.participants ?? []).every((id) => valid.has(id));
  const ready = everyoneRated || now.getTime() >= closesMs;
  if (!ready) return { ready: false, entries: [] };

  const entries = [...valid.values()].flatMap((submission) => {
    const opponents = getSportsmanshipOpponents({ match, userId: submission.fromUserId });
    if (!opponents) return [];
    const tags = (submission.tags ?? []).filter((tag) => ALL_TAGS.has(tag));
    return opponents.opponentIds.map((userId) => ({
      userId,
      rating: {
        matchId,
        ladderId,
        fromUserId: submission.fromUserId,
        stars: submission.stars,
        ...(tags.length ? { tags } : {}),
        targetType: opponents.targetType,
        teamKey: opponents.teamKey,
        at: new Date(toMs(submission.createdAt as Parameters<typeof toMs>[0]) as number),
      } satisfies SportsmanshipRating,
    }));
  });
  return { ready, entries };
};
