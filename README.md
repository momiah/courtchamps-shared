# courtchamps-shared
Shared TypeScript types, domain constants, and helper functions for Court Champs (mobile app, Cloud Functions, admin website).

## Notifications

Every notification the app, functions or website sends is listed in
`src/helpers/notificationCatalogue.ts` under a permanent key (for example
`ladderMatch.accepted`), with its default title and message, the `{placeholders}`
it fills in, an example of each, where it is sent from and its route type.

The website admin panel lists the catalogue and lets staff edit a title or
message, or switch a notification off. Edits are saved in Firestore at
`notificationTemplates/{key}`. `renderNotification(key, vars, override)` applies
an edit when it is valid and falls back to the default otherwise.

To add a notification, add an entry to the catalogue and send it through
`renderNotification` with its key. The tests fail if an entry has an unused or
undeclared placeholder, a missing example, or an unknown area or route type.
Never change a key once it ships: admin edits are stored under it.
