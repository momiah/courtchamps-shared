import type { LadderHomeCourt } from "./ladder";

export interface ScoreboardProfile {
  prevGameXP: number;
  highestLossStreak: number;
  highestWinStreak: number;
  totalPoints: number;
  totalPointDifference: number;
  numberOfWins: number;
  pointEfficiency: number;
  totalPointEfficiency: number;
  winStreak3: number;
  winStreak5: number;
  winStreak7: number;
  demonWin: number;
  /** Ladder games won with a long-distance multiplier above ×1. */
  longDistanceWin?: number;
  /** Ladder matches won that ended the opponent's run of match wins for a bounty. */
  bountyWin?: number;
  pointDifferenceLog: number[];
  averagePointDifference: number;
  /** Per-game results ("W"/"L"). */
  resultLog: string[];
  /**
   * Per-MATCH results ("W"/"L"), distinct from the per-game `resultLog`. Used
   * on ladders where a match is a set of games. Optional/back-compat.
   */
  matchResultLog?: string[];
  /**
   * Per-competition value, displayed as "CP" ("Court Points" is only a display
   * label). On a competition participant record this is the CP earned in that
   * competition — distinct from the global profileDetail.XP that drives the
   * rank medal. Optional for back-compat.
   */
  competitionXP?: number;
  currentStreak: {
    type: string | null;
    count: number;
  };
  lastActive: string | Date;
  winPercentage: number;
  numberOfLosses: number;
  numberOfGamesPlayed: number;
  username?: string;
  firstName?: string;
  lastName?: string;
  userId?: string;
  memberSince?: string;
  profileImage?: string;
  /** Ladder participants only: when the player joined the ladder. */
  joinedAt?: Date;
  /** Ladder participants only: the player's home court for this ladder. */
  /**
   * Ladder only: matches played against each opponent this season (userId in
   * singles, teamKey in doubles), counted by countLadderMeeting.
   */
  opponentMeetings?: Record<string, number>;
  homeCourt?: LadderHomeCourt | null;
  homeCourtChanges?: number;
}

export type PlayersToUpdate = ScoreboardProfile[];

export interface LeagueTournamentStats {
  first: number;
  second: number;
  third: number;
  fourth: number;
}

// The global profile carries its own `XP` (the rank-medal value), so it omits
// the per-competition `competitionXP` it would otherwise inherit.
export interface ProfileDetail extends Omit<ScoreboardProfile, "competitionXP"> {
  XP: number;
  memberSince: string;
  leagueStats: LeagueTournamentStats;
  tournamentStats: LeagueTournamentStats;
  ladderStats: LeagueTournamentStats;
  /** Lifetime cash won across every competition type; drives PROLevel. */
  cashWon: number;
}

export interface Location {
  city: string;
  country: string;
  countryCode: string;
  postCode: string;
  address: string;
}

export interface UserProfile {
  handPreference: string;
  userId: string;
  lastName: string;
  firstName: string;
  username: string;
  usernameLower: string;
  provider: string;
  dob: string;
  profileDetail: ProfileDetail;
  profileImage: string;
  bio: string;
  headline: string;
  profileViews: number;
  location: Location;
  email: string;
  phoneNumber: string;
  showEmail: boolean;
  showPhoneNumber: boolean;
  pushTokens: string[];
  /** Set by an admin to lift a ladder block: strikes upheld before it stop counting. */
  ladderBlockLiftedAt?: Date | null;
}

export type UsersToUpdate = UserProfile[];
