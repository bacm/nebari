import { useTranslation } from "react-i18next";
import { redirect } from "react-router";
import { DesignEditor } from "~/components/design-editor";
import { readMarks } from "~/lib/design";
import { getDesign, photoRatio, updateDesign } from "~/lib/designs.server";
import { keepWorkOnFailure } from "~/lib/keep-form";
import { photoUrl } from "~/lib/photo";
import { getPhoto } from "~/lib/photos.server";
import { dataDir, db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/design-draw";

export const handle = { wholeScreen: true };

export async function loader({ params, context }: Route.LoaderArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const { name, marks, photoId } = getDesign(db, key, params.designId);
  return { name, marks, photoId, ratio: await photoRatio(dataDir, getPhoto(db, key, photoId)) };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  updateDesign(db, key, params.designId, { marks: readMarks(await request.formData()) });
  return redirect(`/arbres/${params.treeId}/avenir/${params.designId}`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepWorkOnFailure(serverAction);
}

export default function DesignDraw({ loaderData, actionData, params: { treeId, designId } }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { name, marks, photoId, ratio } = loaderData;
  return (
    <>
      <title>{`${t("design.title", { name })} · ${t("app.name")}`}</title>
      <DesignEditor
        src={photoUrl(treeId, photoId, "ecran")}
        ratio={ratio}
        initial={marks}
        cancelTo={`/arbres/${treeId}/avenir/${designId}`}
        problem={actionData && ("signedOut" in actionData ? "signedOut" : "notSaved")}
      />
    </>
  );
}
