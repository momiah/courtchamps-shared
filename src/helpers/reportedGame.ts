import type { Game, GameResult, GameTeam, Player } from "../types";

/** "Jane D" from a player's first and last name. */
export const formatPlayerDisplayName = (
  player: Pick<Player, "firstName" | "lastName"> | null | undefined,
): string => {
  const first = (player?.firstName || "").trim().split(/\s+/)[0];
  const last = (player?.lastName || "").trim().split(/\s+/)[0];
  const capFirst = first
    ? first.charAt(0).toUpperCase() + first.slice(1).toLowerCase()
    : "";
  const lastInitial = last ? last.charAt(0).toUpperCase() : "";
  return [capFirst, lastInitial].filter(Boolean).join(" ");
};

export const formatGameTeamNames = (
  team: GameTeam,
  gameType: string = "Singles",
): string[] =>
  gameType === "Singles"
    ? [formatPlayerDisplayName(team.player1)]
    : [formatPlayerDisplayName(team.player1), formatPlayerDisplayName(team.player2)];

/** The result of a game from its two scores: the higher score wins. */
export const calculateGameResult = (
  team1: GameTeam,
  team2: GameTeam,
  gameType: string = "Singles",
): GameResult => {
  const team1Wins = (team1.score ?? 0) > (team2.score ?? 0);
  const winnerTeam = team1Wins ? team1 : team2;
  const loserTeam = team1Wins ? team2 : team1;
  return {
    winner: {
      team: team1Wins ? "Team 1" : "Team 2",
      players: formatGameTeamNames(winnerTeam, gameType),
      score: winnerTeam.score ?? 0,
    },
    loser: {
      team: team1Wins ? "Team 2" : "Team 1",
      players: formatGameTeamNames(loserTeam, gameType),
      score: loserTeam.score ?? 0,
    },
  };
};

/**
 * Why two scores aren't a valid badminton game (to 21, win by 2, capped at 30),
 * or null when they are.
 */
export const validateBadmintonScores = (
  score1: number,
  score2: number,
): string | null => {
  if (
    !Number.isInteger(score1) ||
    !Number.isInteger(score2) ||
    score1 < 0 ||
    score2 < 0
  ) {
    return "Please enter valid scores.";
  }

  const maxScore = Math.max(score1, score2);
  const minScore = Math.min(score1, score2);

  if (score1 === score2) {
    return "Scores cannot be equal. Please enter different scores.";
  }
  if (maxScore < 21) {
    return "The winning score must be at least 21 points.";
  }
  if (maxScore === 21 && minScore > 19) {
    return "At 21 points, the opponent's score must be 19 or less.";
  }
  if (maxScore >= 22 && maxScore <= 29 && maxScore - minScore !== 2) {
    return "Scores above 21 and below 30, the difference must be 2 points.";
  }
  if (maxScore === 30 && minScore < 28) {
    return "At 30 points, the opponent's score must be 28 or 29.";
  }
  if (maxScore > 30) {
    return "Scores cannot exceed 30 points. Please enter valid scores.";
  }
  return null;
};

/** A reported game turned back into an unreported shell (scores cleared). */
export const toUnreportedGameShell = (game: Game): Game => ({
  ...game,
  gamescore: "",
  result: null,
  approvalStatus: "",
  team1: { ...game.team1, score: null },
  team2: { ...game.team2, score: null },
});

export interface BuildReportedGameInput {
  game: Game;
  score1: number;
  score2: number;
  /** "Singles" or "Doubles": how the result lists player names. */
  gameType: string;
  reporterId: string;
  reportedAt: Date;
  /** The report day as "DD-MM-YYYY", in the players' local time. */
  date: string;
  /** The report time as "HH:mm", in the players' local time. */
  reportedTime: string;
}

export interface ReportedGame {
  gameResult: Game;
  gamescore: string;
  date: string;
  team1: GameTeam;
  team2: GameTeam;
  /** The other side's players, who approve the game. */
  opponentUserIds: string[];
}

/**
 * The game a player reports: their two scores on the shell's players, scored,
 * pending approval. The app (leagues, tournaments, ladder preview and dispute
 * corrections) and the ladder report callable both build it here. Pure: the
 * caller supplies the clock and its local date strings.
 */
export const buildReportedGame = ({
  game,
  score1,
  score2,
  gameType,
  reporterId,
  reportedAt,
  date,
  reportedTime,
}: BuildReportedGameInput): ReportedGame => {
  const team1: GameTeam = {
    player1: game?.team1?.player1 ?? null,
    player2: game?.team1?.player2 ?? null,
    score: score1,
  };
  const team2: GameTeam = {
    player1: game?.team2?.player1 ?? null,
    player2: game?.team2?.player2 ?? null,
    score: score2,
  };

  const result = calculateGameResult(team1, team2, gameType);
  const gamescore = `${score1}-${score2}`;

  const gameResult: Game = {
    ...game,
    gameId: game.gameId,
    gamescore,
    date,
    reportedAt,
    reportedTime,
    team1,
    team2,
    result,
    numberOfApprovals: 0,
    numberOfDeclines: 0,
    approvalStatus: "Pending",
    reporter: reporterId || "",
    court: game?.court,
    gameNumber: game?.gameNumber,
    createdAt: game?.createdAt,
    createdTime: game?.createdTime,
    approvers: game?.approvers || [],
  };

  const isReporterTeam1 = [team1.player1?.userId, team1.player2?.userId].includes(
    reporterId,
  );
  const opponentUserIds = (
    isReporterTeam1
      ? [team2.player1?.userId, team2.player2?.userId]
      : [team1.player1?.userId, team1.player2?.userId]
  ).filter((id): id is string => Boolean(id));

  return { gameResult, gamescore, date, team1, team2, opponentUserIds };
};

/** A copy without undefined values, which Firestore rejects. Dates are kept. */
export const pruneUndefinedFields = <T>(value: T): T => {
  if (Array.isArray(value)) {
    return value.map((item) => pruneUndefinedFields(item)) as unknown as T;
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, pruneUndefinedFields(v)]),
    ) as T;
  }
  return value;
};
