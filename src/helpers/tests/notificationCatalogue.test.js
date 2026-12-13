import {
  NOTIFICATION_AREAS,
  NOTIFICATION_CATALOGUE,
  NOTIFICATION_KEYS,
  findUnknownPlaceholders,
  getTemplatePlaceholders,
  isNotificationKey,
  renderDefaultNotification,
  renderNotification,
} from "../notificationCatalogue";
import { notificationTypes } from "../../schema";

const collectTypes = (node) =>
  typeof node === "string"
    ? [node]
    : Object.values(node).flatMap((child) => collectTypes(child));

const KNOWN_TYPES = new Set([
  ...collectTypes(notificationTypes.INFORMATION),
  ...collectTypes(notificationTypes.ACTION),
  notificationTypes.WELCOME.TYPE,
]);

const AREAS = new Set(Object.values(NOTIFICATION_AREAS));
const SENDERS = new Set(["app", "functions", "website"]);

describe.each(NOTIFICATION_KEYS)("%s", (key) => {
  const definition = NOTIFICATION_CATALOGUE[key];

  it("has a namespaced key, a known area, sender and route type", () => {
    expect(key).toMatch(/^[a-z][A-Za-z]*\.[a-z][A-Za-z]*$/);
    expect(AREAS.has(definition.area)).toBe(true);
    expect(definition.sentFrom.length).toBeGreaterThan(0);
    definition.sentFrom.forEach((sender) => expect(SENDERS.has(sender)).toBe(true));
    expect(KNOWN_TYPES.has(definition.type)).toBe(true);
    expect(definition.description.trim().length).toBeGreaterThan(10);
  });

  it("declares every placeholder it uses, and uses every one it declares", () => {
    const used = new Set([
      ...getTemplatePlaceholders(definition.message),
      ...getTemplatePlaceholders(definition.title ?? ""),
    ]);
    expect([...used].sort()).toEqual([...definition.vars].sort());
    expect(Object.keys(definition.example).sort()).toEqual([...definition.vars].sort());
  });

  it("renders its example with no placeholder left over", () => {
    const rendered = renderDefaultNotification(key, definition.example);
    expect(rendered.message).not.toMatch(/\{[A-Za-z]/);
    expect(rendered.title ?? "").not.toMatch(/\{[A-Za-z]/);
    expect(rendered.message.trim().length).toBeGreaterThan(0);
  });
});

describe("renderNotification", () => {
  const key = "ladderMatch.accepted";
  const vars = { name: "Sam", court: "Padel Social Club" };

  it("uses the catalogue wording with no edit", () => {
    expect(renderNotification(key, vars)).toEqual({
      key,
      type: notificationTypes.INFORMATION.LADDER_MATCH_ACCEPTED.TYPE,
      message: "Sam accepted your ladder match at Padel Social Club",
    });
  });

  it("uses an admin's edited title and message", () => {
    expect(
      renderNotification(key, vars, { title: "Match on", message: "{name} is in. See you at {court}!" }),
    ).toMatchObject({ title: "Match on", message: "Sam is in. See you at Padel Social Club!" });
  });

  it("falls back to the default when an edit uses a placeholder it can't fill", () => {
    expect(renderNotification(key, vars, { message: "{name} booked {slot}" }).message).toBe(
      "Sam accepted your ladder match at Padel Social Club",
    );
  });

  it("falls back to the default when an edit is blank", () => {
    expect(renderNotification(key, vars, { message: "  " }).message).toBe(
      "Sam accepted your ladder match at Padel Social Club",
    );
  });

  it("returns null when an admin has switched it off", () => {
    expect(renderNotification(key, vars, { enabled: false })).toBeNull();
  });

  it("ignores edits and the off switch on a notification that isn't editable", () => {
    expect(
      renderNotification(
        "account.broadcast",
        { title: "Hi", message: "Ladders are open" },
        { enabled: false, message: "Changed" },
      ),
    ).toMatchObject({ title: "Hi", message: "Ladders are open" });
  });
});

describe("findUnknownPlaceholders", () => {
  it("lists placeholders the notification can't fill", () => {
    expect(findUnknownPlaceholders("ladderMatch.accepted", "{name} at {court} on {slot}")).toEqual(["slot"]);
  });

  it("is empty for a valid edit", () => {
    expect(findUnknownPlaceholders("ladderMatch.accepted", "{name} at {court}")).toEqual([]);
  });
});

describe("isNotificationKey", () => {
  it("knows catalogue keys and nothing else", () => {
    expect(isNotificationKey("ladderMatch.accepted")).toBe(true);
    expect(isNotificationKey("ladderMatch.unknown")).toBe(false);
    expect(isNotificationKey("toString")).toBe(false);
    expect(isNotificationKey(undefined)).toBe(false);
  });
});
