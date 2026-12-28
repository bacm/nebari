import { useTranslation } from "react-i18next";
import { data, Form, redirect } from "react-router";
import { DeleteForm } from "~/components/delete-form";
import { SaveBar, useFields } from "~/components/form";
import { useMeasureName } from "~/components/measure-series";
import { keepFormOnFailure } from "~/lib/keep-form";
import { type MeasureFormValues, METHODS, parseMeasure, readMeasureForm, showNumber } from "~/lib/measure";
import { deleteMeasure, getMeasure, updateMeasure } from "~/lib/measures.server";
import { db } from "~/lib/services.server";
import { userContext } from "~/lib/session.server";
import type { Route } from "./+types/measure-edit";

export function loader({ params, context }: Route.LoaderArgs) {
  const measure = getMeasure(db, { userId: context.get(userContext).id, treeId: params.treeId }, params.measureId);
  const { kind, label, unit } = measure;
  const values: MeasureFormValues = {
    measuredOn: measure.measuredOn,
    value: showNumber(measure.value),
    method: measure.method ?? "",
    point: measure.point ?? "",
    uncertainty: measure.uncertainty === null ? "" : showNumber(measure.uncertainty),
  };
  return { kind, label, unit, values };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const key = { userId: context.get(userContext).id, treeId: params.treeId };
  const form = await request.formData();
  if (form.get("intent") === "delete") deleteMeasure(db, key, params.measureId);
  else {
    const values = readMeasureForm(form);
    const { measure, errors } = parseMeasure(values, new Date());
    if (!measure) return data({ values, errors }, { status: 422 });
    updateMeasure(db, key, params.measureId, measure);
  }
  return redirect(`/arbres/${params.treeId}/mesures`);
}

export function clientAction({ serverAction }: Route.ClientActionArgs) {
  return keepFormOnFailure(serverAction);
}

export default function EditMeasure({ loaderData, actionData, params }: Route.ComponentProps) {
  const { t } = useTranslation();
  const name = useMeasureName();
  const { kind, label, unit } = loaderData;
  const { values, errors, notSaved } = { values: undefined, errors: undefined, notSaved: false, ...actionData };
  const { form, input, row, heading } = useFields<MeasureFormValues>("measure", {
    values: values ?? loaderData.values,
    errors,
    hints: ["point", "method"],
  });
  const number = (field: "value" | "uncertainty") => (
    <span className="flex items-center gap-3">
      <input {...input(field)} inputMode="decimal" autoComplete="off" />
      <span className="mt-1">{unit}</span>
    </span>
  );
  return (
    <>
      <Form ref={form} method="post" noValidate className="max-w-2xl">
        {heading(name({ kind, label, point: null }))}
        <div className="mt-8 space-y-5">
          {row("value", number("value"))}
          {row("measuredOn", <input {...input("measuredOn")} type="date" required />)}
          {row(
            "method",
            <select {...input("method")}>
              <option value="">{t("measure.noMethod")}</option>
              {METHODS.map((method) => (
                <option key={method} value={method}>
                  {t(`measure.method.${method}`)}
                </option>
              ))}
            </select>,
          )}
          {row("point", <input {...input("point")} placeholder={t("measure.pointExample")} />)}
          {row("uncertainty", number("uncertainty"))}
        </div>
        <SaveBar cancelTo={`/arbres/${params.treeId}/mesures`} notSaved={notSaved} />
      </Form>
      <DeleteForm label={t("measure.delete")} question={t("measure.confirmDelete")} />
    </>
  );
}
