import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Form, useNavigation } from "react-router";
import { dangerLink, textLink } from "./ui";

/** A form of its own, so that the Enter key can never delete. Sends the intent "delete". */
export function DeleteForm({ label, question }: { label: string; question: string }) {
  const { t } = useTranslation();
  const busy = useNavigation().state !== "idle";
  const [confirming, setConfirming] = useState(false);
  return (
    <Form method="post" className="mt-8 max-w-2xl" aria-label={label}>
      <input type="hidden" name="intent" value="delete" />
      {confirming ? (
        <>
          <p role="alert">{question}</p>
          {/* The safe answer comes first, where a double tap would land. */}
          <div className="flex gap-6">
            <button type="button" onClick={() => setConfirming(false)} className={textLink}>
              {t("form.keep")}
            </button>
            <button type="submit" disabled={busy} className={dangerLink}>
              {t("form.confirmDelete")}
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className={dangerLink}>
          {label}
        </button>
      )}
    </Form>
  );
}
