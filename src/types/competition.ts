import { Location, ScoreboardProfile } from "./player";
import { Game, Fixtures, Player } from "./game";
import type { COMPETITION_TYPES } from "../schema";
import type { LadderHomeCourt } from "./ladder";

export type CollectionName =
  | "leagues"
  | "tournaments"
  | "pendingVideoUploads"
  | "gameVideos"
  | "comments"
  | "replies"
  | "reportedVideos"
  | "savedVideos"
  | "videoReportAppeals"
  | "failedVideoUploads"
  | "clubs";

export type CompetitionType =
  | typeof COMPETITION_TYPES.LEAGUE
  | typeof COMPETITION_TYPES.TOURNAMENT
  | typeof COMPETITION_TYPES.LADDER;

export interface CompetitionAdmins {
  userId: string;
  username: string;
}

export interface CompetitionLocation extends Location {
  courtName: string;
  courtId: string;
}

export interface CompetitionOwner {
  firstName: string;
  lastName: string;
  username: string;
  userId: string;
  location: Location;
}

export interface PlayingTime {
  day: string;
  endTime: string;
  startTime: string;
}

export interface PendingInvites {
  userId: string;
}

export interface PendingRequests {
  userId: string;
}

interface Rival {
  rivalKey: string;
  rivalPlayers: string[];
}

export interface TeamMember extends Player {
  profileImage?: string;
}

export const TEAM_STATUS = {
  PENDING: "pending",
  ACTIVE: "active",
} as const;

export type TeamStatus = (typeof TEAM_STATUS)[keyof typeof TEAM_STATUS];

export interface TeamStats {
  averagePointDifference: number;
  currentStreak: number;
  demonWin: number;
  /** Ladder games won with a long-distance multiplier above ×1. */
  longDistanceWin?: number;
  /** Ladder matches won that ended the opponent's run of match wins for a bounty. */
  bountyWin?: number;
  highestLossStreak: number;
  highestWinStreak: number;
  lossesTo: Record<string, unknown>;
  numberOfGamesPlayed: number;
  numberOfLosses: number;
  numberOfWins: number;
  pointDifferenceLog: number[];
  resultLog: string[];
  matchResultLog?: string[];
  rival: Rival | null;
  team: string[];
  teamKey: string;
  totalPointDifference: number;
  winStreak3: number;
  winStreak5: number;
  winStreak7: number;
  XP?: number;
  prevGameXP?: number;
  teamId?: string;
  playerIds?: string[];
  players?: TeamMember[];
  teamName?: string;
  teamProfilePic?: string;
  status?: TeamStatus;
  createdBy?: string;
  createdAt?: string | Date;
  ladderIds?: string[];
  /** Ladder teams only: when the team joined the ladder. */
  joinedAt?: Date | string;
  /** Ladder teams only: the team's home court for this ladder. */
  /**
   * Ladder only: matches played against each opponent this season (userId in
   * singles, teamKey in doubles), counted by countLadderMeeting.
   */
  opponentMeetings?: Record<string, number>;
  homeCourt?: LadderHomeCourt | null;
  homeCourtChanges?: number;
}

export interface TeamDetails extends TeamStats {
  teamId: string;
  createdBy: string;
  teamName: string;
  teamProfilePic?: string;
}

export interface League {
  leagueId?: string;
  id?: string;
  clubId?: string | null;
  leagueParticipants: ScoreboardProfile[];
  leagueTeams: TeamStats[];
  leagueAdmins: CompetitionAdmins[];
  leagueOwner: CompetitionOwner;
  participantIds?: string[];
  games: Game[];
  leagueType: string;
  prizeType: string;
  entryFee: number;
  currencyType: string;
  leagueImage: string;
  leagueName: string;
  leagueDescription: string;
  location: CompetitionLocation;
  countryCode: string;
  createdAt: Date;
  startDate: string;
  leagueLengthInMonths: string;
  endDate: string;
  prizesDistributed: boolean;
  prizeDistributionDate: Date | null;
  maxPlayers: number;
  privacy: string;
  playingTime: PlayingTime[];
  pendingInvites: PendingInvites[];
  pendingRequests: PendingRequests[];
  approvalLimit: number;
}

export interface Tournament {
  tournamentId?: string;
  id?: string;
  clubId?: string | null;
  tournamentParticipants: ScoreboardProfile[];
  tournamentTeams: TeamStats[];
  tournamentAdmins: CompetitionAdmins[];
  tournamentOwner: CompetitionOwner;
  participantIds?: string[];
  games: Game[];
  fixtures: Fixtures[];
  fixturesGenerated: boolean;
  numberOfGames?: number;
  gamesCompleted?: number;
  tournamentType: string;
  tournamentMode: string;
  prizeType: string;
  entryFee: number;
  currencyType: string;
  tournamentImage: string;
  tournamentName: string;
  tournamentDescription: string;
  location: CompetitionLocation;
  countryCode: string;
  createdAt: Date;
  startDate: string;
  tournamentLengthInMonths: string;
  endDate: string;
  prizesDistributed: boolean;
  prizeDistributionDate: string | null;
  maxPlayers: number;
  privacy: string;
  playingTime: PlayingTime[];
  pendingInvites: PendingInvites[];
  pendingRequests: PendingRequests[];
  approvalLimit: number;
  numberOfCourts?: number;
}

export interface NormalizedCompetition {
  participants: ScoreboardProfile[];
  teams: TeamStats[];
  admins: CompetitionAdmins[];
  owner: CompetitionOwner;
  participantIds?: string[];
  clubId?: string | null;
  games: Game[];
  fixtures?: Fixtures[];
  fixturesGenerated?: boolean;
  fixturesGeneratedAt?: Date | string;
  type: string;
  mode: string;
  prizeType: string;
  entryFee: number;
  currencyType: string;
  image: string;
  name: string;
  description: string;
  location: CompetitionLocation;
  countryCode: string;
  createdAt: Date;
  startDate: string;
  lengthInMonths: string;
  endDate: string;
  prizesDistributed: boolean;
  prizeDistributionDate: string | null;
  maxPlayers: number;
  privacy: string;
  playingTime: PlayingTime[];
  pendingInvites: PendingInvites[];
  pendingRequests: PendingRequests[];
  approvalLimit: number;
  id: string;
  numberOfCourts?: number;
}
