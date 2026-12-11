import type { LadderGameCp } from "../types";

import {
  GAME_XP_BASE,
  getLossStreakXpMultiplier,
  getWinStreakXpMultiplier,
} from "./computeGameXp";
import type { GameXpBreakdown } from "./computeGameXp";

export const roundLadderCp = (cp: number): number =>
  Math.round(cp * 100) / 100;

/** The record saved on a ladder game for one side, from its scored breakdown. */
export const toLadderGameCp = (
  breakdown: GameXpBreakdown,
  streakCount: number,
  distanceMultiplier = 1,
): LadderGameCp => ({
  streakCount,
  streakXp: roundLadderCp(breakdown.streakXp),
  rankXp: roundLadderCp(breakdown.rankXp),
  demonBonus: roundLadderCp(breakdown.demonBonus),
  distanceBonus: roundLadderCp(breakdown.distanceBonus),
  distanceMultiplier: breakdown.distanceBonus > 0 ? distanceMultiplier : 1,
  finalXp: roundLadderCp(breakdown.finalXp),
});

export type LadderGameCpLineKey =
  | "win"
  | "loss"
  | "streak"
  | "upset"
  | "assassin"
  | "longDistance";

export interface LadderGameCpLine {
  key: LadderGameCpLineKey;
  value: number;
  /** The multiplier behind a streak or long-distance line. */
  multiplier?: number;
  /** The run length behind a streak line. */
  streak?: number;
}

/**
 * How a side's game CP adds up, in display order: the base win or loss CP,
 * then each part that changed it. Parts worth 0 CP are left out, and the
 * values always sum to `cp.finalXp`.
 */
export const getLadderGameCpLines = (cp: LadderGameCp): LadderGameCpLine[] => {
  const won = cp.streakCount > 0;
  const base = won ? GAME_XP_BASE.WIN : GAME_XP_BASE.LOSS;
  const run = Math.abs(cp.streakCount);
  const lines: LadderGameCpLine[] = [{ key: won ? "win" : "loss", value: base }];
  const streakValue = roundLadderCp(cp.streakXp - base);
  if (streakValue !== 0) {
    lines.push({
      key: "streak",
      value: streakValue,
      streak: run,
      multiplier: won
        ? getWinStreakXpMultiplier(run)
        : getLossStreakXpMultiplier(run),
    });
  }
  if (cp.rankXp !== 0) lines.push({ key: "upset", value: cp.rankXp });
  if (cp.demonBonus !== 0) {
    lines.push({ key: "assassin", value: cp.demonBonus });
  }
  if (cp.distanceBonus !== 0) {
    lines.push({
      key: "longDistance",
      value: cp.distanceBonus,
      multiplier: cp.distanceMultiplier,
    });
  }
  return lines;
};
