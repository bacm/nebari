import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Form, Link, useNavigation } from "react-router";
import { AGE_KINDS, EXPOSURES, STAGES, type TreeField, type TreeFormValues } from "~/lib/tree";
import { field, primaryButton, textLink } from "./ui";

type Props = {
  title: string;
  values?: TreeFormValues;
  errors?: Partial<Record<TreeField, string>>;
  cancelTo: string;
  /** The server could not be reached: nothing was saved, everything typed is still here. */
  notSaved?: boolean;
};

const NO_ERRORS = {};
const HINTS: Partial<Record<TreeField, string>> = {
  name: "tree.hints.name",
  species: "tree.hints.species",
};

export function TreeForm({ title, values, errors = NO_ERRORS, cancelTo, notSaved }: Props) {
  const { t } = useTranslation();
  const saving = useNavigation().state !== "idle";
  const [ageKind, setAgeKind] = useState(values?.ageKind ?? "unknown");
  const form = useRef<HTMLFormElement>(null);
  const hasErrors = Object.keys(errors).length > 0;

  // The save button can be far below the field to correct.
  useEffect(() => {
    if (hasErrors) form.current?.querySelector<HTMLElement>("[aria-invalid]")?.focus();
  }, [errors, hasErrors]);

  /** Props shared by every input, so that errors and hints are read aloud with the field. */
  const input = (name: Exclude<TreeField, "stages">) => ({
    id: name,
    name,
    className: field,
    defaultValue: values?.[name],
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": [name in HINTS && `${name}-hint`, errors[name] && `${name}-error`]
      .filter(Boolean)
      .join(" ") || undefined,
  });

  const row = (name: TreeField, control: ReactNode) => (
    <div>
      <label htmlFor={name}>{t(`tree.fields.${name}`)}</label>
      {HINTS[name] && (
        <p id={`${name}-hint`} className="text-sm text-muted">
          {t(HINTS[name])}
        </p>
      )}
      {control}
      {errors[name] && (
        <p id={`${name}-error`} className="mt-1 text-danger">
          {t(`tree.errors.${errors[name]}`)}
        </p>
      )}
    </div>
  );

  return (
    <Form ref={form} method="post" noValidate>
      <title>{`${title} · ${t("app.name")}`}</title>
      <h1 className="font-serif text-3xl">{title}</h1>
      {hasErrors && (
        <p role="alert" className="mt-4 text-danger">
          {t("tree.fixErrors")}
        </p>
      )}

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
          <legend>{t("tree.fields.stages")}</legend>
          <p className="text-sm text-muted">{t("tree.hints.stages")}</p>
          <div className="mt-1 grid sm:grid-cols-2">
            {STAGES.map((stage) => (
              <label key={stage} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  name="stages"
                  value={stage}
                  defaultChecked={values?.stages.includes(stage)}
                  className="size-5 accent-moss"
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

      <div className="sticky bottom-0 mt-10 border-t border-line/40 bg-paper pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {notSaved && !saving && (
          <p role="alert" className="mb-3 text-danger">
            {t("tree.notSaved")}
          </p>
        )}
        <div className="flex items-center gap-6">
          <button type="submit" disabled={saving} className={primaryButton}>
            {saving ? t("tree.saving") : t("tree.save")}
          </button>
          <Link to={cancelTo} className={textLink}>
            {t("tree.cancel")}
          </Link>
        </div>
      </div>
    </Form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-serif text-xl text-moss">{title}</h2>
      <div className="mt-4 space-y-5">{children}</div>
    </section>
  );
}
