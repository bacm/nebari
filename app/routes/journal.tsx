import { useTranslation } from "react-i18next";
import { Form, Link, useSubmit } from "react-router";
import { z } from "zod";
import { BackLink } from "~/components/back-link";
import { EventList } from "~/components/event-list";
import { Icon } from "~/components/icon";
import { field, pageTitle, primaryButton, textLink } from "~/components/ui";
import { EVENT_TYPES } from "~/lib/event";
import { listEvents } from "~/lib/events.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { longDate } from "~/lib/tree";
import { getTree } from "~/lib/trees.server";
import type { Route } from "./+types/journal";

const PAGE = 100;

export function loader({ request, params, context }: Route.LoaderArgs) {
  const search = new URL(request.url).searchParams;
  const type = z.enum(EVENT_TYPES).safeParse(search.get("type")).data;
  const limit = z.coerce.number().int().min(PAGE).max(100_000).catch(PAGE).parse(search.get("n"));
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const { name, acquiredOn } = getTree(db, key.userId, key.treeId);
  return {
    name,
    acquired: acquiredOn === null ? null : { day: acquiredOn, date: longDate(acquiredOn) },
    type,
    limit,
    ...listEvents(db, key, { type, limit }),
  };
}

export default function Journal({ loaderData, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  const submit = useSubmit();
  const { acquired, type, limit, events, hasMore } = loaderData;
  const name = loaderData.name || t("tree.unnamed");
  const title = t("journal.title", { name });
  const older = new URLSearchParams({ ...(type && { type }), n: String(limit + PAGE) });

  return (
    <>
      <title>{`${title} · ${t("app.name")}`}</title>
      <BackLink to={`/arbres/${params.treeId}`}>{t("journal.back")}</BackLink>
      <h1 className={pageTitle}>{t("journal.heading")}</h1>
      <p className="mt-1 text-muted wrap-anywhere">{name}</p>
      <Link to="nouveau" className={`${primaryButton} mt-5`}>
        <Icon name="add" />
        {t("journal.add")}
      </Link>

      <Form className="mt-6 max-w-md" onChange={(event) => submit(event.currentTarget, { replace: true })}>
        <label className="font-medium">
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
        <div className="mt-8 max-w-2xl">
          <EventList
            treeId={params.treeId}
            events={events}
            acquired={acquired}
            older={
              hasMore && (
                <Link to={`?${older}`} replace preventScrollReset className={textLink}>
                  {t("journal.older")}
                </Link>
              )
            }
          />
        </div>
      )}
    </>
  );
}
