import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { PhotoGrid } from "~/components/photo-grid";
import { PhotoUpload, useGallery } from "~/components/photo-upload";
import { textLink } from "~/components/ui";
import { listPhotos } from "~/lib/photos.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { getTree } from "~/lib/trees.server";
import type { Route } from "./+types/photos";

export function loader({ params, context }: Route.LoaderArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  return { name: getTree(db, key.userId, key.treeId).name, photos: listPhotos(db, key) };
}

export default function Photos({ loaderData: { name, photos: loaded }, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { upload, photos } = useGallery(params.treeId, loaded);
  const title = t("photo.title", { name });
  return (
    <>
      <title>{`${title} · ${t("app.name")}`}</title>
      <Link to={`/arbres/${params.treeId}`} className={textLink}>
        {t("journal.back")}
      </Link>
      <h1 className="mt-2 font-serif text-3xl wrap-anywhere">{title}</h1>
      <div className="my-4">
        <PhotoUpload upload={upload} />
      </div>
      {photos.length === 0 ? (
        <p className="text-muted">{t("photo.empty")}</p>
      ) : (
        <PhotoGrid treeId={params.treeId} photos={photos} />
      )}
    </>
  );
}
