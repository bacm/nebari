import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { data, Form, redirect } from "react-router";
import { SaveBar, useFields } from "~/components/form";
import { useMeasureName } from "~/components/measure-series";
import { field, textLink } from "~/components/ui";
import { newDraftId } from "~/lib/draft.server";
import { clockTime } from "~/lib/event";
import { keepFormOnFailure } from "~/lib/keep-form";
import {
  type Kind,
  KIND_UNITS,
  KINDS,
  METHODS,
  parseSession,
  readSession,
  type RowErrors,
  showNumber,
  subjectKey,
  subjectsToMeasure,
  UNITS,
} from "~/lib/measure";
import { listSeries, saveMeasures } from "~/lib/measures.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import { getTree } from "~/lib/trees.server";
import type { Route } from "./+types/measures-new";

export function loader({ params, context }: Route.LoaderArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const series = listSeries(db, key);
  const latest = new Map(series.map(({ key, readings: [last] }) => [key, last]));
  return {
    name: getTree(db, key.userId, key.treeId).name,
    subjects: subjectsToMeasure(series.map(({ kind, label, unit, point }) => ({ kind, label, unit, point }))).map(
      (subject) => ({ ...subject, id: newDraftId(), last: latest.get(subjectKey(subject)) }),
    ),
    otherId: newDraftId(),
  };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const values = readSession(await request.formData());
  const { measures, errors, rowErrors } = parseSession(values, new Date());
  if (!measures) return data({ values, errors, rowErrors }, { status: 422 });
  saveMeasures(db, { userId: context.get(userContext).id, treeId: params.treeId }, measures);
  return redirect(`/arbres/${params.treeId}/mesures`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

type CommonValues = { measuredOn: string; method: string };

export default function NewMeasures({ loaderData, actionData, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  const name = useMeasureName();
  const { values, errors, rowErrors, notSaved } = {
    values: undefined,
    errors: undefined,
    rowErrors: undefined as Record<number, RowErrors> | undefined,
    notSaved: false,
    ...actionData,
  };
  const { form, input, row, heading } = useFields<CommonValues>("measure", { values, errors, hints: [] });
  const { subjects, otherId } = loaderData;
  const [others, setOthers] = useState(() => values?.rows.slice(subjects.length).map(({ id }) => id) ?? [otherId]);
  const measuredOn = useRef<HTMLInputElement>(null);

  // Only the phone knows its own day.
  useEffect(() => {
    if (measuredOn.current && !measuredOn.current.value) measuredOn.current.value = clockTime().slice(0, 10);
  }, []);

  return (
    <Form ref={form} method="post" noValidate className="max-w-2xl">
      {heading(t("measure.new", { name: loaderData.name || t("tree.unnamed") }))}
      <p className="mt-2 text-muted">{t("measure.onlyMeasured")}</p>
      <ul className="mt-6 border-b border-line/40">
        {subjects.map(({ id, kind, label, unit, point, last }, line) => (
          <li key={subjectKey({ kind, label, unit, point })} className="border-t border-line/40 py-3">
            {Object.entries({ id, kind, label, unit, point, other: "" }).map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value ?? ""} />
            ))}
            <div className="flex items-center justify-between gap-4">
              <label htmlFor={`value-${line}`} className="min-w-0 wrap-anywhere">
                <span className="block font-medium">{name({ kind, label, point })}</span>
                {last && (
                  <span className="block text-sm text-muted">
                    {t("measure.last", { 
                      value: last.estimated
                        ? t("measure.about", { value: showNumber(last.value) })
                        : showNumber(last.value),
                      unit, date: last.date })}
                  </span>
                )}
              </label>
              <Amount line={line} unit={unit} value={values?.rows[line]?.value} error={rowErrors?.[line]?.value} />
            </div>
            <RowError line={line} name="value" error={rowErrors?.[line]?.value} />
          </li>
        ))}
      </ul>
      <details
        open={others.some((_, index) => rowErrors?.[subjects.length + index]) || undefined}
        className="border-b border-line/40"
      >
        <summary className="flex min-h-14 cursor-pointer items-center font-medium underline underline-offset-4">
          {t("measure.other")}
        </summary>
        <div className="divide-y divide-line/40">
          {others.map((id, index) => (
            <OtherMeasure
              key={id}
              id={id}
              line={subjects.length + index}
              values={values?.rows[subjects.length + index]}
              errors={rowErrors?.[subjects.length + index]}
            />
          ))}
        </div>
        <button type="button" onClick={() => setOthers([...others, crypto.randomUUID()])} className={`${textLink} mb-3`}>
          {t("measure.another")}
        </button>
      </details>
      <div className="mt-8 space-y-5">
        {row("measuredOn", <input {...input("measuredOn")} ref={measuredOn} type="date" required />)}
        {row(
          "method",
          <select {...input("method")} aria-describedby="method-common">
            <option value="">{t("measure.noMethod")}</option>
            {METHODS.map((method) => (
              <option key={method} value={method}>
                {t(`measure.method.${method}`)}
              </option>
            ))}
          </select>,
        )}
        <p id="method-common" className="-mt-3 text-sm text-muted">
          {t("measure.hints.commonMethod")} {t("measure.hints.method")}
        </p>
      </div>
      <SaveBar cancelTo={`/arbres/${params.treeId}/mesures`} notSaved={notSaved} />
    </Form>
  );
}

/** A kind not listed yet, a measure with its own name, or a known one taken at another point. */
function OtherMeasure({
  id,
  line,
  values,
  errors,
}: {
  id: string;
  line: number;
  values?: Record<"kind" | "label" | "unit" | "point" | "value", string>;
  errors?: RowErrors;
}) {
  const { t } = useTranslation();
  const [kind, setKind] = useState((values?.kind as Kind | undefined) ?? "custom");
  const unit = KIND_UNITS[kind];
  const control = (name: keyof RowErrors) => ({
    id: `${name}-${line}`,
    name,
    defaultValue: values?.[name],
    className: field,
    "aria-invalid": errors?.[name] ? true : undefined,
    "aria-describedby": errors?.[name] ? `${name}-${line}-error` : undefined,
  });
  return (
    <div className="space-y-5 pt-2 pb-6">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="other" value="1" />
      <div>
        <label htmlFor={`kind-${line}`} className="font-medium">{t("measure.fields.kind")}</label>
        <select
          id={`kind-${line}`}
          name="kind"
          value={kind}
          onChange={(event) => setKind(event.target.value as Kind)}
          className={field}
        >
          {KINDS.map((value) => (
            <option key={value} value={value}>
              {t(`measure.kind.${value}`)}
            </option>
          ))}
        </select>
      </div>
      {/* Always sent, since the lines of the form are read by position. */}
      <div hidden={kind !== "custom"}>
        <label htmlFor={`label-${line}`} className="font-medium">{t("measure.fields.label")}</label>
        <input {...control("label")} placeholder={t("measure.labelExample")} />
        <RowError line={line} name="label" error={errors?.label} />
      </div>
      <div>
        <label htmlFor={`point-${line}`} className="font-medium">{t("measure.fields.point")}</label>
        <input {...control("point")} placeholder={t("measure.pointExample")} />
        <RowError line={line} name="point" error={errors?.point} />
      </div>
      <div className="flex items-end gap-3">
        <div className="grow">
          <label htmlFor={`value-${line}`} className="font-medium">{t("measure.fields.value")}</label>
          <input {...control("value")} inputMode="decimal" autoComplete="off" />
        </div>
        {unit ? (
          <>
            <input type="hidden" name="unit" value={unit} />
            <span className="flex min-h-12 items-center">{unit}</span>
          </>
        ) : (
          <select
            name="unit"
            aria-label={t("measure.fields.unit")}
            defaultValue={values?.unit}
            className={`${field} max-w-28`}
          >
            {UNITS.map((unit) => (
              <option key={unit}>{unit}</option>
            ))}
          </select>
        )}
      </div>
      <RowError line={line} name="value" error={errors?.value} />
    </div>
  );
}

function Amount({ line, unit, value, error }: { line: number; unit: string; value?: string; error?: string }) {
  return (
    <span className="flex shrink-0 items-center gap-2">
      <input
        id={`value-${line}`}
        name="value"
        inputMode="decimal"
        autoComplete="off"
        defaultValue={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `value-${line}-error` : undefined}
        className={`${field} mt-0 max-w-24 text-right`}
      />
      <span className="w-7 text-muted">{unit}</span>
    </span>
  );
}

function RowError({ line, name, error }: { line: number; name: keyof RowErrors; error?: string }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <p id={`${name}-${line}-error`} className="mt-1 text-danger">
      {t(["measure.errors", error].join("."))}
    </p>
  );
}
