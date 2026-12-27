import { z } from "zod";
import { MAX_PHOTO_BYTES } from "~/lib/photo";
import { receiveDraft } from "~/lib/photos.server";
import { dataDir } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/draft-photo";

/** Receives the photo of a tree that is not saved yet, as the whole body. */
export async function action({ request, params, context }: Route.ActionArgs) {
  if (!z.uuid().safeParse(params.photoId).success) throw new Response(null, { status: 400 });
  if (Number(request.headers.get("content-length")) > MAX_PHOTO_BYTES) throw new Response(null, { status: 413 });
  await receiveDraft(dataDir, context.get(userContext).id, params.photoId, request.body);
  return Response.json({});
}
