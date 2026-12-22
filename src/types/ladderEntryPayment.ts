/**
 * `ladders/{ladderId}/entryPayments/{userId}`, written by Cloud Functions only.
 * One per paying player: in doubles each partner pays their own share.
 */
export const LADDER_ENTRY_PAYMENTS_COLLECTION = "entryPayments";

export const LADDER_ENTRY_PAYMENT_STATUS = {
  /** The payment sheet was opened, or the card is held while it is checked; nothing has been charged yet. */
  PENDING: "pending",
  /** The entry fee and platform fee were taken; the entrant may join. */
  PAID: "paid",
  FAILED: "failed",
  REFUNDED: "refunded",
} as const;

export type LadderEntryPaymentStatus =
  (typeof LADDER_ENTRY_PAYMENT_STATUS)[keyof typeof LADDER_ENTRY_PAYMENT_STATUS];

export const LADDER_ENTRY_REFUND_REASON = {
  /** The platform cancelled the ladder: everything is refunded. */
  LADDER_CANCELLED: "ladderCancelled",
  /** Paid but never got a place (e.g. the ladder filled first): everything is refunded. */
  NOT_JOINED: "notJoined",
  /** Left before their first match: the entry fee is refunded, the platform fee kept. */
  LEFT_BEFORE_FIRST_MATCH: "leftBeforeFirstMatch",
  /** Doubles: the player cancelled their share before their partner paid. Everything is refunded. */
  ENTRY_CANCELLED: "entryCancelled",
  /**
   * Doubles: the partner declined, or never paid before registration closed or
   * the ladder filled. Everything is refunded.
   */
  PARTNER_DID_NOT_PAY: "partnerDidNotPay",
} as const;

export type LadderEntryRefundReason =
  (typeof LADDER_ENTRY_REFUND_REASON)[keyof typeof LADDER_ENTRY_REFUND_REASON];

/** Why an entry payment failed, when the player can do something about it. */
export const LADDER_ENTRY_FAILURE_REASON = {
  /** The card already paid for another entrant's entry in this ladder; the hold was released uncharged. */
  CARD_ALREADY_USED: "card_already_used",
} as const;

export type LadderEntryFailureReason =
  (typeof LADDER_ENTRY_FAILURE_REASON)[keyof typeof LADDER_ENTRY_FAILURE_REASON];

/**
 * `ladders/{ladderId}/entryCards/{fingerprint}`, written by Cloud Functions only:
 * the entry a card (by Stripe's card fingerprint) has paid for in the ladder.
 */
export const LADDER_ENTRY_CARDS_COLLECTION = "entryCards";

export interface LadderEntryCardClaim {
  payerId: string;
  /** The place it paid for: the player's userId in singles, the team's teamKey in doubles. */
  entrantKey: string;
  paymentIntentId: string;
  claimedAt: Date;
}

/** One player's payment to join a paid ladder: their whole entry in singles, their share in doubles. */
export interface LadderEntryPayment {
  /** The place it pays for: the player's userId in singles, the team's teamKey in doubles. */
  entrantKey: string;
  ladderId: string;
  /** Who paid, and the document id. */
  payerId: string;
  playerIds: string[];
  teamKey?: string | null;
  /** Doubles: the team (`teams/{teamId}`) the share pays for. */
  teamId?: string | null;
  /** This player's entry fee: the whole fee in singles, their share in doubles (getLadderEntryShare). */
  entryFee: number;
  platformFee: number;
  total: number;
  currencyType: string;
  status: LadderEntryPaymentStatus;
  paymentIntentId: string;
  refundedAmount?: number | null;
  refundReason?: LadderEntryRefundReason | null;
  createdAt: Date;
  updatedAt: Date;
  paidAt?: Date | null;
  /** When the entrant took their place on the ladder. */
  joinedAt?: Date | null;
  refundedAt?: Date | null;
  /** Doubles: when this player last reminded their partner to pay. */
  partnerRemindedAt?: Date | null;
}

/** Where a doubles team's entry stands, from both players' payments. */
export const LADDER_TEAM_ENTRY_STATUS = {
  UNPAID: "unpaid",
  /** One player has paid; the team joins once the other does. */
  AWAITING_PARTNER: "awaitingPartner",
  PAID: "paid",
} as const;

export type LadderTeamEntryStatus =
  (typeof LADDER_TEAM_ENTRY_STATUS)[keyof typeof LADDER_TEAM_ENTRY_STATUS];

/** `data.action` on the notification asking a doubles partner to pay their share; opens the team entry screen. */
export const LADDER_TEAM_ENTRY_NOTIFICATION_ACTION = "teamEntryPayment";
