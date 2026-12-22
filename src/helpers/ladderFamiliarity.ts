import type { LadderMatch, ScoreboardProfile, TeamStats } from "../types";

/**
 * The share of a match's CP each meeting of the same two sides in a ladder
 * season earns, latest meeting first: the first whose `meeting` is reached
 * applies. Meetings before the shortest step earn full CP.
 */
export const LADDER_FAMILIARITY_CP_SHARES = [
  { meeting: 7, share: 0.1 },
  { meeting: 6, share: 0.25 },
  { meeting: 5, share: 0.5 },
  { meeting: 4, share: 0.75 },
] as const;

/** Meetings with the same opponent that earn full CP. */
export const LADDER_FAMILIARITY_FULL_CP_MEETINGS =
  LADDER_FAMILIARITY_CP_SHARES[LADDER_FAMILIARITY_CP_SHARES.length - 1]
    .meeting - 1;

/** The share of the CP the `meeting`-th match between two sides earns. */
export const getLadderFamiliarityCpShare = (meeting: number): number =>
  LADDER_FAMILIARITY_CP_SHARES.find((step) => meeting >= step.meeting)
    ?.share ?? 1;

/**
 * A ladder side's meetings this season, by opponent: userId in singles,
 * teamKey in doubles. Kept on the ladderParticipants / ladderTeams doc.
 */
export type LadderOpponentMeetings = NonNullable<
  ScoreboardProfile["opponentMeetings"]
>;

type LadderSide = Pick<ScoreboardProfile | TeamStats, "opponentMeetings">;

/** How many matches a side has played against an opponent this season. */
export const getLadderMeetingCount = (
  side: LadderSide | null | undefined,
  opponentKey: string | null | undefined,
): number =>
  (opponentKey ? side?.opponentMeetings?.[opponentKey] : 0) ?? 0;

/** The CP share the next match between a side and an opponent would earn. */
export const getNextLadderMeetingCpShare = (
  side: LadderSide | null | undefined,
  opponentKey: string | null | undefined,
): number =>
  getLadderFamiliarityCpShare(getLadderMeetingCount(side, opponentKey) + 1);

/** A CP share as the player sees it, e.g. 0.75 → "75%". */
export const formatLadderCpShare = (share: number): string =>
  `${Math.round(share * 100)}%`;

/**
 * Which meeting of its two sides a match is, counted the first time one of its
 * games is scored: both sides' count goes up by one and the match keeps the
 * number, so its other games, and a game scored later after a dispute, earn
 * the same share. Playoff matches, matches already counted and matches whose
 * sides are missing return without counting. Mutates the sides.
 */
export const countLadderMeeting = ({
  match,
  sides,
}: {
  match: Pick<LadderMatch, "meetingNumber">;
  /** The two sides as `[key, doc]`: userId and participant, or teamKey and team. */
  sides: Array<[string | null | undefined, LadderSide | null | undefined]>;
}): { meetingNumber: number | null; counted: boolean } => {
  if (match.meetingNumber) {
    return { meetingNumber: match.meetingNumber, counted: false };
  }
  const [first, second] = sides;
  const [firstKey, firstSide] = first ?? [];
  const [secondKey, secondSide] = second ?? [];
  if (!firstKey || !secondKey || !firstSide || !secondSide) {
    return { meetingNumber: null, counted: false };
  }
  const meetingNumber =
    Math.max(
      getLadderMeetingCount(firstSide, secondKey),
      getLadderMeetingCount(secondSide, firstKey),
    ) + 1;
  firstSide.opponentMeetings = {
    ...(firstSide.opponentMeetings ?? {}),
    [secondKey]: meetingNumber,
  };
  secondSide.opponentMeetings = {
    ...(secondSide.opponentMeetings ?? {}),
    [firstKey]: meetingNumber,
  };
  return { meetingNumber, counted: true };
};

/**
 * {@link countLadderMeeting} for a ladder match: its two teams in doubles,
 * its two players in singles. Returns the share of the CP its games earn.
 */
export const countLadderMatchMeeting = ({
  match,
  participants,
  ladderTeams,
}: {
  match: Pick<LadderMatch, "meetingNumber" | "participants" | "teams">;
  participants: ScoreboardProfile[];
  ladderTeams: TeamStats[];
}): {
  meetingNumber: number | null;
  counted: boolean;
  familiarityShare: number;
} => {
  const sides: Array<[string, LadderSide | undefined]> =
    (match.teams?.length ?? 0) >= 2
      ? (match.teams ?? []).map((team) => [
          team.teamKey,
          ladderTeams.find((ladderTeam) => ladderTeam.teamKey === team.teamKey),
        ])
      : (match.participants ?? []).map((userId) => [
          userId,
          participants.find((participant) => participant.userId === userId),
        ]);
  const { meetingNumber, counted } = countLadderMeeting({ match, sides });
  return {
    meetingNumber,
    counted,
    familiarityShare: meetingNumber
      ? getLadderFamiliarityCpShare(meetingNumber)
      : 1,
  };
};
