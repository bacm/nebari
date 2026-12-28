import { z } from "zod";
import type { Point } from "./compare.ts";

// Codes are stored in the database: never rename one without a migration.
export const PENS = ["keep", "cut", "wire", "silhouette"] as const;
export type Pen = (typeof PENS)[number];

/** Points are stored in ten-thousandths of the width and height of the photo, whatever its size on the screen. */
export const FULL = 10_000;
const MAX_POINTS = 500;
const MAX_MARKS = 300;

const coordinate = z.int().min(0).max(FULL);
export const marksSchema = z
  .array(
    z.strictObject({
      pen: z.enum(PENS),
      points: z.array(z.tuple([coordinate, coordinate])).min(2).max(MAX_POINTS),
    }),
  )
  .max(MAX_MARKS);

export type Mark = z.infer<typeof marksSchema>[number];
type Spot = Mark["points"][number];

/** The page only sends what it drew: anything else is not a mistake of the person. */
export function readMarks(form: FormData) {
  let sent: unknown;
  try {
    sent = JSON.parse(String(form.get("marks")));
  } catch {
    throw new Response(null, { status: 400 });
  }
  const marks = marksSchema.safeParse(sent);
  if (!marks.success) throw new Response(null, { status: 400 });
  return marks.data;
}

const designForm = z.object({
  name: z.string().trim().min(1, "required").max(100, "tooLong"),
  notes: z
    .string()
    .trim()
    .max(5000, "tooLong")
    .transform((value) => value || null),
});
export type DesignFormValues = Record<keyof z.input<typeof designForm>, string>;

export function readDesignForm(form: FormData): DesignFormValues {
  return { name: String(form.get("name") ?? ""), notes: String(form.get("notes") ?? "") };
}

export function parseDesign(values: DesignFormValues) {
  const result = designForm.safeParse(values);
  if (result.success) return { design: result.data };
  const errors: Partial<Record<keyof DesignFormValues, string>> = {};
  for (const issue of result.error.issues) errors[issue.path[0] as keyof DesignFormValues] ??= issue.message;
  return { errors };
}

/** How many marks of each pen, for the pens that were used. */
export function countMarks(marks: Mark[]) {
  return PENS.map((pen) => ({ pen, count: marks.filter((mark) => mark.pen === pen).length })).filter(
    ({ count }) => count > 0,
  );
}

/** Distance from a point to a segment. */
function distance(point: Point, from: Point, to: Point) {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const length = dx * dx + dy * dy;
  const along = length && Math.min(1, Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / length));
  return Math.hypot(point.x - from.x - along * dx, point.y - from.y - along * dy);
}

/** Ramer-Douglas-Peucker: keeps the points without which the line would move by more than `tolerance`. */
function simplify(line: Point[], tolerance: number): Point[] {
  const kept = new Set([0, line.length - 1]);
  const parts = [[0, line.length - 1]];
  for (let part = parts.pop(); part; part = parts.pop()) {
    const [first, last] = part;
    let [farthest, gap] = [0, tolerance];
    for (let index = first + 1; index < last; index++) {
      const away = distance(line[index], line[first], line[last]);
      if (away > gap) [farthest, gap] = [index, away];
    }
    if (farthest === 0) continue;
    kept.add(farthest);
    parts.push([first, farthest], [farthest, last]);
  }
  return line.filter((_, index) => kept.has(index));
}

/** On the screen, in pixels: a shorter line is a finger that slipped. */
const SHORTEST = 8;

/** The mark left by a finger, from its path in pixels on a photo shown at this size. Null for a mere touch. */
export function toMark(pen: Pen, path: Point[], size: { width: number; height: number }): Mark | null {
  const [start] = path;
  if (!path.some(({ x, y }) => Math.hypot(x - start.x, y - start.y) >= SHORTEST)) return null;
  let line = path;
  for (let tolerance = 0.7; line === path || line.length > MAX_POINTS; tolerance *= 2) line = simplify(path, tolerance);
  const place = (value: number, whole: number) => Math.round(Math.min(1, Math.max(0, value / whole)) * FULL);
  return { pen, points: line.map(({ x, y }): Spot => [place(x, size.width), place(y, size.height)]) };
}

export const canAdd = (marks: Mark[]) => marks.length < MAX_MARKS;

/** The latest mark under a finger, or -1. `reach` is in pixels, like the size of the photo on the screen. */
export function markAt(marks: Mark[], at: Point, size: { width: number; height: number }, reach: number) {
  let [found, nearest] = [-1, reach];
  marks.forEach(({ pen, points }, index) => {
    const line = points.map(([x, y]) => ({ x: (x / FULL) * size.width, y: (y / FULL) * size.height }));
    if (pen === "silhouette") line.push(line[0]);
    for (let end = 1; end < line.length; end++) {
      const away = distance(at, line[end - 1], line[end]);
      if (away <= nearest) [found, nearest] = [index, away];
    }
  });
  return found;
}

/** Width of the picture in the units of `markPath`. */
export const UNITS_WIDE = 1000;

/** A mark as an SVG path, rounded at each point. `ratio` is the width of the photo divided by its height. */
export function markPath({ pen, points }: Mark, ratio: number) {
  const round = (value: number) => Math.round(value * 10) / 10;
  const spots = points.map(([x, y]) => [(x / FULL) * UNITS_WIDE, ((y / FULL) * UNITS_WIDE) / ratio]);
  const show = ([x, y]: number[]) => `${round(x)} ${round(y)}`;
  const middle = ([ax, ay]: number[], [bx, by]: number[]) => [(ax + bx) / 2, (ay + by) / 2];
  if (pen === "silhouette") {
    const next = (index: number) => spots[(index + 1) % spots.length];
    const curves = spots.map((_, index) => `Q${show(next(index))} ${show(middle(next(index), next(index + 1)))}`);
    return `M${show(middle(spots[0], next(0)))}${curves.join("")}Z`;
  }
  const curves = spots
    .slice(1, -1)
    .map((spot, index) => `Q${show(spot)} ${show(index === spots.length - 3 ? spots.at(-1)! : middle(spot, spots[index + 2]))}`);
  return `M${show(spots[0])}${curves.join("") || `L${show(spots.at(-1)!)}`}`;
}

/** Where the photo is shown: moved by x and y pixels from the middle of the screen, then enlarged. */
export type Zoom = { x: number; y: number; scale: number };
export const WHOLE: Zoom = { x: 0, y: 0, scale: 1 };
const MAX_SCALE = 6;

/** Enlarges by `factor` around `from`, which ends under `to`. Points are in pixels from the middle of the screen. */
export function zoomBy(
  zoom: Zoom,
  factor: number,
  from: Point,
  to: Point,
  photo: { width: number; height: number },
): Zoom {
  const scale = Math.min(MAX_SCALE, Math.max(1, zoom.scale * factor));
  const ratio = scale / zoom.scale;
  // The photo always covers the middle of the screen, so it cannot be lost.
  const within = (value: number, length: number) => {
    const margin = ((scale - 1) * length) / 2;
    return Math.min(margin, Math.max(-margin, value));
  };
  return {
    x: within(to.x - (from.x - zoom.x) * ratio, photo.width),
    y: within(to.y - (from.y - zoom.y) * ratio, photo.height),
    scale,
  };
}
