import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Form, Link, useFetcher, useNavigation } from "react-router";
import { z } from "zod";
import { EventList } from "~/components/event-list";
import { PhotoGrid } from "~/components/photo-grid";
import { PhotoUpload, useGallery } from "~/components/photo-upload";
import { field, primaryButton, textLink } from "~/components/ui";
import { newDraftId, readDraftId } from "~/lib/draft.server";
import { clockTime, parseEvent } from "~/lib/event";
import { createEvent, listEvents } from "~/lib/events.server";
import { LANGUAGE } from "~/lib/i18n";
import { keepFormOnFailure } from "~/lib/keep-form";
import { listPhotos } from "~/lib/photos.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { STATUSES } from "~/lib/tree";
import { getTree, updateTree } from "~/lib/trees.server";
import type { Route } from "./+types/tree";

/** Number of photos shown on the sheet. */
const LATEST = 4;

export function loader({ params, context }: Route.LoaderArgs) {
  const userId = context.get(userContext).id;
  const { priceCents, acquiredOn, birthYear, userId: _, ...tree } = getTree(db, userId, params.treeId);
  // Formatted here so that the server and the phone never disagree.
  return {
    ...tree,
    draftId: newDraftId(),
    journal: listEvents(db, { userId, treeId: params.treeId }, { limit: 5 }),
    photos: listPhotos(db, { userId, treeId: params.treeId }, LATEST),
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
  const result = busy ? undefined : actionData;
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

      <section className="mt-8">
        <h2 className="font-serif text-xl text-moss">{t("journal.heading")}</h2>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Form
            method="post"
            preventScrollReset
            // Only the phone knows its own time.
            onSubmit={() => {
              if (occurredAt.current) occurredAt.current.value = clockTime();
            }}
          >
            <input type="hidden" name="draftId" value={tree.draftId} />
            <input ref={occurredAt} type="hidden" name="occurredAt" />
            <button type="submit" name="intent" value="water" disabled={busy || !ready} className={primaryButton}>
              {t("journal.water")}
            </button>
          </Form>
          <Link to="journal/nouveau" className={textLink}>
            {t("journal.add")}
          </Link>
        </div>
        <p role="status" className="mt-2 min-h-6 text-muted">
          {result && "watered" in result && result.watered && t("journal.watered")}
        </p>
        {result && "notSaved" in result && (
          <p role="alert" className="text-danger">
            {t("tree.actionFailed")}
          </p>
        )}
        {tree.journal.events.length === 0 ? (
          <p className="text-muted">{t("journal.empty")}</p>
        ) : (
          <>
            <EventList treeId={tree.id} events={tree.journal.events} />
            <Link to="journal" className={`${textLink} mt-2`}>
              {t("journal.whole")}
            </Link>
          </>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-xl text-moss">{t("photo.heading")}</h2>
        <PhotoUpload upload={upload} />
        {photos.length === 0 ? (
          <p className="text-muted">{t("photo.empty")}</p>
        ) : (
          <div className="mt-2">
            <PhotoGrid treeId={tree.id} photos={photos.slice(0, LATEST)} />
            <Link to="photos" className={`${textLink} mt-2`}>
              {t("photo.whole")}
            </Link>
          </div>
        )}
      </section>

      <dl className="mt-8">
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
        <status.Form method="post" className="mt-4 flex items-end gap-3">
          <label className="grow">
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
    </>
  );
}
