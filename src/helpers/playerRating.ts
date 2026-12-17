import {
  DISQUALIFICATION_REASONS,
  type DisqualificationReason,
} from "../types/disqualification";
import { REPORT_TARGET_TYPE, type ConductStrike } from "../types/report";
import type { SportsmanshipRating } from "../types/sportsmanship";
import { ACCOUNT_STRIKE_MONTHS, addMonths } from "./accountStrikes";
import { toMs } from "./ladderAutoCancel";

/** Ladder matches a player or pair needs before reliability and overall are shown. */
export const PLAYER_RATING_MIN_MATCHES = 5;

/** Reliability divides by at least this many matches, so one early no-show can't sink a new player. */
export const RELIABILITY_MIN_DIVISOR = 10;

/** A strike counts towards a rating for this long after it was upheld, then drops off entirely. */
export const RATING_WINDOW_MONTHS = ACCOUNT_STRIKE_MONTHS;

/**
 * Share of a doubles-pair strike that lands on each player's own rating. A pair
 * strike can't say which partner caused it, so it is split; the pair's rating
 * counts it in full.
 */
export const TEAM_STRIKE_SHARE = 0.5;

export type ConductReason = Exclude<DisqualificationReason, "no_show">;

/** Conduct points lost per upheld strike, before recency and sharing. */
export const CONDUCT_STRIKE_POINTS: Record<ConductReason, number> = {
  cheating: 15,
  harassment: 20,
  abuse: 25,
};

/** Matches with a star rating needed before sportsmanship is shown and counts towards overall. */
export const SPORTSMANSHIP_MIN_RATINGS = 5;

/** Sportsmanship score per star, so 4 stars is 80 and 5 stars is 100. */
export const SPORTSMANSHIP_POINTS_PER_STAR = 20;

export const RATING_WEIGHTS = { reliability: 0.3, conduct: 0.4, sportsmanship: 0.3 } as const;

/** Used until {@link SPORTSMANSHIP_MIN_RATINGS} matches have been rated. */
export const RATING_WEIGHTS_WITHOUT_SPORTSMANSHIP = { reliability: 0.4, conduct: 0.6 } as const;

/** Overall can't sit more than this far above conduct, so turning up can't mask misconduct. */
export const OVERALL_MAX_ABOVE_CONDUCT = 10;

export type RatingBand = "excellent" | "good" | "fair" | "poor";

/** Lowest overall score in each band, best first. */
export const RATING_BANDS: { band: RatingBand; min: number }[] = [
  { band: "excellent", min: 90 },
  { band: "good", min: 75 },
  { band: "fair", min: 50 },
  { band: "poor", min: 0 },
];

export const RATING_BAND_LABELS: Record<RatingBand, string> = {
  excellent: "Excellent",
  good: "Good",
  fair: "Fair",
  poor: "Poor",
};

export const PLAYER_RATING_DISCLAIMER = "Based on ladder matches only.";

export type RatingStrikeCounts = Record<DisqualificationReason, number>;

export interface Rating {
  /** `new` until {@link PLAYER_RATING_MIN_MATCHES} ladder matches are played. */
  status: "new" | "rated";
  matchesPlayed: number;
  matchesNeeded: number;
  /** Null while `new`. */
  overall: number | null;
  band: RatingBand | null;
  /** Overall was held down by {@link OVERALL_MAX_ABOVE_CONDUCT}. */
  cappedByConduct: boolean;
  /** Null while `new`. */
  reliability: number | null;
  /** Shown even while `new`: it is a deduction, not a rate, so it needs no sample. */
  conduct: number;
  conductPointsLost: number;
  /** Null until {@link SPORTSMANSHIP_MIN_RATINGS} matches have been rated. */
  sportsmanship: number | null;
  /** Matches with at least one star rating in the window. */
  sportsmanshipRatings: number;
  sportsmanshipRatingsNeeded: number;
  /** Upheld strikes in the last {@link RATING_WINDOW_MONTHS} months, by reason. */
  counts: RatingStrikeCounts;
}

const STRIKE_REASONS = new Set<string>(Object.values(DISQUALIFICATION_REASONS));

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const toEntries = (history: unknown): ConductStrike[] =>
  Array.isArray(history)
    ? (history as ConductStrike[]).filter(
        (entry) =>
          !!entry &&
          typeof entry.reportId === "string" &&
          STRIKE_REASONS.has(entry.reason),
      )
    : [];

const dedupe = (entries: ConductStrike[]): ConductStrike[] => {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.reportId)) return false;
    seen.add(entry.reportId);
    return true;
  });
};

const toRatings = (history: unknown): SportsmanshipRating[] =>
  Array.isArray(history)
    ? (history as SportsmanshipRating[]).filter(
        (entry) =>
          !!entry &&
          typeof entry.matchId === "string" &&
          typeof entry.fromUserId === "string" &&
          Number.isInteger(entry.stars) &&
          entry.stars >= 1 &&
          entry.stars <= 5,
      )
    : [];

const dedupeRatings = (entries: SportsmanshipRating[]): SportsmanshipRating[] => {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    const key = `${entry.matchId}:${entry.fromUserId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const inWindow = (at: unknown, now: Date) => {
  const ms = toMs(at as Parameters<typeof toMs>[0]);
  return (
    ms !== null &&
    ms <= now.getTime() &&
    ms > addMonths(now, -RATING_WINDOW_MONTHS).getTime()
  );
};

/** Each match's raters are averaged into one rating, then matches are averaged by `share`. */
const scoreSportsmanship = (
  ratings: SportsmanshipRating[],
  share: (entry: { targetType: SportsmanshipRating["targetType"] }) => number,
  now: Date,
) => {
  const byMatch = new Map<string, SportsmanshipRating[]>();
  for (const entry of ratings) {
    if (!inWindow(entry.at, now)) continue;
    byMatch.set(entry.matchId, [...(byMatch.get(entry.matchId) ?? []), entry]);
  }
  let weightedStars = 0;
  let totalWeight = 0;
  for (const entries of byMatch.values()) {
    const stars = entries.reduce((sum, entry) => sum + entry.stars, 0) / entries.length;
    const weight = share(entries[0]);
    weightedStars += stars * weight;
    totalWeight += weight;
  }
  const count = byMatch.size;
  const counted = count >= SPORTSMANSHIP_MIN_RATINGS && totalWeight > 0;
  return {
    count,
    raw: counted ? (weightedStars / totalWeight) * SPORTSMANSHIP_POINTS_PER_STAR : null,
  };
};

const emptyCounts = (): RatingStrikeCounts =>
  Object.fromEntries(
    Object.values(DISQUALIFICATION_REASONS).map((reason) => [reason, 0]),
  ) as RatingStrikeCounts;

const rate = ({
  entries,
  ratings,
  share,
  matchesPlayed,
  now,
}: {
  entries: ConductStrike[];
  ratings: SportsmanshipRating[];
  share: (entry: { targetType: ConductStrike["targetType"] }) => number;
  matchesPlayed: number;
  now: Date;
}): Rating => {
  const counts = emptyCounts();
  let weightedNoShows = 0;
  let conductPointsLost = 0;
  for (const entry of entries) {
    if (!inWindow(entry.at, now)) continue;
    counts[entry.reason] += 1;
    if (entry.reason === DISQUALIFICATION_REASONS.NO_SHOW) {
      weightedNoShows += share(entry);
    } else {
      conductPointsLost +=
        CONDUCT_STRIKE_POINTS[entry.reason as ConductReason] * share(entry);
    }
  }

  const matches = Number.isFinite(matchesPlayed)
    ? Math.max(0, Math.floor(matchesPlayed))
    : 0;
  const reliabilityRaw = clamp(
    100 * (1 - weightedNoShows / Math.max(matches, RELIABILITY_MIN_DIVISOR)),
    0,
    100,
  );
  const conductRaw = clamp(100 - conductPointsLost, 0, 100);
  const sportsmanship = scoreSportsmanship(ratings, share, now);
  const blended =
    sportsmanship.raw === null
      ? RATING_WEIGHTS_WITHOUT_SPORTSMANSHIP.reliability * reliabilityRaw +
        RATING_WEIGHTS_WITHOUT_SPORTSMANSHIP.conduct * conductRaw
      : RATING_WEIGHTS.reliability * reliabilityRaw +
        RATING_WEIGHTS.conduct * conductRaw +
        RATING_WEIGHTS.sportsmanship * sportsmanship.raw;
  const ceiling = conductRaw + OVERALL_MAX_ABOVE_CONDUCT;
  const rated = matches >= PLAYER_RATING_MIN_MATCHES;
  const overall = rated ? Math.round(Math.min(blended, ceiling)) : null;

  return {
    status: rated ? "rated" : "new",
    matchesPlayed: matches,
    matchesNeeded: Math.max(0, PLAYER_RATING_MIN_MATCHES - matches),
    overall,
    band:
      overall === null
        ? null
        : (RATING_BANDS.find((entry) => overall >= entry.min)?.band ?? "poor"),
    cappedByConduct: rated && blended > ceiling,
    reliability: rated ? Math.round(reliabilityRaw) : null,
    conduct: Math.round(conductRaw),
    conductPointsLost: Math.round(conductPointsLost * 10) / 10,
    sportsmanship: sportsmanship.raw === null ? null : Math.round(sportsmanship.raw),
    sportsmanshipRatings: sportsmanship.count,
    sportsmanshipRatingsNeeded: Math.max(0, SPORTSMANSHIP_MIN_RATINGS - sportsmanship.count),
    counts,
  };
};

const inLadder = (ladderId: string | undefined) => (entry: { ladderId: string }) =>
  ladderId === undefined || entry.ladderId === ladderId;

/**
 * A player's rating from their `conduct.history` and the star ratings they
 * received. With `ladderId`, only that ladder's strikes and ratings count and
 * `matchesPlayed` is that ladder's matches; without it, the global rating
 * across every ladder (singles and doubles together). Pair strikes and pair
 * ratings count at {@link TEAM_STRIKE_SHARE}. Derived, never stored.
 */
export const getPlayerRating = ({
  history,
  ratings,
  ladderId,
  matchesPlayed,
  now,
}: {
  history: ConductStrike[] | null | undefined;
  ratings?: SportsmanshipRating[] | null;
  ladderId?: string;
  matchesPlayed: number;
  now: Date;
}): Rating =>
  rate({
    entries: dedupe(toEntries(history).filter(inLadder(ladderId))),
    ratings: dedupeRatings(toRatings(ratings).filter(inLadder(ladderId))),
    share: (entry) =>
      entry.targetType === REPORT_TARGET_TYPE.TEAM ? TEAM_STRIKE_SHARE : 1,
    matchesPlayed,
    now,
  });

/**
 * A doubles pair's rating on one ladder: only strikes and star ratings given
 * while playing as `teamKey` there, in full, against the matches the pair
 * played together. Pass both players' histories and ratings; an entry both
 * carry counts once.
 */
export const getTeamRating = ({
  histories,
  ratings = [],
  ladderId,
  teamKey,
  matchesPlayed,
  now,
}: {
  histories: (ConductStrike[] | null | undefined)[];
  ratings?: (SportsmanshipRating[] | null | undefined)[];
  ladderId: string;
  teamKey: string;
  matchesPlayed: number;
  now: Date;
}): Rating =>
  rate({
    ratings: dedupeRatings(
      ratings
        .flatMap(toRatings)
        .filter((entry) => entry.teamKey === teamKey && inLadder(ladderId)(entry)),
    ),
    entries: dedupe(
      histories
        .flatMap(toEntries)
        .filter(
          (entry) => entry.teamKey === teamKey && inLadder(ladderId)(entry),
        ),
    ),
    share: () => 1,
    matchesPlayed,
    now,
  });
