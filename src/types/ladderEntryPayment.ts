/** `ladders/{ladderId}/entryPayments/{entrantKey}`, written by Cloud Functions only. */
export const LADDER_ENTRY_PAYMENTS_COLLECTION = "entryPayments";

export const LADDER_ENTRY_PAYMENT_STATUS = {
  /** The payment sheet was opened; nothing has been taken yet. */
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
} as const;

export type LadderEntryRefundReason =
  (typeof LADDER_ENTRY_REFUND_REASON)[keyof typeof LADDER_ENTRY_REFUND_REASON];

/** One entrant's payment to join a paid ladder: a player, or a doubles team paying once. */
export interface LadderEntryPayment {
  /** The player's userId in singles, the team's teamKey in doubles. */
  entrantKey: string;
  ladderId: string;
  /** Who paid: the player, or the team member who paid for the team. */
  payerId: string;
  playerIds: string[];
  teamKey?: string | null;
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
}
