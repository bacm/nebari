import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { BackLink } from "~/components/back-link";
import { Icon } from "~/components/icon";
import { PhotoGrid } from "~/components/photo-grid";
import { PhotoButton, PhotoUploadStatus, useGallery } from "~/components/photo-upload";
import { pageTitle, secondaryButton, sectionTitle } from "~/components/ui";
import { listPhotos } from "~/lib/photos.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { getTree } from "~/lib/trees.server";
import type { Route } from "./+types/photos";

export function loader({ params, context }: Route.LoaderArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  return { name: getTree(db, key.userId, key.treeId).name, photos: listPhotos(db, key) };
}

export default function Photos({ loaderData: { photos: loaded, ...tree }, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { upload, photos } = useGallery(params.treeId, loaded);
  const name = tree.name || t("tree.unnamed");
  const title = t("photo.title", { name });
  // Without Map.groupBy, which older iPhones do not have.
  const years = new Map<string, typeof photos>();
  for (const photo of photos) {
    const year = photo.takenOn.slice(0, 4);
    years.set(year, [...(years.get(year) ?? []), photo]);
  }
  return (
    <>
      <title>{`${title} · ${t("app.name")}`}</title>
      <BackLink to={`/arbres/${params.treeId}`}>{t("journal.back")}</BackLink>
      <h1 className={pageTitle}>{t("photo.heading")}</h1>
      <p className="mt-1 mb-5 text-muted wrap-anywhere">{name}</p>
      <div className="flex flex-wrap gap-2.5">
        <PhotoButton upload={upload} />
        {photos.length > 1 && (
          <Link to={`/arbres/${params.treeId}/comparer`} className={secondaryButton}>
            <Icon name="compare" />
            {t("compare.open")}
          </Link>
        )}
      </div>
      <PhotoUploadStatus upload={upload} />
      {photos.length === 0 ? (
        <p className="mt-4 text-muted">{t("photo.empty")}</p>
      ) : (
        [...years].map(([year, photos], index) => (
          <section key={year} className="mt-8">
            <h2 className={`${sectionTitle} mb-3`}>{year}</h2>
            <PhotoGrid
              treeId={params.treeId}
              photos={photos}
              label={`${t("photo.heading")} ${year}`}
              featured={index === 0}
            />
          </section>
        ))
      )}
    </>
  );
}
