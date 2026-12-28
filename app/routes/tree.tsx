import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { data, Form, Link, useFetcher, useNavigation, useSearchParams } from "react-router";
import { z } from "zod";
import { AdviceSummary } from "~/components/advice";
import { DesignStrip } from "~/components/design-strip";
import { EventList } from "~/components/event-list";
import { Icon } from "~/components/icon";
import { Identify } from "~/components/identify";
import { MeasureSummary } from "~/components/measure-series";
import { PhotoGrid } from "~/components/photo-grid";
import { PhotoButton, PhotoUploadStatus, useGallery } from "~/components/photo-upload";
import { TreeSheet } from "~/components/tree-sheet";
import { field, iconButton, pageTitle, primaryButton, secondaryButton, sectionTitle, textLink } from "~/components/ui";
import { adviseTree } from "~/lib/advice";
import { takeArriving } from "~/lib/arriving";
import { listDesigns } from "~/lib/designs.server";
import { newDraftId, readDraftId } from "~/lib/draft.server";
import { clockTime, parseEvent } from "~/lib/event";
import { createEvent, lastRepotting, listEvents } from "~/lib/events.server";
import { LANGUAGE } from "~/lib/i18n";
import { keepFormOnFailure } from "~/lib/keep-form";
import { listSeries } from "~/lib/measures.server";
import { photoUrl } from "~/lib/photo";
import { listPhotos } from "~/lib/photos.server";
import { dataDir, db, openai } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { centimetres, longDate, PART_NAMES, PARTS, parseTree, readTreeForm, STATUSES, treeValues } from "~/lib/tree";
import { getTree, updateTree } from "~/lib/trees.server";
import type { Route } from "./+types/tree";

/** Number of photos shown on the sheet. */
const LATEST = 4;

export async function loader({ params, context }: Route.LoaderArgs) {
  const userId = context.get(userContext).id;
  const row = getTree(db, userId, params.treeId);
  const { priceCents, acquiredOn, birthYear, userId: _, ...tree } = row;
  const today = new Date();
  const year = today.getFullYear();
  const { guide, now, style } = adviseTree(row, today.getMonth() + 1);
  // Formatted here so that the server and the phone never disagree.
  return {
    ...tree,
    // The most pressing ones only: the others have their own page.
    advice: { guide, now: now.slice(0, 3), style: style.tips.length > 0 ? style.name : null },
    repotted: lastRepotting(db, { userId, treeId: params.treeId }),
    canPropose: openai !== null,
    values: treeValues(row, year),
    draftId: newDraftId(),
    journal: listEvents(db, { userId, treeId: params.treeId }, { limit: 5 }),
    photos: listPhotos(db, { userId, treeId: params.treeId }, LATEST),
    designs: await listDesigns({ db, dataDir }, { userId, treeId: params.treeId }),
    series: listSeries(db, { userId, treeId: params.treeId }),
    age: birthYear === null ? null : year - birthYear,
    price:
      priceCents === null
        ? null
        : new Intl.NumberFormat(LANGUAGE, { style: "currency", currency: "EUR" }).format(priceCents / 100),
    acquired: acquiredOn === null ? null : { day: acquiredOn, date: longDate(acquiredOn) },
  };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const userId = context.get(userContext).id;
  const form = await request.formData();

  if (form.get("intent") === "water") {
    const occurredAt = String(form.get("occurredAt") ?? "");
    const { event } = parseEvent(
      { type: "watering", occurredAt, customType: "", description: "", objective: "" },
      new Date(),
    );
    if (!event) throw new Response(null, { status: 400 });
    createEvent(db, { userId, treeId: params.treeId }, readDraftId(form), event);
    return { watered: true };
  }

  if (form.get("intent") === "identify") {
    // A species also names a tree that has no name yet.
    const year = new Date().getFullYear();
    const values = treeValues(getTree(db, userId, params.treeId), year);
    const sent = readTreeForm(form);
    if (sent.species) Object.assign(values, { species: sent.species, scientificName: sent.scientificName });
    values.name ||= sent.name.trim() || sent.species;
    const { tree } = parseTree(values, year);
    if (!tree) throw new Response(null, { status: 400 });
    updateTree(db, userId, params.treeId, tree);
    return { identified: true };
  }

  if (form.has("part")) {
    const part = z.enum(PART_NAMES).safeParse(form.get("part"));
    if (!part.success) throw new Response(null, { status: 400 });
    const year = new Date().getFullYear();
    const values = treeValues(getTree(db, userId, params.treeId), year);
    const sent = readTreeForm(form);
    // The other parts keep what is saved, whatever the form contains.
    const { tree, errors } = parseTree(
      { ...values, ...Object.fromEntries(PARTS[part.data].map((name) => [name, sent[name]])) },
      year,
    );
    if (!tree) return data({ errors }, { status: 422 });
    updateTree(db, userId, params.treeId, tree);
    return { completed: true };
  }

  const status = z.enum(STATUSES).safeParse(form.get("status"));
  if (!status.success) throw new Response(null, { status: 400 });
  updateTree(db, userId, params.treeId, { status: status.data });
  return { watered: false };
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

export default function Tree({ loaderData: tree, actionData }: Route.ComponentProps) {
  const { t } = useTranslation();
  const busy = useNavigation().state !== "idle";
  const status = useFetcher<typeof action>();
  const { upload, photos } = useGallery(tree.id, tree.photos);
  const occurredAt = useRef<HTMLInputElement>(null);
  // Before the page is ready, the time of the phone cannot be read.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const justAdded = useSearchParams()[0].has("nouveau");
  const cover = photos.at(0);
  const arriving = useArrivingPhotos(tree.id, upload.choose);
  const name = tree.name || t("tree.unnamed");
  const result = busy ? undefined : actionData;
  const known = (...texts: ReactNode[]) => texts.filter(Boolean);
  const sheet = (
    <TreeSheet
      values={tree.values}
      summaries={{
        species: known(tree.species, tree.scientificName && <i>{tree.scientificName}</i>, tree.cultivar),
        origin: known(tree.acquired?.date, tree.origin, tree.price),
        age: known(t(`tree.age.${tree.ageKind}`, { count: tree.age ?? 0 })),
        place: known(tree.location, tree.exposure && t(`tree.exposure.${tree.exposure}`)),
        pot: known(
          tree.container && t(`tree.container.${tree.container}`),
          tree.potShape && t(`tree.potShape.${tree.potShape}`),
          potSize(tree),
          tree.potMaterial && t(`tree.potMaterial.${tree.potMaterial}`),
          tree.substrate.map((code) => t(`tree.substrate.${code}`)).join(", "),
          tree.potNotes,
          tree.repotted && t("tree.repotted", { date: tree.repotted }),
        ),
        training: known(
          tree.currentStyle,
          tree.targetStyle && t("tree.sheet.toward", { style: tree.targetStyle }),
          ...tree.stages.map((stage) => t(`tree.stage.${stage}`)),
        ),
        notes: known(tree.notes),
      }}
    />
  );
  // Until there is a journal, the sheet to complete comes first. It stays there during the visit:
  // moving it after a watering would close the part being filled in.
  const [isNew] = useState(tree.journal.events.length === 0);

  return (
    <>
      <title>{`${name} · ${t("app.name")}`}</title>
      <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14">
        {(cover || arriving.preview) && (
          <img
            src={cover ? photoUrl(tree.id, cover.id, "ecran") : arriving.preview}
            alt=""
            // Lower for a new tree: what Nebari proposes must be seen without scrolling.
            className={`-mx-5 mb-6 ${justAdded ? "aspect-4/3 lg:aspect-square" : "aspect-square"} w-[calc(100%+2.5rem)] max-w-none bg-surface object-cover sm:mx-0 sm:w-full sm:rounded`}
          />
        )}

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="flex items-start justify-between gap-4">
            <h1 className={`${pageTitle} min-w-0`}>{name}</h1>
            <Link to="modifier" className={iconButton}>
              <Icon name="edit" />
              <span className="sr-only">{t("tree.edit")}</span>
            </Link>
          </div>
          {tree.status !== "current" && <p className="mt-1 font-medium">{t(`tree.status.${tree.status}`)}</p>}
          {tree.species && tree.species !== tree.name && (
            <p className="mt-1.5 text-lg text-muted wrap-anywhere">{tree.species}</p>
          )}

          <Identify tree={tree} photoIds={photos.map(({ id }) => id)} sending={!arriving.sent || upload.sending} justAdded={justAdded} />

          <div className="mt-5 flex gap-2.5">
            <Form
              method="post"
              preventScrollReset
              className="grow"
              // Only the phone knows its own time.
              onSubmit={() => {
                if (occurredAt.current) occurredAt.current.value = clockTime();
              }}
            >
              <input type="hidden" name="draftId" value={tree.draftId} />
              <input ref={occurredAt} type="hidden" name="occurredAt" />
              <button
                type="submit"
                name="intent"
                value="water"
                disabled={busy || !ready}
                className={`${primaryButton} w-full`}
              >
                <Icon name="water" />
                {t("journal.water")}
              </button>
            </Form>
            <Link to="journal/nouveau" className={iconButton}>
              <Icon name="add" />
              <span className="sr-only">{t("journal.add")}</span>
            </Link>
            <PhotoButton upload={upload} compact />
          </div>
          <PhotoUploadStatus upload={upload} />
          <p role="status" className="mt-2 min-h-6 text-muted">
            {result && "watered" in result && result.watered && t("journal.watered")}
          </p>
          {result && "notSaved" in result && (
            <p role="alert" className="text-danger">
              {t("tree.actionFailed")}
            </p>
          )}

          <div className="mt-6">
            <AdviceSummary treeId={tree.id} advice={tree.advice} hasSpecies={!!(tree.species || tree.scientificName)} />
          </div>

          {isNew && <div className="mt-10">{sheet}</div>}

          <section className="mt-10">
            <h2 className={`${sectionTitle} mb-5`}>{t("journal.heading")}</h2>
            {tree.journal.events.length === 0 ? (
              <p className="text-muted">{t("journal.empty")}</p>
            ) : (
              <EventList
                treeId={tree.id}
                events={tree.journal.events}
                acquired={tree.acquired}
                older={
                  <Link to="journal" className={textLink}>
                    {t("journal.whole")}
                  </Link>
                }
              />
            )}
          </section>

          {photos.length > 0 && (
            <section className="mt-10">
              <h2 className={`${sectionTitle} mb-3`}>{t("design.heading")}</h2>
              {tree.designs.length === 0 ? (
                <p className="text-muted">{t("design.empty")}</p>
              ) : (
                <DesignStrip treeId={tree.id} designs={tree.designs} />
              )}
              <Link to="avenir/nouveau" className={`${secondaryButton} mt-3`}>
                <Icon name="draw" />
                {t(tree.designs.length === 0 ? "design.first" : "design.another")}
              </Link>
            </section>
          )}
        </div>

        <div className="lg:col-start-1">
          <section className="mt-10 lg:mt-0">
            <h2 className={`${sectionTitle} mb-4`}>{t("photo.heading")}</h2>
            {photos.length === 0 ? (
              <p className="text-muted">{t("photo.empty")}</p>
            ) : (
              <>
                <PhotoGrid treeId={tree.id} photos={photos.slice(0, LATEST)} label={t("photo.heading")} />
                <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                  {photos.length > 1 && (
                    <Link to="comparer" className={secondaryButton}>
                      <Icon name="compare" />
                      {t("compare.open")}
                    </Link>
                  )}
                  <Link to="photos" className={textLink}>
                    {t("photo.whole")}
                  </Link>
                </div>
              </>
            )}
          </section>

          <section className="mt-10">
            <h2 className={`${sectionTitle} mb-3`}>{t("measure.heading")}</h2>
            {tree.series.length === 0 ? (
              <p className="text-muted">{t("measure.empty")}</p>
            ) : (
              <ul aria-label={t("measure.heading")}>
                {tree.series.map((series) => (
                  <li key={series.key} className="border-t border-line/40 py-3">
                    <MeasureSummary series={series} />
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link to="mesures/nouvelles" className={secondaryButton}>
                <Icon name="ruler" />
                {t("measure.add")}
              </Link>
              {tree.series.length > 0 && (
                <Link to="mesures" className={textLink}>
                  {t("measure.whole")}
                </Link>
              )}
            </div>
          </section>

          {!isNew && <div className="mt-10">{sheet}</div>}

          <section className="mt-12 border-t border-line/40 pt-6">
            <h2 className={sectionTitle}>{t("tree.status.title")}</h2>
            <p className="mt-1 text-sm text-muted">{t("tree.status.hint")}</p>
            <status.Form method="post" className="mt-4 flex items-end gap-3">
              <label className="grow font-medium">
                {t("tree.status.label")}
                <select key={tree.status} name="status" defaultValue={tree.status} className={field}>
                  {STATUSES.map((value) => (
                    <option key={value} value={value}>
                      {t(`tree.status.${value}`)}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className={primaryButton}>
                {t("tree.status.change")}
              </button>
            </status.Form>
            {status.state === "idle" && status.data && "notSaved" in status.data && (
              <p role="alert" className="mt-2 text-danger">
                {t("tree.actionFailed")}
              </p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

/** "25 × 18 × 6 cm", with a dash for what was not measured. */
function potSize({ potLength, potWidth, potHeight }: Record<"potLength" | "potWidth" | "potHeight", number | null>) {
  const sizes = [potLength, potWidth, potHeight];
  if (sizes.every((size) => size === null)) return null;
  return `${sizes.map((size) => (size === null ? "–" : centimetres(size))).join(" × ")} cm`;
}

/** Sends the photos chosen for a new tree, and shows the first one without waiting. */
function useArrivingPhotos(treeId: string, choose: (files: File[]) => void) {
  const [state, setState] = useState<{ sent: boolean; preview?: string }>({ sent: false });
  useEffect(() => {
    const files = takeArriving(treeId);
    if (files.length === 0) {
      setState((current) => ({ ...current, sent: true }));
      return;
    }
    choose(files);
    const preview = URL.createObjectURL(files[0]);
    setState({ sent: true, preview });
    return () => URL.revokeObjectURL(preview);
  }, [treeId]);
  return state;
}
