import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { photoUrl } from "~/lib/photo";
import type { PhotoView } from "~/lib/photos.server";

export function PhotoGrid({
  treeId,
  photos,
  label,
  featured = false,
}: {
  treeId: string;
  photos: PhotoView[];
  label: string;
  /** Shows the first photo larger than the others. */
  featured?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ul aria-label={label} className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4">
      {photos.map((photo, index) => {
        const large = featured && index === 0;
        return (
          <li key={photo.id} className={large ? "col-span-2 sm:row-span-2" : ""}>
            <Link to={`/arbres/${treeId}/photos/${photo.id}`} className="block">
              <img
                src={photoUrl(treeId, photo.id, large ? "ecran" : "miniature")}
                alt=""
                loading="lazy"
                className={`w-full rounded bg-surface object-cover ${large ? "aspect-square" : "aspect-4/5"}`}
              />
              <time dateTime={photo.takenOn} className="mt-1.5 block text-sm">
                {photo.date}
              </time>
              {photo.view && <span className="block text-sm text-muted">{t(`photo.view.${photo.view}`)}</span>}
              {photo.dateAssumed && <span className="block text-sm text-muted">{t("photo.checkDate")}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
