import { useTranslation } from "react-i18next";
import { Form, Link, redirect } from "react-router";
import { z } from "zod";
import { field, primaryButton, textLink } from "~/components/ui";
import { LANGUAGE } from "~/lib/i18n";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { STATUSES } from "~/lib/tree";
import { getTree, updateTree } from "~/lib/trees.server";
import type { Route } from "./+types/tree";

export function loader({ params, context }: Route.LoaderArgs) {
  const { priceCents, acquiredOn, birthYear, userId: _, ...tree } = getTree(
    db,
    context.get(userContext).id,
    params.treeId,
  );
  // Formatted here so that the server and the phone never disagree.
  return {
    ...tree,
    age: birthYear === null ? null : new Date().getFullYear() - birthYear,
    price:
      priceCents === null
        ? null
        : new Intl.NumberFormat(LANGUAGE, { style: "currency", currency: "EUR" }).format(priceCents / 100),
    acquiredOn:
      acquiredOn === null
        ? null
        : new Intl.DateTimeFormat(LANGUAGE, { dateStyle: "long", timeZone: "UTC" }).format(new Date(acquiredOn)),
  };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const status = z.enum(STATUSES).safeParse((await request.formData()).get("status"));
  if (!status.success) throw new Response(null, { status: 400 });
  updateTree(db, context.get(userContext).id, params.treeId, { status: status.data });
  return redirect(`/arbres/${params.treeId}`);
}

export default function Tree({ loaderData: tree }: Route.ComponentProps) {
  const { t } = useTranslation();
  const facts = [
    ["species", tree.species],
    ["scientificName", tree.scientificName && <i>{tree.scientificName}</i>],
    ["cultivar", tree.cultivar],
    ["ageKind", t(`tree.age.${tree.ageKind}`, { count: tree.age ?? 0 })],
    ["acquiredOn", tree.acquiredOn],
    ["origin", tree.origin],
    ["price", tree.price],
    ["location", tree.location],
    ["exposure", tree.exposure && t(`tree.exposure.${tree.exposure}`)],
    ["currentStyle", tree.currentStyle],
    ["targetStyle", tree.targetStyle],
  ] as const;

  return (
    <>
      <title>{`${tree.name} · ${t("app.name")}`}</title>
      <div className="flex items-start justify-between gap-4">
        <h1 className="min-w-0 font-serif text-3xl wrap-anywhere">{tree.name}</h1>
        <Link to="modifier" className={textLink}>
          {t("tree.edit")}
        </Link>
      </div>
      {tree.status !== "current" && <p className="mt-1 text-muted">{t(`tree.status.${tree.status}`)}</p>}

      {tree.stages.length > 0 && (
        <ul aria-label={t("tree.fields.stages")} className="mt-4 flex flex-wrap gap-2">
          {tree.stages.map((stage) => (
            <li key={stage} className="rounded-full border border-line px-3 py-1 text-sm">
              {t(`tree.stage.${stage}`)}
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-6">
        {facts.map(
          ([name, value]) =>
            value && (
              <div key={name} className="grid grid-cols-[9rem_1fr] gap-3 border-t border-line/40 py-3">
                <dt className="text-muted">{t(`tree.fields.${name}`)}</dt>
                <dd className="min-w-0 wrap-anywhere">{value}</dd>
              </div>
            ),
        )}
      </dl>

      {tree.notes && (
        <section className="mt-8">
          <h2 className="font-serif text-xl text-moss">{t("tree.fields.notes")}</h2>
          <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{tree.notes}</p>
        </section>
      )}

      <section className="mt-12 border-t border-line/40 pt-6">
        <h2 className="font-serif text-xl text-moss">{t("tree.status.title")}</h2>
        <p className="mt-1 text-sm text-muted">{t("tree.status.hint")}</p>
        <Form method="post" className="mt-4 flex items-end gap-3">
          <label className="grow">
            {t("tree.status.label")}
            <select key={tree.status} name="status" defaultValue={tree.status} className={field}>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {t(`tree.status.${status}`)}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className={primaryButton}>
            {t("tree.status.change")}
          </button>
        </Form>
      </section>
    </>
  );
}
