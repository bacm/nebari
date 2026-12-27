import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { photoUrl } from "~/lib/photo";
import type { EventView } from "~/lib/events.server";

export function EventList({ treeId, events }: { treeId: string; events: EventView[] }) {
  const { t } = useTranslation();
  return (
    <ol>
      {events.map((event) => (
        <li key={event.id} className="border-b border-line/40">
          <Link to={`/arbres/${treeId}/journal/${event.id}`} className="block py-3">
            <span className="flex flex-wrap justify-between gap-x-4">
              <span className="font-medium wrap-anywhere">{event.customType ?? t(`event.type.${event.type}`)}</span>
              <time dateTime={event.occurredAt} className="text-muted">
                {event.date}
              </time>
            </span>
            {event.description && (
              <span className="mt-1 block whitespace-pre-wrap wrap-anywhere">{event.description}</span>
            )}
            {event.objective && (
              <span className="mt-1 block whitespace-pre-wrap text-muted wrap-anywhere">
                {t("event.objective", { text: event.objective })}
              </span>
            )}
            {event.photoIds.length > 0 && (
              <span className="mt-2 flex flex-wrap gap-2">
                {event.photoIds.map((id, index) => (
                  <img
                    key={id}
                    src={photoUrl(treeId, id, "miniature")}
                    alt={t("photo.number", { number: index + 1 })}
                    loading="lazy"
                    className="size-20 rounded-lg bg-surface object-cover"
                  />
                ))}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ol>
  );
}
