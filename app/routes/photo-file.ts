import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createReadableStreamFromReadable } from "@react-router/node";
import { z } from "zod";
import { FORMATS, SIZES } from "~/lib/photo";
import { getPhoto, photoFile } from "~/lib/photos.server";
import { dataDir, db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/photo-file";

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const size = z.enum(SIZES).safeParse(params.size);
  if (!size.success) throw new Response(null, { status: 404 });
  const photo = getPhoto(db, { userId: context.get(userContext).id, treeId: params.treeId }, params.photoId);
  const file = photoFile(dataDir, photo, size.data);

  const headers = new Headers({
    // Kept by the phone, but shown only after the server has checked the session again.
    "cache-control": "private, no-cache",
    etag: `"${photo.id}-${size.data}"`,
  });
  if (request.headers.get("if-none-match") === headers.get("etag")) {
    return new Response(null, { status: 304, headers });
  }
  headers.set("content-length", String((await stat(file)).size));
  headers.set("content-type", size.data === "original" ? FORMATS[photo.format].mime : "image/webp");
  if (size.data === "original") {
    const name = `${photo.takenOn}-${photo.id.slice(0, 8)}.${FORMATS[photo.format].extension}`;
    headers.set("content-disposition", `attachment; filename="${name}"`);
  }
  return new Response(createReadableStreamFromReadable(createReadStream(file)), { headers });
}
