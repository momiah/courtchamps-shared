import {
  LADDER_PRIZE_CLAIM_MONTHS,
  formatLadderPrizeClaimDeadline,
  getDueLadderPrizeClaimReminder,
  getLadderPrizeClaimDeadline,
  isLadderPrizeClaimExpired,
} from "../ladderPrizeClaim";

const DAY_MS = 24 * 60 * 60 * 1000;
const dueSince = new Date("2026-12-21T12:00:00Z");
const deadline = getLadderPrizeClaimDeadline(dueSince);
const daysBefore = (days) => new Date(deadline.getTime() - days * DAY_MS);

describe("ladder prize claim window", () => {
  it(`ends ${LADDER_PRIZE_CLAIM_MONTHS} months after the cash became payable`, () => {
    expect(deadline.toISOString()).toBe("2027-06-21T12:00:00.000Z");
    expect(formatLadderPrizeClaimDeadline(deadline)).toBe("21 June 2027");
  });

  it("expires at the deadline, not before", () => {
    expect(isLadderPrizeClaimExpired(dueSince, daysBefore(0.01))).toBe(false);
    expect(isLadderPrizeClaimExpired(dueSince, deadline)).toBe(true);
  });

  it("sends nothing until the first reminder is due", () => {
    expect(getDueLadderPrizeClaimReminder({ cashDueSince: dueSince, remindersSent: [], now: daysBefore(160) })).toBeNull();
  });

  it("sends each reminder once as the deadline gets closer", () => {
    expect(getDueLadderPrizeClaimReminder({ cashDueSince: dueSince, remindersSent: [], now: daysBefore(150) })).toBe(150);
    expect(getDueLadderPrizeClaimReminder({ cashDueSince: dueSince, remindersSent: [150], now: daysBefore(120) })).toBeNull();
    expect(getDueLadderPrizeClaimReminder({ cashDueSince: dueSince, remindersSent: [150], now: daysBefore(30) })).toBe(30);
    expect(getDueLadderPrizeClaimReminder({ cashDueSince: dueSince, remindersSent: [150, 30], now: daysBefore(1) })).toBe(1);
  });

  it("sends only the latest reminder after a gap, and none once expired", () => {
    expect(getDueLadderPrizeClaimReminder({ cashDueSince: dueSince, remindersSent: [], now: daysBefore(5) })).toBe(7);
    expect(getDueLadderPrizeClaimReminder({ cashDueSince: dueSince, remindersSent: [], now: deadline })).toBeNull();
  });
});
