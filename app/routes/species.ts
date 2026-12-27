import { reducedPhotos } from "~/lib/photos.server";
import { dataDir, db, openai } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { SpeciesAnswer } from "~/lib/species";
import { proposeSpecies } from "~/lib/species.server";
import { getTree } from "~/lib/trees.server";
import type { Route } from "./+types/species";

/** Several angles help, but each photo has a cost. */
const MAX_PHOTOS = 3;

/** Proposes species for a tree, from its latest photos, its name or both. Saves nothing. */
export async function action({ params, context }: Route.ActionArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const { name } = getTree(db, key.userId, key.treeId);
  const answer: SpeciesAnswer = { proposals: [], from: "name", failed: true };
  if (!openai) return Response.json(answer);
  try {
    const photos = await reducedPhotos({ db, dataDir }, key, MAX_PHOTOS);
    if (photos.length > 0) answer.from = name ? "both" : "photos";
    if (photos.length > 0 || name) answer.proposals = await proposeSpecies(openai, { photos, name });
    answer.failed = false;
  } catch (error) {
    // The tree is there already: its species can wait.
    console.error("No species proposed:", error instanceof Error ? `${error.name} ${error.message}` : error);
  }
  return Response.json(answer);
}
