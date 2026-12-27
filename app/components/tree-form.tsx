import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Form } from "react-router";
import { AGE_KINDS, EXPOSURES, STAGES, type TreeFormValues } from "~/lib/tree";
import { type FormProps, SaveBar, useFields } from "./form";
import { field, sectionTitle } from "./ui";

export function TreeForm({ title, values, errors, cancelTo, draftId, notSaved }: FormProps<TreeFormValues>) {
  const { t } = useTranslation();
  const { form, input, row, heading } = useFields<TreeFormValues>("tree", {
    values,
    errors,
    hints: ["name", "species"],
  });
  const [ageKind, setAgeKind] = useState(values?.ageKind ?? "unknown");

  return (
    <Form ref={form} method="post" noValidate className="max-w-2xl">
      {heading(title, draftId)}

      <Section title={t("tree.sections.identity")}>
        {row("name", <input {...input("name")} required autoComplete="off" />)}
        {row("species", <input {...input("species")} />)}
        {row("scientificName", <input {...input("scientificName")} autoCorrect="off" spellCheck={false} />)}
        {row("cultivar", <input {...input("cultivar")} autoCorrect="off" spellCheck={false} />)}
        {row(
          "ageKind",
          <select {...input("ageKind")} onChange={(event) => setAgeKind(event.target.value as typeof ageKind)}>
            {AGE_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {t(`tree.ageKind.${kind}`)}
              </option>
            ))}
          </select>,
        )}
        {ageKind !== "unknown" && row("age", <input {...input("age")} inputMode="numeric" />)}
      </Section>

      <Section title={t("tree.sections.origin")}>
        {row("acquiredOn", <input {...input("acquiredOn")} type="date" />)}
        {row("origin", <input {...input("origin")} />)}
        {row("price", <input {...input("price")} inputMode="decimal" />)}
      </Section>

      <Section title={t("tree.sections.care")}>
        {row("location", <input {...input("location")} />)}
        {row(
          "exposure",
          <select {...input("exposure")}>
            <option value="">{t("tree.none")}</option>
            {EXPOSURES.map((exposure) => (
              <option key={exposure} value={exposure}>
                {t(`tree.exposure.${exposure}`)}
              </option>
            ))}
          </select>,
        )}
      </Section>

      <Section title={t("tree.sections.training")}>
        <fieldset>
          <legend className="font-medium">{t("tree.fields.stages")}</legend>
          <p className="text-sm text-muted">{t("tree.hints.stages")}</p>
          <div className="mt-1 grid sm:grid-cols-2">
            {STAGES.map((stage) => (
              <label key={stage} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  name="stages"
                  value={stage}
                  defaultChecked={values?.stages.includes(stage)}
                  className="size-5 accent-ink"
                />
                {t(`tree.stage.${stage}`)}
              </label>
            ))}
          </div>
        </fieldset>
        {row("currentStyle", <input {...input("currentStyle")} />)}
        {row("targetStyle", <input {...input("targetStyle")} />)}
        {row("notes", <textarea {...input("notes")} rows={5} className={`${field} py-3`} />)}
      </Section>

      <SaveBar cancelTo={cancelTo} notSaved={notSaved} />
    </Form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className={sectionTitle}>{title}</h2>
      <div className="mt-4 space-y-5">{children}</div>
    </section>
  );
}
