import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { DesignView } from "~/lib/designs.server";
import { photoUrl } from "~/lib/photo";
import { Marks } from "./marks";

/** The futures of a tree, next to each other. */
export function DesignStrip({ treeId, designs, current }: { treeId: string; designs: DesignView[]; current?: string }) {
  const { t } = useTranslation();
  return (
    <ul aria-label={t("design.heading")} className="-mx-5 flex gap-3 overflow-x-auto px-5 py-1 sm:mx-0 sm:px-1">
      {designs.map(({ id, name, photoId, marks, ratio }) => (
        <li key={id} className="shrink-0" style={{ width: `${Math.min(10, 12 * ratio)}rem` }}>
          <Link
            to={`/arbres/${treeId}/avenir/${id}`}
            // From one future to another, the page stays where it is and "back" returns to the tree.
            replace={current !== undefined}
            preventScrollReset={current !== undefined}
            aria-current={id === current ? "page" : undefined}
            className="block rounded aria-[current]:outline-2 aria-[current]:outline-offset-2 aria-[current]:outline-ink"
          >
            <span className="relative block overflow-hidden rounded bg-surface" style={{ aspectRatio: ratio }}>
              <img src={photoUrl(treeId, photoId, "miniature")} alt="" loading="lazy" className="size-full" />
              <Marks marks={marks} ratio={ratio} scale={0.6} />
            </span>
            <span className="mt-1.5 block truncate text-sm font-medium">{name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
