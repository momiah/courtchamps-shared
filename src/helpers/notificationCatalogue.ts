import { notificationTypes } from "../schema";
import { LADDER_CANCELLED_REFUND } from "../legal/disclaimers";

export const NOTIFICATION_TEMPLATES_COLLECTION = "notificationTemplates";

export const NOTIFICATION_AREAS = {
  ACCOUNT: "Account",
  VIDEOS: "Videos",
  CLUBS: "Clubs",
  COMPETITIONS: "Leagues and tournaments",
  PRE_REGISTRATION: "Ladder pre-registration",
  LADDER_TEAMS: "Ladder teams",
  LADDER_ENTRY: "Ladder entry payments",
  LADDER_MATCHES: "Ladder matches",
  LADDER_DISPUTES: "Ladder disputes",
  LADDER_COURTS: "Ladder courts",
  LADDER_SEASON: "Ladder season",
  LADDER_PLAYOFFS: "Ladder playoffs",
  LADDER_PRIZES: "Ladder prizes",
} as const;

export type NotificationArea =
  (typeof NOTIFICATION_AREAS)[keyof typeof NOTIFICATION_AREAS];

export type NotificationSender = "app" | "functions" | "website";

export interface NotificationChannels {
  push: boolean;
  inbox: boolean;
  email?: boolean;
}

export interface NotificationDefinition {
  area: NotificationArea;
  description: string;
  sentFrom: readonly NotificationSender[];
  type: string;
  title?: string;
  message: string;
  vars: readonly string[];
  example: Readonly<Record<string, string>>;
  channels: NotificationChannels;
  editable?: boolean;
}

const INFO = notificationTypes.INFORMATION;
const ACTION = notificationTypes.ACTION;
const PUSH_AND_INBOX: NotificationChannels = { push: true, inbox: true };

const define = <const V extends readonly string[]>(
  definition: Omit<NotificationDefinition, "vars" | "example" | "channels"> & {
    vars: V;
    example: { readonly [K in V[number]]: string };
    channels?: NotificationChannels;
  },
) => ({ channels: PUSH_AND_INBOX, ...definition });

export const NOTIFICATION_CATALOGUE = {
  "account.welcome": define({
    area: NOTIFICATION_AREAS.ACCOUNT,
    description: "Sent once when a new account is created. The intro text and social links are shown in the welcome modal.",
    sentFrom: ["app"],
    type: notificationTypes.WELCOME.TYPE,
    message: "Welcome to Court Champs! 🎉",
    vars: [],
    example: {},
    channels: { push: false, inbox: true },
  }),
  "account.broadcast": define({
    area: NOTIFICATION_AREAS.ACCOUNT,
    description: "Sent to every user, or to one test user, from the admin broadcast button. The admin types the text each time.",
    sentFrom: ["functions"],
    type: INFO.APP.TYPE,
    title: "{title}",
    message: "{message}",
    vars: ["title", "message"],
    example: { title: "Court Champs", message: "New ladders are open in your city." },
    editable: false,
  }),

  "video.commented": define({
    area: NOTIFICATION_AREAS.VIDEOS,
    description: "Sent to the video's owner when someone comments on it.",
    sentFrom: ["app"],
    type: INFO.GAME_VIDEO.TYPE,
    message: "{name} commented on your video",
    vars: ["name"],
    example: { name: "Sam Taylor" },
  }),
  "video.uploaded": define({
    area: NOTIFICATION_AREAS.VIDEOS,
    description: "Sent to the other players in a game when a video of it is uploaded.",
    sentFrom: ["functions"],
    type: INFO.GAME_VIDEO.TYPE,
    message: "{name} uploaded a video for your game in {competition}",
    vars: ["name", "competition"],
    example: { name: "Sam", competition: "London Padel Ladder" },
  }),
  "video.removed": define({
    area: NOTIFICATION_AREAS.VIDEOS,
    description: "Sent to the video's owner when community reports take a video down.",
    sentFrom: ["functions"],
    type: INFO.VIDEO_REMOVED.TYPE,
    title: "Video removed",
    message: "Your video has been removed due to multiple reports from the community.",
    vars: [],
    example: {},
  }),

  "club.invite": define({
    area: NOTIFICATION_AREAS.CLUBS,
    description: "Sent to a player invited to join a club.",
    sentFrom: ["app"],
    type: ACTION.INVITE.CLUB,
    message: "You've been invited to join {club}",
    vars: ["club"],
    example: { club: "Riverside Padel Club" },
  }),
  "club.joinRequest": define({
    area: NOTIFICATION_AREAS.CLUBS,
    description: "Sent to the club's owner and admins when a player asks to join.",
    sentFrom: ["app"],
    type: ACTION.JOIN_REQUEST.CLUB,
    message: "{name} has requested to join your club!",
    vars: ["name"],
    example: { name: "Sam Taylor" },
  }),
  "club.joinAccepted": define({
    area: NOTIFICATION_AREAS.CLUBS,
    description: "Sent to a player when their request to join a club is accepted.",
    sentFrom: ["app"],
    type: INFO.CLUB.TYPE,
    message: "Your request to join {club} was accepted!",
    vars: ["club"],
    example: { club: "Riverside Padel Club" },
  }),
  "club.joinDeclined": define({
    area: NOTIFICATION_AREAS.CLUBS,
    description: "Sent to a player when their request to join a club is declined.",
    sentFrom: ["app"],
    type: INFO.CLUB.TYPE,
    message: "Your request to join {club} was declined",
    vars: ["club"],
    example: { club: "Riverside Padel Club" },
  }),
  "club.memberLeft": define({
    area: NOTIFICATION_AREAS.CLUBS,
    description: "Sent to the club's owner and admins when a member leaves.",
    sentFrom: ["app"],
    type: INFO.CLUB.TYPE,
    message: "{name} has left {club}",
    vars: ["name", "club"],
    example: { name: "Sam Taylor", club: "Riverside Padel Club" },
  }),
  "club.competitionCreated": define({
    area: NOTIFICATION_AREAS.CLUBS,
    description: "Sent to every club member when a league or tournament is created in the club.",
    sentFrom: ["app"],
    type: INFO.LEAGUE.TYPE,
    message: '{name} created the {competitionType} "{competition}" in {club}',
    vars: ["name", "competitionType", "competition", "club"],
    example: { name: "Sam", competitionType: "league", competition: "Winter League", club: "Riverside Padel Club" },
  }),
  "club.removed": define({
    area: NOTIFICATION_AREAS.CLUBS,
    description: "Sent to a member removed from a club by its owner or an admin.",
    sentFrom: ["app"],
    type: INFO.APP.TYPE,
    message: "You have been removed from {club} for the following reason: {reason}",
    vars: ["club", "reason"],
    example: { club: "Riverside Padel Club", reason: "Inactive" },
  }),

  "competition.invite": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to a player invited to a league or tournament.",
    sentFrom: ["app"],
    type: ACTION.INVITE.LEAGUE,
    message: "You've been invited to join {competition}",
    vars: ["competition"],
    example: { competition: "Winter League" },
  }),
  "competition.added": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to a player added straight to a club league or tournament.",
    sentFrom: ["app"],
    type: INFO.LEAGUE.TYPE,
    message: "You've been added to {competition}",
    vars: ["competition"],
    example: { competition: "Winter League" },
  }),
  "competition.joinRequest": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to the owner and admins when a player asks to join their league or tournament.",
    sentFrom: ["app"],
    type: ACTION.JOIN_REQUEST.LEAGUE,
    message: "{name} has requested to join your {competitionType}!",
    vars: ["name", "competitionType"],
    example: { name: "Sam Taylor", competitionType: "league" },
  }),
  "competition.clubJoinRequest": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to the club's owner and admins when a player asks to join a league or tournament in their club.",
    sentFrom: ["app"],
    type: ACTION.JOIN_REQUEST.LEAGUE,
    message: "{name} has requested to join a {competitionType} in your club!",
    vars: ["name", "competitionType"],
    example: { name: "Sam Taylor", competitionType: "tournament" },
  }),
  "competition.joinAccepted": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to a player when their request to join a league or tournament is accepted.",
    sentFrom: ["app"],
    type: INFO.LEAGUE.TYPE,
    message: "Your request to join {competition} has been accepted!",
    vars: ["competition"],
    example: { competition: "Winter League" },
  }),
  "competition.removed": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to a player removed from a league or tournament.",
    sentFrom: ["app"],
    type: INFO.LEAGUE.TYPE,
    message: "You have been removed from {competition} for the following reason: {reason}",
    vars: ["competition", "reason"],
    example: { competition: "Winter League", reason: "Inactive" },
  }),
  "competition.scoreReported": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to the opponents when a score is reported in a league or tournament, asking them to approve it.",
    sentFrom: ["app"],
    type: ACTION.ADD_GAME.LEAGUE,
    message: "{name} has just reported a score in {competition} {competitionType}",
    vars: ["name", "competition", "competitionType"],
    example: { name: "Sam", competition: "Winter League", competitionType: "league" },
  }),
  "competition.gameApproved": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to the reporter when an opponent approves their league or tournament game.",
    sentFrom: ["app"],
    type: INFO.LEAGUE.TYPE,
    message: "{name} has approved your game on {competition}!",
    vars: ["name", "competition"],
    example: { name: "Sam", competition: "Winter League" },
  }),
  "competition.gameDeclined": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to the reporter when an opponent declines their league or tournament game.",
    sentFrom: ["app"],
    type: INFO.LEAGUE.TYPE,
    message: "{name} has declined your game on {competition}!",
    vars: ["name", "competition"],
    example: { name: "Sam", competition: "Winter League" },
  }),
  "competition.ownerInvitePlayers": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent by a scheduled job to owners who created a league or tournament but invited nobody.",
    sentFrom: ["functions"],
    type: INFO.LEAGUE.TYPE,
    message: "You've created a {competitionType} but haven't invited your players!",
    vars: ["competitionType"],
    example: { competitionType: "league" },
  }),
  "tournament.fixturesGenerated": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to every player when a tournament's fixtures are generated.",
    sentFrom: ["app"],
    type: INFO.TOURNAMENT.TYPE,
    message: "Game fixtures generated for {tournament}! Check out your upcoming matches.",
    vars: ["tournament"],
    example: { tournament: "Spring Cup" },
  }),
  "league.bulkPublished": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to each player when an admin bulk publishes games they played in.",
    sentFrom: ["app"],
    type: INFO.LEAGUE.TYPE,
    message: "An admin has bulk published {games} with you playing in {league}",
    vars: ["games", "league"],
    example: { games: "3 games", league: "Winter League" },
  }),
  "competition.placement": define({
    area: NOTIFICATION_AREAS.COMPETITIONS,
    description: "Sent to each placed player or team when a league or tournament finishes and CP prizes are paid.",
    sentFrom: ["functions"],
    type: INFO.LEAGUE.TYPE,
    message: "{subject} placed {place} in {competition} and won {cp} CP!",
    vars: ["subject", "place", "competition", "cp"],
    example: { subject: "You have", place: "1st", competition: "Winter League", cp: "500" },
  }),

  "preRegistration.ladderOpen": define({
    area: NOTIFICATION_AREAS.PRE_REGISTRATION,
    description: "Sent to everyone who pre-registered when their ladder opens for registration. An email goes out with it.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your ladder is open",
    message: "{ladder} is now open. You pre-registered, so join now to claim your place on the ladder.",
    vars: ["ladder"],
    example: { ladder: "London Padel Ladder" },
    channels: { push: true, inbox: true, email: true },
  }),

  "ladderTeam.invite": define({
    area: NOTIFICATION_AREAS.LADDER_TEAMS,
    description: "Sent to a player invited to form a doubles team.",
    sentFrom: ["app"],
    type: ACTION.INVITE.TEAM,
    message: "{name} invited you to form a doubles team",
    vars: ["name"],
    example: { name: "Sam Taylor" },
  }),
  "ladderTeam.joinRequest": define({
    area: NOTIFICATION_AREAS.LADDER_TEAMS,
    description: "Sent to a team's captain when a player asks to join the team.",
    sentFrom: ["app"],
    type: ACTION.JOIN_REQUEST.TEAM,
    message: "{name} wants to join your team",
    vars: ["name"],
    example: { name: "Sam Taylor" },
  }),

  "ladderMatch.accepted": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the player who posted a ladder match when someone accepts it.",
    sentFrom: ["app"],
    type: INFO.LADDER_MATCH_ACCEPTED.TYPE,
    message: "{name} accepted your ladder match at {court}",
    vars: ["name", "court"],
    example: { name: "Sam", court: "Padel Social Club" },
  }),
  "ladderMatch.scoreReported": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the opponents when a ladder score is reported, asking them to approve it.",
    sentFrom: ["app"],
    type: ACTION.ADD_GAME.LADDER,
    message: "{name} has just reported a score in {ladder} ladder",
    vars: ["name", "ladder"],
    example: { name: "Sam", ladder: "London Padel Ladder" },
  }),
  "ladderMatch.gameApproved": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the reporter when an opponent approves their ladder game.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} approved your game in {ladder}",
    vars: ["name", "ladder"],
    example: { name: "Sam", ladder: "London Padel Ladder" },
  }),
  "ladderMatch.rescheduleRequested": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the opponent when a player asks to move a ladder match.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} asked to move your ladder match at {court} to {slot}",
    vars: ["name", "court", "slot"],
    example: { name: "Sam", court: "Padel Social Club", slot: "Sat 14 Mar, 18:00" },
  }),
  "ladderMatch.rescheduleAccepted": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the player who asked to move a match when the opponent agrees.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} agreed to move your ladder match at {court} to {slot}",
    vars: ["name", "court", "slot"],
    example: { name: "Sam", court: "Padel Social Club", slot: "Sat 14 Mar, 18:00" },
  }),
  "ladderMatch.rescheduleDeclined": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the player who asked to move a match when the opponent declines.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} declined to move your ladder match at {court}. The original time stands.",
    vars: ["name", "court"],
    example: { name: "Sam", court: "Padel Social Club" },
  }),
  "ladderMatch.extended": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the opponent when a player extends a ladder match.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} extended your ladder match at {court}. Your extension has {days} left to complete your match.",
    vars: ["name", "court", "days"],
    example: { name: "Sam", court: "Padel Social Club", days: "3 days" },
  }),
  "ladderMatch.extensionEnding": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent by a scheduled job to both sides one day before a match extension runs out.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Ladder match",
    message: "Your extension has 1 day left to complete your match at {court}.",
    vars: ["court"],
    example: { court: "Padel Social Club" },
  }),
  "ladderMatch.cancelRequested": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the opponent when a player asks to cancel a ladder match.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} asked to cancel your ladder match at {court}",
    vars: ["name", "court"],
    example: { name: "Sam", court: "Padel Social Club" },
  }),
  "ladderMatch.cancelAccepted": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the player who asked to cancel when the opponent agrees.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} agreed to cancel your ladder match at {court}",
    vars: ["name", "court"],
    example: { name: "Sam", court: "Padel Social Club" },
  }),
  "ladderMatch.cancelDeclined": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the player who asked to cancel when the opponent declines.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} declined to cancel your ladder match at {court}. The match goes ahead.",
    vars: ["name", "court"],
    example: { name: "Sam", court: "Padel Social Club" },
  }),
  "ladderMatch.reminderDayBefore": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent by a scheduled job to every player the day before, or the morning of, a ladder match.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Match reminder",
    message: "Reminder: your ladder match at {court} is {day} at {time}.",
    vars: ["court", "day", "time"],
    example: { court: "Padel Social Club", day: "tomorrow", time: "18:00" },
  }),
  "ladderMatch.reminderHourBefore": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent by a scheduled job to every player an hour before a ladder match.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Match reminder",
    message: "Your ladder match at {court} starts at {time}. Remember to check in at the court.",
    vars: ["court", "time"],
    example: { court: "Padel Social Club", time: "18:00" },
  }),

  "ladderMatch.ratePrompt": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to every player when a ladder match is played out, asking them to rate their opponent. Rating stays open for 72 hours.",
    sentFrom: ["functions"],
    type: INFO.LADDER_MATCH_RATING.TYPE,
    message: "Rate your match against {opponent}",
    vars: ["opponent"],
    example: { opponent: "Jordan & Dee" },
  }),
  "ladderMatch.ratingWaiting": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to the rated side when an opponent rates them and they haven't rated back yet. Ratings stay hidden until both sides have rated or 72 hours pass.",
    sentFrom: ["functions"],
    type: INFO.LADDER_MATCH_RATING.TYPE,
    message: "{opponent} left you feedback. Rate them to see it.",
    vars: ["opponent"],
    example: { opponent: "Jordan & Dee" },
  }),
  "ladderMatch.ratingsRevealed": define({
    area: NOTIFICATION_AREAS.LADDER_MATCHES,
    description: "Sent to players who received feedback once a match's ratings unlock (everyone rated, or 72 hours passed).",
    sentFrom: ["functions"],
    type: INFO.LADDER_MATCH_RATING.TYPE,
    message: "Your feedback from {opponent} is ready to see",
    vars: ["opponent"],
    example: { opponent: "Jordan & Dee" },
  }),

  "ladderDispute.opened": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to everyone in the game when a player disputes a ladder score.",
    sentFrom: ["app"],
    type: INFO.LADDER_DISPUTE.TYPE,
    message: "{name} disputed a game in {ladder}",
    vars: ["name", "ladder"],
    example: { name: "Sam", ladder: "London Padel Ladder" },
  }),
  "ladderDispute.evidenceAdded": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to everyone in the game when a player adds a video or note to a dispute.",
    sentFrom: ["app"],
    type: INFO.LADDER_DISPUTE.TYPE,
    message: "{name} added {evidence} to a disputed game in {ladder}",
    vars: ["name", "evidence", "ladder"],
    example: { name: "Sam", evidence: "a video", ladder: "London Padel Ladder" },
  }),
  "ladderDispute.cancelled": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to everyone in the game when the player who disputed it withdraws the dispute.",
    sentFrom: ["app"],
    type: INFO.LADDER_DISPUTE.TYPE,
    message: "{name} cancelled their dispute in {ladder} — the original score stands.",
    vars: ["name", "ladder"],
    example: { name: "Sam", ladder: "London Padel Ladder" },
  }),
  "ladderDispute.reporterApproved": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to everyone in the game when the reporter accepts the corrected score.",
    sentFrom: ["app"],
    type: INFO.LADDER_DISPUTE.TYPE,
    message: "{name} approved the disputed score in {ladder} — the corrected score now stands.",
    vars: ["name", "ladder"],
    example: { name: "Sam", ladder: "London Padel Ladder" },
  }),
  "ladderDispute.upheld": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to everyone in the game when an admin upholds a dispute.",
    sentFrom: ["website"],
    type: INFO.LADDER_DISPUTE.TYPE,
    message: "Your disputed game in {ladder} was upheld — the corrected score now stands.",
    vars: ["ladder"],
    example: { ladder: "London Padel Ladder" },
  }),
  "ladderDispute.rejected": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to everyone in the game when an admin rejects a dispute.",
    sentFrom: ["website"],
    type: INFO.LADDER_DISPUTE.TYPE,
    message: "Your disputed game in {ladder} was reviewed — the original score stands.",
    vars: ["ladder"],
    example: { ladder: "London Padel Ladder" },
  }),
  "ladderDispute.voided": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to everyone in the game when a dispute is voided because no evidence came in, by an admin or the scheduled job.",
    sentFrom: ["website", "functions"],
    type: INFO.LADDER_DISPUTE.TYPE,
    message: "Your disputed game in {ladder} was voided — no evidence was added within {hours} hours, so the original score stands.",
    vars: ["ladder", "hours"],
    example: { ladder: "London Padel Ladder", hours: "48" },
  }),
  "ladderDispute.moreEvidence": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to everyone in the game when an admin asks for more evidence.",
    sentFrom: ["website"],
    type: INFO.LADDER_DISPUTE.TYPE,
    message: "An admin requested more evidence for your disputed game in {ladder}. You have {hours} hours to respond.",
    vars: ["ladder", "hours"],
    example: { ladder: "London Padel Ladder", hours: "48" },
  }),
  "ladderDispute.discarded": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to everyone in the game when a dispute is still open as the standings are finalised for the playoffs.",
    sentFrom: ["functions"],
    type: INFO.LADDER_DISPUTE.TYPE,
    message: "Your disputed game in {ladder} wasn't decided before the standings became final for the playoffs, so it has been discarded and neither side gets its CP.",
    vars: ["ladder"],
    example: { ladder: "London Padel Ladder" },
  }),
  "ladderNoShow.settled": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to both sides when a confirmed no-show is settled as the standings are finalised.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "No-show settled",
    message: "The no-show at {court} in {ladder} has been settled before the playoffs: the match goes to the side that turned up.",
    vars: ["court", "ladder"],
    example: { court: "Padel Social Club", ladder: "London Padel Ladder" },
  }),
  "ladderNoShow.closed": define({
    area: NOTIFICATION_AREAS.LADDER_DISPUTES,
    description: "Sent to both sides when an unconfirmed no-show claim is closed as the standings are finalised.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "No-show closed",
    message: "The no-show claim at {court} in {ladder} couldn't be confirmed before the standings became final, so no walkover was awarded. Any approved games still count.",
    vars: ["court", "ladder"],
    example: { court: "Padel Social Club", ladder: "London Padel Ladder" },
  }),

  "ladderCourt.approved": define({
    area: NOTIFICATION_AREAS.LADDER_COURTS,
    description: "Sent to the player who submitted a court when an admin approves it.",
    sentFrom: ["website"],
    type: INFO.LADDER.TYPE,
    message: "{court} has been approved. You can now select it in {ladder}.",
    vars: ["court", "ladder"],
    example: { court: "Padel Social Club", ladder: "London Padel Ladder" },
  }),
  "ladderCourt.rejected": define({
    area: NOTIFICATION_AREAS.LADDER_COURTS,
    description: "Sent to the player who submitted a court when an admin turns it down.",
    sentFrom: ["website"],
    type: INFO.LADDER.TYPE,
    message: "{court} was not accepted for {ladder}.",
    vars: ["court", "ladder"],
    example: { court: "Padel Social Club", ladder: "London Padel Ladder" },
  }),

  "ladderSeason.registrationCancelled": define({
    area: NOTIFICATION_AREAS.LADDER_SEASON,
    description: "Sent to everyone registered when a ladder is cancelled at the close of registration.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Ladder cancelled",
    message: `{ladder} has been cancelled because not enough players signed up before registration closed. If you paid an entry fee, it will be ${LADDER_CANCELLED_REFUND}.`,
    vars: ["ladder"],
    example: { ladder: "London Padel Ladder" },
  }),
  "ladderSeason.started": define({
    area: NOTIFICATION_AREAS.LADDER_SEASON,
    description: "Sent to every entrant when the season starts.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "The season has started",
    message: "{ladder} has started. Post or accept a match to start climbing the ladder.",
    vars: ["ladder"],
    example: { ladder: "London Padel Ladder" },
  }),
  "ladderSeason.extended": define({
    area: NOTIFICATION_AREAS.LADDER_SEASON,
    description: "Sent to every entrant when too few have joined and the season start is moved back.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Season start moved back",
    message: `{ladder} needs {needed} to start, so the season now starts {extensionDays} days later. Invite your friends to join. If fewer than {minimum} have joined by then, the ladder will be cancelled and any entry fees ${LADDER_CANCELLED_REFUND}.`,
    vars: ["ladder", "needed", "extensionDays", "minimum"],
    example: { ladder: "London Padel Ladder", needed: "3 more players", extensionDays: "7", minimum: "8 players" },
  }),
  "ladderSeason.cancelled": define({
    area: NOTIFICATION_AREAS.LADDER_SEASON,
    description: "Sent to every entrant when a ladder is still short of entrants after its start was moved back.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Ladder cancelled",
    message: `{ladder} has been cancelled because fewer than {minimum} joined before the season start. If you paid an entry fee, it will be ${LADDER_CANCELLED_REFUND}.`,
    vars: ["ladder", "minimum"],
    example: { ladder: "London Padel Ladder", minimum: "8 players" },
  }),
  "ladderSeason.inactivityWarning": define({
    area: NOTIFICATION_AREAS.LADDER_SEASON,
    description: "Sent by a scheduled job to players who haven't played enough, 7, 3 and 1 days before inactive players are removed.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Play a match to keep your place",
    message: "Play {matchesNeeded} in {ladder} in the next {days}, or you'll be removed from the ladder to make room for new players.",
    vars: ["matchesNeeded", "ladder", "days"],
    example: { matchesNeeded: "a match", ladder: "London Padel Ladder", days: "3 days" },
  }),
  "ladderSeason.inactivityRemoved": define({
    area: NOTIFICATION_AREAS.LADDER_SEASON,
    description: "Sent to a player removed from a ladder for not playing enough.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Removed from {ladder}",
    message: "You didn't play {matchesNeeded} in {ladder} in time, so you've been removed from the ladder. You can join again next season.",
    vars: ["matchesNeeded", "ladder"],
    example: { matchesNeeded: "a match", ladder: "London Padel Ladder" },
  }),

  "ladderPlayoffs.qualified": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to every player who makes the playoffs when they start.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "You made the playoffs!",
    message: "Congratulations! You've made the playoffs for {ladder}. You have {tieDays} days to play your next round.",
    vars: ["ladder", "tieDays"],
    example: { ladder: "London Padel Ladder", tieDays: "10" },
  }),
  "ladderPlayoffs.notQualified": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to every player who misses the playoffs when they start.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Playoffs have started",
    message: "The playoffs in {ladder} have started, and unfortunately you didn't make the cut this time. The ladder is now closed, so you can no longer post matches. Thank you for playing, and come back next season for another chance to win!",
    vars: ["ladder"],
    example: { ladder: "London Padel Ladder" },
  }),
  "ladderPlayoffs.matchArranged": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to the opponents when a player arranges a playoff match. The accept or decline line and the auto-accept notice are added by the app.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} arranged {match}. {answerPrompt} {autoAcceptNotice}",
    vars: ["name", "match", "answerPrompt", "autoAcceptNotice"],
    example: { name: "Sam", match: "playoff match 1 at Padel Social Club, Sat 14 Mar, 18:00", answerPrompt: "Open it to accept or decline.", autoAcceptNotice: "If you don't reply within 24 hours, it will be accepted for you." },
  }),
  "ladderPlayoffs.matchArrangedByPartner": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to a doubles partner when their partner arranges a playoff match.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "Your partner {name} arranged {match}.",
    vars: ["name", "match"],
    example: { name: "Sam", match: "playoff match 1 at Padel Social Club, Sat 14 Mar, 18:00" },
  }),
  "ladderPlayoffs.matchAccepted": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to the side that arranged a playoff match when the opponent accepts it.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} accepted {match}.",
    vars: ["name", "match"],
    example: { name: "Sam", match: "playoff match 1 at Padel Social Club, Sat 14 Mar, 18:00" },
  }),
  "ladderPlayoffs.matchDeclined": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to the side that arranged a playoff match when the opponent can't make it.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} can't make {match}. Arrange another time.",
    vars: ["name", "match"],
    example: { name: "Sam", match: "playoff match 1 at Padel Social Club, Sat 14 Mar, 18:00" },
  }),
  "ladderPlayoffs.matchAnsweredByPartner": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to a doubles partner when their partner accepts or declines a playoff match.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "Your partner {name} {answer} {match}.",
    vars: ["name", "answer", "match"],
    example: { name: "Sam", answer: "accepted", match: "playoff match 1 at Padel Social Club, Sat 14 Mar, 18:00" },
  }),
  "ladderPlayoffs.playNowOffer": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to the opponents when a player offers to play match 2 straight after match 1.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "{name} wants to play match 2 now at {court}. Open the game to accept or decline.",
    vars: ["name", "court"],
    example: { name: "Sam", court: "Padel Social Club" },
  }),
  "ladderPlayoffs.playNowOfferByPartner": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to a doubles partner when their partner offers to play match 2 now.",
    sentFrom: ["app"],
    type: INFO.LADDER.TYPE,
    message: "Your partner {name} offered to play match 2 now at {court}.",
    vars: ["name", "court"],
    example: { name: "Sam", court: "Padel Social Club" },
  }),
  "ladderPlayoffs.autoAcceptedForUser": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to a player whose playoff match was accepted for them because they didn't reply in time.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Playoff match accepted",
    message: "You didn't reply within {hours} hours, so {match} has been accepted for you.",
    vars: ["hours", "match"],
    example: { hours: "24", match: "playoff match 1 at Padel Social Club, Sat 14 Mar, 18:00" },
  }),
  "ladderPlayoffs.autoAcceptedForOpponent": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to the side that arranged a playoff match when it was accepted for the opponent.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Playoff match accepted",
    message: "Your opponent didn't reply within {hours} hours, so {match} has been accepted for them.",
    vars: ["hours", "match"],
    example: { hours: "24", match: "playoff match 1 at Padel Social Club, Sat 14 Mar, 18:00" },
  }),
  "ladderPlayoffs.hostOverdueWaiting": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to the away side when the home side hasn't arranged match 1 in time.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "You can arrange your match now",
    message: "{opponent} hasn't arranged match 1, so you can now arrange your home match without waiting.",
    vars: ["opponent"],
    example: { opponent: "Sam & Alex" },
  }),
  "ladderPlayoffs.hostOverdueHost": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to the home side when they haven't arranged match 1 in time.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Arrange match 1",
    message: "You haven't arranged match 1 in {ladder} yet. {opponent} can now arrange their home match without waiting for you.",
    vars: ["ladder", "opponent"],
    example: { ladder: "London Padel Ladder", opponent: "Sam & Alex" },
  }),
  "ladderPlayoffs.reminder": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent by a scheduled job on days 3, 6 and 9 of a playoff tie that isn't finished.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Playoff reminder",
    message: "{days} left to finish your {round} in {ladder}.",
    vars: ["days", "round", "ladder"],
    example: { days: "4 days", round: "Quarter-Final", ladder: "London Padel Ladder" },
  }),
  "ladderPlayoffs.decider": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to both sides when the two matches of a tie are drawn and a deciding game is needed.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "You have a deciding game left to play",
    message: "You have a deciding game left to play as your matches in the {round} of {ladder} resulted in a draw!",
    vars: ["round", "ladder"],
    example: { round: "Semi-Final", ladder: "London Padel Ladder" },
  }),
  "ladderPlayoffs.tieVoided": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to both sides when a tie wasn't played by its deadline and neither goes through.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Playoff tie not played",
    message: "Your {round} in {ladder} wasn't played before the deadline, so neither side goes through.",
    vars: ["round", "ladder"],
    example: { round: "Semi-Final", ladder: "London Padel Ladder" },
  }),
  "ladderPlayoffs.throughAwaitingOpponent": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to a side that wins its tie while its next opponent is not yet known. The walkover note is added by code when the win was a walkover.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Congratulations, you're through to the {round}!",
    message: "You're through to the {round} in {ladder}! We'll let you know as soon as your opponent is decided.{walkoverNote}",
    vars: ["round", "ladder", "walkoverNote"],
    example: { round: "Final", ladder: "London Padel Ladder", walkoverNote: "" },
  }),
  "ladderPlayoffs.throughReady": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to a side that wins its tie when the next tie is ready to play. The walkover note is added by code when the win was a walkover.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Congratulations, you're through to the {round}!",
    message: "Congratulations! You've made it to the {round} in {ladder}. You have {tieDays} days to play your matches.{walkoverNote}",
    vars: ["round", "ladder", "tieDays", "walkoverNote"],
    example: { round: "Final", ladder: "London Padel Ladder", tieDays: "10", walkoverNote: "" },
  }),
  "ladderPlayoffs.thirdPlaceAwaitingOpponent": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to a side that loses its Semi-Final while its 3rd-place opponent is not yet known.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "You'll play for 3rd place",
    message: "Your Semi-Final in {ladder} is over, and you'll play for 3rd place. We'll let you know as soon as your opponent is decided.",
    vars: ["ladder"],
    example: { ladder: "London Padel Ladder" },
  }),
  "ladderPlayoffs.thirdPlaceReady": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to a side that loses its Semi-Final when the 3rd-place tie is ready to play.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "You'll play for 3rd place",
    message: "Your Semi-Final in {ladder} is over, and you'll play for 3rd place against {opponent}. You have {tieDays} days to complete both matches",
    vars: ["ladder", "opponent", "tieDays"],
    example: { ladder: "London Padel Ladder", opponent: "Sam & Alex", tieDays: "10" },
  }),
  "ladderPlayoffs.opponentDecided": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to a side already waiting in a tie when its opponent is decided.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your {round} opponent is decided",
    message: "Your {round} against {opponent} is ready! You have {tieDays} days to complete both matches",
    vars: ["round", "opponent", "tieDays"],
    example: { round: "Final", opponent: "Sam & Alex", tieDays: "10" },
  }),
  "ladderPlayoffs.thirdPlaceOpponentDecided": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to a side already waiting in the 3rd-place tie when its opponent is decided.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your {round} opponent is decided",
    message: "Your Semi-Final in {ladder} is over, and your 3rd-place tie against {opponent} is ready! You have {tieDays} days to complete both matches",
    vars: ["round", "ladder", "opponent", "tieDays"],
    example: { round: "3rd-place play-off", ladder: "London Padel Ladder", opponent: "Sam & Alex", tieDays: "10" },
  }),
  "ladderPlayoffs.finished": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to every player in a final or 3rd-place tie with their finishing place. The award note is added by code when they won a prize.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "You finished {place}",
    message: "Congratulations, you finished {place} in {ladder}{awardNote}.",
    vars: ["place", "ladder", "awardNote"],
    example: { place: "2nd", ladder: "London Padel Ladder", awardNote: " and been awarded £40, paid when the playoffs finish" },
  }),
  "ladderPlayoffs.knockedOut": define({
    area: NOTIFICATION_AREAS.LADDER_PLAYOFFS,
    description: "Sent to the losing side of a tie. The reason and award note are added by code when they apply.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Knocked out in the {round}",
    message: "You've been knocked out in the {round} of {ladder}{becauseNote}.{awardNote}",
    vars: ["round", "ladder", "becauseNote", "awardNote"],
    example: { round: "Quarter-Final", ladder: "London Padel Ladder", becauseNote: "", awardNote: " You've been awarded £10, paid when the playoffs finish." },
  }),

  "ladderEntry.partnerPaid": define({
    area: NOTIFICATION_AREAS.LADDER_ENTRY,
    description: "Sent to a doubles partner when the other player has paid their share of a paid ladder's team entry.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Pay your share to join",
    message: "{partner} paid their share to enter {ladder}. Pay yours to join the ladder together.",
    vars: ["partner", "ladder"],
    example: { partner: "Alex Smith", ladder: "London Padel Ladder" },
  }),
  "ladderEntry.partnerReminder": define({
    area: NOTIFICATION_AREAS.LADDER_ENTRY,
    description: "Sent when a player who has paid their share reminds their partner to pay theirs (at most once an hour).",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your team is waiting for you",
    message: "{partner} paid their share to enter {ladder}. Pay yours to join the ladder together.",
    vars: ["partner", "ladder"],
    example: { partner: "Alex Smith", ladder: "London Padel Ladder" },
  }),
  "ladderEntry.cancelled": define({
    area: NOTIFICATION_AREAS.LADDER_ENTRY,
    description: "Sent to a doubles partner when the player who paid cancels the team's entry before the partner paid.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Team entry cancelled",
    message: "{partner} cancelled your team's entry to {ladder}. Nothing was taken from you.",
    vars: ["partner", "ladder"],
    example: { partner: "Alex Smith", ladder: "London Padel Ladder" },
  }),
  "ladderEntry.partnerDeclined": define({
    area: NOTIFICATION_AREAS.LADDER_ENTRY,
    description: "Sent to the player who paid their share when their partner declines the team entry; their share is refunded.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your partner declined",
    message: "{partner} won't be entering {ladder}, so your {amount} has been refunded.",
    vars: ["partner", "ladder", "amount"],
    example: { partner: "Alex Smith", ladder: "London Padel Ladder", amount: "£11.00" },
  }),
  "ladderEntry.partnerDidNotPay": define({
    area: NOTIFICATION_AREAS.LADDER_ENTRY,
    description: "Sent by a scheduled job when registration closes before a doubles partner paid; the paid share is refunded.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your partner didn't pay",
    message: "Your partner didn't pay their share before {ladder} closed to new teams, so your {amount} has been refunded.",
    vars: ["ladder", "amount"],
    example: { ladder: "London Padel Ladder", amount: "£11.00" },
  }),
  "ladderPrizes.bankDetailsNeeded": define({
    area: NOTIFICATION_AREAS.LADDER_PRIZES,
    description: "Sent to a winner with a cash prize and no bank account connected; the cash waits until they add one.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Add your bank details",
    message: "Add your bank details in your profile by {deadline} to receive your {prize} prize.",
    vars: ["prize", "deadline"],
    example: { prize: "£40", deadline: "21 June 2027" },
  }),
  "ladderPrizes.claimReminder": define({
    area: NOTIFICATION_AREAS.LADDER_PRIZES,
    description: "Reminds a winner who still has no bank details that their cash prize is forfeited after the claim deadline.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Claim your prize",
    message: "Your {prize} prize is waiting. Add your bank details by {deadline} or it will be forfeited.",
    vars: ["prize", "deadline"],
    example: { prize: "£40", deadline: "21 June 2027" },
  }),
  "ladderPrizes.claimForfeited": define({
    area: NOTIFICATION_AREAS.LADDER_PRIZES,
    description: "Sent when a cash prize is forfeited because no bank details were added within the claim window.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Prize forfeited",
    message: "Your {prize} prize from {ladder} wasn't claimed by {deadline}, so it has been forfeited under the Ladder Terms.",
    vars: ["prize", "ladder", "deadline"],
    example: { prize: "£40", ladder: "London Padel Ladder", deadline: "21 June 2027" },
  }),
  "ladderPrizes.underReview": define({
    area: NOTIFICATION_AREAS.LADDER_PRIZES,
    description: "Sent to a disqualified player whose prize is held for review.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your prize is under review",
    message: "Your prize for finishing {place} in {ladder} ({prize}) is under review because you were disqualified from the ladder. We'll let you know the outcome.",
    vars: ["place", "ladder", "prize"],
    example: { place: "2nd", ladder: "London Padel Ladder", prize: "£40" },
  }),
  "ladderPrizes.unplayedTie": define({
    area: NOTIFICATION_AREAS.LADDER_PRIZES,
    description: "Sent to the players of a tie that wasn't played, with the prize for the place they finish.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your playoff prize",
    message: "Your {round} in {ladder} wasn't played, so you finish {place} and have been awarded {prize}.",
    vars: ["round", "ladder", "place", "prize"],
    example: { round: "Final", ladder: "London Padel Ladder", place: "joint 1st", prize: "£60" },
  }),
  "ladderPrizes.potShare": define({
    area: NOTIFICATION_AREAS.LADDER_PRIZES,
    description: "Sent to players who receive a share of the prize pot left by unplayed ties.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Extra prize money",
    message: "You've been awarded {amount} from {ladder}'s {potName}: prize money from playoff ties that weren't played.",
    vars: ["amount", "ladder", "potName"],
    example: { amount: "£12", ladder: "London Padel Ladder", potName: "Prize Pot" },
  }),
  "ladderPrizes.reviewPaid": define({
    area: NOTIFICATION_AREAS.LADDER_PRIZES,
    description: "Sent when an admin's prize review pays the full prize.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your prize review is complete",
    message: "After review, you've been paid your full prize of {paid} for finishing {place} in {ladder}.{reasonNote}",
    vars: ["paid", "place", "ladder", "reasonNote"],
    example: { paid: "£40", place: "2nd", ladder: "London Padel Ladder", reasonNote: "" },
  }),
  "ladderPrizes.reviewPartPaid": define({
    area: NOTIFICATION_AREAS.LADDER_PRIZES,
    description: "Sent when an admin's prize review pays part of the prize.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your prize review is complete",
    message: "After review, you've been paid {paid} of your {prize} prize for finishing {place} in {ladder}.{reasonNote}",
    vars: ["paid", "prize", "place", "ladder", "reasonNote"],
    example: { paid: "£20", prize: "£40", place: "2nd", ladder: "London Padel Ladder", reasonNote: " Reason: Late no-show." },
  }),
  "ladderPrizes.reviewNotPaid": define({
    area: NOTIFICATION_AREAS.LADDER_PRIZES,
    description: "Sent when an admin's prize review withholds the prize.",
    sentFrom: ["functions"],
    type: INFO.LADDER.TYPE,
    title: "Your prize review is complete",
    message: "After review, your {prize} prize for finishing {place} in {ladder} won't be paid.{reasonNote}",
    vars: ["prize", "place", "ladder", "reasonNote"],
    example: { prize: "£40", place: "2nd", ladder: "London Padel Ladder", reasonNote: " Reason: Disqualified." },
  }),
} as const;

export type NotificationKey = keyof typeof NOTIFICATION_CATALOGUE;

export type NotificationVars<K extends NotificationKey> = {
  readonly [V in (typeof NOTIFICATION_CATALOGUE)[K]["vars"][number]]: string | number;
};

export interface NotificationTemplateOverride {
  title?: string | null;
  message?: string | null;
  enabled?: boolean;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface RenderedNotification {
  key: NotificationKey;
  type: string;
  title?: string;
  message: string;
}

export const NOTIFICATION_KEYS = Object.keys(NOTIFICATION_CATALOGUE) as NotificationKey[];

export const getNotificationDefinition = (key: NotificationKey): NotificationDefinition =>
  NOTIFICATION_CATALOGUE[key];

export const isNotificationKey = (key: unknown): key is NotificationKey =>
  typeof key === "string" && Object.prototype.hasOwnProperty.call(NOTIFICATION_CATALOGUE, key);

const PLACEHOLDER = /\{([A-Za-z][A-Za-z0-9]*)\}/g;

export const getTemplatePlaceholders = (template: string): string[] =>
  Array.from(new Set(Array.from(template.matchAll(PLACEHOLDER), (match) => match[1])));

/** Placeholders in an edited title or message that this notification can't fill in. */
export const findUnknownPlaceholders = (key: NotificationKey, template: string): string[] => {
  const known = getNotificationDefinition(key).vars;
  return getTemplatePlaceholders(template).filter((name) => !known.includes(name));
};

const fill = (template: string, vars: Readonly<Record<string, string | number>>): string =>
  template.replace(PLACEHOLDER, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole,
  );

const usable = (key: NotificationKey, template: string | null | undefined): template is string =>
  typeof template === "string" &&
  template.trim().length > 0 &&
  findUnknownPlaceholders(key, template).length === 0;

/** The catalogue wording with no admin edit applied, for code that can't read the edits. */
export const renderDefaultNotification = <K extends NotificationKey>(
  key: K,
  vars: NotificationVars<K>,
): RenderedNotification => renderNotification(key, vars)!;

export const ladderCopy = ({ title, message }: RenderedNotification): { title: string; message: string } => ({
  title: title ?? "",
  message,
});

/**
 * The title and message to send for a notification, using the admin's edit
 * when it is valid and the catalogue default otherwise. Null when an admin has
 * switched the notification off.
 */
export const renderNotification = <K extends NotificationKey>(
  key: K,
  vars: NotificationVars<K>,
  override?: NotificationTemplateOverride | null,
): RenderedNotification | null => {
  const definition = getNotificationDefinition(key);
  const editable = definition.editable !== false;
  if (editable && override?.enabled === false) return null;
  const title = editable && usable(key, override?.title) ? override!.title! : definition.title;
  const message = editable && usable(key, override?.message) ? override!.message! : definition.message;
  const values = vars as Readonly<Record<string, string | number>>;
  return {
    key,
    type: definition.type,
    ...(title ? { title: fill(title, values) } : {}),
    message: fill(message, values),
  };
};
