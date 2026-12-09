import {
  LADDER_ENTRY_PAYMENT_STATUS,
  LADDER_ENTRY_REFUND_REASON,
  LADDER_TEAM_ENTRY_STATUS,
} from "../types";
import type {
  LadderEntryPayment,
  LadderEntryRefundReason,
  LadderTeamEntryStatus,
} from "../types";
import { PLATFORM_FEE } from "./calculateLadderPrizePool";
import type { LadderEntryPrice } from "./calculateLadderPrizePool";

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
 * What one player pays: the whole entry fee in singles, an equal share of the
 * team's entry fee in doubles, each plus the platform fee on their share. Odd
 * pence go to the first players in sorted `playerIds`, so every caller agrees.
 */
export const getLadderEntryShare = ({
  entryFee,
  playerIds,
  userId,
}: {
  entryFee: number;
  playerIds: string[];
  userId: string;
}): LadderEntryPrice => {
  const feeMinor = toMinorUnits(Math.max(0, entryFee));
  const players = playerIds.length || 1;
  const base = Math.floor(feeMinor / players);
  const position = [...playerIds].sort().indexOf(userId);
  const shareMinor = base + (position >= 0 && position < feeMinor - base * players ? 1 : 0);
  const platformMinor = Math.round(shareMinor * PLATFORM_FEE);
  return {
    entryFee: fromMinorUnits(shareMinor),
    platformFee: fromMinorUnits(platformMinor),
    total: fromMinorUnits(shareMinor + platformMinor),
  };
};

/** A doubles team's entry: who has paid their share for this team, and whether it can join. */
export const getLadderTeamEntryStatus = ({
  teamKey,
  playerIds,
  payments,
}: {
  teamKey: string;
  playerIds: string[];
  payments: Pick<LadderEntryPayment, "payerId" | "teamKey" | "status">[];
}): {
  status: LadderTeamEntryStatus;
  paidPlayerIds: string[];
  unpaidPlayerIds: string[];
} => {
  const paidPlayerIds = playerIds.filter((playerId) =>
    payments.some(
      (payment) =>
        payment.payerId === playerId &&
        payment.teamKey === teamKey &&
        payment.status === LADDER_ENTRY_PAYMENT_STATUS.PAID,
    ),
  );
  const unpaidPlayerIds = playerIds.filter((playerId) => !paidPlayerIds.includes(playerId));
  const status = !paidPlayerIds.length
    ? LADDER_TEAM_ENTRY_STATUS.UNPAID
    : unpaidPlayerIds.length
      ? LADDER_TEAM_ENTRY_STATUS.AWAITING_PARTNER
      : LADDER_TEAM_ENTRY_STATUS.PAID;
  return { status, paidPlayerIds, unpaidPlayerIds };
};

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
