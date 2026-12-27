import { useTranslation } from "react-i18next";
import { Form, Link, useSubmit } from "react-router";
import { z } from "zod";
import { EventList } from "~/components/event-list";
import { field, primaryButton, textLink } from "~/components/ui";
import { EVENT_TYPES } from "~/lib/event";
import { listEvents } from "~/lib/events.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { getTree } from "~/lib/trees.server";
import type { Route } from "./+types/journal";

const PAGE = 100;

export function loader({ request, params, context }: Route.LoaderArgs) {
  const search = new URL(request.url).searchParams;
  const type = z.enum(EVENT_TYPES).safeParse(search.get("type")).data;
  const limit = z.coerce.number().int().min(PAGE).max(100_000).catch(PAGE).parse(search.get("n"));
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  return {
    name: getTree(db, key.userId, key.treeId).name,
    type,
    limit,
    ...listEvents(db, key, { type, limit }),
  };
}

export default function Journal({ loaderData, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  const submit = useSubmit();
  const { name, type, limit, events, hasMore } = loaderData;
  const title = t("journal.title", { name });
  const older = new URLSearchParams({ ...(type && { type }), n: String(limit + PAGE) });

  return (
    <>
      <title>{`${title} · ${t("app.name")}`}</title>
      <Link to={`/arbres/${params.treeId}`} className={textLink}>
        {t("journal.back")}
      </Link>
      <h1 className="mt-2 font-serif text-3xl wrap-anywhere">{title}</h1>
      <Link to="nouveau" className={`${primaryButton} mt-4`}>
        {t("journal.add")}
      </Link>

      <Form className="mt-6" onChange={(event) => submit(event.currentTarget, { replace: true })}>
        <label>
          {t("journal.filter")}
          <select key={type} name="type" defaultValue={type ?? ""} className={field}>
            <option value="">{t("journal.all")}</option>
            {EVENT_TYPES.map((value) => (
              <option key={value} value={value}>
                {t(`event.type.${value}`)}
              </option>
            ))}
          </select>
        </label>
      </Form>

      {events.length === 0 ? (
        <p role="status" className="mt-6 text-muted">
          {t(type ? "journal.noMatch" : "journal.empty")}
        </p>
      ) : (
        <div className="mt-4">
          <EventList treeId={params.treeId} events={events} />
        </div>
      )}
      {hasMore && (
        <Link to={`?${older}`} replace preventScrollReset className={`${textLink} mt-4`}>
          {t("journal.older")}
        </Link>
      )}
    </>
  );
}
