import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { photoUrl } from "~/lib/photo";
import type { EventView } from "~/lib/events.server";

/** Events beyond this number no longer thicken the trunk. */
const FULL_GROWN = 5;

/**
 * The journal drawn as a tree: the latest events at the thin top of the trunk, the acquisition
 * at its roots. `older` takes the place of the events that are not shown.
 */
export function EventList({
  treeId,
  events,
  acquired,
  older,
}: {
  treeId: string;
  events: EventView[];
  acquired: { day: string; date: string } | null;
  older?: ReactNode;
}) {
  const { t } = useTranslation();
  const girth = 0.4 + 0.6 * Math.min(1, events.length / FULL_GROWN);
  // An event can be older than the acquisition: the roots would then tell a wrong order.
  const rooted = acquired && events.every((event) => event.occurredAt.slice(0, 10) >= acquired.day);
  return (
    <div className="relative isolate">
      <svg
        viewBox="0 0 40 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute top-0 left-6 -z-10 h-[calc(100%-69px)] w-10 fill-bark"
        style={{ transform: `scaleX(${girth})` }}
      >
        <path d="M19.2 0C18 20 15 40 13 60 11 80 8 92 4 100H36C31 90 29 80 27 62 25.5 40 22.5 20 20.8 0Z" />
      </svg>
      <svg
        viewBox="0 0 140 70"
        aria-hidden="true"
        className="absolute bottom-0 -left-4 -z-10 h-[70px] w-[140px] origin-[60px_0] fill-bark"
        style={{ transform: `scale(${girth})` }}
      >
        <path d="M44 0C41 20 36 34 26 42 18 47 8 48 0 52 14 52 24 53 28 56 27 62 26 66 24 70 34 62 42 57 52 56 60 56 66 62 74 70 76 62 80 56 92 54 108 53 124 55 140 60 124 50 104 46 94 40 84 34 78 20 76 0Z" />
      </svg>

      <ol>
        {events.map((event) => (
          <li key={event.id} className="relative">
            <svg
              viewBox="0 0 66 34"
              aria-hidden="true"
              className="absolute top-3 left-11 -z-10 h-[34px] w-[66px] fill-bark"
            >
              <path d="M0 34C14 24 28 6 66 2 32 0 14 6 0 16Z" />
            </svg>
            <Link to={`/arbres/${treeId}/journal/${event.id}`} className="block min-h-20 pb-7 pl-30">
              <span className="block text-lg leading-snug font-semibold wrap-anywhere">
                {event.customType ?? t(`event.type.${event.type}`)}
              </span>
              <time dateTime={event.occurredAt} className="block text-sm text-muted">
                {event.date}
              </time>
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
                      className="size-20 rounded bg-surface object-cover"
                    />
                  ))}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ol>
      <div className="min-h-24 pb-16 pl-30">
        {older && <div className="pb-6">{older}</div>}
        {rooted && (
          <p>
            <span className="block text-lg leading-snug font-semibold">{t("journal.acquired")}</span>
            <time dateTime={acquired.day} className="text-sm text-muted">
              {acquired.date}
            </time>
          </p>
        )}
      </div>
    </div>
  );
}
