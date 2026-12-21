import { addMonths } from "./accountStrikes";

/** How long a winner has to add bank details before an unclaimed cash prize is forfeited. */
export const LADDER_PRIZE_CLAIM_MONTHS = 6;

/** Days before the claim deadline when a winner who still has no bank details is reminded. */
export const LADDER_PRIZE_CLAIM_REMINDER_DAYS_LEFT = [150, 90, 30, 7, 1] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export const getLadderPrizeClaimDeadline = (cashDueSince: Date): Date =>
  addMonths(cashDueSince, LADDER_PRIZE_CLAIM_MONTHS);

export const isLadderPrizeClaimExpired = (cashDueSince: Date, now: Date): boolean =>
  now.getTime() >= getLadderPrizeClaimDeadline(cashDueSince).getTime();

/**
 * The reminder due now, as its days-left threshold, or null. Only the latest
 * threshold passed is sent, so a player who was missed for a while gets one
 * reminder, not a burst.
 */
export const getDueLadderPrizeClaimReminder = ({
  cashDueSince,
  remindersSent,
  now,
}: {
  cashDueSince: Date;
  remindersSent: number[];
  now: Date;
}): number | null => {
  if (isLadderPrizeClaimExpired(cashDueSince, now)) return null;
  const daysLeft = (getLadderPrizeClaimDeadline(cashDueSince).getTime() - now.getTime()) / DAY_MS;
  const passed = LADDER_PRIZE_CLAIM_REMINDER_DAYS_LEFT.filter((threshold) => daysLeft <= threshold);
  if (!passed.length) return null;
  const latest = Math.min(...passed);
  return remindersSent.includes(latest) ? null : latest;
};

/** "21 June 2027", in UK time. */
export const formatLadderPrizeClaimDeadline = (deadline: Date): string =>
  deadline.toLocaleDateString("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
