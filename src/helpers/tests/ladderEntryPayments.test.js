import {
  toMinorUnits,
  fromMinorUnits,
  getLadderEntrantKey,
  getLadderEntryRefundAmount,
  getLadderEntryShare,
  getLadderTeamEntryStatus,
} from "../ladderEntryPayments";
import {
  LADDER_ENTRY_PAYMENT_STATUS,
  LADDER_ENTRY_REFUND_REASON,
  LADDER_TEAM_ENTRY_STATUS,
} from "../../types";

describe("ladder entry payment helpers", () => {
  it("converts to and from minor units without float drift", () => {
    expect(toMinorUnits(22)).toBe(2200);
    expect(toMinorUnits(0.1 + 0.2)).toBe(30);
    expect(toMinorUnits(12.5)).toBe(1250);
    expect(fromMinorUnits(1250)).toBe(12.5);
  });

  it("keys a singles entry by player and a doubles entry by team", () => {
    expect(getLadderEntrantKey({ userId: "u1" })).toBe("u1");
    expect(getLadderEntrantKey({ userId: "u1", teamKey: "t1" })).toBe("t1");
  });

  it("refunds everything unless the player left before their first match", () => {
    const payment = { entryFee: 20, total: 22 };
    expect(getLadderEntryRefundAmount(payment, LADDER_ENTRY_REFUND_REASON.LADDER_CANCELLED)).toBe(22);
    expect(getLadderEntryRefundAmount(payment, LADDER_ENTRY_REFUND_REASON.NOT_JOINED)).toBe(22);
    expect(getLadderEntryRefundAmount(payment, LADDER_ENTRY_REFUND_REASON.LEFT_BEFORE_FIRST_MATCH)).toBe(20);
  });

  it("refunds everything when a doubles entry is cancelled or the partner never pays", () => {
    const payment = { entryFee: 10, total: 11 };
    expect(getLadderEntryRefundAmount(payment, LADDER_ENTRY_REFUND_REASON.ENTRY_CANCELLED)).toBe(11);
    expect(getLadderEntryRefundAmount(payment, LADDER_ENTRY_REFUND_REASON.PARTNER_DID_NOT_PAY)).toBe(11);
  });

  describe("entry share", () => {
    it("is the whole entry fee plus the platform fee in singles", () => {
      expect(getLadderEntryShare({ entryFee: 20, playerIds: ["u1"], userId: "u1" })).toEqual({
        entryFee: 20,
        platformFee: 2,
        total: 22,
      });
    });

    it("splits a doubles team's entry fee in half, each with their own platform fee", () => {
      const share = { entryFee: 15, playerIds: ["u2", "u1"] };
      expect(getLadderEntryShare({ ...share, userId: "u1" })).toEqual({
        entryFee: 7.5,
        platformFee: 0.75,
        total: 8.25,
      });
      expect(getLadderEntryShare({ ...share, userId: "u2" })).toEqual({
        entryFee: 7.5,
        platformFee: 0.75,
        total: 8.25,
      });
    });

    it("gives an odd penny to the first player in sorted order, so the shares add up", () => {
      const share = { entryFee: 10.01, playerIds: ["zed", "amy"] };
      const amy = getLadderEntryShare({ ...share, userId: "amy" });
      const zed = getLadderEntryShare({ ...share, userId: "zed" });
      expect(amy.entryFee).toBe(5.01);
      expect(zed.entryFee).toBe(5);
      expect(toMinorUnits(amy.entryFee) + toMinorUnits(zed.entryFee)).toBe(1001);
    });

    it("is free on a free ladder", () => {
      expect(getLadderEntryShare({ entryFee: 0, playerIds: ["u1", "u2"], userId: "u1" })).toEqual({
        entryFee: 0,
        platformFee: 0,
        total: 0,
      });
    });
  });

  describe("team entry status", () => {
    const paid = (payerId, teamKey = "t1") => ({
      payerId,
      teamKey,
      status: LADDER_ENTRY_PAYMENT_STATUS.PAID,
    });

    it("is unpaid until a player pays for this team", () => {
      expect(
        getLadderTeamEntryStatus({
          teamKey: "t1",
          playerIds: ["u1", "u2"],
          payments: [{ ...paid("u1"), status: LADDER_ENTRY_PAYMENT_STATUS.PENDING }, paid("u2", "t2")],
        }),
      ).toEqual({ status: LADDER_TEAM_ENTRY_STATUS.UNPAID, paidPlayerIds: [], unpaidPlayerIds: ["u1", "u2"] });
    });

    it("awaits the partner when one player has paid", () => {
      expect(
        getLadderTeamEntryStatus({ teamKey: "t1", playerIds: ["u1", "u2"], payments: [paid("u1")] }),
      ).toEqual({
        status: LADDER_TEAM_ENTRY_STATUS.AWAITING_PARTNER,
        paidPlayerIds: ["u1"],
        unpaidPlayerIds: ["u2"],
      });
    });

    it("is paid once both players have paid", () => {
      expect(
        getLadderTeamEntryStatus({ teamKey: "t1", playerIds: ["u1", "u2"], payments: [paid("u2"), paid("u1")] })
          .status,
      ).toBe(LADDER_TEAM_ENTRY_STATUS.PAID);
    });
  });
});
