import {
  CompetitionType,
  Game,
  PlayersToUpdate,
  ProfileDetail,
  ScoreboardProfile,
  UsersToUpdate,
} from "../types";
import { COMPETITION_TYPES } from "../schema";
import {
  computeGameXp,
  DECISIVE_WIN_MARGIN,
  WIN_STREAK_MEDALS,
} from "./computeGameXp";
import type { GameXpBreakdown } from "./computeGameXp";

export interface PlayerPerformanceOptions {
  /** Ladder only: a winner's long-distance multiplier, by userId. */
  distanceMultiplierFor?: (userId: string | undefined) => number;
  /** Ladder only: the share of the CP this meeting of the two sides earns. */
  familiarityShare?: number;
  /** Called with each player's scored breakdown and run after this game. */
  onGameXp?: (
    userId: string | undefined,
    breakdown: GameXpBreakdown,
    streakCount: number,
  ) => void;
}

export const calculatePlayerPerformance = (
  game: Game,
  playersToUpdate: PlayersToUpdate,
  usersToUpdate: UsersToUpdate = [],
  competitionType?: CompetitionType,
  options: PlayerPerformanceOptions = {},
) => {
  const date = game.date ?? "";

  const getTeamPlayers = (teamLabel: string | undefined) =>
    teamLabel === "Team 1"
      ? [game.team1.player1, game.team1.player2].filter(Boolean)
      : [game.team2.player1, game.team2.player2].filter(Boolean);

  const winnerPlayers = getTeamPlayers(game.result?.winner.team);
  const loserPlayers = getTeamPlayers(game.result?.loser.team);

  const getUserById = (userId: string | undefined) =>
    usersToUpdate.find((u) => u.userId === userId);
  const getParticipantById = (userId: string | undefined) =>
    playersToUpdate.find((p) => p.userId === userId);

  const getBasisXp = (userId: string | undefined) => {
    if (competitionType === COMPETITION_TYPES.LADDER) {
      return getParticipantById(userId)?.competitionXP || 0;
    }
    return getUserById(userId)?.profileDetail?.XP || 0;
  };

  const combinedWinnerXp = winnerPlayers.reduce(
    (sum, player) => sum + getBasisXp(player?.userId),
    0,
  );

  const combinedLoserXp = loserPlayers.reduce(
    (sum, player) => sum + getBasisXp(player?.userId),
    0,
  );

  const updatePlayerStats = (
    player: ScoreboardProfile,
    isWinner: boolean,
    user: ProfileDetail | undefined,
  ) => {
    player.numberOfGamesPlayed += 1;

    if (isWinner) {
      player.numberOfWins += 1;
    } else {
      player.numberOfLosses += 1;
    }

    player.winPercentage =
      (player.numberOfWins / player.numberOfGamesPlayed) * 100;

    if (user) {
      user.numberOfGamesPlayed += 1;
      if (isWinner) {
        user.numberOfWins += 1;
      } else {
        user.numberOfLosses += 1;
      }
      user.winPercentage = (user.numberOfWins / user.numberOfGamesPlayed) * 100;
    }

    return { player, user };
  };

  const updatePlayerResultLogAndStreak = (
    player: ScoreboardProfile,
    isWinner: boolean,
    user: ProfileDetail | undefined,
  ) => {
    const currentResult = isWinner ? "W" : "L";
    player.resultLog.push(currentResult);

    if (player.resultLog.length > 10) {
      player.resultLog = player.resultLog.slice(-10);
    }

    const resultLog = player.resultLog;
    const lastResult =
      resultLog.length > 1 ? resultLog[resultLog.length - 2] : null;

    const medals = Object.fromEntries(
      WIN_STREAK_MEDALS.map(({ field }) => [field, player[field] || 0]),
    ) as Record<(typeof WIN_STREAK_MEDALS)[number]["field"], number>;

    let highestWinStreak = player.highestWinStreak || 0;
    let highestLossStreak = player.highestLossStreak || 0;

    if (currentResult === "W") {
      if (lastResult === "W") {
        player.currentStreak.count += 1;
      } else {
        player.currentStreak.type = "W";
        player.currentStreak.count = 1;
      }

      WIN_STREAK_MEDALS.forEach(({ streak, field }) => {
        if (player.currentStreak.count === streak) medals[field] += 1;
      });

      highestWinStreak = Math.max(highestWinStreak, player.currentStreak.count);
    } else {
      if (lastResult === "L") {
        player.currentStreak.count -= 1;
      } else {
        player.currentStreak.type = "L";
        player.currentStreak.count = -1;
      }

      highestLossStreak = Math.min(
        highestLossStreak,
        player.currentStreak.count,
      );
    }

    player.highestWinStreak = highestWinStreak;
    player.highestLossStreak = Math.abs(highestLossStreak);
    Object.assign(player, medals);

    if (user) {
      user.highestWinStreak = highestWinStreak;
      user.highestLossStreak = Math.abs(highestLossStreak);
      Object.assign(user, medals);
    }

    return { player, user };
  };

  interface XpUpdateResult {
    player: ScoreboardProfile;
    user: ProfileDetail | undefined;
  }

  const updateXp = (
    player: ScoreboardProfile,
    user: ProfileDetail | undefined,
    streakType: string | null,
    streakCount: number,
    combinedWinnerXp: number,
    combinedLoserXp: number,
    winnerScore: number,
    loserScore: number,
  ): XpUpdateResult => {
    const breakdown = computeGameXp({
      streakType,
      streakCount,
      combinedWinnerXp,
      combinedLoserXp,
      winnerScore,
      loserScore,
      distanceMultiplier: options.distanceMultiplierFor?.(player.userId) ?? 0,
      familiarityShare: options.familiarityShare,
    });
    const { finalXp, distanceBonus } = breakdown;
    options.onGameXp?.(player.userId, breakdown, streakCount);

    player.prevGameXP = finalXp;
    if (distanceBonus > 0) {
      player.longDistanceWin = (player.longDistanceWin ?? 0) + 1;
      if (user) user.longDistanceWin = (user.longDistanceWin ?? 0) + 1;
    }

    if (user) {
      user.XP += finalXp;
      if (user.XP < 20) {
        user.XP = 20;
      }
    }

    return { player, user };
  };

  const updatePlayerTotalPoints = (
    player: ScoreboardProfile,
    points: number | undefined,
    user: ProfileDetail | undefined,
  ) => {
    player.totalPoints += points ?? 0;
    if (user) user.totalPoints += points ?? 0;
    return { player, user };
  };

  const updateDemonWin = (
    player: ScoreboardProfile,
    winnerGameScore: number,
    loserGameScore: number,
    user: ProfileDetail | undefined,
  ) => {
    if (winnerGameScore - loserGameScore >= DECISIVE_WIN_MARGIN) {
      player.demonWin = (player.demonWin || 0) + 1;
      if (user) user.demonWin = (user.demonWin || 0) + 1;
    }
    return { player, user };
  };

  const updateLastActive = (
    player: ScoreboardProfile,
    gameDate: string,
    user: ProfileDetail | undefined,
  ) => {
    if (!gameDate) return { player, user };

    player.lastActive = gameDate;
    if (user) user.lastActive = gameDate;
    return { player, user };
  };

  interface CalculatePointDifferenceResult {
    player: ScoreboardProfile;
    user: ProfileDetail | undefined;
  }

  const calculatePointDifference = (
    player: ScoreboardProfile,
    winnerScore: number | undefined,
    loserScore: number | undefined,
    isWinner: boolean,
    user: ProfileDetail | undefined,
  ): CalculatePointDifferenceResult => {
    const pointDifference = (winnerScore ?? 0) - (loserScore ?? 0);
    const adjustedPointDifference = isWinner
      ? pointDifference
      : -pointDifference;

    if (!player.pointDifferenceLog) {
      player.pointDifferenceLog = [];
    }

    if (!player.totalPointDifference) {
      player.totalPointDifference = 0;
    }

    player.totalPointDifference += adjustedPointDifference;
    player.pointDifferenceLog.push(adjustedPointDifference);
    player.pointDifferenceLog = player.pointDifferenceLog.slice(-10);

    const tenGamesPointDifference = player.pointDifferenceLog.reduce(
      (sum: number, pd: number) => sum + pd,
      0,
    );
    const averagePointDifference = Math.round(
      tenGamesPointDifference / player.pointDifferenceLog.length,
    );

    player.averagePointDifference = averagePointDifference;

    if (user) {
      if (!user.totalPointDifference) user.totalPointDifference = 0;
      user.totalPointDifference += adjustedPointDifference;
    }

    return { player, user };
  };

  // ── Update stats for winners ──
  winnerPlayers.forEach((player) => {
    const leagueParticipant = getParticipantById(player?.userId);
    const user = getUserById(player?.userId);

    if (!leagueParticipant) return;

    updatePlayerStats(leagueParticipant, true, user?.profileDetail);
    updatePlayerTotalPoints(
      leagueParticipant,
      game.result?.winner.score,
      user?.profileDetail,
    );
    updatePlayerResultLogAndStreak(
      leagueParticipant,
      true,
      user?.profileDetail,
    );
    updateXp(
      leagueParticipant,
      user?.profileDetail,
      leagueParticipant.currentStreak.type,
      leagueParticipant.currentStreak.count,
      combinedWinnerXp,
      combinedLoserXp,
      game.result?.winner.score ?? 0,
      game.result?.loser.score ?? 0,
    );
    updateDemonWin(
      leagueParticipant,
      game.result?.winner.score ?? 0,
      game.result?.loser.score ?? 0,
      user?.profileDetail,
    );
    updateLastActive(leagueParticipant, date, user?.profileDetail);
    calculatePointDifference(
      leagueParticipant,
      game.result?.winner.score,
      game.result?.loser.score,
      true,
      user?.profileDetail,
    );
  });

  // ── Update stats for losers ──
  loserPlayers.forEach((player) => {
    const leagueParticipant = getParticipantById(player?.userId);
    const user = getUserById(player?.userId);

    if (!leagueParticipant) return;

    updatePlayerStats(leagueParticipant, false, user?.profileDetail);
    updatePlayerTotalPoints(
      leagueParticipant,
      game.result?.loser.score,
      user?.profileDetail,
    );
    updatePlayerResultLogAndStreak(
      leagueParticipant,
      false,
      user?.profileDetail,
    );
    updateXp(
      leagueParticipant,
      user?.profileDetail,
      leagueParticipant.currentStreak.type,
      leagueParticipant.currentStreak.count,
      combinedWinnerXp,
      combinedLoserXp,
      game.result?.winner.score ?? 0,
      game.result?.loser.score ?? 0,
    );
    updateLastActive(leagueParticipant, date, user?.profileDetail);
    calculatePointDifference(
      leagueParticipant,
      game.result?.winner.score,
      game.result?.loser.score,
      false,
      user?.profileDetail,
    );
  });

  return { playersToUpdate, usersToUpdate };
};
