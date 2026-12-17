import type { CourtLocation } from "./court";

export const LADDER_STATUS = {
  REGISTRATION_OPEN: "registrationOpen",
  REGISTRATION_CLOSED: "registrationClosed",
  PLAYOFFS: "playoffs",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
} as const;

export type LadderStatus = (typeof LADDER_STATUS)[keyof typeof LADDER_STATUS];

export const LADDER_TYPE = {
  SINGLES: "Singles",
  DOUBLES: "Doubles",
} as const;

export type LadderType = (typeof LADDER_TYPE)[keyof typeof LADDER_TYPE];

export const GENDER_TYPE = {
  MENS: "Mens",
  WOMENS: "Womens",
  MIXED: "Mixed",
} as const;

export type GenderType = (typeof GENDER_TYPE)[keyof typeof GENDER_TYPE];

export const PAYOUT_STRUCTURE = {
  /** Top-heavy: 35% of the pot to the champion, cash and CP paid to the places in the money. */
  PROGRESSIVE: "progressive",
  /** Flatter: less to the top four, more further down; CP paid to every playoff place. */
  LINEAR: "linear",
} as const;

export type PayoutStructure = (typeof PAYOUT_STRUCTURE)[keyof typeof PAYOUT_STRUCTURE];

export interface Ladder {
  ladderId: string;
  name: string;
  description: string;
  image: string;
  region: string;
  /** The city players see with the country code on ladder cards, e.g. "London". */
  city?: string;
  countryCode: string;
  ladderType: LadderType;
  genderType: GenderType;
  courtIds: string[];
  status: LadderStatus;
  registrationOpensAt: Date;
  /** When matches open. Moves back once if too few have joined (see getLadderSeasonStartStep). */
  seasonStartsAt: Date;
  /** Set by processLadderPhases when the season starts and matches open. */
  seasonStartedAt?: Date;
  /** Set by processLadderPhases when the season start moved back for too few entrants. */
  seasonExtendedAt?: Date;
  registrationClosesAt: Date;
  playoffStartsAt: Date;
  entryFee: number;
  currencyType: string;
  /** How the cash and CP pots are split between the places. Required when a ladder is created. */
  payoutStructure: PayoutStructure;
  minRank: number;
  maxPlayers: number;
  /**
   * Free ladders only: the season starts as soon as this many entrants have
   * joined, with no start date, and is never moved back or cancelled. Unset
   * (and on paid ladders) the season starts on seasonStartsAt.
   */
  startAtEntrants?: number;
  /**
   * Free ladders only: how far from the nearest of the ladder's courts a
   * player may be to join. Unset means LADDER_ELIGIBILITY_RADIUS_MILES.
   */
  eligibilityRadiusMiles?: number;
  participantCount: number;
  prizesDistributed: boolean;
  /**
   * Set by processLadderPhases once the standings are final before playoffs:
   * every undecided dispute and no-show claim closed and unfinished matches
   * expired.
   */
  standingsFinalisedAt?: Date;
  /** Set by processLadderPhases when the playoff bracket is created. */
  playoffsGeneratedAt?: Date;
  /** Set when the Final and the 3rd-place tie are both finished. */
  playoffsCompletedAt?: Date;
  /** Number of bracket spots (a power of two). */
  playoffBracketSize?: number;
  /** Entrants registered when the bracket was created. */
  playoffEntrantCount?: number;
  /** Free ladders: the inactivity warnings already sent, as days before the removal date. */
  inactivityWarningDaysSent?: number[];
  /** Free ladders: when entrants without a completed match were removed, 14 days before registration closes. */
  inactivityRemovedAt?: Date;
  /** Free ladders: users removed for inactivity, who can't rejoin this season. */
  inactivityRemovedUserIds?: string[];
  /** Set when the ladder is cancelled, e.g. too few registrations. */
  cancelledAt?: Date;
  cancelledReason?: string;
  /** A cancelled paid ladder whose entry fees are still to be refunded (by `settleLadderPayments`). */
  entryRefundsDue?: boolean;
  entryRefundsSettledAt?: Date | null;
  // Participants and teams live in the `ladderParticipants` / `ladderTeams`
  // subcollections under the ladder document, not embedded arrays, so a ladder
  // scales to thousands of players/teams without bloating the doc.
  createdBy: string;
  createdAt: Date;
  updatedBy: string;
  updatedAt: Date;
}

export type LadderInput = Pick<
  Ladder,
  | "name"
  | "description"
  | "image"
  | "region"
  | "city"
  | "countryCode"
  | "ladderType"
  | "genderType"
  | "courtIds"
  | "registrationOpensAt"
  | "entryFee"
  | "currencyType"
  | "payoutStructure"
  | "minRank"
  | "maxPlayers"
  | "eligibilityRadiusMiles"
  | "startAtEntrants"
>;

/**
 * A player's (singles) or team's (doubles) chosen home court for one ladder,
 * stored on the ladderParticipants / ladderTeams doc. Used to pair nearby
 * entrants in the first playoff round.
 */
export interface LadderHomeCourt {
  courtId: string;
  courtName: string;
  location: CourtLocation;
}

export const LADDER_HOME_COURT_MAX_CHANGES = 1;

export const LADDER_CANCELLED_REASON = {
  TOO_FEW_REGISTRATIONS: "Too few registrations",
} as const;
