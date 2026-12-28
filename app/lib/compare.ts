import type { PhotoView } from "./photos.server.ts";

/**
 * The two photos to compare, oldest first, from photos sorted latest first. Without a choice:
 * the latest, and the oldest taken from the same side, since two sides of a tree do not compare.
 */
export function choosePair(photos: PhotoView[], ids: (string | null)[]) {
  const [chosen = photos[0], other] = [...new Set(ids)].flatMap((id) => photos.find((photo) => photo.id === id) ?? []);
  if (!chosen) return null;
  const rank = (photo: PhotoView) => photos.indexOf(photo);
  const partner = () => {
    const others = photos.filter((photo) => photo !== chosen);
    const alike = others.filter(({ view }) => view === chosen.view);
    const candidates = alike.length > 0 ? alike : others;
    // The oldest photo has nothing before it: it is compared with the latest.
    return candidates.findLast((photo) => rank(photo) > rank(chosen)) ?? candidates[0];
  };
  const second = other ?? partner();
  if (!second) return null;
  const [after, before] = [chosen, second].sort((a, b) => rank(a) - rank(b));
  return { before, after };
}

/** How the older photo is placed over the other one. x and y are parts of the width and height shown. */
export type Placement = { x: number; y: number; scale: number; angle: number };
export const UNMOVED: Placement = { x: 0, y: 0, scale: 1, angle: 0 };
export const SCALES = { min: 0.5, max: 3 };
export const ANGLES = { min: -30, max: 30 };

export type Point = { x: number; y: number };
const clamp = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, value));

export function limit({ x, y, scale, angle }: Placement): Placement {
  // Some of the photo always stays in sight, to be caught again.
  const edge = { min: -1, max: 1 };
  return { x: clamp(x, edge), y: clamp(y, edge), scale: clamp(scale, SCALES), angle: clamp(angle, ANGLES) };
}

/** The placement after one or two fingers moved: what is under them follows them. */
export function follow(placement: Placement, from: Point[], to: Point[], size: { width: number; height: number }) {
  const middle = (points: Point[]) => ({
    x: points.reduce((sum, { x }) => sum + x, 0) / points.length - size.width / 2,
    y: points.reduce((sum, { y }) => sum + y, 0) / points.length - size.height / 2,
  });
  const [start, end] = [middle(from), middle(to)];
  let { scale, angle } = placement;
  if (from.length > 1) {
    const [before, after] = [from, to].map(([a, b]) => ({ x: b.x - a.x, y: b.y - a.y }));
    scale *= Math.hypot(after.x, after.y) / Math.max(1, Math.hypot(before.x, before.y));
    let turn = ((Math.atan2(after.y, after.x) - Math.atan2(before.y, before.x)) * 180) / Math.PI;
    if (turn > 180) turn -= 360;
    if (turn < -180) turn += 360;
    angle += turn;
  }
  // Limited first, so that the photo does not slide when it can no longer grow or turn.
  ({ scale, angle } = limit({ ...placement, scale, angle }));
  const ratio = scale / placement.scale;
  const radians = ((angle - placement.angle) * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians) * ratio, Math.sin(radians) * ratio];
  const arm = { x: start.x - placement.x * size.width, y: start.y - placement.y * size.height };
  return limit({
    x: (end.x - (cos * arm.x - sin * arm.y)) / size.width,
    y: (end.y - (sin * arm.x + cos * arm.y)) / size.height,
    scale,
    angle,
  });
}
