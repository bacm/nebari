import { expect, test } from "vitest";
import { clockTime, EVENT_TYPES, parseEvent } from "~/lib/event";
import fr from "~/locales/fr.json";

const now = new Date("2026-06-15T10:00:00Z");
const base = { type: "watering", occurredAt: "2026-06-15T09:00", customType: "", description: "", objective: "" } as const;

test("AC-10: every type of the module B has a name on screen, plus a custom one", () => {
  expect(EVENT_TYPES).toHaveLength(25);
  expect(Object.keys(fr.event.type)).toEqual([...EVENT_TYPES]);
});

test("AC-10: a custom event needs a name, and only a custom event keeps it", () => {
  expect(parseEvent({ ...base, type: "custom" }, now).errors).toEqual({ customType: "customRequired" });
  expect(parseEvent({ ...base, type: "custom", customType: "Exposition" }, now).event?.customType).toBe("Exposition");
  expect(parseEvent({ ...base, customType: "Exposition" }, now).event?.customType).toBeNull();
});

test("AC-11: a date and a type are enough, and both are required", () => {
  expect(parseEvent(base, now).event).toMatchObject({ type: "watering", description: null, objective: null });
  const missing = parseEvent({ ...base, type: "" as "custom", occurredAt: "" }, now);
  expect(missing.errors).toEqual({ type: "required", occurredAt: "invalidDate" });
});

test("AC-12: accepts the past, and refuses the future whatever the time zone of the phone", () => {
  expect(parseEvent({ ...base, occurredAt: "1998-03-01T08:00" }, now).event?.occurredAt).toBe("1998-03-01T08:00");
  expect(parseEvent({ ...base, occurredAt: "2026-06-16T00:00:30" }, now).event?.occurredAt).toBe("2026-06-16T00:00");
  expect(parseEvent({ ...base, occurredAt: "2026-06-17T00:00" }, now).errors).toEqual({ occurredAt: "future" });
  expect(parseEvent({ ...base, occurredAt: "2026-02-30T08:00" }, now).errors).toEqual({ occurredAt: "invalidDate" });
});

test("clockTime gives the local time of the device", () => {
  expect(clockTime(new Date(2026, 0, 2, 3, 4))).toBe("2026-01-02T03:04");
});
