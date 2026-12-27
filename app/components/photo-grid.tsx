import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { photoUrl } from "~/lib/photo";
import type { PhotoView } from "~/lib/photos.server";

export function PhotoGrid({ treeId, photos }: { treeId: string; photos: PhotoView[] }) {
  const { t } = useTranslation();
  return (
    <ul aria-label={t("photo.heading")} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {photos.map((photo) => (
        <li key={photo.id}>
          <Link to={`/arbres/${treeId}/photos/${photo.id}`} className="block">
            <img
              src={photoUrl(treeId, photo.id, "miniature")}
              alt=""
              loading="lazy"
              className="aspect-square w-full rounded-lg bg-surface object-cover"
            />
            <time dateTime={photo.takenOn} className="mt-1 block text-sm">
              {photo.date}
            </time>
            {photo.view && <span className="block text-sm text-muted">{t(`photo.view.${photo.view}`)}</span>}
            {photo.dateAssumed && <span className="block text-sm text-muted">{t("photo.checkDate")}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
