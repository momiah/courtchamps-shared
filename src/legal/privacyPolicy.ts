import { numberLegalSections } from "./blocks";
import type { LegalSection } from "./blocks";
import { COURT_CHAMPS_CONTACT_EMAIL, COURT_CHAMPS_LEGAL_NAME } from "./company";
import { formatTermsEffectiveDate } from "./version";

/** Bump on every wording change and tag the shared commit `privacy-v<version>`. */
export const PRIVACY_POLICY_VERSION = "1.0.0";

/** ISO date (UK time) the current version takes effect. */
export const PRIVACY_POLICY_EFFECTIVE_DATE = "2026-12-21";

export const PRIVACY_POLICY_VERSION_LINE = `Version ${PRIVACY_POLICY_VERSION}, effective ${formatTermsEffectiveDate(PRIVACY_POLICY_EFFECTIVE_DATE)}`;

export const ICO_WEBSITE = "ico.org.uk";

export const ICO_HELPLINE = "0303 123 1113";

export const PRIVACY_POLICY_INTRO =
  "This policy explains what personal data Court Champs collects when you use the app or website, why, who we share it with and the choices you have.";

export const PRIVACY_POLICY: LegalSection[] = numberLegalSections([
  {
    id: "who-we-are",
    title: "Who we are",
    body: [
      `${COURT_CHAMPS_LEGAL_NAME} is the controller of your personal data. Contact us about privacy at ${COURT_CHAMPS_CONTACT_EMAIL}.`,
    ],
  },
  {
    id: "what-we-collect",
    title: "What we collect",
    body: [
      "Account details:",
      [
        "your name, username and email address",
        "your password, which is held by our sign-in provider and never seen by us, or the account ID from Apple or Google if you sign in with them",
      ],
      "Profile details you add: country and city, playing hand, profile photo, headline and bio. You choose whether your email is shown on your profile.",
      "What you do on Court Champs:",
      [
        "the clubs, leagues, tournaments and ladders you join or run",
        "your matches, scores, results, CP, medals and rankings, and your ladder home court",
        "chats with other players, videos you upload, reports, disputes and sportsmanship ratings you give and receive",
        "messages you send to Support or as Feedback",
      ],
    ],
  },
  {
    id: "device-data",
    title: "Location, camera and device data",
    body: [
      "Location: only with your permission, when you check in at a match court or confirm you live near a free ladder's courts.",
      "We store how far you were from the court, how accurate the reading was and when it was taken. We do not store your coordinates.",
      "Camera: used only to scan match check-in QR codes. Nothing is recorded. Photos: only the images you choose to upload.",
      "Push notifications: if you allow them, we store a notification token for your device. You can turn notifications off in your phone's settings.",
      "App Check: Apple App Attest and Google Play Integrity confirm requests come from the genuine Court Champs app, to protect accounts and stop abuse.",
    ],
  },
  {
    id: "app-events",
    title: "App events",
    body: [
      "The app uses Meta's SDK to measure how people find and use Court Champs.",
      "It sends Meta app installs and opens, and events such as signing up, creating or joining a competition or club, and reporting a game.",
      "We have turned off collection of your device's advertising ID. We do not show ads in the app.",
    ],
  },
  {
    id: "how-we-use-it",
    title: "How we use your data",
    body: [
      "To run your account and the competitions you take part in: matches, results, rankings, prizes and notifications. This is needed to provide the service you signed up for.",
      "To keep play fair and the service secure: check-ins, no-show and misconduct reports, disputes, strikes and abuse prevention. This is in our legitimate interests and those of other players.",
      "To answer Support requests and complaints, and to send account and competition emails.",
      "To understand how people find and use Court Champs, so we can improve it.",
      "To meet our legal obligations.",
    ],
  },
  {
    id: "what-others-see",
    title: "What other players and the public see",
    body: [
      "Your profile is public: name, username, photo, city and country, headline, bio, stats, medals and competitions. It can be seen in the app and on the Court Champs website.",
      "Your email is shown only if you choose to show it.",
      "Results, standings and videos in a competition can be seen by everyone who can view that competition.",
      "Opponents see whether you have checked in for your match. Critical sportsmanship tags are shown only to the player they are about.",
    ],
  },
  {
    id: "who-we-share-with",
    title: "Who we share it with",
    body: [
      "We do not sell your personal data. We share it only with the services that help us run Court Champs:",
      [
        "Google Firebase: sign-in, database, file storage, server functions and App Check",
        "Apple and Google: sign-in, if you use them, and delivering push notifications",
        "Expo: sending push notifications to your device",
        "Meta: app events, as described above",
        "our email provider, to send account and competition emails",
      ],
      "Payments (coming with paid ladders): card payments and prize payouts will go through a payment provider, which will also check your identity before paying a prize. This policy will be updated before payments start.",
      "We may also share data where the law requires it, or to protect players and the service.",
    ],
  },
  {
    id: "international-transfers",
    title: "Where your data is stored",
    body: [
      "Our database is hosted in Europe. Some of our providers also process data in other countries, including the United States.",
      "Where data leaves the UK, we rely on the safeguards UK law allows, such as adequacy regulations and the UK's approved data transfer agreements.",
    ],
  },
  {
    id: "how-long",
    title: "How long we keep it",
    body: [
      "We keep your data while your account is open.",
      "When you delete your account, we delete your profile, notifications, chats and sign-in account.",
      "Match results and competition records stay with the competitions they belong to, so other players' results and standings stay correct.",
      "Reports, disputes and payment records may be kept for longer where we need them to settle disputes, prevent abuse or meet legal obligations.",
    ],
  },
  {
    id: "your-rights",
    title: "Your rights",
    body: [
      "You can ask to see, correct or delete your personal data, to restrict or object to how we use it, or to get a copy to take elsewhere.",
      "Where we rely on your consent, such as location or notifications, you can withdraw it at any time in your phone's settings.",
      `To use these rights, email ${COURT_CHAMPS_CONTACT_EMAIL}. We will reply within one month.`,
      `You can complain to the Information Commissioner's Office (ICO) at ${ICO_WEBSITE} or on ${ICO_HELPLINE}. We would like the chance to help first, so please contact us.`,
    ],
  },
  {
    id: "deleting-your-account",
    title: "Deleting your account",
    body: [
      "You can delete your account in the app from Profile Settings, or on the Court Champs website from Delete Account.",
    ],
  },
  {
    id: "children",
    title: "Children",
    body: [
      "Court Champs is not meant for children under 13. Paid ladders are for over-18s only.",
    ],
  },
  {
    id: "security",
    title: "Security",
    body: [
      "Your data is protected by access rules that limit who can read and change it, and the app's requests are checked with App Check.",
      "No system is completely secure, so please keep your sign-in details private.",
    ],
  },
  {
    id: "changes",
    title: "Changes to this policy",
    body: [
      "We will update this policy when what we collect or how we use it changes, and tell you about material changes before they take effect.",
    ],
  },
]);
