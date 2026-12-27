import { z } from "zod";
import { readSmallForm } from "~/lib/form.server";
import { readReducedDraft } from "~/lib/photos.server";
import { dataDir, openai } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { SpeciesAnswer } from "~/lib/species";
import { proposeSpecies } from "~/lib/species.server";
import type { Route } from "./+types/species";

const query = z.object({
  name: z.string().trim().max(100),
  photoId: z.union([z.uuid(), z.literal("")]),
});

/** Proposes species for a new tree, from its photo, its name or both. Saves nothing. */
export async function action({ request, context }: Route.ActionArgs) {
  const form = await readSmallForm(request);
  const asked = query.safeParse({ name: form.get("name") ?? "", photoId: form.get("photoId") ?? "" });
  if (!asked.success) throw new Response(null, { status: 400 });
  const { name, photoId } = asked.data;
  const photo = photoId ? await readReducedDraft(dataDir, context.get(userContext).id, photoId) : null;

  const none: SpeciesAnswer = { proposals: [], failed: true };
  if (!openai || (!photo && !name)) return Response.json(none);
  try {
    const found: SpeciesAnswer = { proposals: await proposeSpecies(openai, { photo, name }), failed: false };
    return Response.json(found);
  } catch (error) {
    // A tree can always be added without a proposal.
    console.error("No species proposed:", error instanceof Error ? `${error.name} ${error.message}` : error);
    return Response.json(none);
  }
}
