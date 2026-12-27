import { useTranslation } from "react-i18next";
import { data, redirect } from "react-router";
import { EventForm } from "~/components/event-form";
import { newDraftId, readDraftId } from "~/lib/draft.server";
import { parseEvent, readEventForm } from "~/lib/event";
import { createEvent } from "~/lib/events.server";
import { keepFormOnFailure } from "~/lib/keep-form";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { getTree } from "~/lib/trees.server";
import type { Route } from "./+types/event-new";

export function loader({ params, context }: Route.LoaderArgs) {
  return { draftId: newDraftId(), name: getTree(db, context.get(userContext).id, params.treeId).name };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const form = await request.formData();
  const values = readEventForm(form);
  const { event, errors } = parseEvent(values, new Date());
  if (!event) return data({ values, errors }, { status: 422 });
  createEvent(db, { userId: context.get(userContext).id, treeId: params.treeId }, readDraftId(form), event);
  return redirect(`/arbres/${params.treeId}`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

export default function NewEvent({ loaderData, actionData, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  return (
    <EventForm
      title={t("event.new", { name: loaderData.name })}
      cancelTo={`/arbres/${params.treeId}`}
      draftId={loaderData.draftId}
      {...actionData}
    />
  );
}
