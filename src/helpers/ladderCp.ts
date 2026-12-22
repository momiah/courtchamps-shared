import type { LadderGameCp } from "../types";

import { DECISIVE_WIN_XP_MULTIPLIER } from "./computeGameXp";
import type { GameXpBreakdown } from "./computeGameXp";

export const roundLadderCp = (cp: number): number =>
  Math.round(cp * 100) / 100;

/** The record saved on a ladder game for one side, from its scored breakdown. */
export const toLadderGameCp = (
  breakdown: GameXpBreakdown,
  streakCount: number,
): LadderGameCp => ({
  streakCount,
  baseXp: breakdown.baseXp,
  streakMultiplier: breakdown.streakMultiplier,
  streakBonus: roundLadderCp(breakdown.streakBonus),
  rankMultiplier: breakdown.rankMultiplier,
  rankXp: roundLadderCp(breakdown.rankXp),
  demonBonus: roundLadderCp(breakdown.demonBonus),
  distanceMultiplier: breakdown.distanceMultiplier,
  distanceBonus: roundLadderCp(breakdown.distanceBonus),
  ...(breakdown.familiarityShare !== 1
    ? { familiarityShare: breakdown.familiarityShare }
    : {}),
  finalXp: roundLadderCp(breakdown.finalXp),
});

export type LadderGameCpLineKey =
  | "win"
  | "loss"
  | "streak"
  | "upset"
  | "assassin"
  | "longDistance"
  | "familiarity";

export interface LadderGameCpLine {
  key: LadderGameCpLineKey;
  value: number;
  /** The bonus multiplier: the line adds this many times the base. */
  multiplier?: number;
  /** The run length behind a streak line. */
  streak?: number;
  /** The share of the CP a familiarity line leaves, e.g. 0.75. */
  share?: number;
}

/**
 * How a side's game CP adds up, in display order: the base win or loss, then
 * each bonus with its multiplier (each adds multiplier × base), then what
 * familiarity takes off for meeting the same opponent again. Lines worth 0 CP
 * are left out, and the values always sum to `cp.finalXp`.
 */
export const getLadderGameCpLines = (cp: LadderGameCp): LadderGameCpLine[] => {
  const won = cp.baseXp > 0;
  const lines: LadderGameCpLine[] = [
    { key: won ? "win" : "loss", value: cp.baseXp },
  ];
  if (cp.streakBonus !== 0) {
    lines.push({
      key: "streak",
      value: cp.streakBonus,
      streak: Math.abs(cp.streakCount),
      multiplier: cp.streakMultiplier,
    });
  }
  if (cp.rankXp !== 0) {
    lines.push({ key: "upset", value: cp.rankXp, multiplier: cp.rankMultiplier });
  }
  if (cp.demonBonus !== 0) {
    lines.push({
      key: "assassin",
      value: cp.demonBonus,
      multiplier: DECISIVE_WIN_XP_MULTIPLIER,
    });
  }
  if (cp.distanceBonus !== 0) {
    lines.push({
      key: "longDistance",
      value: cp.distanceBonus,
      multiplier: cp.distanceMultiplier,
    });
  }
  if (cp.familiarityShare !== undefined && cp.familiarityShare !== 1) {
    const beforeFamiliarity = lines.reduce((sum, line) => sum + line.value, 0);
    const value = roundLadderCp(cp.finalXp - beforeFamiliarity);
    if (value !== 0) {
      lines.push({ key: "familiarity", value, share: cp.familiarityShare });
    }
  }
  return lines;
};
