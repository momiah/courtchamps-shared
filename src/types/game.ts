// types/game.ts
import type { COMPETITION_TYPES } from "../schema";
export interface Player {
  userId: string;
  firstName: string;
  lastName: string;
  displayName?: string;
  username: string;
}

export interface PlayerWithXP extends Player {
  XP: number;
}

export interface GameTeam {
  player1: Player | null;
  player2: Player | null;
  score?: number | null;
}

export interface Teams {
  team1: { player1: Player; player2?: Player };
  team2: { player1: Player; player2?: Player };
}
export interface GameResult {
  winner: {
    team: "Team 1" | "Team 2";
    players: string[];
    score: number;
  };
  loser: {
    team: "Team 1" | "Team 2";
    players: string[];
    score: number;
  };
}

export type ApprovalStatus =
  | ""
  | "Scheduled"
  | "Pending"
  | "pending"
  | "approved"
  | "declined"
  | "disputed"
  | "discarded";

export type CompetitionTypes = "Singles" | "Doubles";
export type GenerationType = "Random" | "Balanced";
export type TournamentMode = "Fixed Doubles" | "Mixed Doubles";

export interface Game {
  gameId: string;
  gamescore: string;
  createdAt?: Date;
  date?: string;
  team1: GameTeam;
  team2: GameTeam;
  result: GameResult | null;
  numberOfApprovals: number;
  autoApproved?: boolean;
  numberOfDeclines: number;
  approvalStatus: ApprovalStatus;
  reporter: string;
  court?: number | null;
  gameNumber?: number;
  createdTime?: string;
  reportedAt?: Date | null;
  reportedTime?: string | null;
  approvers: Approver[];
  videoUrl?: string;
  videoApproved?: boolean | null;
  videoCount?: number;
  autoApprovedAt?: Date | null;
  isThirdPlacePlayoff?: boolean;
  /**
   * Ladder only: the CP each side earned from this game and how, keyed by
   * userId (singles) or teamKey (doubles). Written when the game is scored.
   */
  cpBreakdown?: Record<string, LadderGameCp>;
}

/**
 * One side's CP for a ladder game, as {@link computeGameXp} scored it: the base
 * plus each bonus, every bonus being its multiplier times the base.
 */
export interface LadderGameCp {
  /** The side's run after this game: positive for wins, negative for losses. */
  streakCount: number;
  baseXp: number;
  streakMultiplier: number;
  streakBonus: number;
  rankMultiplier: number;
  rankXp: number;
  demonBonus: number;
  distanceMultiplier: number;
  distanceBonus: number;
  /** The share of the CP earned for how often the two sides have met (1 when unset). */
  familiarityShare?: number;
  finalXp: number;
}

/** What a `gameVideos` doc is for. Only `game` videos appear in feeds. */
export const GAME_VIDEO_TYPE = {
  GAME: "game",
  DISPUTE: "dispute",
} as const;

export type GameVideoType =
  (typeof GAME_VIDEO_TYPE)[keyof typeof GAME_VIDEO_TYPE];

export interface GameVideoUploadPayload {
  gameId: string;
  competitionId: string;
  competitionName: string;
  competitionType:
    | typeof COMPETITION_TYPES.LEAGUE
    | typeof COMPETITION_TYPES.TOURNAMENT
    | typeof COMPETITION_TYPES.LADDER;
  videoUrl: string;
  gamescore: string;
  date: string;
  postedBy: VideoPostedBy;
  teams: Teams;
  videoLength?: number;
  matchId?: string;
  /** Defaults to `game`. */
  videoType?: GameVideoType;
  /** Doc id to write; required for `dispute` uploads (see disputeVideoDocId). */
  videoId?: string;
}

export interface PendingUpload extends Omit<
  GameVideoUploadPayload,
  "videoUrl"
> {
  status: "uploading";
  progress: number;
  startedAt: Date;
  uploadId?: string;
}
export interface VideoPostedBy {
  userId: string;
  firstName: string;
  lastName: string;
  username: string;
  profileImage: string;
}

export interface GameVideo extends GameVideoUploadPayload {
  createdAt: Date;
  likes: number;
  likedBy: string[];
  views: number;
  commentCount: number;
  videoApproved?: boolean | null;
  playerIds?: string[];
  transcoded?: boolean;
  thumbnailUrl?: string;
  courtPositions?: SelectedPlayers;
}

export interface Comment {
  commentId: string;
  gameId: string;
  text: string;
  createdAt: Date;
  postedBy: VideoPostedBy;
  likes: number;
  likedBy: string[];
  replyCount: number;
}

export interface GameVideoCommentReply {
  replyId: string;
  commentId: string;
  text: string;
  createdAt: Date;
  postedBy: VideoPostedBy;
  likes: number;
  likedBy: string[];
}
interface Approver {
  userId: string;
  username: string;
}

export interface Fixtures {
  round: number;
  games: Game[];
}

export type SelectedPlayers = {
  team1: (Player | null)[];
  team2: (Player | null)[];
};

export interface PresetPlayers {
  team1: GameTeam | null;
  team2: GameTeam | null;
}

export interface FixtureDisclaimer {
  heading: string;
  body: string;
}

export interface FixtureMetadata {
  totalRounds: number;
  totalGames: number;
  estimatedMinutes: number;
  estimatedHours: number;
  disclaimers: FixtureDisclaimer[];
}

export interface FixtureResult {
  fixtures: Fixtures[];
  metadata: FixtureMetadata;
}
