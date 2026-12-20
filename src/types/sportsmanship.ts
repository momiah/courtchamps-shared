import type { ReportTargetType } from "./report";

/** Tags a rater may add to a good rating. They describe the match; they never move the score. */
export const SPORTSMANSHIP_POSITIVE_TAGS = [
  "Fair line calls",
  "Good sportsmanship",
  "On time",
  "Friendly",
  "Easy to arrange",
  "Competitive match",
] as const;

/** Tags a rater may add to a weaker rating. Shown only to the rated player. */
export const SPORTSMANSHIP_NEGATIVE_TAGS = [
  "Disputed line calls",
  "Poor sportsmanship",
  "Late",
  "Rude",
  "Hard to arrange",
  "Left early",
] as const;

export type SportsmanshipTag =
  | (typeof SPORTSMANSHIP_POSITIVE_TAGS)[number]
  | (typeof SPORTSMANSHIP_NEGATIVE_TAGS)[number];

/**
 * One opponent's post-match star rating, held on the rated player's profile.
 * In doubles each opponent rates the pair, so both partners carry it with
 * `targetType: "team"` and the pair's `teamKey`.
 */
export interface SportsmanshipRating {
  matchId: string;
  ladderId: string;
  fromUserId: string;
  /** Whole stars, 1 to 5. */
  stars: number;
  tags?: SportsmanshipTag[];
  targetType: ReportTargetType;
  teamKey: string | null;
  at: Date | string | { toDate: () => Date };
}

/**
 * Star ratings a player has received, held on their profile as
 * `users/{uid}.sportsmanship`. Written by Cloud Functions once a match's
 * ratings are released; feeds the Sportsmanship part of the player rating.
 */
export interface SportsmanshipRecord {
  history?: SportsmanshipRating[];
}
