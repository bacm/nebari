import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Form } from "react-router";
import { clockTime, EVENT_TYPES, type EventFormValues } from "~/lib/event";
import { photoUrl } from "~/lib/photo";
import { type FormProps, SaveBar, useFields } from "./form";
import { PhotoButton, PhotoUploadStatus, usePhotoUpload } from "./photo-upload";
import { field, textLink } from "./ui";

export function EventForm({
  title,
  treeId,
  photoIds: savedPhotoIds = [],
  values,
  errors,
  cancelTo,
  draftId,
  notSaved,
}: FormProps<EventFormValues> & { treeId: string; photoIds?: string[] }) {
  const { t } = useTranslation();
  const { form, input, row, heading } = useFields<EventFormValues>("event", { values, errors, hints: ["objective"] });
  const [type, setType] = useState<string>(values?.type ?? "");
  // Photos join the gallery of the tree as soon as they are sent, and the event when it is saved.
  const [photoIds, setPhotoIds] = useState(savedPhotoIds);
  const upload = usePhotoUpload(treeId, ({ id }) => setPhotoIds((ids) => [...ids, id]));
  const occurredAt = useRef<HTMLInputElement>(null);

  // Only the phone knows its own time.
  useEffect(() => {
    if (occurredAt.current && !occurredAt.current.value) occurredAt.current.value = clockTime();
  }, []);

  return (
    <Form
      ref={form}
      method="post"
      noValidate
      className="max-w-2xl"
      onSubmit={(event) => {
        if (!upload.mayLeave()) event.preventDefault();
      }}
    >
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
        <fieldset>
          <legend className="mb-1 font-medium">{t("photo.heading")}</legend>
          {photoIds.length > 0 && (
            <ul className="mt-1 grid grid-cols-3 gap-3 sm:grid-cols-5">
              {photoIds.map((id, index) => (
                <li key={id}>
                  <input type="hidden" name="photoIds" value={id} />
                  <img
                    src={photoUrl(treeId, id, "miniature")}
                    alt={t("photo.number", { number: index + 1 })}
                    className="aspect-square w-full rounded bg-surface object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotoIds((ids) => ids.filter((other) => other !== id))}
                    aria-label={t("event.removePhoto", { number: index + 1 })}
                    className={textLink}
                  >
                    {t("event.remove")}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <PhotoButton upload={upload} />
          <PhotoUploadStatus upload={upload} />
        </fieldset>
      </div>
      <SaveBar cancelTo={cancelTo} notSaved={notSaved} waitFor={upload.sending && t("photo.wait")} />
    </Form>
  );
}
