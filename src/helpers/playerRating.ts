import {
  DISQUALIFICATION_REASONS,
  type DisqualificationReason,
} from "../types/disqualification";
import { REPORT_TARGET_TYPE, type ConductStrike } from "../types/report";
import { ACCOUNT_STRIKE_MONTHS, addMonths } from "./accountStrikes";
import { toMs } from "./ladderAutoCancel";

/** Ladder matches a player or pair needs before reliability and overall are shown. */
export const PLAYER_RATING_MIN_MATCHES = 5;

/** Reliability divides by at least this many matches, so one early no-show can't sink a new player. */
export const RELIABILITY_MIN_DIVISOR = 10;

/** A strike counts in full for this long after it was upheld, then at {@link AGED_STRIKE_WEIGHT}. */
export const RATING_FULL_WEIGHT_MONTHS = ACCOUNT_STRIKE_MONTHS;

/** A no-show stops counting towards reliability this long after it was upheld. Conduct strikes never stop counting. */
export const NO_SHOW_RATING_MONTHS = 24;

export const AGED_STRIKE_WEIGHT = 0.5;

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

export const RELIABILITY_WEIGHT = 0.4;
export const CONDUCT_WEIGHT = 0.6;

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

/** One strike that is still affecting a rating, and how much. */
export interface RatingFactor {
  reportId: string;
  ladderId: string;
  reason: DisqualificationReason;
  at: Date;
  /** A doubles-pair strike split between both players. */
  shared: boolean;
  /** Share times recency: 1 is a full, recent, individual strike. */
  weight: number;
  /** No-shows: weighted no-shows counted. Conduct: points lost. */
  impact: number;
  /** When it drops to {@link AGED_STRIKE_WEIGHT}. */
  agesAt: Date;
  /** When it stops counting; null for conduct strikes. */
  expiresAt: Date | null;
}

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
  /** No-shows still counting (not weighted). */
  noShows: number;
  /** Shown even while `new`: it is a deduction, not a rate, so it needs no sample. */
  conduct: number;
  conductPointsLost: number;
  /** Every strike still counting, newest first. */
  factors: RatingFactor[];
  /** The next time a strike ages or expires and the rating improves; null if none will. */
  nextChangeAt: Date | null;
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

const rate = ({
  entries,
  share,
  matchesPlayed,
  now,
}: {
  entries: ConductStrike[];
  share: (entry: ConductStrike) => number;
  matchesPlayed: number;
  now: Date;
}): Rating => {
  const nowMs = now.getTime();
  const factors: RatingFactor[] = [];
  for (const entry of entries) {
    const ms = toMs(entry.at as Parameters<typeof toMs>[0]);
    if (ms === null || ms > nowMs) continue;
    const at = new Date(ms);
    const isNoShow = entry.reason === DISQUALIFICATION_REASONS.NO_SHOW;
    const agesAt = addMonths(at, RATING_FULL_WEIGHT_MONTHS);
    const expiresAt = isNoShow ? addMonths(at, NO_SHOW_RATING_MONTHS) : null;
    if (expiresAt && nowMs >= expiresAt.getTime()) continue;
    const entryShare = share(entry);
    const weight =
      entryShare * (nowMs >= agesAt.getTime() ? AGED_STRIKE_WEIGHT : 1);
    factors.push({
      reportId: entry.reportId,
      ladderId: entry.ladderId,
      reason: entry.reason,
      at,
      shared: entryShare < 1,
      weight,
      impact: isNoShow
        ? weight
        : CONDUCT_STRIKE_POINTS[entry.reason as ConductReason] * weight,
      agesAt,
      expiresAt,
    });
  }
  factors.sort((a, b) => b.at.getTime() - a.at.getTime());

  const matches = Number.isFinite(matchesPlayed)
    ? Math.max(0, Math.floor(matchesPlayed))
    : 0;
  const noShowFactors = factors.filter(
    (factor) => factor.reason === DISQUALIFICATION_REASONS.NO_SHOW,
  );
  const weightedNoShows = noShowFactors.reduce((sum, f) => sum + f.impact, 0);
  const conductPointsLost = factors
    .filter((factor) => factor.reason !== DISQUALIFICATION_REASONS.NO_SHOW)
    .reduce((sum, f) => sum + f.impact, 0);

  const reliabilityRaw = clamp(
    100 * (1 - weightedNoShows / Math.max(matches, RELIABILITY_MIN_DIVISOR)),
    0,
    100,
  );
  const conductRaw = clamp(100 - conductPointsLost, 0, 100);
  const blended = RELIABILITY_WEIGHT * reliabilityRaw + CONDUCT_WEIGHT * conductRaw;
  const ceiling = conductRaw + OVERALL_MAX_ABOVE_CONDUCT;
  const rated = matches >= PLAYER_RATING_MIN_MATCHES;
  const overall = rated ? Math.round(Math.min(blended, ceiling)) : null;

  const nextChangeMs = factors
    .map((factor) =>
      nowMs < factor.agesAt.getTime()
        ? factor.agesAt.getTime()
        : (factor.expiresAt?.getTime() ?? null),
    )
    .filter((ms): ms is number => ms !== null && ms > nowMs)
    .sort((a, b) => a - b)[0];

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
    noShows: noShowFactors.length,
    conduct: Math.round(conductRaw),
    conductPointsLost: Math.round(conductPointsLost * 10) / 10,
    factors,
    nextChangeAt: nextChangeMs === undefined ? null : new Date(nextChangeMs),
  };
};

/**
 * A player's own rating, from their `conduct.history` and their ladder matches
 * played (singles and doubles together). Pair strikes count at
 * {@link TEAM_STRIKE_SHARE}. Derived, never stored.
 */
export const getPlayerRating = ({
  history,
  matchesPlayed,
  now,
}: {
  history: ConductStrike[] | null | undefined;
  matchesPlayed: number;
  now: Date;
}): Rating =>
  rate({
    entries: dedupe(toEntries(history)),
    share: (entry) =>
      entry.targetType === REPORT_TARGET_TYPE.TEAM ? TEAM_STRIKE_SHARE : 1,
    matchesPlayed,
    now,
  });

/**
 * A doubles pair's rating: only strikes given while playing as `teamKey`, in
 * full, against the matches the pair played together. Pass both players'
 * histories; a strike both carry counts once.
 */
export const getTeamRating = ({
  histories,
  teamKey,
  matchesPlayed,
  now,
}: {
  histories: (ConductStrike[] | null | undefined)[];
  teamKey: string;
  matchesPlayed: number;
  now: Date;
}): Rating =>
  rate({
    entries: dedupe(
      histories.flatMap(toEntries).filter((entry) => entry.teamKey === teamKey),
    ),
    share: () => 1,
    matchesPlayed,
    now,
  });
