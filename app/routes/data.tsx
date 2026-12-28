import { useTranslation } from "react-i18next";
import { BackLink } from "~/components/back-link";
import { pageTitle, primaryButton, sectionTitle } from "~/components/ui";
import { measureArchive } from "~/lib/archive.server";
import { LANGUAGE } from "~/lib/i18n";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/data";

export function loader({ context }: Route.LoaderArgs) {
  const { bytes, ...counts } = measureArchive(db, context.get(userContext).id);
  const megabytes = new Intl.NumberFormat(LANGUAGE, { maximumFractionDigits: 1 });
  return { ...counts, size: megabytes.format(bytes / 1_000_000) };
}

export default function Data({ loaderData: { trees, events, measures, designs, photos, size } }: Route.ComponentProps) {
  const { t } = useTranslation();
  return (
    <>
      <title>{`${t("data.title")} · ${t("app.name")}`}</title>
      <BackLink to="/">{t("trees.back")}</BackLink>
      <h1 className={pageTitle}>{t("data.title")}</h1>
      <ul className="mt-4 text-muted">
        <li>{t("data.trees", { count: trees })}</li>
        <li>{t("data.events", { count: events })}</li>
        <li>{t("data.measures", { count: measures })}</li>
        <li>{t("data.designs", { count: designs })}</li>
        <li>{t("data.photos", { count: photos, size })}</li>
      </ul>
      <section className="mt-8 max-w-2xl">
        <h2 className={sectionTitle}>{t("data.export")}</h2>
        <p className="mt-2">{t("data.exportHint")}</p>
        <p id="gps" className="mt-4 border-l-4 border-danger pl-4">
          {t("data.gps")}
        </p>
        <a href="/donnees/export" aria-describedby="gps" className={`${primaryButton} mt-6`}>
          {t("data.download")}
        </a>
      </section>
    </>
  );
}
