import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, redirect } from "react-router";
import { BackLink } from "~/components/back-link";
import { CompareStage } from "~/components/compare-stage";
import { pageTitle } from "~/components/ui";
import { choosePair } from "~/lib/compare";
import { photoUrl } from "~/lib/photo";
import { listPhotos } from "~/lib/photos.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/compare";

export function loader({ request, params, context }: Route.LoaderArgs) {
  const photos = listPhotos(db, { userId: context.get(userContext).id, treeId: params.treeId });
  const pair = choosePair(photos, new URL(request.url).searchParams.getAll("photo"));
  // Reached by its address, or after a photo was deleted.
  if (!pair) throw redirect(`/arbres/${params.treeId}/photos`);
  return { photos, ...pair };
}

export default function Compare({ loaderData: { photos, before, after }, params: { treeId } }: Route.ComponentProps) {
  const { t } = useTranslation();
  const [choosing, setChoosing] = useState<"before" | "after" | null>(null);
  const sides = { before, after };
  const kept = choosing === "before" ? after : before;
  const side = ({ id, date }: typeof before) => ({ src: photoUrl(treeId, id, "ecran"), date });
  return (
    <>
      <title>{`${t("compare.title")} · ${t("app.name")}`}</title>
      <BackLink to={`/arbres/${treeId}/photos`}>{t("photo.back")}</BackLink>
      <h1 className={`${pageTitle} mb-4`}>{t("compare.title")}</h1>
      {/* A new pair starts without the adjustment of the previous one. */}
      <CompareStage key={`${before.id} ${after.id}`} before={side(before)} after={side(after)} />

      <div className="mt-4 grid max-w-2xl grid-cols-2 gap-3">
        {(["before", "after"] as const).map((name) => (
          <button
            key={name}
            type="button"
            aria-expanded={choosing === name}
            onClick={() => setChoosing(choosing === name ? null : name)}
            className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl bg-surface p-2 text-left aria-expanded:outline-2 aria-expanded:outline-ink"
          >
            <img
              src={photoUrl(treeId, sides[name].id, "miniature")}
              alt=""
              className="size-12 shrink-0 rounded object-cover"
            />
            <span className="min-w-0">
              <span className="block font-medium">{t(`compare.${name}`)}</span>
              <span className="block text-sm text-muted">{sides[name].date}</span>
            </span>
          </button>
        ))}
      </div>
      {choosing && (
        <ul aria-label={t(`compare.choose.${choosing}`)} className="-mx-5 mt-2 flex gap-3 overflow-x-auto px-5 py-2">
          {photos
            .filter(({ id }) => id !== kept.id)
            .map((photo) => (
              <li key={photo.id} className="w-28 shrink-0">
                <Link
                  to={`?photo=${photo.id}&photo=${kept.id}`}
                  replace
                  preventScrollReset
                  onClick={() => setChoosing(null)}
                  aria-current={photo.id === sides[choosing].id ? "true" : undefined}
                  className="block rounded aria-[current]:outline-2 aria-[current]:outline-offset-2 aria-[current]:outline-ink"
                >
                  <img
                    src={photoUrl(treeId, photo.id, "miniature")}
                    alt=""
                    loading="lazy"
                    className="aspect-4/5 w-full rounded bg-surface object-cover"
                  />
                  <span className="mt-1 block text-sm">{photo.date}</span>
                  {photo.view && <span className="block text-sm text-muted">{t(`photo.view.${photo.view}`)}</span>}
                </Link>
              </li>
            ))}
        </ul>
      )}
    </>
  );
}
