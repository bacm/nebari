import { z } from "zod";

// Codes are stored in the database: never rename one without a migration.
export const STAGES = [
  "seedling",
  "cutting",
  "youngPlant",
  "preBonsai",
  "nebariDevelopment",
  "trunkThickening",
  "primaryBranches",
  "ramification",
  "refinement",
  "mature",
] as const;
export const EXPOSURES = ["fullSun", "partialShade", "shade", "indoors"] as const;
export const AGE_KINDS = ["unknown", "estimated", "actual"] as const;
export const CONTAINERS = ["bonsaiPot", "nurseryPot", "trainingBox", "colander", "ground"] as const;
export const POT_SHAPES = ["rectangular", "oval", "round", "square", "cascade", "otherShape"] as const;
export const MATERIALS = ["unglazed", "glazed", "plastic", "wood", "otherMaterial"] as const;
export const SUBSTRATES = ["akadama", "pumice", "lava", "kiryu", "kanuma", "pottingSoil"] as const;
/** The styles Nebari has advice for. The style of a tree is a free text: any other can be typed. */
export const STYLES = [
  "Moyogi",
  "Chokkan",
  "Shakan",
  "Kengai",
  "Han-kengai",
  "Bunjingi",
  "Hokidachi",
  "Fukinagashi",
] as const;
export const STATUSES = ["current", "sold", "given", "lost", "archived"] as const;

export type Stage = (typeof STAGES)[number];
export type Exposure = (typeof EXPOSURES)[number];
export type Container = (typeof CONTAINERS)[number];
export type Material = (typeof MATERIALS)[number];
export type Substrate = (typeof SUBSTRATES)[number];
export type Style = (typeof STYLES)[number];
export type AgeKind = (typeof AGE_KINDS)[number];
export type Status = (typeof STATUSES)[number];

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "tooLong")
    .transform((value) => value || null);

const optionalDate = z
  .string()
  .trim()
  .refine((value) => value === "" || z.iso.date().safeParse(value).success, "invalidDate")
  .transform((value) => value || null);

/** Accepts "45", "45,50" or "1 200.5" and returns cents. */
const optionalPrice = z
  .string()
  .transform((value) => value.replace(/\s/g, "").replace(",", "."))
  .refine((value) => value === "" || /^\d{1,7}(\.\d{1,2})?$/.test(value), "invalidPrice")
  .transform((value) => (value === "" ? null : Math.round(Number(value) * 100)));

/** Accepts centimetres such as "25" or "25,5" and returns millimetres. */
const optionalSize = z
  .string()
  .transform((value) => value.trim().replace(",", "."))
  .refine((value) => value === "" || (/^\d{1,3}(\.\d)?$/.test(value) && Number(value) > 0), "invalidSize")
  .transform((value) => (value === "" ? null : Math.round(Number(value) * 10)));

const optionalChoice = <Codes extends readonly [string, ...string[]]>(codes: Codes) =>
  z.union([z.enum(codes), z.literal("").transform(() => null)]);

const treeForm = z
  .object({
    /** Empty for a tree added with photos and not named yet. */
    name: z.string().trim().max(100, "tooLong"),
    species: optionalText(100),
    scientificName: optionalText(100),
    cultivar: optionalText(100),
    acquiredOn: optionalDate,
    origin: optionalText(200),
    price: optionalPrice,
    location: optionalText(200),
    exposure: optionalChoice(EXPOSURES),
    container: optionalChoice(CONTAINERS),
    potShape: optionalChoice(POT_SHAPES),
    potLength: optionalSize,
    potWidth: optionalSize,
    potHeight: optionalSize,
    potMaterial: optionalChoice(MATERIALS),
    substrate: z.array(z.enum(SUBSTRATES)),
    potNotes: optionalText(500),
    ageKind: z.enum(AGE_KINDS),
    age: z.string().trim(),
    currentStyle: optionalText(100),
    targetStyle: optionalText(100),
    stages: z.array(z.enum(STAGES)),
    notes: optionalText(10_000),
  })
  .superRefine(({ ageKind, age }, ctx) => {
    if (ageKind !== "unknown" && !/^\d{1,4}$/.test(age)) {
      ctx.addIssue({ code: "custom", path: ["age"], message: "invalidAge" });
    }
  });

export type TreeField = keyof z.input<typeof treeForm>;
export type TreeFormValues = z.input<typeof treeForm>;

/** What the form shows, as text. Unknown codes sent by hand are caught by the schema. */
export function readTreeForm(form: FormData) {
  const values = Object.fromEntries(
    Object.keys(treeForm.shape).map((field) => [field, String(form.get(field) ?? "")]),
  ) as Record<string, unknown>;
  values.stages = form.getAll("stages").map(String);
  values.substrate = form.getAll("substrate").map(String);
  return values as TreeFormValues;
}

/** The sheet is completed one part at a time, whenever the owner wants. */
export const PARTS = {
  species: ["species", "scientificName", "cultivar"],
  origin: ["acquiredOn", "origin", "price"],
  age: ["ageKind", "age"],
  place: ["location", "exposure"],
  pot: [
    "container",
    "potShape",
    "potLength",
    "potWidth",
    "potHeight",
    "potMaterial",
    "substrate",
    "potNotes",
  ],
  training: ["currentStyle", "targetStyle", "stages"],
  notes: ["notes"],
} as const satisfies Record<string, TreeField[]>;
export type Part = keyof typeof PARTS;
export const PART_NAMES = Object.keys(PARTS) as [Part, ...Part[]];

/** Millimetres as centimetres, the way they are typed. */
export const centimetres = (size: number) => String(size / 10).replace(".", ",");

/** A tree as its form shows it, so that a part can be changed without touching the others. */
export function treeValues(tree: ParsedTree, currentYear: number): TreeFormValues {
  return {
    name: tree.name,
    species: tree.species ?? "",
    scientificName: tree.scientificName ?? "",
    cultivar: tree.cultivar ?? "",
    acquiredOn: tree.acquiredOn ?? "",
    origin: tree.origin ?? "",
    price: tree.priceCents === null ? "" : (tree.priceCents / 100).toFixed(2).replace(".", ","),
    location: tree.location ?? "",
    exposure: tree.exposure ?? "",
    container: tree.container ?? "",
    potShape: tree.potShape ?? "",
    potLength: tree.potLength === null ? "" : centimetres(tree.potLength),
    potWidth: tree.potWidth === null ? "" : centimetres(tree.potWidth),
    potHeight: tree.potHeight === null ? "" : centimetres(tree.potHeight),
    potMaterial: tree.potMaterial ?? "",
    substrate: tree.substrate,
    potNotes: tree.potNotes ?? "",
    ageKind: tree.ageKind,
    age: tree.birthYear === null ? "" : String(currentYear - tree.birthYear),
    currentStyle: tree.currentStyle ?? "",
    targetStyle: tree.targetStyle ?? "",
    stages: tree.stages,
    notes: tree.notes ?? "",
  };
}

type ParsedTree = NonNullable<ReturnType<typeof parseTree>["tree"]>;

export function parseTree(values: TreeFormValues, currentYear: number) {
  const result = treeForm.safeParse(values);
  if (!result.success) {
    const errors: Partial<Record<TreeField, string>> = {};
    for (const issue of result.error.issues) {
      errors[issue.path[0] as TreeField] ??= issue.message;
    }
    return { errors };
  }
  const { age, price, ...tree } = result.data;
  return {
    tree: {
      ...tree,
      priceCents: price,
      // An age goes out of date, a year does not.
      birthYear: tree.ageKind === "unknown" ? null : currentYear - Number(age),
    },
  };
}

/** Case and accents never matter in a search. */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

const dateFormat = new Intl.DateTimeFormat("fr", { dateStyle: "long", timeZone: "UTC" });

/** A YYYY-MM-DD day, written out. */
export const longDate = (day: string) => dateFormat.format(new Date(day));
