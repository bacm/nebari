import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Form } from "react-router";
import { AGE_KINDS, EXPOSURES, type Part, PART_NAMES, STAGES, type TreeFormValues } from "~/lib/tree";
import { type FormProps, SaveBar, useFields } from "./form";
import { choice, field, sectionTitle } from "./ui";

export function TreeForm({ title, values, errors, cancelTo, notSaved }: FormProps<TreeFormValues>) {
  const { t } = useTranslation();
  const fields = useTreeFields(values, errors);

  return (
    <Form ref={fields.form} method="post" noValidate className="max-w-2xl">
      {fields.heading(title)}
      <div className="mt-8">{fields.row("name", <input {...fields.input("name")} required autoComplete="off" />)}</div>
      {PART_NAMES.map((part) => (
        <section key={part} className="mt-10">
          <h2 className={sectionTitle}>{t(`tree.parts.${part}`)}</h2>
          <div className="mt-4 space-y-5">
            <PartFields part={part} values={values} fields={fields} />
          </div>
        </section>
      ))}
      <SaveBar cancelTo={cancelTo} notSaved={notSaved} />
    </Form>
  );
}

export const useTreeFields = (
  values: FormProps<TreeFormValues>["values"],
  errors: FormProps<TreeFormValues>["errors"],
) => useFields<TreeFormValues>("tree", { values, errors, hints: ["name", "species"] });

/** The fields of one part of the sheet, alone on the sheet or all together in the form. */
export function PartFields({
  part,
  values,
  fields: { input, row },
}: {
  part: Part;
  values?: TreeFormValues;
  fields: ReturnType<typeof useTreeFields>;
}) {
  const { t } = useTranslation();
  const [ageKind, setAgeKind] = useState<string>(values?.ageKind ?? "unknown");

  switch (part) {
    case "species":
      return (
        <>
          {row("species", <input {...input("species")} />)}
          {row("scientificName", <input {...input("scientificName")} autoCorrect="off" spellCheck={false} />)}
          {row("cultivar", <input {...input("cultivar")} autoCorrect="off" spellCheck={false} />)}
        </>
      );
    case "origin":
      return (
        <>
          {row("acquiredOn", <input {...input("acquiredOn")} type="date" />)}
          {row("origin", <input {...input("origin")} />)}
          {row("price", <input {...input("price")} inputMode="decimal" />)}
        </>
      );
    case "age":
      return (
        <>
          <Choices legend={t("tree.fields.ageKind")}>
            {AGE_KINDS.map((kind) => (
              <Choice key={kind} label={t(`tree.ageKind.${kind}`)}>
                <input
                  type="radio"
                  name="ageKind"
                  value={kind}
                  checked={ageKind === kind}
                  onChange={() => setAgeKind(kind)}
                  className="sr-only"
                />
              </Choice>
            ))}
          </Choices>
          {ageKind !== "unknown" && row("age", <input {...input("age")} inputMode="numeric" />)}
        </>
      );
    case "place":
      return (
        <>
          <Choices legend={t("tree.fields.exposure")}>
            {["" as const, ...EXPOSURES].map((exposure) => (
              <Choice key={exposure} label={exposure ? t(`tree.exposure.${exposure}`) : t("tree.none")}>
                <input
                  type="radio"
                  name="exposure"
                  value={exposure}
                  defaultChecked={(values?.exposure ?? "") === exposure}
                  className="sr-only"
                />
              </Choice>
            ))}
          </Choices>
          {row("location", <input {...input("location")} />)}
        </>
      );
    case "training":
      return (
        <>
          <Choices legend={t("tree.fields.stages")} hint={t("tree.hints.stages")}>
            {STAGES.map((stage) => (
              <Choice key={stage} label={t(`tree.stage.${stage}`)}>
                <input
                  type="checkbox"
                  name="stages"
                  value={stage}
                  defaultChecked={values?.stages.includes(stage)}
                  className="sr-only"
                />
              </Choice>
            ))}
          </Choices>
          {row("currentStyle", <input {...input("currentStyle")} />)}
          {row("targetStyle", <input {...input("targetStyle")} />)}
        </>
      );
    case "notes":
      return row("notes", <textarea {...input("notes")} rows={5} className={`${field} py-3`} />);
  }
}

function Choices({ legend, hint, children }: { legend: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="font-medium">{legend}</legend>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={choice}>
      {children}
      {label}
    </label>
  );
}
