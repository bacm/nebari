import { useTranslation } from "react-i18next";
import { data, redirect } from "react-router";
import { DeleteForm } from "~/components/delete-form";
import { EventForm } from "~/components/event-form";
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
      <DeleteForm label={t("event.delete")} question={t("event.confirmDelete")} />
    </>
  );
}
