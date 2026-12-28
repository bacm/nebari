import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { AdviceList, ConfirmSpecies, SpeciesButton } from "~/components/advice";
import { BackLink } from "~/components/back-link";
import { PART_PARAM } from "~/components/tree-sheet";
import { pageTitle, secondaryButton, sectionTitle } from "~/components/ui";
import { adviseTree, GUIDE_LIST } from "~/lib/advice";
import { lastRepotting } from "~/lib/events.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Part } from "~/lib/tree";
import { getTree } from "~/lib/trees.server";
import type { Route } from "./+types/advice";

export function loader({ params, context }: Route.LoaderArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const tree = getTree(db, key.userId, key.treeId);
  return {
    name: tree.name,
    hasSpecies: !!(tree.species || tree.scientificName),
    targetStyle: tree.targetStyle,
    hasPot: tree.container !== null || tree.potMaterial !== null || tree.substrate.length > 0,
    repotted: lastRepotting(db, key),
    advice: adviseTree(tree, new Date().getMonth() + 1),
    guides: GUIDE_LIST,
  };
}

export default function TreeAdvice({ loaderData: tree, params: { treeId } }: Route.ComponentProps) {
  const { t } = useTranslation();
  const name = tree.name || t("tree.unnamed");
  const { guide, now, other, style, pot } = tree.advice;
  const complete = (part: Part) => `/arbres/${treeId}?${PART_PARAM}=${part}`;

  return (
    <>
      <title>{`${t("advice.title", { name })} · ${t("app.name")}`}</title>
      <BackLink to={`/arbres/${treeId}`}>{t("journal.back")}</BackLink>
      <h1 className={pageTitle}>{t("advice.heading")}</h1>
      <p className="mt-1 text-muted wrap-anywhere">{name}</p>

      {guide?.sure ? (
        <>
          <p className="mt-4 max-w-2xl">
            <span className="font-medium">{t(`advice.guide.${guide.id}`)}</span> · <i>{guide.scientificName}</i>
          </p>
          <p className="mt-1 max-w-2xl text-sm text-muted">{t("advice.scope")}</p>
          <section className="mt-8">
            <h2 className={sectionTitle}>{t("advice.now")}</h2>
            {now.length > 0 ? (
              <AdviceList advice={now} repotted={tree.repotted} />
            ) : (
              <p className="mt-3">{t("advice.nothingNow")}</p>
            )}
          </section>
        </>
      ) : guide ? (
        <div className="mt-6 max-w-2xl">
          <ConfirmSpecies treeId={treeId} guide={guide} />
        </div>
      ) : (
        <div className="mt-6 max-w-2xl">
          <p>{t(tree.hasSpecies ? "advice.unsupported" : "advice.unknown")}</p>
          {tree.hasSpecies ? (
            <p className="mt-2 text-muted">
              {t("advice.covered")} : {tree.guides.map(({ id }) => t(`advice.guide.${id}`)).join(", ")}.
            </p>
          ) : (
            <>
              <p className="mt-6 font-medium">{t("advice.unknownAsk")}</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {tree.guides.map((one) => (
                  <li key={one.id}>
                    <SpeciesButton treeId={treeId} guide={one} label={t(`advice.guide.${one.id}`)} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      <section id="style" className="mt-12">
        <h2 className={sectionTitle}>
          {style.name ? t("advice.style", { style: t(`tree.style.${style.name}`) }) : t("advice.styleHeading")}
        </h2>
        {style.name && <p className="mt-1 text-sm text-muted">{t("advice.convention")}</p>}
        {(style.species || style.tips.length > 0) && (
          <AdviceList advice={[...(style.species ? [style.species] : []), ...style.tips]} />
        )}
        {!style.name && (
          <Missing
            text={tree.targetStyle ? t("advice.styleOther", { style: tree.targetStyle }) : t("advice.styleMissing")}
            link={tree.targetStyle ? undefined : { to: complete("training"), label: t("advice.styleAdd") }}
          />
        )}
      </section>

      <section className="mt-12">
        <h2 className={sectionTitle}>{t("advice.pot")}</h2>
        {pot.length > 0 ? (
          <AdviceList advice={pot} />
        ) : (
          <Missing
            text={t(tree.hasPot ? "advice.potNothing" : "advice.potMissing")}
            link={tree.hasPot ? undefined : { to: complete("pot"), label: t("advice.potAdd") }}
          />
        )}
      </section>

      {other.length > 0 && (
        <section className="mt-12">
          <h2 className={sectionTitle}>{t("advice.other")}</h2>
          <AdviceList advice={other} withMonths repotted={tree.repotted} />
        </section>
      )}
    </>
  );
}

function Missing({ text, link }: { text: string; link?: { to: string; label: string } }) {
  return (
    <>
      <p className="mt-2 max-w-2xl text-muted">{text}</p>
      {link && (
        <Link to={link.to} className={`${secondaryButton} mt-3`}>
          {link.label}
        </Link>
      )}
    </>
  );
}
