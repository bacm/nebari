import { z } from "zod";
import { MAX_PHOTO_BYTES } from "~/lib/photo";
import { addPhoto } from "~/lib/photos.server";
import { dataDir, db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/photo-upload";

/** Receives one photo as the whole body, so that it goes to the disk without filling the memory. */
export async function action({ request, params, context }: Route.ActionArgs) {
  if (!z.uuid().safeParse(params.photoId).success) throw new Response(null, { status: 400 });
  if (Number(request.headers.get("content-length")) > MAX_PHOTO_BYTES) throw new Response(null, { status: 413 });
  await addPhoto(
    { db, dataDir },
    { userId: context.get(userContext).id, treeId: params.treeId },
    params.photoId,
    { body: request.body, today: new URL(request.url).searchParams.get("jour") ?? "" },
  );
  return new Response(null, { status: 204 });
}
