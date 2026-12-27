import { randomUUID } from "node:crypto";
import { z } from "zod";

/**
 * The page receives the identifier of the record before it is saved and sends it back.
 * When an answer is lost on the way, trying again then updates the same record
 * instead of creating a second one.
 */
export const newDraftId = () => randomUUID();

export function readDraftId(form: FormData) {
  const id = z.uuid().safeParse(form.get("draftId"));
  if (!id.success) throw new Response(null, { status: 400 });
  return id.data;
}
