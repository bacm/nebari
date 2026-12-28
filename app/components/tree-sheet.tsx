import { type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useFetcher, useSearchParams } from "react-router";
import { type Part, PART_NAMES, type TreeFormValues } from "~/lib/tree";
import type { action } from "~/routes/tree";
import { Icon } from "./icon";
import { PartFields, useTreeFields } from "./tree-form";
import { iconButton, primaryButton, sectionTitle } from "./ui";

/** In the address of the page, opens this part of the sheet. */
export const PART_PARAM = "completer";

/** Everything known about a tree. Each part opens alone, to be completed or corrected. */
export function TreeSheet({
  values,
  summaries,
}: {
  values: TreeFormValues;
  /** What each part says. Empty when nothing is known yet. */
  summaries: Record<Part, ReactNode[]>;
}) {
  const { t } = useTranslation();
  // Advice that lacks a part of the sheet links straight to it.
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<Part | null>(() => PART_NAMES.find((part) => part === params.get(PART_PARAM)) ?? null);
  function close() {
    setOpen(null);
    if (!params.has(PART_PARAM)) return;
    params.delete(PART_PARAM);
    setParams(params, { replace: true, preventScrollReset: true });
  }
  const complete = PART_NAMES.every((part) => summaries[part].length > 0);

  return (
    <section>
      <h2 className={sectionTitle}>{t("tree.sheet.title")}</h2>
      {!complete && <p className="mt-1 text-muted">{t("tree.sheet.hint")}</p>}
      <ul aria-label={t("tree.sheet.title")} className="mt-3">
        {PART_NAMES.map((part) => (
          <li key={part} className="border-t border-line/40">
            <button
              type="button"
              onClick={() => setOpen(part)}
              className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left"
            >
              <span className="min-w-0">
                <span className="block font-medium">{t(`tree.parts.${part}`)}</span>
                {summaries[part].length > 0 && (
                  <span className="block whitespace-pre-wrap text-muted wrap-anywhere">
                    {summaries[part].map((text, index) => (
                      <span key={index}>
                        {index > 0 && " · "}
                        {text}
                      </span>
                    ))}
                  </span>
                )}
              </span>
              <Icon name={summaries[part].length > 0 ? "edit" : "add"} />
            </button>
          </li>
        ))}
      </ul>
      {open && <PartDialog key={open} part={open} values={values} onClose={close} />}
    </section>
  );
}

function PartDialog({ part, values, onClose }: { part: Part; values: TreeFormValues; onClose: () => void }) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const saving = useFetcher<typeof action>();
  const busy = saving.state !== "idle";
  const changed = useRef(false);
  const result = busy ? undefined : saving.data;
  const fields = useTreeFields(values, result && "errors" in result ? result.errors : undefined);

  useEffect(() => {
    // Opened by script: only then does the browser keep the focus inside.
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  const saved = result && "completed" in result;
  useEffect(() => {
    // Closing gives the focus back to the row.
    if (saved) dialog.current?.close();
  }, [saved]);

  function leave() {
    // While saving, a failure must still be seen.
    if (!busy && (!changed.current || window.confirm(t("form.leave")))) dialog.current?.close();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="part-title"
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        leave();
      }}
      onClick={(event) => {
        // The dialog itself is only touched outside its content.
        if (event.target === event.currentTarget) leave();
      }}
      onChange={() => {
        changed.current = true;
      }}
      className="mx-auto mt-auto mb-0 max-h-[88svh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-paper text-ink backdrop:bg-black/50 sm:my-auto sm:rounded-3xl"
    >
      <saving.Form
        ref={fields.form}
        method="post"
        noValidate
        className="px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id="part-title" className={sectionTitle}>
            {t(`tree.parts.${part}`)}
          </h2>
          <button
            type="button"
            onClick={leave}
            className={`${iconButton} -mr-2 bg-transparent`}
          >
            <Icon name="close" />
            <span className="sr-only">{t("tree.sheet.close")}</span>
          </button>
        </div>
        <input type="hidden" name="part" value={part} />
        <div className="space-y-5">
          <PartFields part={part} values={values} fields={fields} />
        </div>
        {result && "notSaved" in result && (
          <p role="alert" className="mt-4 text-danger">
            {t("form.notSaved")}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${primaryButton} mt-6 w-full`}>
          {busy ? t("form.saving") : t("form.save")}
        </button>
      </saving.Form>
    </dialog>
  );
}
