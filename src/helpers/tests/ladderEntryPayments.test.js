import {
  toMinorUnits,
  fromMinorUnits,
  getLadderEntrantKey,
  getLadderEntryRefundAmount,
} from "../ladderEntryPayments";
import { LADDER_ENTRY_REFUND_REASON } from "../../types";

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
});
