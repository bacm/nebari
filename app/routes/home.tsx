import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Form, Link, useNavigation, useNavigationType, useSubmit } from "react-router";
import { Icon } from "~/components/icon";
import { field, pageTitle, primaryButton, textLink } from "~/components/ui";
import { photoUrl } from "~/lib/photo";
import { listCovers } from "~/lib/photos.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { listTrees } from "~/lib/trees.server";
import type { Route } from "./+types/home";

export function loader({ request, context }: Route.LoaderArgs) {
  const params = new URL(request.url).searchParams;
  const past = params.get("liste") === "sortis";
  const query = (params.get("q") ?? "").slice(0, 100);
  const userId = context.get(userContext).id;
  const covers = listCovers(db, userId);
  const trees = listTrees(db, userId, { past, query });
  return {
    past,
    query,
    trees: trees.map(({ id, name, species, scientificName, cultivar, status }) => ({
      id,
      name,
      status,
      coverId: covers.get(id),
      detail: [species ?? scientificName, cultivar].filter(Boolean).join(" · "),
    })),
  };
}

export default function Home({ loaderData: { past, query, trees } }: Route.ComponentProps) {
  const { t } = useTranslation();
  const submit = useSubmit();
  const idle = useNavigation().state === "idle";
  const typing = useNavigationType() === "REPLACE";
  const search = useRef<HTMLInputElement>(null);

  // The search can change without typing, with the back button for example. After typing, the
  // field is already ahead of the URL: copying the URL into it would drop the latest letters.
  useEffect(() => {
    if (idle && !typing && search.current) search.current.value = query;
  }, [idle, typing, query]);

  const title = t(past ? "trees.past" : "trees.title");
  const empty = query.trim()
    ? t("trees.noMatch", { query: query.trim() })
    : t(past ? "trees.pastEmpty" : "trees.empty");

  return (
    <>
      <title>{`${title} · ${t("app.name")}`}</title>
      <div className="flex items-center justify-between gap-4">
        <h1 className={`${pageTitle} min-w-0`}>{title}</h1>
        {!past && (
          <Link to="/arbres/nouveau" className={`${primaryButton} max-sm:w-12 max-sm:px-0`}>
            <Icon name="add" />
            <span className="max-sm:sr-only">{t("trees.add")}</span>
          </Link>
        )}
      </div>

      {(trees.length > 0 || query) && (
        <Form
          key={String(past)}
          role="search"
          className="mt-5 max-w-md"
          onChange={(event) => submit(event.currentTarget, { replace: true })}
        >
          {past && <input type="hidden" name="liste" value="sortis" />}
          <input
            ref={search}
            type="search"
            maxLength={100}
            name="q"
            defaultValue={query}
            aria-label={t("trees.search")}
            placeholder={t("trees.search")}
            autoComplete="off"
            className={field}
          />
        </Form>
      )}

      {trees.length === 0 ? (
        <p role="status" className="mt-6 text-muted">
          {empty}
        </p>
      ) : (
        // Every other tree hangs a little lower, on both columns of a phone and on the four of a computer.
        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 pb-10 sm:gap-x-6 lg:grid-cols-4">
          {trees.map((tree) => (
            <li key={tree.id} className="even:translate-y-10">
              <Link to={`/arbres/${tree.id}`} className="block">
                <img
                  src={tree.coverId ? photoUrl(tree.id, tree.coverId, "miniature") : "/tree.svg"}
                  alt=""
                  loading="lazy"
                  className="aspect-4/5 w-full rounded bg-surface object-cover"
                />
                <span className="mt-2.5 block text-lg leading-tight font-semibold wrap-anywhere">{tree.name || t("tree.unnamed")}</span>
                <span className="mt-0.5 block text-sm text-muted wrap-anywhere">
                  {[past && t(`tree.status.${tree.status}`), tree.detail].filter(Boolean).join(" · ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-8 flex flex-col items-start">
        <Link to={past ? "/" : "/?liste=sortis"} className={textLink}>
          {t(past ? "trees.back" : "trees.past")}
        </Link>
        <Link to="/donnees" className={textLink}>
          {t("data.title")}
        </Link>
      </div>
    </>
  );
}
