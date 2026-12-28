import { expect, test } from "vitest";
import { choosePair, follow, limit, UNMOVED } from "~/lib/compare";
import type { PhotoView } from "~/lib/photos.server";

/** Latest first, as the gallery gives them. */
const gallery = (...views: PhotoView["view"][]) =>
  views.map((view, index) => ({ id: String(index), view }) as PhotoView);
const pair = (photos: PhotoView[], ...ids: string[]) => {
  const chosen = choosePair(photos, ids);
  return chosen && [chosen.before.id, chosen.after.id];
};

test("AC-23: the latest photo is compared with the oldest one of the same side", () => {
  expect(pair(gallery("front", "nebari", "front", "front", "back"))).toEqual(["3", "0"]);
  expect(pair(gallery("front", "nebari", "back"))).toEqual(["2", "0"]);
  expect(pair(gallery(null, null, null))).toEqual(["2", "0"]);
  expect(pair(gallery("front"))).toBeNull();
  expect(pair(gallery())).toBeNull();
});

test("AC-23: chosen photos are always shown oldest first", () => {
  const photos = gallery(null, null, null, null);
  expect(pair(photos, "1", "2")).toEqual(["2", "1"]);
  expect(pair(photos, "2", "1")).toEqual(["2", "1"]);
  expect(pair(photos, "1")).toEqual(["3", "1"]);
  expect(pair(photos, "3")).toEqual(["3", "0"]);
  // Deleted since, or twice the same.
  expect(pair(photos, "gone", "1")).toEqual(["3", "1"]);
  expect(pair(photos, "1", "1")).toEqual(["3", "1"]);
});

const size = { width: 200, height: 400 };

test("AC-25: one finger moves the photo", () => {
  expect(follow(UNMOVED, [{ x: 10, y: 10 }], [{ x: 30, y: 50 }], size)).toEqual({ x: 0.1, y: 0.1, scale: 1, angle: 0 });
});

test("AC-25: what is under two fingers stays under them", () => {
  const from = [{ x: 40, y: 60 }, { x: 120, y: 90 }];
  const to = [{ x: 30, y: 80 }, { x: 140, y: 150 }];
  const start = { x: 0.05, y: -0.1, scale: 1.2, angle: 5 };
  const end = follow(start, from, to, size);
  // Where a point of the photo is shown, and the point of the photo shown somewhere.
  const turn = ({ x, y }: { x: number; y: number }, angle: number, ratio: number) => {
    const radians = (angle * Math.PI) / 180;
    return {
      x: (x * Math.cos(radians) - y * Math.sin(radians)) * ratio,
      y: (x * Math.sin(radians) + y * Math.cos(radians)) * ratio,
    };
  };
  from.forEach((finger, index) => {
    const arm = { x: finger.x - 100 - start.x * 200, y: finger.y - 200 - start.y * 400 };
    const onPhoto = turn(arm, -start.angle, 1 / start.scale);
    const shown = turn(onPhoto, end.angle, end.scale);
    expect(shown.x + 100 + end.x * 200).toBeCloseTo(to[index].x);
    expect(shown.y + 200 + end.y * 400).toBeCloseTo(to[index].y);
  });
});

test("AC-25: the photo can neither vanish nor be lost out of the picture", () => {
  expect(limit({ x: 9, y: -9, scale: 0, angle: 90 })).toEqual({ x: 1, y: -1, scale: 0.5, angle: 30 });
  const pinched = follow(UNMOVED, [{ x: 0, y: 200 }, { x: 200, y: 200 }], [{ x: 99, y: 200 }, { x: 101, y: 200 }], size);
  expect(pinched).toEqual({ x: 0, y: 0, scale: 0.5, angle: 0 });
  // Two fingers at the same place.
  const spread = follow(UNMOVED, [{ x: 5, y: 5 }, { x: 5, y: 5 }], [{ x: 0, y: 5 }, { x: 9, y: 5 }], size);
  expect(Object.values(spread).every(Number.isFinite)).toBe(true);
});
