import { LADDER_ENTRY_REFUND_REASON } from "../types";
import type { LadderEntryPayment, LadderEntryRefundReason } from "../types";

/** Stripe amounts are whole pence (or cents): `12.5` becomes `1250`. */
export const toMinorUnits = (amount: number): number => Math.round(amount * 100);

export const fromMinorUnits = (minor: number): number => minor / 100;

/** The ladder's entrant record: the player in singles, the team in doubles. */
export const getLadderEntrantKey = ({
  userId,
  teamKey,
}: {
  userId: string;
  teamKey?: string | null;
}): string => teamKey || userId;

/**
 * What a refund returns. A cancelled ladder, or a payment that never became a
 * place, returns everything; leaving before a first match keeps the platform fee.
 */
export const getLadderEntryRefundAmount = (
  payment: Pick<LadderEntryPayment, "entryFee" | "total">,
  reason: LadderEntryRefundReason,
): number =>
  reason === LADDER_ENTRY_REFUND_REASON.LEFT_BEFORE_FIRST_MATCH
    ? payment.entryFee
    : payment.total;
