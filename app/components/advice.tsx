import { useTranslation } from "react-i18next";
import { Link, useFetcher } from "react-router";
import type { Advice, adviseTree, GuideId } from "~/lib/advice";
import { LANGUAGE } from "~/lib/i18n";
import type { Style } from "~/lib/tree";
import type { action } from "~/routes/tree";
import { PART_PARAM } from "./tree-sheet";
import { secondaryButton, sectionTitle, textLink } from "./ui";

type Found = ReturnType<typeof adviseTree>["guide"];

const monthName = new Intl.DateTimeFormat(LANGUAGE, { month: "long", timeZone: "UTC" });
const list = new Intl.ListFormat(LANGUAGE);

/** "mars, août et septembre", or "de novembre à mars" when at least three months follow each other. */
export function writeMonths(months: number[]) {
  const name = (month: number) => monthName.format(Date.UTC(2026, month - 1));
  const runs: number[][] = [];
  for (const month of months) {
    const last = runs.at(-1);
    if (last && month === (last.at(-1)! % 12) + 1) last.push(month);
    else runs.push([month]);
  }
  return list.format(
    runs.flatMap((run) => {
      if (run.length < 3) return run.map(name);
      const first = name(run[0]);
      return `${/^[aeiou]/.test(first) ? "d’" : "de "}${first} à ${name(run.at(-1)!)}`;
    }),
  );
}

/** What to look at now, on the sheet of the tree. */
export function AdviceSummary({
  treeId,
  advice: { guide, now, style },
  hasSpecies,
}: {
  treeId: string;
  advice: { guide: Found; now: Advice[]; style: Style | null };
  hasSpecies: boolean;
}) {
  const { t } = useTranslation();
  const missing = hasSpecies ? "advice.unsupportedShort" : "advice.unknown";
  return (
    <section aria-labelledby="advice-title">
      <h2 id="advice-title" className={sectionTitle}>
        {t("advice.heading")}
      </h2>
      {guide?.sure ? (
        <>
          <p className="mt-1 text-muted">{t("advice.now")}</p>
          {now.length > 0 ? <AdviceList advice={now} /> : <p className="mt-3">{t("advice.nothingNow")}</p>}
        </>
      ) : guide ? (
        <ConfirmSpecies treeId={treeId} guide={guide} />
      ) : (
        <p className="mt-1 text-muted">{t(missing)}</p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link to={`/arbres/${treeId}/conseils`} className={secondaryButton}>
          {t("advice.whole")}
        </Link>
        {style && (
          <Link to={`/arbres/${treeId}/conseils#style`} className={textLink}>
            {t("advice.style", { style: t(`tree.style.${style}`) })}
          </Link>
        )}
      </div>
    </section>
  );
}

/** A name such as "pin" covers trees with different needs: one touch says which one it is. */
export function ConfirmSpecies({ treeId, guide }: { treeId: string; guide: NonNullable<Found> }) {
  const { t } = useTranslation();
  const species = t(`advice.guide.${guide.id}`);
  return (
    <>
      <p className="mt-1 mb-3 text-muted">{t("advice.vague", { species })}</p>
      <SpeciesButton treeId={treeId} guide={guide} label={t("advice.confirm", { species })} />
      {/* A whole load: on the sheet itself, only that opens the part to complete. */}
      <a href={`/arbres/${treeId}?${PART_PARAM}=species`} className={`${textLink} mt-1`}>
        {t("advice.notThis")}
      </a>
    </>
  );
}

export function SpeciesButton({
  treeId,
  guide: { id, scientificName },
  label,
}: {
  treeId: string;
  guide: { id: GuideId; scientificName: string };
  label: string;
}) {
  const { t } = useTranslation();
  const saving = useFetcher<typeof action>();
  const failed = saving.state === "idle" && saving.data && "notSaved" in saving.data;
  return (
    <saving.Form method="post" action={`/arbres/${treeId}`}>
      <input type="hidden" name="species" value={t(`advice.guide.${id}`)} />
      <input type="hidden" name="scientificName" value={scientificName} />
      <button type="submit" name="intent" value="identify" disabled={saving.state !== "idle"} className={secondaryButton}>
        {label}
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-danger">
          {t("tree.actionFailed")}
        </p>
      )}
    </saving.Form>
  );
}

/** Never without its certainty, nor its sources. */
export function AdviceList({
  advice,
  withMonths = false,
  repotted,
}: {
  advice: Advice[];
  withMonths?: boolean;
  /** Date of the last repotting. Not shown when undefined, said to be missing when null. */
  repotted?: string | null;
}) {
  const { t } = useTranslation();
  // The keys come from advice-data.ts. A test checks that each one has its texts.
  const text = (key: string, part: "title" | "text") => t(["advice.tips", key, part].join("."));
  return (
    <ul className="mt-3 max-w-2xl">
      {advice.map(({ key, certainty, sources, months, undated, stages, repotting }) => (
        <li key={key} className="border-t border-line/40 py-4">
          {withMonths && (
            <p className="text-sm text-muted first-letter:uppercase">
              {months ? writeMonths(months) : t(undated ? "advice.undated" : "advice.always")}
            </p>
          )}
          <h3 className="text-lg leading-snug font-semibold">{text(key, "title")}</h3>
          <p className="mt-1">{text(key, "text")}</p>
          {repotting && repotted !== undefined && (
            <p className="mt-1 font-medium">
              {repotted ? t("advice.lastRepotting", { date: repotted }) : t("advice.noRepotting")}
            </p>
          )}
          {stages && (
            <p className="mt-1 text-sm text-muted">
              {t("advice.forStages", {
                stages: list.format(stages.map((stage) => t(`tree.stage.${stage}`).toLowerCase())),
              })}
            </p>
          )}
          <details className="text-sm text-muted">
            <summary className="flex min-h-11 cursor-pointer items-center gap-2">
              <span className={certainty === "single" ? "underline underline-offset-4" : ""}>
                {t(`advice.certainty.${certainty}`)}
              </span>
              {certainty !== "single" && (
                <span className="underline underline-offset-4">{t("advice.sources", { count: sources.length })}</span>
              )}
            </summary>
            <ul>
              {sources.map(({ site, url }) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noreferrer" className={textLink}>
                    {site}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}
