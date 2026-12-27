import { z } from "zod";

// Codes are stored in the database: never rename one without a migration.
export const EVENT_TYPES = [
  "observation",
  "watering",
  "fertilizing",
  "repotting",
  "rootPruning",
  "structuralPruning",
  "maintenancePruning",
  "pinching",
  "wiring",
  "unwiring",
  "guyWiring",
  "defoliation",
  "layering",
  "grafting",
  "cuttings",
  "deadwood",
  "treatment",
  "exposureChange",
  "groundPlanting",
  "groundLifting",
  "potChange",
  "flowering",
  "fruiting",
  "growthReading",
  "custom",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export const DAY = 24 * 60 * 60 * 1000;

const optionalText = z
  .string()
  .trim()
  .max(10_000, "tooLong")
  .transform((value) => value || null);

const eventForm = z
  .object({
    /** The time shown by the clock where the tree is, without time zone: YYYY-MM-DDTHH:MM */
    occurredAt: z
      .string()
      .transform((value) => value.slice(0, 16))
      .refine((value) => z.iso.datetime({ local: true }).safeParse(value).success, "invalidDate"),
    type: z.enum(EVENT_TYPES, "required"),
    customType: z.string().trim().max(100, "tooLong"),
    description: optionalText,
    objective: optionalText,
  })
  .superRefine(({ type, customType }, ctx) => {
    if (type === "custom" && !customType) {
      ctx.addIssue({ code: "custom", path: ["customType"], message: "customRequired" });
    }
  });

export type EventFormValues = z.input<typeof eventForm>;

export function readEventForm(form: FormData) {
  return Object.fromEntries(
    Object.keys(eventForm.shape).map((field) => [field, String(form.get(field) ?? "")]),
  ) as EventFormValues;
}

export function readPhotoIds(form: FormData) {
  const ids = z.array(z.uuid()).max(1000).safeParse(form.getAll("photoIds"));
  if (!ids.success) throw new Response(null, { status: 400 });
  return ids.data;
}

export function parseEvent(values: EventFormValues, now: Date) {
  const result = eventForm.safeParse(values);
  const errors: Partial<Record<keyof EventFormValues, string>> = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      errors[issue.path[0] as keyof EventFormValues] ??= issue.message;
    }
    return { errors };
  }
  const { customType, ...event } = result.data;
  // The server ignores the time zone of the phone, hence the margin of one day.
  if (asDate(event.occurredAt).getTime() > now.getTime() + DAY) {
    errors.occurredAt = "future";
    return { errors };
  }
  return { event: { ...event, customType: event.type === "custom" ? customType : null } };
}

/** For display and comparison only: a clock time read as if it were UTC. */
export function asDate(clockTime: string) {
  return new Date(`${clockTime}Z`);
}

/** The time shown by the clock of this device. */
export function clockTime(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
