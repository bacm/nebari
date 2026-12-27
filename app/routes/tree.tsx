import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Form, Link, useFetcher, useNavigation } from "react-router";
import { z } from "zod";
import { EventList } from "~/components/event-list";
import { Icon } from "~/components/icon";
import { PhotoGrid } from "~/components/photo-grid";
import { PhotoButton, PhotoUploadStatus, useGallery } from "~/components/photo-upload";
import { field, iconButton, pageTitle, primaryButton, sectionTitle, textLink } from "~/components/ui";
import { newDraftId, readDraftId } from "~/lib/draft.server";
import { clockTime, parseEvent } from "~/lib/event";
import { createEvent, listEvents } from "~/lib/events.server";
import { LANGUAGE } from "~/lib/i18n";
import { keepFormOnFailure } from "~/lib/keep-form";
import { photoUrl } from "~/lib/photo";
import { listPhotos } from "~/lib/photos.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { longDate, STATUSES } from "~/lib/tree";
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
  const cover = photos.at(0);
  const result = busy ? undefined : actionData;
  const facts = [
    ["species", tree.species],
    ["scientificName", tree.scientificName && <i>{tree.scientificName}</i>],
    ["cultivar", tree.cultivar],
    ["ageKind", t(`tree.age.${tree.ageKind}`, { count: tree.age ?? 0 })],
    ["acquiredOn", tree.acquired?.date],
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
      <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14">
        {cover && (
          <img
            src={photoUrl(tree.id, cover.id, "ecran")}
            alt=""
            className="-mx-5 mb-6 aspect-square w-[calc(100%+2.5rem)] max-w-none bg-surface object-cover sm:mx-0 sm:w-full sm:rounded"
          />
        )}

        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="flex items-start justify-between gap-4">
            <h1 className={`${pageTitle} min-w-0`}>{tree.name}</h1>
            <Link to="modifier" className={iconButton}>
              <Icon name="edit" />
              <span className="sr-only">{t("tree.edit")}</span>
            </Link>
          </div>
          {tree.status !== "current" && <p className="mt-1 font-medium">{t(`tree.status.${tree.status}`)}</p>}
          {tree.stages.length > 0 && (
            <ul aria-label={t("tree.fields.stages")} className="mt-2 text-muted">
              {tree.stages.map((stage) => (
                <li key={stage} className="inline not-last:after:content-['_·_']">
                  {t(`tree.stage.${stage}`)}
                </li>
              ))}
            </ul>
          )}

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

          <section className="mt-6">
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
        </div>

        <div className="lg:col-start-1">
          <section className="mt-10 lg:mt-0">
            <h2 className={`${sectionTitle} mb-4`}>{t("photo.heading")}</h2>
            {photos.length === 0 ? (
              <p className="text-muted">{t("photo.empty")}</p>
            ) : (
              <>
                <PhotoGrid treeId={tree.id} photos={photos.slice(0, LATEST)} label={t("photo.heading")} />
                <Link to="photos" className={`${textLink} mt-2`}>
                  {t("photo.whole")}
                </Link>
              </>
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
              <h2 className={sectionTitle}>{t("tree.fields.notes")}</h2>
              <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{tree.notes}</p>
            </section>
          )}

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
