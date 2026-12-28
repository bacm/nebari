import { type ReactNode, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigation } from "react-router";
import { field, pageTitle, primaryButton, textLink } from "./ui";

export type FormProps<Values> = {
  title: string;
  values?: Values;
  errors?: Partial<Record<keyof Values, string>>;
  cancelTo: string;
  /** Identifier of a record not saved yet: see draft.server.ts. */
  draftId?: string;
  /** The server could not be reached: nothing was saved, everything typed is still here. */
  notSaved?: boolean;
};

/** Labels, hints and errors of a form. Texts come from `<scope>.fields`, `.hints` and `.errors`. */
export function useFields<Values extends object>(
  scope: "tree" | "event" | "photo" | "measure" | "design",
  { values, errors, hints }: Pick<FormProps<Values>, "values" | "errors"> & { hints: (keyof Values)[] },
) {
  const { t } = useTranslation();
  const text = (group: "fields" | "hints" | "errors", key: string) => t([scope, group, key].join("."));
  const form = useRef<HTMLFormElement>(null);

  // The save button can be far below the field to correct.
  useEffect(() => {
    if (errors) form.current?.querySelector<HTMLElement>("[aria-invalid]")?.focus();
  }, [errors]);

  /** Props shared by every input, so that hints and errors are read aloud with the field. */
  const input = (name: keyof Values & string) => ({
    id: name,
    name,
    className: field,
    defaultValue: values?.[name] as string | undefined,
    "aria-invalid": errors?.[name] ? true : undefined,
    "aria-describedby":
      [hints.includes(name) && `${name}-hint`, errors?.[name] && `${name}-error`].filter(Boolean).join(" ") ||
      undefined,
  });

  const row = (name: keyof Values & string, control: ReactNode) => (
    <div>
      <label htmlFor={name} className="font-medium">{text("fields", name)}</label>
      {hints.includes(name) && (
        <p id={`${name}-hint`} className="text-sm text-muted">
          {text("hints", name)}
        </p>
      )}
      {control}
      {errors?.[name] && (
        <p id={`${name}-error`} className="mt-1 text-danger">
          {text("errors", errors[name])}
        </p>
      )}
    </div>
  );

  const heading = (title: string, draftId?: string) => (
    <>
      {draftId && <input type="hidden" name="draftId" value={draftId} />}
      <title>{`${title} · ${t("app.name")}`}</title>
      <h1 className={pageTitle}>{title}</h1>
      {errors && (
        <p role="alert" className="mt-4 text-danger">
          {t("form.fixErrors")}
        </p>
      )}
    </>
  );

  return { form, input, row, heading };
}

export function SaveBar({
  cancelTo,
  notSaved,
  waitFor,
}: {
  cancelTo: string;
  notSaved?: boolean;
  /** What must end before saving, shown on the button. */
  waitFor?: string | false;
}) {
  const { t } = useTranslation();
  const saving = useNavigation().state !== "idle";
  return (
    <div className="sticky bottom-0 mt-10 border-t border-line/40 bg-paper pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {notSaved && !saving && (
        <p role="alert" className="mb-3 text-danger">
          {t("form.notSaved")}
        </p>
      )}
      <div className="flex items-center gap-6">
        <button type="submit" disabled={saving || !!waitFor} className={primaryButton}>
          {saving ? t("form.saving") : waitFor || t("form.save")}
        </button>
        <Link to={cancelTo} className={textLink}>
          {t("form.cancel")}
        </Link>
      </div>
    </div>
  );
}
