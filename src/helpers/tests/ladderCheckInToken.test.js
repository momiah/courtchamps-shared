import {
  findLadderCheckInDeviceConflict,
  getAcceptedLadderCheckInWindows,
  getLadderCheckInCode,
  getLadderCheckInTokenMessage,
  getLadderCheckInWindow,
  getLadderCheckInWindowEndMs,
  isAcceptedLadderCheckInWindow,
  isSameLadderMatchSide,
  LADDER_CHECKIN_CODE_LENGTH,
  LADDER_CHECKIN_TOKEN_TTL_SECONDS,
  normalizeLadderCheckInCode,
} from "../ladderCheckInToken";
import {
  buildLadderCheckInPayload,
  parseLadderCheckInPayload,
} from "../ladderMatchCheckIn";

const TTL_MS = LADDER_CHECKIN_TOKEN_TTL_SECONDS * 1000;

describe("check-in windows", () => {
  it("puts every moment in a fixed window and ends it one TTL later", () => {
    const window = getLadderCheckInWindow(10 * TTL_MS + 5);
    expect(window).toBe(10);
    expect(getLadderCheckInWindowEndMs(window)).toBe(11 * TTL_MS);
  });

  it("accepts the current and the previous window only", () => {
    const now = 10 * TTL_MS + 5;
    expect(getAcceptedLadderCheckInWindows(now)).toEqual([10, 9]);
    expect(isAcceptedLadderCheckInWindow(10, now)).toBe(true);
    expect(isAcceptedLadderCheckInWindow(9, now)).toBe(true);
    expect(isAcceptedLadderCheckInWindow(8, now)).toBe(false);
    expect(isAcceptedLadderCheckInWindow(11, now)).toBe(false);
  });
});

describe("getLadderCheckInTokenMessage", () => {
  it("ties a token to one ladder, match, player and window", () => {
    expect(
      getLadderCheckInTokenMessage({ ladderId: "L", ladderMatchId: "m", userId: "u", window: 7 }),
    ).toBe("ladder-checkin:v1:L:m:u:7");
  });
});

describe("getLadderCheckInCode", () => {
  it("is a fixed-length code without look-alike characters", () => {
    const code = getLadderCheckInCode("q0O1Il-_zZ9");
    expect(code).toHaveLength(LADDER_CHECKIN_CODE_LENGTH);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]+$/);
  });

  it("is the same for the same signature and differs for another", () => {
    expect(getLadderCheckInCode("abcdefgh")).toBe(getLadderCheckInCode("abcdefgh"));
    expect(getLadderCheckInCode("abcdefgh")).not.toBe(getLadderCheckInCode("bcdefghi"));
  });

  it("matches a typed code whatever its case or spacing", () => {
    expect(normalizeLadderCheckInCode(" ab c12 ")).toBe("ABC12");
  });
});

describe("QR payload with a token", () => {
  it("round-trips the window and signature", () => {
    const payload = buildLadderCheckInPayload({ ladderMatchId: "match_XY9zab" }, "u1", {
      window: 42,
      signature: "sig",
    });
    expect(parseLadderCheckInPayload(JSON.stringify(payload))).toEqual({
      ladderMatchId: "match_XY9zab",
      reference: "XY9ZAB",
      userId: "u1",
      window: 42,
      signature: "sig",
    });
  });

  it("still reads a QR without a token", () => {
    const payload = buildLadderCheckInPayload({ ladderMatchId: "match_XY9zab" }, "u1");
    expect(parseLadderCheckInPayload(JSON.stringify(payload))).toEqual({
      ladderMatchId: "match_XY9zab",
      reference: "XY9ZAB",
      userId: "u1",
    });
  });
});

describe("devices", () => {
  const singles = { participants: ["a", "b"] };
  const doubles = {
    participants: ["a", "c", "b", "d"],
    teams: [
      { teamId: "t1", teamKey: "k1", playerIds: ["a", "c"] },
      { teamId: "t2", teamKey: "k2", playerIds: ["b", "d"] },
    ],
  };
  const free = { entryFee: 0 };
  const paid = { entryFee: 10 };

  it("knows which players share a side", () => {
    expect(isSameLadderMatchSide(doubles, "a", "c")).toBe(true);
    expect(isSameLadderMatchSide(doubles, "a", "b")).toBe(false);
    expect(isSameLadderMatchSide(singles, "a", "b")).toBe(false);
    expect(isSameLadderMatchSide(singles, "a", "x")).toBe(false);
  });

  it("never lets one phone check in both sides", () => {
    for (const ladder of [free, paid]) {
      expect(
        findLadderCheckInDeviceConflict({
          match: singles,
          ladder,
          deviceByUser: { b: "phone1" },
          userId: "a",
          deviceHash: "phone1",
        }),
      ).toBe("b");
    }
  });

  it("lets partners share a phone on a free ladder only", () => {
    const check = (ladder) =>
      findLadderCheckInDeviceConflict({
        match: doubles,
        ladder,
        deviceByUser: { c: "phone1" },
        userId: "a",
        deviceHash: "phone1",
      });
    expect(check(free)).toBeNull();
    expect(check(paid)).toBe("c");
  });

  it("allows a phone that checked in nobody else", () => {
    expect(
      findLadderCheckInDeviceConflict({
        match: doubles,
        ladder: paid,
        deviceByUser: { a: "phone1", b: "phone2" },
        userId: "a",
        deviceHash: "phone1",
      }),
    ).toBeNull();
  });
});
