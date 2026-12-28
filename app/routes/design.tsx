import { useState } from "react";
import { useTranslation } from "react-i18next";
import { data, Form, Link, redirect, useSearchParams } from "react-router";
import { BackLink } from "~/components/back-link";
import { DeleteForm } from "~/components/delete-form";
import { DesignStrip } from "~/components/design-strip";
import { SaveBar, useFields } from "~/components/form";
import { Icon } from "~/components/icon";
import { Marks, PenSample } from "~/components/marks";
import { field, iconButton, pageTitle, primaryButton, secondaryButton, sectionTitle, textLink } from "~/components/ui";
import { countMarks, type DesignFormValues, parseDesign, readDesignForm } from "~/lib/design";
import { deleteDesign, listDesigns, updateDesign } from "~/lib/designs.server";
import { keepFormOnFailure } from "~/lib/keep-form";
import { photoUrl } from "~/lib/photo";
import { dataDir, db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/design";

export async function loader({ params, context }: Route.LoaderArgs) {
  const designs = await listDesigns({ db, dataDir }, { userId: context.get(userContext).id, treeId: params.treeId });
  const design = designs.find(({ id }) => id === params.designId);
  if (!design) throw new Response(null, { status: 404 });
  return { designs, design };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const form = await request.formData();
  if (form.get("intent") === "delete") {
    deleteDesign(db, key, params.designId);
    return redirect(`/arbres/${params.treeId}`);
  }
  const values = readDesignForm(form);
  const { design, errors } = parseDesign(values);
  if (!design) return data({ values, errors }, { status: 422 });
  updateDesign(db, key, params.designId, design);
  return redirect(`/arbres/${params.treeId}/avenir/${params.designId}`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

export default function Design({ loaderData: { designs, design }, actionData, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  const { treeId, designId } = params;
  const editing = useSearchParams()[0].has("modifier");
  const [bare, setBare] = useState(false);
  const { name, notes, marks, ratio, photoId, photoDate } = design;
  if (editing) return <DesignForm key={designId} design={design} result={actionData} cancelTo={`/arbres/${treeId}/avenir/${designId}`} />;
  return (
    <>
      <title>{`${name} · ${t("app.name")}`}</title>
      <BackLink to={`/arbres/${treeId}`}>{t("design.back")}</BackLink>
      <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)] lg:gap-x-14">
        <div>
          {/* The same place for every future, so that going from one to another shows only what differs. */}
          <div className="@container -mx-5 mt-1 flex h-(--stage) justify-center bg-[#141210] [--stage:56svh] sm:mx-0 sm:rounded lg:[--stage:75svh]">
            <div
              className="relative my-auto"
              style={{ width: `min(100cqw, calc(var(--stage) * ${ratio}))`, aspectRatio: ratio }}
            >
              <img src={photoUrl(treeId, photoId, "ecran")} alt={t("design.photoOf", { date: photoDate })} className="size-full" />
              {!bare && <Marks marks={marks} ratio={ratio} />}
            </div>
          </div>
          <button type="button" onClick={() => setBare(!bare)} className={`${secondaryButton} mt-3`}>
            {t(bare ? "design.drawn" : "design.bare")}
          </button>
          {designs.length > 1 && (
            <div className="mt-4">
              <DesignStrip treeId={treeId} designs={designs} current={designId} />
            </div>
          )}
        </div>

        <div className="mt-6 lg:mt-0">
          <div className="flex items-start justify-between gap-4">
            <h1 className={`${pageTitle} min-w-0`}>{name}</h1>
            <Link to="?modifier" className={iconButton}>
              <Icon name="edit" />
              <span className="sr-only">{t("design.edit")}</span>
            </Link>
          </div>
          {notes && <p className="mt-3 whitespace-pre-wrap wrap-anywhere">{notes}</p>}
          <h2 className={`${sectionTitle} mt-6`}>{t("design.content")}</h2>
          <ul aria-label={t("design.content")} className="mt-3 space-y-2">
            {countMarks(marks).map(({ pen, count }) => (
              <li key={pen} className="flex items-center gap-3">
                <span className="rounded bg-[#4a4742] px-1.5 py-1">
                  <PenSample pen={pen} />
                </span>
                {t(`design.count.${pen}`, { count })}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-muted">
            {t("design.photoOf", { date: photoDate })} {t("design.intention")}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link to={`/arbres/${treeId}/avenir/nouveau?depuis=${designId}`} className={primaryButton}>
              <Icon name="draw" />
              {t("design.variant")}
            </Link>
            <Link to="dessin" className={textLink}>
              {t("design.redraw")}
            </Link>
          </div>
          <DeleteForm key={designId} label={t("design.delete")} question={t("design.confirmDelete")} />
        </div>
      </div>
    </>
  );
}

function DesignForm({
  design: { name, notes },
  result,
  cancelTo,
}: {
  design: { name: string; notes: string | null };
  result: Route.ComponentProps["actionData"];
  cancelTo: string;
}) {
  const { t } = useTranslation();
  const { values, errors, notSaved } = { values: undefined, errors: undefined, notSaved: false, ...result };
  const { form, input, row, heading } = useFields<DesignFormValues>("design", {
    values: values ?? { name, notes: notes ?? "" },
    errors,
    hints: ["notes"],
  });
  return (
    <Form ref={form} method="post" noValidate className="max-w-2xl">
      {heading(name)}
      <div className="mt-6 space-y-5">
        {row("name", <input {...input("name")} required />)}
        {row("notes", <textarea {...input("notes")} rows={5} className={`${field} py-3`} />)}
      </div>
      <SaveBar cancelTo={cancelTo} notSaved={notSaved} />
    </Form>
  );
}
