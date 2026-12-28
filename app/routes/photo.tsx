import { useTranslation } from "react-i18next";
import { data, Form, Link, redirect } from "react-router";
import { BackLink } from "~/components/back-link";
import { DeleteForm } from "~/components/delete-form";
import { SaveBar, useFields } from "~/components/form";
import { textLink } from "~/components/ui";
import { hasDesigns } from "~/lib/designs.server";
import { keepFormOnFailure } from "~/lib/keep-form";
import { LANGUAGE } from "~/lib/i18n";
import { parsePhoto, type PhotoFormValues, photoUrl, readPhotoForm, VIEWS } from "~/lib/photo";
import { deletePhoto, getPhoto, listPhotos, updatePhoto } from "~/lib/photos.server";
import { dataDir, db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/photo";

export function loader({ params, context }: Route.LoaderArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const photo = getPhoto(db, key, params.photoId);
  const megabytes = new Intl.NumberFormat(LANGUAGE, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
  return {
    values: { takenOn: photo.takenOn, view: photo.view ?? "" } satisfies PhotoFormValues,
    dateAssumed: photo.dateAssumed,
    canCompare: listPhotos(db, key, 2).length > 1,
    drawnOn: hasDesigns(db, photo.id),
    eventId: photo.eventId,
    size: megabytes.format(photo.bytes / 1_000_000),
  };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const form = await request.formData();
  if (form.get("intent") === "delete") {
    await deletePhoto({ db, dataDir }, key, params.photoId);
    return redirect(`/arbres/${params.treeId}/photos`);
  }
  const values = readPhotoForm(form);
  const { photo, errors } = parsePhoto(values, new Date());
  if (!photo) return data({ values, errors }, { status: 422 });
  updatePhoto(db, key, params.photoId, photo);
  return redirect(`/arbres/${params.treeId}/photos`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

export default function Photo({ loaderData, actionData, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { treeId, photoId } = params;
  const { values, errors, notSaved } = { values: undefined, errors: undefined, notSaved: false, ...actionData };
  const { form, input, row, heading } = useFields<PhotoFormValues>("photo", {
    values: values ?? loaderData.values,
    errors,
    hints: loaderData.dateAssumed ? ["takenOn"] : [],
  });
  return (
    <>
      <BackLink to={`/arbres/${treeId}/photos`}>{t("photo.back")}</BackLink>
      <img
        src={photoUrl(treeId, photoId, "ecran")}
        alt={t("photo.one")}
        className="mt-2 mb-6 max-h-[75vh] max-w-full rounded"
      />
      <Form ref={form} method="post" noValidate className="max-w-2xl">
        {heading(t("photo.one"))}
        <div className="mt-6 space-y-5">
          {row("takenOn", <input {...input("takenOn")} type="date" required />)}
          {row(
            "view",
            <select {...input("view")}>
              <option value="">{t("photo.noView")}</option>
              {VIEWS.map((view) => (
                <option key={view} value={view}>
                  {t(`photo.view.${view}`)}
                </option>
              ))}
            </select>,
          )}
        </div>
        <div className="mt-6 flex flex-wrap gap-x-6">
          <Link to={`/arbres/${treeId}/avenir/nouveau?photo=${photoId}`} className={textLink}>
            {t("design.drawHere")}
          </Link>
          {loaderData.canCompare && (
            <Link to={`/arbres/${treeId}/comparer?photo=${photoId}`} className={textLink}>
              {t("compare.open")}
            </Link>
          )}
          {loaderData.eventId && (
            <Link to={`/arbres/${treeId}/journal/${loaderData.eventId}`} className={textLink}>
              {t("photo.event")}
            </Link>
          )}
          <a href={photoUrl(treeId, photoId, "original")} download className={textLink}>
            {t("photo.original", { size: loaderData.size })}
          </a>
        </div>
        <SaveBar cancelTo={`/arbres/${treeId}/photos`} notSaved={notSaved} />
      </Form>
      <DeleteForm
        label={t("photo.delete")}
        question={[
          t(loaderData.eventId ? "photo.confirmDeleteWithEvent" : "photo.confirmDelete"),
          loaderData.drawnOn && t("photo.confirmDeleteDesigns"),
        ]
          .filter(Boolean)
          .join(" ")}
      />
    </>
  );
}
