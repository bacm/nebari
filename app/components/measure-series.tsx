import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { scale, showNumber, type Subject } from "~/lib/measure";
import type { Series } from "~/lib/measures.server";
import { sectionTitle } from "./ui";

type Reading = Series["readings"][number];

/** "Diamètre du tronc · à 5 cm du sol" */
export function useMeasureName() {
  const { t } = useTranslation();
  return ({ kind, label, point }: Pick<Subject, "kind" | "label" | "point">) =>
    [label ?? t(`measure.kind.${kind}`), point].filter(Boolean).join(" · ");
}

const useAmount = () => {
  const { t } = useTranslation();
  return ({ value, uncertainty, estimated }: Reading, unit: string) =>
    [
      estimated ? t("measure.about", { value: showNumber(value) }) : showNumber(value),
      uncertainty && `±\u00a0${showNumber(uncertainty)}`,
      unit,
    ]
      .filter(Boolean)
      .join("\u00a0");
};

const signed = (value: number) => (value < 0 ? "−" : "+") + showNumber(Math.abs(value));

/** What changed since the first reading, in words. Nothing for a single one. */
function useGrowth({ readings, unit, growth: { change, perYear } }: Series) {
  const { t } = useTranslation();
  if (readings.length < 2) return null;
  const first = readings.at(-1)!;
  if (change === 0) return t("measure.unchanged", { date: first.date });
  const estimated = first.estimated || readings[0].estimated;
  const since = t(estimated ? "measure.changeAbout" : "measure.change", {
    change: signed(change),
    unit,
    date: first.date,
  });
  return perYear ? `${since} ${t("measure.pace", { change: signed(perYear), unit })}` : since;
}

/** One line on the sheet of the tree. */
export function MeasureSummary({ series }: { series: Series }) {
  const name = useMeasureName();
  const amount = useAmount();
  const growth = useGrowth(series);
  return (
    <>
      <span className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 font-medium wrap-anywhere">{name(series)}</span>
        <span className="shrink-0 text-lg font-semibold">{amount(series.readings[0], series.unit)}</span>
      </span>
      {growth && <span className="block text-sm text-muted">{growth}</span>}
    </>
  );
}

/** One measure followed over time: its curve and all its readings. */
export function MeasureSeries({ treeId, series }: { treeId: string; series: Series }) {
  const { t } = useTranslation();
  const title = useId();
  const name = useMeasureName();
  const amount = useAmount();
  const growth = useGrowth(series);
  const { readings, unit } = series;
  const [touched, setTouched] = useState<Reading | null>(null);
  const shown = touched ?? readings[0];
  return (
    <section aria-labelledby={title} className="max-w-2xl">
      <h2 id={title} className={`${sectionTitle} wrap-anywhere`}>
        {name(series)}
      </h2>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
        <span className="text-3xl font-semibold tracking-tight">{amount(shown, unit)}</span>
        <span className="text-muted">{shown.date}</span>
      </p>
      {growth && <p className="mt-1 text-muted">{growth}</p>}
      <Curve readings={readings} unit={unit} label={t("measure.curve", { name: name(series) })} touched={touched} onTouch={setTouched} />
      <ul aria-label={t("measure.readings", { name: name(series) })} className="mt-4">
        {readings.map((reading) => (
          <li key={reading.id} className="border-t border-line/40">
            <Link
              to={`/arbres/${treeId}/mesures/${reading.id}`}
              className="flex min-h-12 items-center justify-between gap-4 py-2"
            >
              <span className="min-w-0">
                <time dateTime={reading.measuredOn} className="block">
                  {reading.date}
                </time>
                {reading.method && (
                  <span className="block text-sm text-muted">{t(`measure.method.${reading.method}`)}</span>
                )}
              </span>
              <span className="shrink-0 font-medium">{amount(reading, unit)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Drawn from two different days. Every value is also in the list below it. */
function Curve({
  readings,
  unit,
  label,
  touched,
  onTouch,
}: {
  readings: Reading[];
  unit: string;
  label: string;
  touched: Reading | null;
  onTouch: (reading: Reading | null) => void;
}) {
  const { t } = useTranslation();
  const [last, first] = [readings[0], readings.at(-1)!];
  const [start, end] = [Date.parse(first.measuredOn), Date.parse(last.measuredOn)];
  if (start === end) return null;
  const ticks = scale(readings.map(({ value }) => value));
  const [low, high] = [ticks[0], ticks.at(-1)!];
  const x = ({ measuredOn }: Reading) => ((Date.parse(measuredOn) - start) / (end - start)) * 100;
  const y = (value: number) => (1 - (value - low) / (high - low)) * 100;
  const nearest = (at: number) =>
    readings.reduce((best, reading) => (Math.abs(x(reading) - at) < Math.abs(x(best) - at) ? reading : best));

  return (
    <figure className="mt-5">
      <div role="img" aria-label={label} className="flex gap-3">
        {/* As wide as the longest value, and centred on the lines. */}
        <div className="relative shrink-0 text-right text-sm text-muted">
          {ticks.map((tick) => (
            <span key={tick} className="block h-0 overflow-hidden whitespace-nowrap">
              {showNumber(tick)} {unit}
            </span>
          ))}
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2 whitespace-nowrap" style={{ top: `${y(tick)}%` }}>
              {showNumber(tick)} {unit}
            </span>
          ))}
        </div>
        <div
          className="relative h-40 grow touch-pan-y"
          onPointerDown={(event) => onTouch(nearest(position(event)))}
          onPointerMove={(event) => onTouch(nearest(position(event)))}
          onPointerLeave={() => onTouch(null)}
        >
          {ticks.map((tick) => (
            <span key={tick} className="absolute inset-x-0 border-t border-line/30" style={{ top: `${y(tick)}%` }} />
          ))}
          {touched && <span className="absolute inset-y-0 -ml-px border-l border-line" style={{ left: `${x(touched)}%` }} />}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
            <polyline
              points={readings.map((reading) => `${x(reading)},${y(reading.value)}`).join(" ")}
              fill="none"
              strokeWidth="2"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              className="stroke-bark"
            />
          </svg>
          {readings.map((reading) => (
            <span
              key={reading.id}
              className={`absolute size-2.5 -translate-1/2 rounded-full border-2 border-bark outline-2 outline-paper ${
                reading.estimated ? "bg-paper" : "bg-bark"
              } ${reading === touched ? "scale-150" : ""}`}
              style={{ left: `${x(reading)}%`, top: `${y(reading.value)}%` }}
            />
          ))}
        </div>
      </div>
      <figcaption className="mt-3 text-sm text-muted">
        <span className="flex justify-between gap-4">
          <span>{first.date}</span>
          <span>{last.date}</span>
        </span>
        {readings.some(({ estimated }) => estimated) && <span className="mt-1 block">{t("measure.hollow")}</span>}
      </figcaption>
    </figure>
  );
}

function position(event: React.PointerEvent) {
  const box = event.currentTarget.getBoundingClientRect();
  return ((event.clientX - box.left) / box.width) * 100;
}
