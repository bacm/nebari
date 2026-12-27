import { z } from "zod";
import { DAY } from "./event.ts";

// Codes are stored in the database: never rename one without a migration.
export const VIEWS = ["front", "back", "left", "right", "top", "nebari", "trunk", "detail"] as const;

/** File formats accepted, as named by sharp. HEIC, the default of the iPhone, is "heif". */
export const FORMATS = {
  jpeg: { extension: "jpg", mime: "image/jpeg" },
  heif: { extension: "heic", mime: "image/heic" },
  png: { extension: "png", mime: "image/png" },
  webp: { extension: "webp", mime: "image/webp" },
} as const;
export type Format = keyof typeof FORMATS;

export const MAX_PHOTO_BYTES = 50 * 1024 * 1024;

/** "miniature" for lists, "ecran" for one photo on the whole screen, "original" for the file received. */
export const SIZES = ["miniature", "ecran", "original"] as const;
export type Size = (typeof SIZES)[number];

export const photoUrl = (treeId: string, photoId: string, size: Size) =>
  `/arbres/${treeId}/photos/${photoId}/${size}`;

const photoForm = z.object({
  /** YYYY-MM-DD */
  takenOn: z.iso.date("invalidDate"),
  view: z
    .enum(["", ...VIEWS], "invalidView")
    .transform((value) => value || null),
});

export type PhotoFormValues = Record<keyof z.input<typeof photoForm>, string>;

export function readPhotoForm(form: FormData): PhotoFormValues {
  return { takenOn: String(form.get("takenOn") ?? ""), view: String(form.get("view") ?? "") };
}

export function parsePhoto(values: PhotoFormValues, now: Date) {
  const result = photoForm.safeParse(values);
  const errors: Partial<Record<keyof PhotoFormValues, string>> = {};
  if (!result.success) {
    for (const issue of result.error.issues) errors[issue.path[0] as keyof PhotoFormValues] ??= issue.message;
    return { errors };
  }
  if (!isPastDay(result.data.takenOn, now)) return { errors: { takenOn: "future" } as typeof errors };
  return { photo: result.data };
}

/** The server ignores the time zone of the phone, hence the margin of one day. */
export function isPastDay(day: string, now: Date) {
  return z.iso.date().safeParse(day).success && new Date(day).getTime() <= now.getTime() + DAY;
}
