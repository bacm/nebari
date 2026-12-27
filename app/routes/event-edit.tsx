import { useState } from "react";
import { useTranslation } from "react-i18next";
import { data, Form, redirect, useNavigation } from "react-router";
import { EventForm } from "~/components/event-form";
import { dangerLink, textLink } from "~/components/ui";
import { type EventFormValues, parseEvent, readEventForm, readPhotoIds } from "~/lib/event";
import { deleteEvent, getEvent, updateEvent } from "~/lib/events.server";
import { keepFormOnFailure } from "~/lib/keep-form";
import { photosByEvent } from "~/lib/photos.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/event-edit";

export function loader({ params, context }: Route.LoaderArgs) {
  const event = getEvent(db, { userId: context.get(userContext).id, treeId: params.treeId }, params.eventId);
  const values: EventFormValues = {
    occurredAt: event.occurredAt,
    type: event.type,
    customType: event.customType ?? "",
    description: event.description ?? "",
    objective: event.objective ?? "",
  };
  const photos = photosByEvent(db, params.treeId).get(params.eventId) ?? [];
  return { values, photoIds: photos.map((photo) => photo.id) };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const form = await request.formData();
  if (form.get("intent") === "delete") {
    deleteEvent(db, key, params.eventId);
    return redirect(`/arbres/${params.treeId}/journal`);
  }
  const values = readEventForm(form);
  const { event, errors } = parseEvent(values, new Date());
  if (!event) return data({ values, errors }, { status: 422 });
  updateEvent(db, key, params.eventId, event, readPhotoIds(form));
  return redirect(`/arbres/${params.treeId}/journal`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

export default function EditEvent({ loaderData, actionData, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  const busy = useNavigation().state !== "idle";
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <EventForm
        title={t("event.edit")}
        treeId={params.treeId}
        photoIds={loaderData.photoIds}
        cancelTo={`/arbres/${params.treeId}/journal`}
        values={loaderData.values}
        {...actionData}
      />
      {/* A form of its own, so that the Enter key can never delete. */}
      <Form method="post" className="mt-8 max-w-2xl" aria-label={t("event.delete")}>
        <input type="hidden" name="intent" value="delete" />
        {confirming ? (
          <>
            <p role="alert">{t("event.confirmDelete")}</p>
            {/* The safe answer comes first, where a double tap would land. */}
            <div className="flex gap-6">
              <button type="button" onClick={() => setConfirming(false)} className={textLink}>
                {t("event.keep")}
              </button>
              <button type="submit" disabled={busy} className={dangerLink}>
                {t("event.confirm")}
              </button>
            </div>
          </>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className={dangerLink}>
            {t("event.delete")}
          </button>
        )}
      </Form>
    </>
  );
}
