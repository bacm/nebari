import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { BackLink } from "~/components/back-link";
import { Icon } from "~/components/icon";
import { MeasureSeries } from "~/components/measure-series";
import { pageTitle, primaryButton } from "~/components/ui";
import { listSeries } from "~/lib/measures.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { getTree } from "~/lib/trees.server";
import type { Route } from "./+types/measures";

export function loader({ params, context }: Route.LoaderArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  return { name: getTree(db, key.userId, key.treeId).name, series: listSeries(db, key) };
}

export default function Measures({ loaderData: { series, ...tree }, params: { treeId } }: Route.ComponentProps) {
  const { t } = useTranslation();
  const name = tree.name || t("tree.unnamed");
  return (
    <>
      <title>{`${t("measure.title", { name })} · ${t("app.name")}`}</title>
      <BackLink to={`/arbres/${treeId}`}>{t("journal.back")}</BackLink>
      <h1 className={pageTitle}>{t("measure.heading")}</h1>
      <p className="mt-1 mb-5 text-muted wrap-anywhere">{name}</p>
      <Link to="nouvelles" className={primaryButton}>
        <Icon name="ruler" />
        {t("measure.add")}
      </Link>
      {series.length === 0 ? (
        <p className="mt-6 text-muted">{t("measure.empty")}</p>
      ) : (
        <div className="mt-10 grid gap-x-14 gap-y-14 lg:grid-cols-2">
          {series.map(({ key, ...rest }) => (
            <MeasureSeries key={key} treeId={treeId} series={{ key, ...rest }} />
          ))}
        </div>
      )}
    </>
  );
}
