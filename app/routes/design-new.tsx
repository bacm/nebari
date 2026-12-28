import { useTranslation } from "react-i18next";
import { redirect } from "react-router";
import { DesignEditor } from "~/components/design-editor";
import { readMarks } from "~/lib/design";
import { createDesign, getDesign, photoRatio, photoToDrawOn } from "~/lib/designs.server";
import { newDraftId, readDraftId } from "~/lib/draft.server";
import i18n from "~/lib/i18n";
import { keepWorkOnFailure } from "~/lib/keep-form";
import { photoUrl } from "~/lib/photo";
import { getPhoto } from "~/lib/photos.server";
import { dataDir, db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { getTree } from "~/lib/trees.server";
import type { Route } from "./+types/design-new";

export const handle = { wholeScreen: true };

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const query = new URL(request.url).searchParams;
  const from = query.get("depuis");
  const original = from === null ? null : getDesign(db, key, from);
  const photoId = original?.photoId ?? query.get("photo") ?? photoToDrawOn(db, key)?.id;
  // Reached by its address: there is nothing to draw on yet.
  if (!photoId) throw redirect(`/arbres/${params.treeId}/photos`);
  return {
    name: getTree(db, key.userId, key.treeId).name,
    draftId: newDraftId(),
    photoId,
    ratio: await photoRatio(dataDir, getPhoto(db, key, photoId)),
    marks: original?.marks ?? [],
    from,
  };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const form = await request.formData();
  const id = readDraftId(form);
  const photoId = String(form.get("photoId"));
  createDesign(db, key, { id, photoId, marks: readMarks(form) }, (number) => i18n.t("design.defaultName", { number }));
  return redirect(`/arbres/${params.treeId}/avenir/${id}`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepWorkOnFailure(serverAction);
}

export default function DesignNew({ loaderData, actionData, params: { treeId } }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { name, draftId, photoId, ratio, marks, from } = loaderData;
  return (
    <>
      <title>{`${t("design.title", { name: name || t("tree.unnamed") })} · ${t("app.name")}`}</title>
      <DesignEditor
        src={photoUrl(treeId, photoId, "ecran")}
        ratio={ratio}
        initial={marks}
        cancelTo={from ? `/arbres/${treeId}/avenir/${from}` : `/arbres/${treeId}`}
        problem={actionData && ("signedOut" in actionData ? "signedOut" : "notSaved")}
        otherPhoto={`/arbres/${treeId}/photos`}
      >
        <input type="hidden" name="draftId" value={draftId} />
        <input type="hidden" name="photoId" value={photoId} />
      </DesignEditor>
    </>
  );
}
