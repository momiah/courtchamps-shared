import type { Ladder } from "../types/ladder";
import type { LadderMatch } from "../types/ladderMatch";

import { isCashLadder } from "./ladderPreRegistrationDisplay";

/**
 * How long a check-in token lasts. Tokens belong to fixed windows of this
 * length, so the server can rebuild any player's token for the current or the
 * previous window without storing it.
 */
export const LADDER_CHECKIN_TOKEN_TTL_SECONDS = 120;

/** Length of the code shown under the QR, typed when a QR can't be scanned. */
export const LADDER_CHECKIN_CODE_LENGTH = 6;

/** No 0/O or 1/I, so a code read out loud can't be mistyped. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const TTL_MS = LADDER_CHECKIN_TOKEN_TTL_SECONDS * 1000;

export const getLadderCheckInWindow = (nowMs: number): number =>
  Math.floor(nowMs / TTL_MS);

/** When a window's token and code stop being shown (drives the countdown). */
export const getLadderCheckInWindowEndMs = (window: number): number =>
  (window + 1) * TTL_MS;

/** The current window and the one before it: a code typed as it changes still works. */
export const getAcceptedLadderCheckInWindows = (nowMs: number): number[] => {
  const current = getLadderCheckInWindow(nowMs);
  return [current, current - 1];
};

export const isAcceptedLadderCheckInWindow = (
  window: number,
  nowMs: number,
): boolean => getAcceptedLadderCheckInWindows(nowMs).includes(window);

/**
 * The text the server signs for one player's token in one window. Only Cloud
 * Functions hold the key, so only they can make or check a signature.
 */
export const getLadderCheckInTokenMessage = ({
  ladderId,
  ladderMatchId,
  userId,
  window,
}: {
  ladderId: string;
  ladderMatchId: string;
  userId: string;
  window: number;
}): string => `ladder-checkin:v1:${ladderId}:${ladderMatchId}:${userId}:${window}`;

/** The code shown under a player's QR, derived from their token's signature. */
export const getLadderCheckInCode = (signature: string): string =>
  Array.from((signature ?? "").slice(0, LADDER_CHECKIN_CODE_LENGTH))
    .map((char) => CODE_ALPHABET[char.charCodeAt(0) % CODE_ALPHABET.length])
    .join("");

export const normalizeLadderCheckInCode = (code: string): string =>
  (code ?? "").trim().toUpperCase().replace(/\s+/g, "");

const sideOf = (
  match: Pick<LadderMatch, "teams" | "participants">,
  userId: string,
): string | null => {
  const teams = match.teams ?? [];
  if (teams.length >= 2) {
    return teams.find((team) => team.playerIds.includes(userId))?.teamKey ?? null;
  }
  return (match.participants ?? []).includes(userId) ? userId : null;
};

/** True when two players are on the same side of a match (or are the same player). */
export const isSameLadderMatchSide = (
  match: Pick<LadderMatch, "teams" | "participants">,
  a: string,
  b: string,
): boolean => {
  const sideA = sideOf(match, a);
  return sideA !== null && sideA === sideOf(match, b);
};

/**
 * The player already checked in on this device whom `userId` may not share it
 * with, or null. A phone never checks in both sides. On a paid ladder it checks
 * in one player only, so partners can't share either; on a free ladder they can.
 */
export const findLadderCheckInDeviceConflict = ({
  match,
  ladder,
  deviceByUser,
  userId,
  deviceHash,
}: {
  match: Pick<LadderMatch, "teams" | "participants">;
  ladder: Pick<Ladder, "entryFee">;
  /** The device each player checked in on (hashed by the server). */
  deviceByUser: Record<string, string>;
  userId: string;
  deviceHash: string;
}): string | null => {
  const paid = isCashLadder({ entryFee: ladder.entryFee ?? 0 });
  for (const [otherId, otherHash] of Object.entries(deviceByUser)) {
    if (otherId === userId || otherHash !== deviceHash) continue;
    if (paid || !isSameLadderMatchSide(match, userId, otherId)) return otherId;
  }
  return null;
};
