import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Form } from "react-router";
import { clockTime, EVENT_TYPES, type EventFormValues } from "~/lib/event";
import { type FormProps, SaveBar, useFields } from "./form";
import { field } from "./ui";

export function EventForm({
  title,
  values,
  errors,
  cancelTo,
  draftId,
  notSaved,
}: FormProps<EventFormValues>) {
  const { t } = useTranslation();
  const { form, input, row, heading } = useFields<EventFormValues>("event", { values, errors, hints: ["objective"] });
  const [type, setType] = useState<string>(values?.type ?? "");
  const occurredAt = useRef<HTMLInputElement>(null);

  // Only the phone knows its own time.
  useEffect(() => {
    if (occurredAt.current && !occurredAt.current.value) occurredAt.current.value = clockTime();
  }, []);

  return (
    <Form ref={form} method="post" noValidate>
      {heading(title, draftId)}
      <div className="mt-8 space-y-5">
        {row(
          "type",
          <select {...input("type")} defaultValue={type} required onChange={(event) => setType(event.target.value)}>
            <option value="" disabled>
              {t("event.chooseType")}
            </option>
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`event.type.${type}`)}
              </option>
            ))}
          </select>,
        )}
        {type === "custom" && row("customType", <input {...input("customType")} required />)}
        {row("occurredAt", <input {...input("occurredAt")} ref={occurredAt} type="datetime-local" required />)}
        {row("description", <textarea {...input("description")} rows={4} className={`${field} py-3`} />)}
        {row("objective", <textarea {...input("objective")} rows={2} className={`${field} py-3`} />)}
      </div>
      <SaveBar cancelTo={cancelTo} notSaved={notSaved} />
    </Form>
  );
}
