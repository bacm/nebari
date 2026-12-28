import { z } from "zod";
import { DAY } from "./event.ts";
import { isPastDay } from "./photo.ts";
import { normalize } from "./tree.ts";

// Codes are stored in the database: never rename one without a migration.
export const UNITS = ["cm", "mm"] as const;
export type Unit = (typeof UNITS)[number];

/** What can be measured, in the order shown. Each has one unit, so that its curve never mixes two. */
export const KIND_UNITS = {
  height: "cm",
  crownWidth: "cm",
  trunkDiameter: "cm",
  trunkCircumference: "cm",
  nebariDiameter: "cm",
  firstBranchHeight: "cm",
  leafLength: "mm",
  internodeLength: "mm",
  /** Has a name, and its own unit. */
  custom: null,
} as const satisfies Record<string, Unit | null>;
export type Kind = keyof typeof KIND_UNITS;
export const KINDS = Object.keys(KIND_UNITS) as [Kind, ...Kind[]];

/** Offered from the first measure. The others are one choice away. */
const USUAL: Kind[] = ["height", "crownWidth", "trunkDiameter", "nebariDiameter"];

export const METHODS = ["ruler", "tape", "caliper", "eye", "photo"] as const;
export type Method = (typeof METHODS)[number];

/** Never shown as an exact measure. */
export const isEstimate = (method: Method | null) => method === "eye" || method === "photo";

/** What a curve follows. Values taken at two points of the trunk cannot be compared. */
export type Subject = { kind: Kind; label: string | null; unit: Unit; point: string | null };

export const subjectKey = ({ kind, label, unit, point }: Subject) =>
  JSON.stringify([kind, normalize(label ?? ""), unit, normalize(point ?? "")]);

/** Hundredths of the unit, written "12,5". */
export const showNumber = (hundredths: number) => String(hundredths / 100).replace(".", ",");

const isNumber = (value: string) => /^\d{1,5}([.,]\d{1,2})?$/.test(value);
const toHundredths = (value: string) => Math.round(Number(value.replace(",", ".")) * 100);

const value = z
  .string()
  .trim()
  .refine((text) => isNumber(text) && toHundredths(text) > 0, "invalidValue")
  .transform(toHundredths);
const optionalText = z
  .string()
  .trim()
  .max(100, "tooLong")
  .transform((text) => text || null);
const measuredOn = z.iso.date("invalidDate");
const method = z.enum(["", ...METHODS]).transform((code) => code || null);

const measureForm = z.object({
  measuredOn,
  value,
  method,
  point: optionalText,
  uncertainty: z
    .string()
    .trim()
    .refine((text) => text === "" || isNumber(text), "invalidValue")
    .transform((text) => (text === "" ? null : toHundredths(text) || null)),
});

export type MeasureFormValues = Record<keyof z.input<typeof measureForm>, string>;
type Errors<Field extends string> = Partial<Record<Field, string>>;

const text = (form: FormData, name: string) => String(form.get(name) ?? "");

export function readMeasureForm(form: FormData) {
  return Object.fromEntries(
    Object.keys(measureForm.shape).map((name) => [name, text(form, name)]),
  ) as MeasureFormValues;
}

/** One measure being corrected. */
export function parseMeasure(values: MeasureFormValues, now: Date) {
  const result = measureForm.safeParse(values);
  const errors: Errors<keyof MeasureFormValues> = {};
  if (!result.success) {
    for (const issue of result.error.issues) errors[issue.path[0] as keyof MeasureFormValues] ??= issue.message;
    return { errors };
  }
  if (!isPastDay(result.data.measuredOn, now)) return { errors: { measuredOn: "future" } as typeof errors };
  return { measure: result.data };
}

/** One line of the form that records everything measured on a day. */
const ROW_FIELDS = ["id", "kind", "label", "unit", "point", "value", "other"] as const;
/** `other` is filled when the owner typed the whole line, and not only its value. */
export type Row = Record<(typeof ROW_FIELDS)[number], string>;
export type SessionValues = { measuredOn: string; method: string; rows: Row[] };
export type RowErrors = Errors<"label" | "point" | "value">;

export function readSession(form: FormData): SessionValues {
  const columns = ROW_FIELDS.map((name) => form.getAll(name).map(String));
  const { length } = columns[0];
  if (length > 200 || columns.some((column) => column.length !== length)) throw new Response(null, { status: 400 });
  const rows = columns[0].map(
    (_, line) => Object.fromEntries(ROW_FIELDS.map((name, index) => [name, columns[index][line]])) as Row,
  );
  return { measuredOn: text(form, "measuredOn"), method: text(form, "method"), rows };
}

export function parseSession({ rows, ...common }: SessionValues, now: Date) {
  const errors: Errors<"measuredOn"> = {};
  const day = measuredOn.safeParse(common.measuredOn);
  if (!day.success) errors.measuredOn = "invalidDate";
  else if (!isPastDay(day.data, now)) errors.measuredOn = "future";
  const how = method.safeParse(common.method);
  if (!how.success) throw new Response(null, { status: 400 });

  const rowErrors: Record<number, RowErrors> = {};
  const measures: (Subject & { id: string; value: number })[] = [];
  for (const [line, row] of rows.entries()) {
    if (!row.value.trim()) {
      // Something typed is never dropped silently.
      const typed = row.point.trim() || (row.kind === "custom" && row.label.trim());
      if (row.other && typed) rowErrors[line] = { value: "invalidValue" };
      continue;
    }
    const kind = z.enum(KINDS).safeParse(row.kind);
    const unit = z.enum(UNITS).safeParse(row.unit);
    const id = z.uuid().safeParse(row.id);
    if (!kind.success || !unit.success || !id.success) throw new Response(null, { status: 400 });
    const custom = kind.data === "custom";
    const [amount, label, point] = [value.safeParse(row.value), optionalText.safeParse(row.label), optionalText.safeParse(row.point)];
    const problems: RowErrors = {};
    if (!amount.success) problems.value = "invalidValue";
    if (!point.success) problems.point = "tooLong";
    if (custom && !label.success) problems.label = "tooLong";
    if (custom && label.success && !label.data) problems.label = "labelRequired";
    if (Object.keys(problems).length > 0) rowErrors[line] = problems;
    else {
      measures.push({
        id: id.data,
        kind: kind.data,
        label: custom ? label.data! : null,
        unit: KIND_UNITS[kind.data] ?? unit.data,
        point: point.data!,
        value: amount.data!,
      });
    }
  }
  if (measures.length === 0 && Object.keys(rowErrors).length === 0) rowErrors[0] = { value: "nothing" };
  if (errors.measuredOn || Object.keys(rowErrors).length > 0) return { errors, rowErrors };
  return { measures: measures.map((row) => ({ ...row, measuredOn: day.data!, method: how.data })) };
}

/** What to measure today: what this tree already follows, then the usual measures it does not have yet. */
export function subjectsToMeasure(followed: Subject[]): Subject[] {
  const missing = USUAL.filter((kind) => followed.every((subject) => subject.kind !== kind));
  return [
    ...followed,
    ...missing.map((kind) => ({ kind, label: null, unit: KIND_UNITS[kind]!, point: null })),
  ].sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
}

type Reading = { measuredOn: string; value: number };

/** What changed between two readings. The pace needs a year: a season of growth says nothing of the next one. */
export function growth(first: Reading, last: Reading) {
  const years = (Date.parse(last.measuredOn) - Date.parse(first.measuredOn)) / DAY / 365.25;
  const change = last.value - first.value;
  return { change, perYear: years >= 0.999 ? Math.round(change / years) || null : null };
}

/** Round values that frame a curve, at most five. The scale does not start at zero: a tree grows slowly. */
export function scale(values: number[]) {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  // Equal values still need some height.
  const span = Math.max(high - low, high * 0.05, 1);
  const power = 10 ** Math.floor(Math.log10(span / 2));
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * power).find((n) => span / n <= 3)!);
  const start = Math.floor(low / step) * step;
  const ticks = [start];
  while (ticks.at(-1)! < high || ticks.length < 2) ticks.push(ticks.at(-1)! + step);
  return ticks;
}
